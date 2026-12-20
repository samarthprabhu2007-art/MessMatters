import { test, expect, type Page } from '@playwright/test'
const afternoon = '2026-11-24T08:45:00Z'
async function login(page: Page, role: 'student' | 'mess admin') {
  await page.goto(role === 'student' ? '/login' : '/admin')
  await page.getByRole('button', { name: 'Continue as ' + role }).click()
  await expect(
    page.getByRole('heading', { name: role === 'student' ? "Today's Menu" : 'Mess dashboard' }),
  ).toBeVisible()
}
async function signOut(page: Page, role: 'student' | 'mess admin') {
  if (role === 'student') await page.getByRole('link', { name: 'Profile', exact: true }).click()
  await page.getByRole('button', { name: /sign out/i }).click()
  await expect(page).toHaveURL(/\/login/)
}
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(afternoon))
})
test('student feedback appears in the anonymous admin workspace', async ({ page }) => {
  await login(page, 'student')
  const lunch = page.getByRole('article', { name: 'Lunch' })
  await lunch.getByRole('button', { name: '5 stars' }).click()
  await expect(lunch.getByRole('button', { name: '5 stars' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await lunch.getByRole('button', { name: 'Menu not followed' }).click()
  let dialog = page.getByRole('dialog')
  await dialog.getByLabel('Planned item').selectOption({ index: 1 })
  await dialog.getByLabel('What was served instead?').fill('Gobi curry')
  await dialog.getByRole('button', { name: 'Report menu change' }).click()
  await expect(dialog).toBeHidden()
  await lunch.getByRole('button', { name: 'Report issue' }).click()
  dialog = page.getByRole('dialog')
  await dialog.getByLabel('What happened?').fill('Lunch queue ran out of clean trays.')
  await dialog.getByRole('button', { name: 'Submit issue' }).click()
  await expect(dialog).toBeHidden()
  await signOut(page, 'student')
  await login(page, 'mess admin')
  const responses = page.getByRole('article').filter({ hasText: 'Meal responses' })
  await expect(responses).toContainText('79')
  await expect(page.getByRole('article').filter({ hasText: 'Menu deviations' })).toContainText('2')
  await page.getByRole('link', { name: 'Issues', exact: true }).click()
  const report = page.getByRole('row').filter({ hasText: 'Lunch queue ran out of clean trays.' })
  await expect(report.getByRole('cell', { name: 'Lunch · 24 Nov 2026' })).toBeVisible()
  await expect(page.getByText('student@rvce.edu.in')).toHaveCount(0)
})
test('admin posts a closure and the student sees it on Today', async ({ page }) => {
  await login(page, 'mess admin')
  await page.getByRole('link', { name: 'Announcements', exact: true }).click()
  await page.getByRole('button', { name: 'New announcement' }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Title').fill('Hostel mess closure')
  await form.getByLabel('Type').selectOption('closure')
  await form.getByLabel('Message').fill('The mess will remain closed this evening for maintenance.')
  await form.getByRole('button', { name: 'Post announcement' }).click()
  await expect(form).toBeHidden()
  await signOut(page, 'mess admin')
  await login(page, 'student')
  await expect(page.getByRole('heading', { name: 'Hostel mess closure' })).toBeVisible()
})
test('offline meal rating syncs after reconnect', async ({ page, context }) => {
  await login(page, 'student')
  const lunch = page.getByRole('article', { name: 'Lunch' })
  await expect(lunch).toBeVisible()
  await context.setOffline(true)
  await lunch.getByRole('button', { name: '4 stars' }).click()
  await expect(page.getByText("You're offline", { exact: false })).toBeVisible()
  await expect(lunch.getByText('Will sync')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText('Offline feedback synced.')).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('article', { name: 'Lunch' }).getByRole('button', { name: '4 stars' }),
  ).toHaveAttribute('aria-pressed', 'true')
})
test('360px student layout and touch navigation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await login(page, 'student')
  await expect(page.getByRole('article', { name: 'Breakfast' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page
    .getByRole('navigation', { name: 'Student mobile' })
    .getByRole('link', { name: 'Full menu' })
    .click()
  await expect(page.getByRole('heading', { name: 'Full menu', exact: true })).toBeVisible()
})

test('staff login is separate, weekly menus save, announcements can be deleted', async ({
  page,
}) => {
  await page.goto('/login')
  await expect(page.getByRole('button', { name: 'Continue as mess admin' })).toHaveCount(0)
  await login(page, 'mess admin')
  await page.getByRole('link', { name: 'Menu editor' }).click()
  await page.getByRole('button', { name: 'Monday', exact: true }).click()
  await page.getByRole('button', { name: 'Add meal' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Meal slot').selectOption('breakfast')
  await dialog.getByLabel('Expected servings').fill('2000')
  await dialog.getByRole('checkbox').first().check()
  await dialog.getByRole('button', { name: 'Save weekly meal' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Monday · 2000 servings')).toBeVisible()
  await page.getByRole('button', { name: 'Edit breakfast' }).click()
  await dialog.getByLabel('Expected servings').fill('2100')
  await dialog.getByRole('button', { name: 'Save weekly meal' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Monday · 2100 servings')).toBeVisible()
  await page.getByRole('link', { name: 'Announcements', exact: true }).click()
  await page.getByRole('button', { name: 'New announcement' }).click()
  await dialog.getByLabel('Title').fill('Temporary notice')
  await dialog.getByLabel('Message').fill('This notice can be deleted.')
  await dialog.getByRole('button', { name: 'Post announcement' }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole('button', { name: 'Delete Temporary notice' }).click()
  await dialog.getByRole('button', { name: 'Delete announcement' }).click()
  await expect(page.getByRole('heading', { name: 'Temporary notice' })).toHaveCount(0)
})
