import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Field, Modal, Submit } from '../../shared/components/ui'
import { api, keys } from '../../shared/api/client'
import { onlineOrQueue } from '../../shared/api/offline'
import { categories, deviationInput, issueInput, type Meal } from '../../shared/api/schema'
import { label } from '../../shared/lib/dates'
import { useNotice } from '../../shared/lib/ui'
import { useSession } from '../auth/session'
type Props = { meal: Meal; onClose: () => void }
function useFeedback(meal: Meal, onClose: () => void) {
  const client = useQueryClient(),
    show = useNotice((s) => s.show)
  return (message: string, queued = false) => {
    show(message)
    if (!queued) {
      void client.invalidateQueries({ queryKey: ['meals'] })
      void client.invalidateQueries({ queryKey: keys.meal(meal.id) })
      void client.invalidateQueries({ queryKey: ['admin'] })
    }
    onClose()
  }
}
function DeviationForm({ meal, onClose }: Props) {
  const user = useSession().data,
    feedback = useFeedback(meal, onClose)
  const form = useForm<z.infer<typeof deviationInput>>({
    resolver: zodResolver(deviationInput),
    defaultValues: { plannedItemId: '', servedText: '' },
  })
  const mutation = useMutation({
    mutationFn: (body: z.infer<typeof deviationInput>) =>
      onlineOrQueue(user!.id, { kind: 'deviation', mealId: meal.id, body }),
    onSuccess: (queued) =>
      feedback(
        queued ? 'Menu change saved offline. It will sync on reconnect.' : 'Menu change reported.',
        queued,
      ),
  })
  const errors = form.formState.errors
  return (
    <form className="form" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      <Field label="Planned item" error={errors.plannedItemId?.message}>
        <select {...form.register('plannedItemId')}>
          <option value="">Choose an item</option>
          {meal.items.map((i) => (
            <option value={i.id} key={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="What was served instead?" error={errors.servedText?.message}>
        <input placeholder="e.g. Gobi curry" {...form.register('servedText')} />
      </Field>
      <Submit busy={mutation.isPending} error={mutation.error}>
        Report menu change
      </Submit>
    </form>
  )
}
function IssueForm({ meal, onClose }: Props) {
  const feedback = useFeedback(meal, onClose),
    [processing, setProcessing] = useState(false)
  const form = useForm<z.infer<typeof issueInput>>({
    resolver: zodResolver(issueInput),
    defaultValues: { category: 'hygiene', text: '' },
  })
  const mutation = useMutation({
    mutationFn: (body: z.infer<typeof issueInput>) => api.issue(meal.id, body),
    onSuccess: () => feedback('Issue submitted.'),
  })
  const errors = form.formState.errors
  function pick(file?: File) {
    form.clearErrors('photoUrl')
    form.setValue('photoUrl', undefined)
    if (!file) return
    if (file.size > 1_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      form.setError('photoUrl', { message: 'Choose a JPG, PNG or WebP under 1 MB.' })
      return
    }
    const reader = new FileReader()
    setProcessing(true)
    reader.onload = () => {
      form.setValue('photoUrl', String(reader.result))
      setProcessing(false)
    }
    reader.onerror = () => {
      form.setError('photoUrl', { message: 'Could not read the photo.' })
      setProcessing(false)
    }
    reader.readAsDataURL(file)
  }
  return (
    <form
      className="form"
      onSubmit={form.handleSubmit((values) => {
        if (!errors.photoUrl) mutation.mutate(values)
      })}
    >
      <Field label="Category" error={errors.category?.message}>
        <select {...form.register('category')}>
          {categories.map((c) => (
            <option key={c} value={c}>
              {label(c)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="What happened?" error={errors.text?.message}>
        <textarea rows={4} placeholder="Describe the issue" {...form.register('text')} />
      </Field>
      <Field label="Photo (optional)" error={errors.photoUrl?.message}>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </Field>
      <Submit busy={mutation.isPending || processing} error={mutation.error}>
        Submit issue
      </Submit>
    </form>
  )
}
export function ReportDialog({ meal, onClose, type }: Props & { type: 'issue' | 'deviation' }) {
  return (
    <Modal
      title={type === 'issue' ? 'Report an issue' : 'Menu not followed'}
      description={
        type === 'issue'
          ? 'Your report is shared with the mess team without your name.'
          : 'Tell the mess team what changed in ' + meal.slot + '.'
      }
      open
      onChange={(open) => {
        if (!open) onClose()
      }}
    >
      {type === 'issue' ? (
        <IssueForm meal={meal} onClose={onClose} />
      ) : (
        <DeviationForm meal={meal} onClose={onClose} />
      )}
    </Modal>
  )
}
