import { Bell, CalendarDays, Megaphone, Pin, Sparkles } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api, keys } from '../../shared/api/client'
import type { Announcement } from '../../shared/api/schema'
import { Badge, Empty, Heading, Modal, QueryState, TextLink } from '../../shared/components/ui'
import { dateTimeLabel, label } from '../../shared/lib/dates'
import { useUI } from '../../shared/lib/ui'
export const useAnnouncements = () =>
  useQuery({ queryKey: keys.announcements, queryFn: api.announcements, refetchInterval: 60_000 })
const iconFor = { closure: Megaphone, special_menu: Sparkles, general: Bell }
export function AnnouncementCard({
  announcement,
  compact = false,
}: {
  announcement: Announcement
  compact?: boolean
}) {
  const [open, setOpen] = useState(false),
    read = useUI((s) => s.read.includes(announcement.id)),
    markRead = useUI((s) => s.markRead)
  const Icon = iconFor[announcement.type]
  const title = compact ? announcement.title.trim() : announcement.title
  return (
    <article
      className={'card announcement-card ' + (compact ? 'compact ' : '') + announcement.type}
    >
      <div className="announcement-top">
        <span className={'tile ' + (announcement.type === 'closure' ? 'rose' : 'peach')}>
          <Icon size={20} />
        </span>
        <div className="badges">
          {announcement.pinned && (
            <Badge>
              <Pin size={12} /> Pinned
            </Badge>
          )}
          {!compact && (
            <Badge tone={announcement.type === 'closure' ? 'negative' : 'warning'}>
              {label(announcement.type)}
            </Badge>
          )}
          {!read && !compact && <Badge tone="positive">Unread</Badge>}
        </div>
      </div>
      <h3>{title}</h3>
      <p>{announcement.body}</p>
      {compact ? (
        <TextLink to="/announcements">All announcements</TextLink>
      ) : (
        <div className="between">
          <span className="muted inline">
            <CalendarDays size={15} /> {dateTimeLabel(announcement.startsAt)}
          </span>
          <button
            className="button plain"
            onClick={() => {
              markRead(announcement.id)
              setOpen(true)
            }}
          >
            Read announcement
          </button>
        </div>
      )}
      <Modal
        title={announcement.title}
        description={label(announcement.type) + ' · ' + dateTimeLabel(announcement.startsAt)}
        open={open}
        onChange={setOpen}
      >
        <p className="notice-body">{announcement.body}</p>
      </Modal>
    </article>
  )
}
export function Announcements() {
  const query = useAnnouncements()
  return (
    <>
      <Heading
        title="Announcements"
        sub="Closures, special menus and updates from the mess team."
      />
      <QueryState loading={query.isPending} error={query.error} retry={query.refetch} />
      {query.data &&
        (!query.data.length ? (
          <Empty title="No active announcements" />
        ) : (
          <div className="stack">
            {query.data.map((a) => (
              <AnnouncementCard key={a.id} announcement={a} />
            ))}
          </div>
        ))}
    </>
  )
}
