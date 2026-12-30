import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, CheckCheck, CheckCircle2, Info, Trophy } from 'lucide-react';
import { useApp } from '../../data/AppStore';
import type { AppNotification, NotificationType } from '../../types/models';

const ICONS: Record<NotificationType, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  achievement: Trophy,
  reminder: AlertTriangle,
};

export function NotificationBell() {
  const { data, markNotificationRead, markAllNotificationsRead, clearNotifications } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const unread = data.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const toggle = () => setOpen((v) => !v);

  return (
    <div className="bell" ref={ref}>
      <button
        type="button"
        className="icon-btn icon-btn--ghost icon-btn--md bell-btn"
        onClick={toggle}
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
      >
        <Bell size={18} />
        {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="bell-dropdown" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <span className="bell-title">Notifications</span>
            <div className="bell-head-actions">
              {unread > 0 && (
                <button type="button" className="link-btn" onClick={() => markAllNotificationsRead()}>
                  Mark read
                </button>
              )}
              <button
                type="button"
                className="link-btn link-btn--danger"
                onClick={() => {
                  clearNotifications();
                  setOpen(false);
                }}
              >
                Clear all
              </button>
            </div>
          </div>
          <div className="bell-list">
            {data.notifications.length === 0 && (
              <p className="bell-empty">You're all caught up.</p>
            )}
            {data.notifications.slice(0, 20).map((n: AppNotification) => {
              const Ico = ICONS[n.type] ?? Info;
              return (
                <button
                  key={n.id}
                  type="button"
                  className={`bell-item${n.read ? '' : ' bell-item--unread'}`}
                  onClick={() => markNotificationRead(n.id)}
                >
                  <span className={`bell-item-icon bell-item-icon--${n.type}`}>
                    <Ico size={15} />
                  </span>
                  <span className="bell-item-content">
                    <span className="bell-item-title">{n.title}</span>
                    {n.body && <span className="bell-item-body">{n.body}</span>}
                  </span>
                  {!n.read && <span className="bell-item-dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="bell-view-all"
            onClick={() => {
              setOpen(false);
              navigate('/notifications');
            }}
          >
            <CheckCheck size={13} /> View all notifications
          </button>
        </div>
      )}
    </div>
  );
}
