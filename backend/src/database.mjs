import { MongoClient } from 'mongodb'
import { Problem } from './http.mjs'

export function collections(database) {
  return {
    users: database.collection('users'),
    sessions: database.collection('sessions'),
    meals: database.collection('meals'),
    weeklyMenus: database.collection('weekly_menus'),
    items: database.collection('items'),
    ratings: database.collection('ratings'),
    issues: database.collection('issues'),
    deviationReports: database.collection('deviation_reports'),
    announcements: database.collection('announcements'),
    suggestions: database.collection('suggestions'),
    favourites: database.collection('favourites'),
    polls: database.collection('polls'),
    votes: database.collection('poll_votes'),
    rateLimits: database.collection('rate_limits'),
    ping: () => database.command({ ping: 1 }),
  }
}

export async function prepareDatabase(db) {
  await Promise.all([
    ...[db.meals, db.items, db.issues, db.announcements, db.suggestions, db.polls].map(
      (collection) => collection.createIndex({ id: 1 }, { unique: true }),
    ),
    db.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.rateLimits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.meals.createIndex({ date: 1, slot: 1 }, { unique: true }),
    db.weeklyMenus.createIndex({ weekday: 1, slot: 1, effectiveFrom: -1 }),
    db.ratings.createIndex({ mealId: 1 }),
    db.issues.createIndex({ mealId: 1, createdAt: -1 }),
    db.issues.createIndex({ createdAt: -1 }),
    db.deviationReports.createIndex({ mealId: 1 }),
    db.announcements.createIndex({ startsAt: -1, endsAt: 1 }),
    db.polls.createIndex({ closesAt: 1 }),
    db.votes.createIndex({ pollId: 1 }),
  ])
}

export async function connectDatabase(config) {
  const client = new MongoClient(config.mongoUri, {
    appName: 'mess-matters',
    serverSelectionTimeoutMS: 8000,
  })
  try {
    await client.connect()
    const db = collections(client.db(config.mongoDatabase))
    await prepareDatabase(db)
    return { db, close: () => client.close() }
  } catch (error) {
    await client.close()
    throw error
  }
}

export async function consumeRateLimit(collection, name, limit, windowSeconds) {
  const window = Math.floor(Date.now() / (windowSeconds * 1000))
  const doc = await collection.findOneAndUpdate(
    { _id: name + ':' + window },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date((window + 2) * windowSeconds * 1000) },
    },
    { upsert: true, returnDocument: 'after' },
  )
  if (doc.count > limit) throw new Problem(429, 'Too many requests. Please try again shortly.')
}
