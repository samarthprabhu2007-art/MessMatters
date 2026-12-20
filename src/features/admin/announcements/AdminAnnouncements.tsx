import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { z } from 'zod'
import { api, keys } from '../../../shared/api/client'
import { announcementInput, announcementTypes } from '../../../shared/api/schema'
import {
  Badge,
  Empty,
  Field,
  Heading,
  Modal,
  QueryState,
  Submit,
} from '../../../shared/components/ui'
import { dateTimeLabel, inputIso, label, localInput } from '../../../shared/lib/dates'
import { useNotice } from '../../../shared/lib/ui'
const localSchema = z
  .object({
    title: z.string().trim().min(3).max(100),
    body: z.string().trim().min(3).max(800),
    type: z.enum(announcementTypes),
    startsAt: z.string().min(16),
    endsAt: z.string().min(16),
    pinned: z.boolean(),
  })
  .refine((v) => v.endsAt > v.startsAt, {
    path: ['endsAt'],
    message: 'End time must follow start time.',
  })
function Compose({ onClose }: { onClose: () => void }) {
  const client = useQueryClient(),
    show = useNotice((s) => s.show)
  const form = useForm<z.infer<typeof localSchema>>({
    resolver: zodResolver(localSchema),
    defaultValues: {
      title: '',
      body: '',
      type: 'general',
      startsAt: localInput(new Date().toISOString()),
      endsAt: localInput(new Date(Date.now() + 86400000).toISOString()),
      pinned: false,
    },
  })
  const post = useMutation({
    mutationFn: (body: z.infer<typeof localSchema>) =>
      api.postAnnouncement(
        announcementInput.parse({
          ...body,
          startsAt: inputIso(body.startsAt),
          endsAt: inputIso(body.endsAt),
        }),
      ),
    onSuccess: () => {
      show('Announcement posted.')
      void client.invalidateQueries({ queryKey: keys.announcements })
      void client.invalidateQueries({ queryKey: keys.adminAnnouncements })
      onClose()
    },
  })
  const { errors } = form.formState
  return (
    <form className="form" onSubmit={form.handleSubmit((value) => post.mutate(value))}>
      <Field label="Title" error={errors.title?.message}>
        <input {...form.register('title')} />
      </Field>
      <Field label="Type">
        <select {...form.register('type')}>
          {announcementTypes.map((value) => (
            <option value={value} key={value}>
              {label(value)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Message" error={errors.body?.message}>
        <textarea rows={4} {...form.register('body')} />
      </Field>
      <div className="two-grid">
        <Field label="Starts (IST)" error={errors.startsAt?.message}>
          <input type="datetime-local" {...form.register('startsAt')} />
        </Field>
        <Field label="Ends (IST)" error={errors.endsAt?.message}>
          <input type="datetime-local" {...form.register('endsAt')} />
        </Field>
      </div>
      <label className="check-row">
        <input type="checkbox" {...form.register('pinned')} /> Pin announcement
      </label>
      <Submit busy={post.isPending} error={post.error}>
        Post announcement
      </Submit>
    </form>
  )
}
export function AdminAnnouncements() {
  const [open, setOpen] = useState(false)
  const query = useQuery({ queryKey: keys.adminAnnouncements, queryFn: api.adminAnnouncements })
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null)
  const client = useQueryClient()
  const show = useNotice((s) => s.show)
  const remove = useMutation({
    mutationFn: (id: string) => api.deleteAnnouncement(id),
    onSuccess: () => {
      setDeleting(null)
      show('Announcement deleted.')
      void client.invalidateQueries({ queryKey: keys.adminAnnouncements })
      void client.invalidateQueries({ queryKey: keys.announcements })
    },
  })
  const now = Date.now()
  return (
    <>
      <Heading
        title="Announcements"
        sub="Publish closures, special menus and general updates."
        action={
          <button className="button primary" onClick={() => setOpen(true)}>
            <Plus size={18} /> New announcement
          </button>
        }
      />
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {query.data &&
        (query.data.length ? (
          <div className="stack">
            {query.data.map((a) => (
              <article className="card panel" key={a.id}>
                <div className="between">
                  <h2>{a.title}</h2>
                  <Badge
                    tone={
                      Date.parse(a.endsAt) <= now
                        ? 'neutral'
                        : Date.parse(a.startsAt) > now
                          ? 'warning'
                          : 'positive'
                    }
                  >
                    {Date.parse(a.endsAt) <= now
                      ? 'Ended'
                      : Date.parse(a.startsAt) > now
                        ? 'Scheduled'
                        : 'Live'}
                  </Badge>
                  <button
                    className="icon-button delete-announcement"
                    aria-label={'Delete ' + a.title}
                    onClick={() => {
                      remove.reset()
                      setDeleting(a)
                    }}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
                <p className="notice-body">{a.body}</p>
                <p>
                  {label(a.type)}
                  {a.pinned ? ' · Pinned' : ''} · {dateTimeLabel(a.startsAt)} –{' '}
                  {dateTimeLabel(a.endsAt)}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <Empty title="No announcements yet" />
        ))}
      {deleting && (
        <Modal
          open
          title="Delete announcement?"
          description={'This permanently removes �' + deleting.title + '� for students and staff.'}
          onChange={(visible) => {
            if (!visible && !remove.isPending) setDeleting(null)
          }}
        >
          {remove.error && (
            <p role="alert" className="form-error">
              {remove.error.message}
            </p>
          )}
          <div className="toolbar">
            <button
              className="button secondary"
              disabled={remove.isPending}
              onClick={() => setDeleting(null)}
            >
              Cancel
            </button>
            <button
              className="button primary"
              disabled={remove.isPending}
              onClick={() => remove.mutate(deleting.id)}
            >
              {remove.isPending ? 'Deleting�' : 'Delete announcement'}
            </button>
          </div>
        </Modal>
      )}
      {open && (
        <Modal
          open
          onChange={setOpen}
          title="New announcement"
          description="Set when the announcement appears for students."
        >
          <Compose onClose={() => setOpen(false)} />
        </Modal>
      )}
    </>
  )
}
