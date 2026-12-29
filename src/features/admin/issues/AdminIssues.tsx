import { issueRows } from '../../history/adminHistory'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, keys } from '../../../shared/api/client'
import { categories, issueStatuses, type Issue } from '../../../shared/api/schema'
import { Badge, Empty, Heading, Modal, QueryState } from '../../../shared/components/ui'
import { dateLabel, dateTimeLabel, label } from '../../../shared/lib/dates'
import { useNotice } from '../../../shared/lib/ui'
export function AdminIssues() {
  const [includeSamples, setIncludeSamples] = useState(true)
  const [status, setStatus] = useState('all'),
    [category, setCategory] = useState('all'),
    [photo, setPhoto] = useState<Issue | null>(null)
  const client = useQueryClient(),
    show = useNotice((s) => s.show)
  const query = useQuery({ queryKey: keys.adminIssues, queryFn: api.adminIssues })
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Issue['status'] }) =>
      api.issueStatus(id, status),
    onSuccess: () => {
      show('Issue status updated.')
      void client.invalidateQueries({ queryKey: ['admin'] })
      void client.invalidateQueries({ queryKey: ['meal'] })
    },
    onError: (error) => show(error.message),
  })
  const rows =
    query.data &&
    issueRows(query.data, includeSamples).filter(
      (i) =>
        (status === 'all' || i.status === status) &&
        (category === 'all' || i.category === category),
    )
  return (
    <>
      <Heading
        title="Reported issues"
        sub="Review anonymous student reports and update their status."
      />
      <div className="toolbar">
        <label className="filter-control">
          <span className="sr-only">Issue source</span>
          <select
            value={includeSamples ? 'all' : 'live'}
            onChange={(e) => setIncludeSamples(e.target.value === 'all')}
          >
            <option value="all">Live + sample data</option>
            <option value="live">Live only</option>
          </select>
        </label>
        <label className="filter-control">
          <span className="sr-only">Filter by status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {issueStatuses.map((s) => (
              <option value={s} key={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-control">
          <span className="sr-only">Filter by category</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option value={c} key={c}>
                {label(c)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {rows &&
        (rows.length ? (
          <div className="card table-card">
            <table>
              <thead>
                <tr>
                  <th>Report</th>
                  <th>Category</th>
                  <th>Meal</th>
                  <th>Submitted</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.sample && (
                        <>
                          <Badge>Sample data</Badge>{' '}
                        </>
                      )}
                      <strong>{i.text}</strong>
                      {i.photoUrl && (
                        <button className="button plain" onClick={() => setPhoto(i)}>
                          View photo
                        </button>
                      )}
                    </td>
                    <td>
                      <Badge>{label(i.category)}</Badge>
                    </td>
                    <td>
                      {i.meal
                        ? label(i.meal.slot) + ' · ' + dateLabel(i.meal.date, 'd MMM yyyy')
                        : '—'}
                    </td>
                    <td>{dateTimeLabel(i.createdAt)}</td>
                    <td>
                      {i.sample ? (
                        <Badge>{label(i.status)}</Badge>
                      ) : (
                        <select
                          aria-label={'Status for ' + i.text}
                          disabled={update.isPending}
                          value={i.status}
                          onChange={(e) =>
                            update.mutate({ id: i.id, status: e.target.value as Issue['status'] })
                          }
                        >
                          {issueStatuses.map((s) => (
                            <option key={s} value={s}>
                              {label(s)}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No issues match these filters" />
        ))}
      {photo && (
        <Modal
          open
          title="Issue photo"
          description={photo.text}
          onChange={(open) => {
            if (!open) setPhoto(null)
          }}
        >
          <img className="issue-photo" src={photo.photoUrl} alt="Photo attached to this issue" />
        </Modal>
      )}
    </>
  )
}
