import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { onlineManager, type QueryClient } from '@tanstack/react-query'
import { ApiError, api } from './client'
import type { PollOption, RatingInput } from './schema'
import { useNotice } from '../lib/ui'
type Operation =
  | { kind: 'rating'; mealId: string; body: RatingInput }
  | { kind: 'deviation'; mealId: string; body: { plannedItemId: string; servedText: string } }
  | { kind: 'poll'; pollId: string; option: PollOption }
export type Queued = Operation & { id: string; userId: string }
export function operationKey(x: Operation) {
  if (x.kind === 'poll') return 'poll:' + x.pollId
  return x.kind + ':' + x.mealId + (x.kind === 'deviation' ? ':' + x.body.plannedItemId : '')
}
export function addOperation(queue: Queued[], operation: Queued) {
  return [
    ...queue.filter(
      (q) => q.userId !== operation.userId || operationKey(q) !== operationKey(operation),
    ),
    operation,
  ]
}
export const useQueue = create(
  persist<{ queue: Queued[]; push: (operation: Queued) => void; remove: (id: string) => void }>(
    (set) => ({
      queue: [],
      push: (operation) => set((s) => ({ queue: addOperation(s.queue, operation) })),
      remove: (id) => set((s) => ({ queue: s.queue.filter((q) => q.id !== id) })),
    }),
    { name: 'mess-queue-v1' },
  ),
)
async function deliver(op: Operation) {
  switch (op.kind) {
    case 'rating':
      return api.rate(op.mealId, op.body)
    case 'deviation':
      return api.deviation(op.mealId, op.body)
    case 'poll':
      return api.votePoll(op.pollId, op.option)
  }
}
export async function onlineOrQueue(userId: string, operation: Operation) {
  if (!onlineManager.isOnline()) {
    useQueue.getState().push({ ...operation, userId, id: crypto.randomUUID() })
    return true
  }
  try {
    await deliver(operation)
    return false
  } catch (error) {
    if (error instanceof TypeError) {
      useQueue.getState().push({ ...operation, userId, id: crypto.randomUUID() })
      return true
    }
    throw error
  }
}
let syncing = false
export async function syncQueue(client: QueryClient, userId: string) {
  if (syncing || !onlineManager.isOnline()) return
  syncing = true
  let completed = 0,
    rejected = 0
  try {
    for (const operation of useQueue.getState().queue.filter((q) => q.userId === userId)) {
      if (!onlineManager.isOnline()) break
      try {
        await deliver(operation)
        completed++
      } catch (error) {
        if (!(error instanceof ApiError) || error.status === 401 || error.status >= 500) break
        rejected++
      }
      useQueue.getState().remove(operation.id)
    }
    if (completed || rejected) {
      await client.invalidateQueries()
      useNotice
        .getState()
        .show(
          rejected
            ? `${completed} synced · ${rejected} expired or unavailable`
            : 'Offline feedback synced.',
        )
    }
  } finally {
    syncing = false
  }
}
