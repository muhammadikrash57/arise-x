import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ExternalLink,
  Info,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useApp } from '../data/AppStore';
import { useToast } from '../components/ui/Toast';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard } from '../components/ui/GlassCard';
import { NeonButton } from '../components/ui/NeonButton';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { timeAgo } from '../utils/dates';
import type { AppNotification, NotificationRelatedType, NotificationType } from '../types/models';

const ICONS: Record<NotificationType, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  achievement: Trophy,
  reminder: AlertTriangle,
};

const RELATED_LABEL: Record<NotificationRelatedType, string> = {
  task: 'Task',
  habit: 'Habit',
  goal: 'Goal',
  achievement: 'Achievement',
  focus: 'Focus',
};

const RELATED_ROUTE: Record<NotificationRelatedType, string> = {
  task: '/tasks',
  habit: '/habits',
  goal: '/goals',
  achievement: '/achievements',
  focus: '/focus',
};

type Tab = 'all' | 'unread' | 'read';

export function Notifications() {
  const { data, markNotificationRead, markAllNotificationsRead, deleteNotification, clearNotifications } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const { unread, read } = useMemo(() => {
    const unread = data.notifications.filter((n) => !n.read);
    const read = data.notifications.filter((n) => n.read);
    return { unread, read };
  }, [data.notifications]);

  const visible: AppNotification[] =
    tab === 'unread' ? unread : tab === 'read' ? read : data.notifications;

  const handleRelated = (n: AppNotification) => {
    if (!n.relatedType) return;
    if (!n.read) markNotificationRead(n.id);
    navigate(RELATED_ROUTE[n.relatedType]);
  };

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle="Reminders and updates from your system."
        actions={
          <div className="segmented" role="tablist" aria-label="Notification filters">
            {(
              [
                ['all', `All (${data.notifications.length})`],
                ['unread', `Unread (${unread.length})`],
                ['read', `Read (${read.length})`],
              ] as [Tab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`segment${tab === key ? ' segment--active' : ''}`}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      {data.notifications.length > 0 && (
        <div className="notif-toolbar">
          <NeonButton
            variant="ghost"
            size="sm"
            disabled={unread.length === 0}
            onClick={() => {
              markAllNotificationsRead();
              toast.info('All notifications marked as read');
            }}
          >
            <CheckCheck size={15} /> Mark all as read
          </NeonButton>
          <NeonButton variant="ghost" size="sm" className="notif-clear" onClick={() => setConfirmClear(true)}>
            <Trash2 size={15} /> Clear all
          </NeonButton>
        </div>
      )}

      <GlassCard className="notif-card">
        {visible.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={
              tab === 'unread'
                ? 'Nothing unread'
                : tab === 'read'
                  ? 'No read notifications yet'
                  : 'You are all caught up'
            }
            description={
              data.notifications.length === 0
                ? 'Reminders for tasks, habits and goals will appear here.'
                : 'Switch tabs to see the rest of your notifications.'
            }
          />
        ) : (
          <ul className="notif-list" aria-label="Notifications">
            {visible.map((n) => {
              const Ico = ICONS[n.type] ?? Info;
              return (
                <li key={n.id} className={`notif-item${n.read ? '' : ' notif-item--unread'}`}>
                  <span className={`notif-item-icon notif-item-icon--${n.type}`} aria-hidden="true">
                    <Ico size={17} />
                  </span>
                  <div className="notif-item-main">
                    <div className="notif-item-head">
                      <span className="notif-item-title">{n.title}</span>
                      <time className="notif-item-time" dateTime={n.createdAt}>
                        {timeAgo(n.createdAt)}
                      </time>
                    </div>
                    {n.body && <p className="notif-item-body">{n.body}</p>}
                    {n.relatedType && (
                      <button
                        type="button"
                        className="notif-item-link"
                        onClick={() => handleRelated(n)}
                      >
                        {RELATED_LABEL[n.relatedType]} <ExternalLink size={11} />
                      </button>
                    )}
                  </div>
                  <div className="notif-item-actions">
                    {!n.read && (
                      <button
                        type="button"
                        className="icon-btn icon-btn--ghost icon-btn--sm"
                        aria-label="Mark as read"
                        title="Mark as read"
                        onClick={() => {
                          markNotificationRead(n.id);
                        }}
                      >
                        <Check size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn icon-btn--ghost icon-btn--sm notif-delete"
                      aria-label="Delete notification"
                      title="Delete notification"
                      onClick={() => {
                        deleteNotification(n.id);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>

      <ConfirmDialog
        open={confirmClear}
        title="Clear all notifications"
        message={`This permanently deletes all ${data.notifications.length} notifications. This cannot be undone.`}
        confirmLabel="Clear all"
        onConfirm={() => {
          clearNotifications();
          setConfirmClear(false);
          toast.success('Notifications cleared');
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </>
  );
}
