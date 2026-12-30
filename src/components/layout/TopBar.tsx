import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Cloud, CloudOff, RefreshCw, LogOut, Download } from 'lucide-react';
import { NotificationBell } from './NotificationBell';
import { titleForPath } from './nav';
import { useApp } from '../../data/AppStore';
import { AuthModal } from '../auth/AuthModal';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { useToast } from '../ui/Toast';

export function TopBar() {
  const location = useLocation();
  const { data, authUser, syncStatus, syncNow, logout } = useApp();
  const { canInstall, install } = usePwaInstall();
  const toast = useToast();
  const [authOpen, setAuthOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const initials = data.user.name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [menuOpen]);

  return (
    <>
      <header className="topbar">
        <span className="topbar-title">{titleForPath(location.pathname)}</span>
        <div className="topbar-actions">
          {canInstall && (
            <button
              type="button"
              className="topbar-cloud-btn"
              onClick={async () => {
                const res = await install();
                if (res === 'ios') {
                  toast.info('Install Arise X', 'Tap Share → "Add to Home Screen"');
                }
              }}
              title="Install Arise X as an app"
            >
              <Download size={14} style={{ color: 'var(--cyan)' }} />
              <span className="topbar-cloud-label">Install App</span>
            </button>
          )}
          {/* Cloud Sync Status / Trigger */}
          {authUser ? (
            <div className="topbar-sync-menu-wrapper" ref={menuRef}>
              <button
                type="button"
                className={`topbar-cloud-btn topbar-cloud-btn--active`}
                onClick={() => setMenuOpen(!menuOpen)}
                title={`Connected as ${authUser.name} (${authUser.email})`}
              >
                {syncStatus === 'syncing' ? (
                  <RefreshCw size={14} className="spin" style={{ color: 'var(--cyan)' }} />
                ) : syncStatus === 'offline' ? (
                  <CloudOff size={14} style={{ color: 'var(--warning)' }} />
                ) : (
                  <Cloud size={14} style={{ color: 'var(--cyan)' }} />
                )}
                <span className="topbar-cloud-label">
                  {syncStatus === 'syncing' ? 'Syncing…' : authUser.name}
                </span>
              </button>

              {menuOpen && (
                <div className="topbar-sync-dropdown">
                  <div className="topbar-sync-dropdown-user">
                    <strong>{authUser.name}</strong>
                    <span>{authUser.email}</span>
                  </div>
                  <div className="topbar-sync-dropdown-status">
                    Cloud Sync:{' '}
                    <span
                      style={{
                        color:
                          syncStatus === 'synced'
                            ? 'var(--success)'
                            : syncStatus === 'syncing'
                            ? 'var(--cyan)'
                            : 'var(--warning)',
                        fontWeight: 600,
                      }}
                    >
                      {syncStatus === 'synced' ? '🟢 Synced' : syncStatus === 'syncing' ? '🔄 Syncing' : '⚠️ Offline'}
                    </span>
                  </div>
                  <div className="topbar-sync-dropdown-actions">
                    <button
                      type="button"
                      className="btn btn--subtle btn--sm"
                      style={{ flex: 1, padding: '6px 8px', fontSize: '11.5px' }}
                      onClick={() => {
                        syncNow();
                        setMenuOpen(false);
                      }}
                    >
                      <RefreshCw size={12} /> Sync
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger btn--sm"
                      style={{ flex: 1, padding: '6px 8px', fontSize: '11.5px' }}
                      onClick={() => {
                        logout();
                        setMenuOpen(false);
                      }}
                    >
                      <LogOut size={12} /> Exit
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="topbar-cloud-btn"
              onClick={() => setAuthOpen(true)}
              title="Connect to cloud for cross-device sync"
            >
              <Cloud size={14} />
              <span className="topbar-cloud-label">Cloud Sync</span>
            </button>
          )}

          <NotificationBell />
          <Link
            to="/profile"
            className="topbar-avatar"
            aria-label="Open profile"
            style={{ background: `linear-gradient(135deg, ${data.user.avatarColor}, var(--violet))` }}
          >
            {initials}
          </Link>
        </div>
      </header>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}
