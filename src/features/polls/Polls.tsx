import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, Clock3, Leaf, Drumstick, Minus, Vote } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { api, keys } from '../../shared/api/client'
import type { Poll, PollOption } from '../../shared/api/schema'
import { onlineOrQueue, useQueue } from '../../shared/api/offline'
import { Badge, Heading, QueryState, TextLink } from '../../shared/components/ui'
import { dateTimeLabel, label } from '../../shared/lib/dates'
import { useNotice } from '../../shared/lib/ui'
import { useSession } from '../auth/session'
import { useEffect, useState } from 'react'
export const usePolls = () =>
  useQuery({ queryKey: keys.polls, queryFn: api.polls, refetchInterval: 60_000 })
const icons = { veg: Leaf, non_veg: Drumstick, skip: Minus }
export function PollCard({ poll, detail = false }: { poll: Poll; detail?: boolean }) {
  const client = useQueryClient(),
    user = useSession().data,
    show = useNotice((s) => s.show)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])
  const pending = useQueue((s) =>
    s.queue.findLast((p) => p.kind === 'poll' && p.pollId === poll.id && p.userId === user?.id),
  )
  const selected = pending?.kind === 'poll' ? pending.option : poll.myVote
  const closed = Date.parse(poll.closesAt) <= now
  const vote = useMutation({
    mutationFn: (option: PollOption) =>
      onlineOrQueue(user!.id, { kind: 'poll', pollId: poll.id, option }),
    onMutate: async (option) => {
      await Promise.all([
        client.cancelQueries({ queryKey: keys.polls }),
        client.cancelQueries({ queryKey: keys.poll(poll.id) }),
      ])
      const list = client.getQueryData<Poll[]>(keys.polls),
        previous = client.getQueryData<Poll>(keys.poll(poll.id))
      const update = (p: Poll) => {
        if (p.myVote === option) return p
        const counts = { ...p.counts }
        if (p.myVote) counts[p.myVote] = Math.max(0, counts[p.myVote] - 1)
        counts[option]++
        return { ...p, myVote: option, counts }
      }
      if (list)
        client.setQueryData(
          keys.polls,
          list.map((p) => (p.id === poll.id ? update(p) : p)),
        )
      if (previous) client.setQueryData(keys.poll(poll.id), update(previous))
      return { list, previous }
    },
    onError: (error, _data, context) => {
      if (context?.list) client.setQueryData(keys.polls, context.list)
      if (context?.previous) client.setQueryData(keys.poll(poll.id), context.previous)
      show(error.message)
    },
    onSuccess: (queued) => {
      show(queued ? 'Vote saved offline. It will sync on reconnect.' : 'Vote saved.')
      if (!queued) {
        void client.invalidateQueries({ queryKey: keys.polls })
        void client.invalidateQueries({ queryKey: keys.poll(poll.id) })
        void client.invalidateQueries({ queryKey: keys.adminPolls })
      }
    },
  })
  return (
    <article className="card poll-card">
      <div className="between">
        <span className="tile mint">
          <Vote size={21} />
        </span>
        <Badge tone={closed ? 'neutral' : 'positive'}>
          <i /> {closed ? 'Closed' : 'Open poll'}
        </Badge>
      </div>
      <h3>{poll.question}</h3>
      <p className="inline muted">
        <Clock3 size={14} /> {closed ? 'Closed' : 'Closes'} {dateTimeLabel(poll.closesAt)}
      </p>
      <div className={'poll-options ' + (detail ? 'horizontal' : '')}>
        {poll.options.map((option) => {
          const Icon = icons[option]
          return (
            <button
              className={'poll-option ' + (selected === option ? 'selected' : '')}
              key={option}
              disabled={closed || vote.isPending}
              aria-pressed={selected === option}
              onClick={() => vote.mutate(option)}
            >
              <Icon size={16} />
              <span>{label(option)}</span>
              {selected === option && <CircleCheck size={16} />}{' '}
              {detail && (selected !== null || closed) && <small>{poll.counts[option]}</small>}
            </button>
          )
        })}
      </div>
      {pending && <p className="hint">Your vote will sync when you reconnect.</p>}
      {!detail && <TextLink to={'/polls/' + poll.id}>View poll</TextLink>}
    </article>
  )
}
export function PollPage() {
  const id = useParams().pollId ?? '',
    query = useQuery({ queryKey: keys.poll(id), queryFn: () => api.poll(id) })
  return (
    <>
      <Heading title="Meal poll" sub="Choose your preference before voting closes." />
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {query.data && <PollCard poll={query.data} detail />}
    </>
  )
}
