import { NavLink } from 'react-router-dom';
import { Plus, Settings, User } from 'lucide-react';
import { MAIN_NAV } from './nav';

interface SidebarProps {
  onQuickAdd: () => void;
}

export function Sidebar({ onQuickAdd }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true" />
        <span className="brand-name">
          ARISE <em>X</em>
        </span>
        <span className="brand-tagline">BUILD DISCIPLINE. BECOME UNSTOPPABLE.</span>
      </div>

      <button type="button" className="btn btn--primary btn--full sidebar-new" onClick={onQuickAdd}>
        <Plus size={16} /> New
      </button>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {MAIN_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
          >
            <item.icon size={18} strokeWidth={1.9} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-foot">
        <NavLink
          to="/settings"
          className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
        >
          <Settings size={18} strokeWidth={1.9} />
          <span>Settings</span>
        </NavLink>
        <NavLink
          to="/profile"
          className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
        >
          <User size={18} strokeWidth={1.9} />
          <span>Profile</span>
        </NavLink>
      </div>
    </aside>
  );
}
