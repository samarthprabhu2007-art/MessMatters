import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { z } from 'zod'
import { api, keys } from '../../../shared/api/client'
import { pollInput, slots } from '../../../shared/api/schema'
import {
  Badge,
  Empty,
  Field,
  Heading,
  Modal,
  QueryState,
  Submit,
} from '../../../shared/components/ui'
import {
  dateLabel,
  dateTimeLabel,
  inputIso,
  label,
  localInput,
  shift,
  today,
} from '../../../shared/lib/dates'
import { useNotice } from '../../../shared/lib/ui'
const formSchema = pollInput.omit({ closesAt: true }).extend({ closesAt: z.string().min(16) })
function NewPoll({ onClose }: { onClose: () => void }) {
  const client = useQueryClient(),
    show = useNotice((s) => s.show)
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      date: shift(today(), 2),
      slot: 'dinner',
      question: '',
      closesAt: localInput(new Date(Date.now() + 86400000).toISOString()),
    },
  })
  const post = useMutation({
    mutationFn: (v: z.infer<typeof formSchema>) =>
      api.postPoll({ ...v, closesAt: inputIso(v.closesAt) }),
    onSuccess: () => {
      show('Poll published.')
      void client.invalidateQueries({ queryKey: keys.adminPolls })
      void client.invalidateQueries({ queryKey: keys.polls })
      onClose()
    },
  })
  const { errors } = form.formState
  return (
    <form className="form" onSubmit={form.handleSubmit((v) => post.mutate(v))}>
      <Field label="Poll question" error={errors.question?.message}>
        <input {...form.register('question')} placeholder="What would you prefer for dinner?" />
      </Field>
      <div className="two-grid">
        <Field label="Meal date" error={errors.date?.message}>
          <input type="date" {...form.register('date')} />
        </Field>
        <Field label="Meal slot">
          <select {...form.register('slot')}>
            {slots.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Voting closes (IST)" error={errors.closesAt?.message}>
        <input type="datetime-local" {...form.register('closesAt')} />
      </Field>
      <Submit busy={post.isPending} error={post.error}>
        Publish poll
      </Submit>
    </form>
  )
}
export function AdminPolls() {
  const [open, setOpen] = useState(false)
  const query = useQuery({
    queryKey: keys.adminPolls,
    queryFn: api.adminPolls,
    refetchInterval: 15_000,
  })
  return (
    <>
      <Heading
        title="Polls"
        sub="Collect veg and non-veg preferences for special meals."
        action={
          <button className="button primary" onClick={() => setOpen(true)}>
            <Plus size={18} /> New poll
          </button>
        }
      />
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {query.data &&
        (query.data.length ? (
          <div className="two-grid">
            {query.data.map((p) => {
              const active = Date.parse(p.closesAt) > Date.now(),
                total = p.options.reduce((sum, o) => sum + p.counts[o], 0)
              return (
                <article className="card panel" key={p.id}>
                  <div className="between">
                    <h2>{p.question}</h2>
                    <Badge tone={active ? 'positive' : 'neutral'}>
                      {active ? 'Open' : 'Closed'}
                    </Badge>
                  </div>
                  <p>
                    {dateLabel(p.date)} · {label(p.slot)} · {dateTimeLabel(p.closesAt)}
                  </p>
                  <div className="bar-list categories">
                    {p.options.map((o) => (
                      <div key={o}>
                        <span>{label(o)}</span>
                        <progress
                          aria-label={label(o) + ' votes'}
                          value={p.counts[o]}
                          max={Math.max(total, 1)}
                        />
                        <strong>{p.counts[o]}</strong>
                      </div>
                    ))}
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <Empty title="No meal polls yet" />
        ))}
      {open && (
        <Modal
          open
          onChange={setOpen}
          title="New meal poll"
          description="Students can choose veg, non-veg or skip."
        >
          <NewPoll onClose={() => setOpen(false)} />
        </Modal>
      )}
    </>
  )
}
