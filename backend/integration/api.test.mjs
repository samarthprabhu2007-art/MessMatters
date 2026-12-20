import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { MongoClient } from 'mongodb'
import * as s from '../../src/shared/api/schema.ts'
import { at, shift, times, today } from '../../src/shared/lib/dates.ts'
import { createApp } from '../src/app.mjs'
import { collections, prepareDatabase } from '../src/database.mjs'
import { hashPassword } from '../src/password.mjs'
import { seedDecemberMenu } from '../src/weekly.mjs'

const origin = 'http://localhost:5173'

test('API serves the existing frontend contract with persistent MongoDB state', async (t) => {
  assert.ok(process.env.TEST_MONGODB_URI, 'Set TEST_MONGODB_URI to a test MongoDB server.')
  const client = new MongoClient(process.env.TEST_MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
  const database = client.db('mess_test_' + randomUUID().replaceAll('-', ''))
  await client.connect()
  const db = collections(database)
  await prepareDatabase(db)
  const staffPassword = randomUUID()
  const config = {
    production: false,
    origins: new Set([origin]),
    staff: { email: 'admin@rvce.edu.in', passwordHash: await hashPassword(staffPassword) },
    domain: 'rvce.edu.in',
    sessionSeconds: 10000,
    deviationThreshold: 3,
    dailyBudget: 2000,
  }
  const server = createApp({
    config,
    db,
    verifyGoogle: async (id) => ({
      sub: id,
      name: id,
      email: id + '@rvce.edu.in',
      hd: 'rvce.edu.in',
      email_verified: true,
    }),
  })
  t.after(async () => {
    try {
      if (server.listening) await new Promise((resolve) => server.close(resolve))
      await database.dropDatabase()
    } finally {
      await client.close()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1'

  async function request(
    path,
    { cookie, method = 'GET', body, schema, status = 200, source = origin } = {},
  ) {
    const headers = { Origin: source }
    if (cookie) headers.Cookie = cookie
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const response = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const value = await response.json()
    assert.equal(
      response.status,
      status,
      method + ' ' + path + ' returned ' + JSON.stringify(value),
    )
    const session = response.headers.get('set-cookie')?.split(';')[0]
    return { value: schema ? schema.parse(value) : value, session }
  }

  const signIn = (id) =>
    request('/auth/google', { method: 'POST', body: { idToken: id }, schema: s.userSchema })
  const { session: admin, value: administrator } = await request('/auth/staff', {
    method: 'POST',
    body: { email: config.staff.email, password: staffPassword },
    schema: s.userSchema,
  })
  assert.equal(administrator.role, 'mess_admin')
  assert.equal((await signIn('admin')).value.role, 'student')
  const { session: student, value: studentUser } = await signIn('student')
  assert.equal(studentUser.role, 'student')
  assert.equal((await request('/health')).value.ok, true)
  await request('/me', { cookie: student, schema: s.userSchema })
  await request('/admin/items', { cookie: student, status: 403 })
  await request('/me', { status: 401 })
  await request('/auth/logout', {
    cookie: student,
    method: 'POST',
    source: 'https://elsewhere.example',
    status: 403,
  })

  const { value: item } = await request('/admin/items', {
    cookie: admin,
    method: 'POST',
    schema: s.itemSchema,
    body: { name: 'Masala Dosa', isVeg: true, category: 'Main', costPerServing: 20 },
  })
  await request('/admin/items/' + item.id, {
    cookie: admin,
    method: 'PUT',
    schema: s.itemSchema,
    body: { ...item, costPerServing: 22 },
  })
  const day = today()
  const lastDay = shift(day, -1)
  const range = '?from=' + lastDay + '&to=' + day
  const menu = {
    date: day,
    slot: 'breakfast',
    itemIds: [item.id],
    isSpecialDay: false,
    servings: 100,
  }
  const { value: meal } = await request('/admin/meals', {
    cookie: admin,
    method: 'POST',
    body: menu,
    schema: s.mealSchema,
  })
  await request('/admin/meals/' + meal.id, {
    cookie: admin,
    method: 'PUT',
    body: menu,
    schema: s.mealSchema,
  })
  await request('/admin/meals' + range, { cookie: admin, schema: s.mealSchema.array() })
  await request('/admin/meals', { cookie: admin, method: 'POST', body: menu, status: 409 })
  await request('/meals' + range, { cookie: student, schema: s.mealSchema.array() })
  const path = '/meals/' + meal.id
  const rating = { stars: 4, liked: true }
  const isOpen = Date.now() >= Date.parse(at(day, times.breakfast[0]))
  await request(path + '/rating', {
    cookie: student,
    method: 'PUT',
    body: rating,
    status: isOpen ? 200 : 409,
    schema: isOpen ? s.ratingInput : undefined,
  })
  if (isOpen) {
    await request(path + '/rating', {
      cookie: student,
      method: 'PUT',
      body: { stars: 5, liked: true },
      schema: s.ratingInput,
    })
    assert.equal(await db.ratings.countDocuments({ mealId: meal.id }), 1)
  }
  const photoUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=='
  const { value: issue } = await request(path + '/issues', {
    cookie: student,
    method: 'POST',
    body: { category: 'quantity', text: 'Portions were small.', photoUrl },
    schema: s.issueSchema,
  })
  const { value: adminIssues } = await request('/admin/issues', { cookie: admin })
  s.adminIssueSchema.array().parse(adminIssues)
  assert.deepEqual(adminIssues[0].meal, { date: day, slot: 'breakfast' })
  assert.equal(adminIssues[0].photoUrl, photoUrl)
  assert.ok(!('userId' in adminIssues[0]))
  await request('/admin/issues/' + issue.id, {
    cookie: admin,
    method: 'PATCH',
    body: { status: 'resolved' },
    schema: s.issueSchema,
  })
  const others = await Promise.all([signIn('student-two'), signIn('student-three')])
  const updates = await Promise.all(
    [student, ...others.map((entry) => entry.session)].map((cookie) =>
      request(path + '/deviations', {
        cookie,
        method: 'POST',
        body: { plannedItemId: item.id, servedText: 'Set Dosa' },
        schema: s.deviationSchema,
      }),
    ),
  )
  assert.equal(new Set(updates.map((entry) => entry.value.id)).size, 1)
  const { value: detail } = await request(path, { cookie: student, schema: s.mealSchema })
  assert.equal(detail.deviations[0].confirmed, true)
  assert.equal(detail.deviations[0].reportCount, 3)
  assert.ok(!detail.issues[0].photoUrl)

  const closesAt = new Date(Date.now() + 3_600_000).toISOString()
  await request('/admin/announcements', {
    cookie: admin,
    method: 'POST',
    schema: s.announcementSchema,
    body: {
      title: 'Dinner notice',
      body: 'Dinner will start early.',
      type: 'general',
      startsAt: new Date(Date.now() - 1000).toISOString(),
      endsAt: closesAt,
      pinned: true,
    },
  })
  assert.equal(
    (await request('/announcements', { cookie: student, schema: s.announcementSchema.array() }))
      .value.length,
    1,
  )

  const { value: suggestion } = await request('/suggestions', {
    cookie: student,
    method: 'POST',
    body: { text: 'Add paneer on Monday.' },
    schema: s.suggestionSchema,
  })
  const { value: voted } = await request('/suggestions/' + suggestion.id + '/vote', {
    cookie: student,
    method: 'POST',
    schema: s.suggestionSchema,
  })
  assert.equal(voted.votes, 1)
  await request('/suggestions', { cookie: student, schema: s.suggestionSchema.array() })
  await request('/favourites/' + item.id, {
    cookie: student,
    method: 'PUT',
    schema: s.favouriteSchema.array(),
  })
  assert.equal(
    (await request('/favourites', { cookie: student, schema: s.favouriteSchema.array() })).value
      .length,
    1,
  )

  const { value: poll } = await request('/admin/polls', {
    cookie: admin,
    method: 'POST',
    schema: s.pollSchema,
    body: { date: day, slot: 'dinner', question: 'What should dinner include?', closesAt },
  })
  await request('/polls/active', { cookie: student, schema: s.pollSchema.array() })
  const votePath = '/polls/' + poll.id
  for (const option of ['veg', 'skip']) {
    await request(votePath + '/vote', {
      cookie: student,
      method: 'PUT',
      body: { option },
      schema: s.pollSchema,
    })
  }
  const { value: results } = await request(votePath, { cookie: student, schema: s.pollSchema })
  assert.deepEqual(results.counts, { veg: 0, non_veg: 0, skip: 1 })
  await db.polls.updateOne({ id: poll.id }, { $set: { closesAt: new Date(0).toISOString() } })
  await request(votePath + '/vote', {
    cookie: student,
    method: 'PUT',
    body: { option: 'veg' },
    status: 409,
  })

  const { value: dashboard } = await request('/admin/dashboard?range=7', {
    cookie: admin,
    schema: s.dashboardSchema,
  })
  assert.equal(dashboard.issues, 1)
  assert.equal(dashboard.confirmedDeviations, 1)
  const { value: budget } = await request('/admin/budget' + range, {
    cookie: admin,
    schema: s.budgetSchema.array(),
  })
  assert.equal(budget[0].plannedCost, 2200)
  assert.equal(budget[0].targetBudget, 2000)
  const { value: report } = await request('/admin/reports/monthly?month=' + day.slice(0, 7), {
    cookie: admin,
    schema: s.reportSchema,
  })
  assert.equal(report.deviations.length, 1)
  assert.equal(report.favourites[0].count, 1)
  const notice = (await request('/admin/announcements', { cookie: admin })).value[0]
  await request('/admin/announcements/' + notice.id, {
    cookie: student,
    method: 'DELETE',
    status: 403,
  })
  await request('/admin/announcements/' + notice.id, {
    cookie: admin,
    method: 'DELETE',
    source: 'https://elsewhere.example',
    status: 403,
  })
  await request('/admin/announcements/' + notice.id, {
    cookie: admin,
    method: 'DELETE',
    schema: s.okSchema,
  })
  assert.equal((await request('/announcements', { cookie: student })).value.length, 0)

  await seedDecemberMenu(db)
  await seedDecemberMenu(db)
  const templates = (
    await request('/admin/weekly-menu', { cookie: admin, schema: s.weeklyMealInput.array() })
  ).value
  assert.equal(templates.length, 28)
  assert.ok(templates.every((template) => template.servings === 2000))
  const next = shift(today(), 7)
  const later = shift(next, 7)
  const weekday = new Date(next + 'T12:00:00Z').getUTCDay()
  const template = templates.find(
    (entry) => entry.weekday === weekday && entry.slot === 'breakfast',
  )
  const fetchDate = async (date) =>
    (
      await request('/meals?from=' + date + '&to=' + date, {
        cookie: student,
        schema: s.mealSchema.array(),
      })
    ).value.find((meal) => meal.slot === 'breakfast')
  const before = await fetchDate(next)
  assert.deepEqual(before.itemIds, template.itemIds)
  await request('/admin/weekly-menu', {
    cookie: student,
    method: 'PUT',
    body: template,
    status: 403,
  })
  await request('/admin/weekly-menu', {
    cookie: admin,
    method: 'PUT',
    body: { ...template, itemIds: [item.id], servings: 2100 },
    schema: s.okSchema,
  })
  const updated = await fetchDate(next)
  assert.equal(updated.id, before.id)
  assert.deepEqual(updated.itemIds, [item.id])
  assert.equal(updated.servings, 2100)
  assert.deepEqual((await fetchDate(later)).itemIds, [item.id])
  assert.equal(
    (await request(path, { cookie: student, schema: s.mealSchema })).value.ratingsCount,
    detail.ratingsCount,
  )
  await request('/auth/logout', { cookie: student, method: 'POST', schema: s.okSchema })
  await request('/me', { cookie: student, status: 401 })
})
