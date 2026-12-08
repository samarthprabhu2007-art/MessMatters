import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronUp, Plus } from 'lucide-react'
import type { z } from 'zod'
import { api, keys } from '../../shared/api/client'
import { suggestionInput } from '../../shared/api/schema'
import { Badge, Empty, Field, Heading, Modal, QueryState, Submit } from '../../shared/components/ui'
import { label } from '../../shared/lib/dates'
import { useNotice } from '../../shared/lib/ui'
type SuggestionsData = Awaited<ReturnType<typeof api.suggestions>>
export function Suggestions() {
  const client = useQueryClient(),
    show = useNotice((s) => s.show),
    [open, setOpen] = useState(false)
  const query = useQuery({ queryKey: keys.suggestions, queryFn: api.suggestions })
  const form = useForm<z.infer<typeof suggestionInput>>({
    resolver: zodResolver(suggestionInput),
    defaultValues: { text: '' },
  })
  const post = useMutation({
    mutationFn: api.suggest,
    onSuccess: () => {
      form.reset()
      setOpen(false)
      show('Suggestion submitted.')
      void client.invalidateQueries({ queryKey: keys.suggestions })
    },
  })
  const vote = useMutation({
    mutationFn: api.voteSuggestion,
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: keys.suggestions })
      const old = client.getQueryData<SuggestionsData>(keys.suggestions)
      client.setQueryData<SuggestionsData>(keys.suggestions, (list) =>
        list?.map((s) =>
          s.id === id ? { ...s, voted: !s.voted, votes: s.votes + (s.voted ? -1 : 1) } : s,
        ),
      )
      return old
    },
    onError: (error, _id, old) => {
      if (old) client.setQueryData(keys.suggestions, old)
      show(error.message)
    },
    onSettled: () => void client.invalidateQueries({ queryKey: keys.suggestions }),
  })
  return (
    <>
      <Heading
        title="Suggestions"
        sub="Suggest a dish or vote for one you’d like to see on the menu."
        action={
          <button className="button primary" onClick={() => setOpen(true)}>
            <Plus size={18} /> Suggest a dish
          </button>
        }
      />
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {query.data &&
        (query.data.length ? (
          <div className="stack">
            {query.data.map((s) => (
              <article className="card suggestion" key={s.id}>
                <button
                  className={'vote-count ' + (s.voted ? 'selected' : '')}
                  aria-label={(s.voted ? 'Remove vote for ' : 'Upvote ') + s.text}
                  aria-pressed={s.voted}
                  disabled={vote.isPending}
                  onClick={() => vote.mutate(s.id)}
                >
                  <ChevronUp size={19} />
                  <strong>{s.votes}</strong>
                </button>
                <h3>{s.text}</h3>
                <Badge
                  tone={
                    s.status === 'added'
                      ? 'positive'
                      : s.status === 'considered'
                        ? 'warning'
                        : 'neutral'
                  }
                >
                  {label(s.status)}
                </Badge>
              </article>
            ))}
          </div>
        ) : (
          <Empty title="No suggestions yet" detail="Suggest the first dish." />
        ))}
      <Modal
        open={open}
        onChange={setOpen}
        title="Suggest a dish"
        description="Tell the mess team what you’d like to see on the menu."
      >
        <form className="form" onSubmit={form.handleSubmit((values) => post.mutate(values))}>
          <Field label="Your suggestion" error={form.formState.errors.text?.message}>
            <textarea
              rows={3}
              placeholder="e.g. Pani puri for Saturday snacks"
              {...form.register('text')}
            />
          </Field>
          <Submit busy={post.isPending} error={post.error}>
            Submit suggestion
          </Submit>
        </form>
      </Modal>
    </>
  )
}
