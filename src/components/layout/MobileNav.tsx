import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Grid3X3, Plus } from 'lucide-react';
import { BOTTOM_NAV, MORE_NAV } from './nav';
import { Modal } from '../ui/Modal';
import { NeonButton } from '../ui/NeonButton';

interface MobileNavProps {
  onQuickAdd: () => void;
}

export function MobileNav({ onQuickAdd }: MobileNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <>
      <nav className="mobile-nav" aria-label="Bottom navigation">
        {BOTTOM_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `mobile-nav-item${isActive ? ' mobile-nav-item--active' : ''}`}
          >
            <item.icon size={20} strokeWidth={1.9} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        <button type="button" className="mobile-fab" onClick={onQuickAdd} aria-label="Quick add">
          <Plus size={24} strokeWidth={2.2} />
        </button>
        <button
          type="button"
          className={`mobile-nav-item mobile-nav-more${moreOpen ? ' mobile-nav-item--active' : ''}`}
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
        >
          <Grid3X3 size={20} strokeWidth={1.9} />
          <span>More</span>
        </button>
      </nav>

      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More"
        size="sm"
      >
        <div className="more-grid">
          {MORE_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `more-item${isActive ? ' more-item--active' : ''}`}
              onClick={() => setMoreOpen(false)}
            >
              <item.icon size={20} strokeWidth={1.9} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
        <div className="more-footer">
          <NeonButton variant="ghost" fullWidth onClick={() => setMoreOpen(false)}>
            Close
          </NeonButton>
        </div>
      </Modal>
    </>
  );
}
