import { useEffect, useRef } from 'react';
import { Zap } from 'lucide-react';
import { levelFromXp, levelTitle } from '../../utils/xp';
import { NeonButton } from './NeonButton';

interface LevelUpModalProps {
  level: number;
  xp: number;
  onClose: () => void;
}

/**
 * Fullscreen level-up celebration — premium but restrained: a soft radial
 * glow, drifting particles, the new level and title, and XP progress.
 */
export function LevelUpModal({ level, xp, onClose }: LevelUpModalProps) {
  const title = levelTitle(level);
  const info = levelFromXp(xp);
  const particlesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = particlesRef.current;
    if (!container) return;
    const particles = Array.from({ length: 18 }, () => {
      const el = document.createElement('span');
      el.className = 'levelup-particle';
      el.style.left = `${Math.random() * 100}%`;
      el.style.top = `${Math.random() * 100}%`;
      el.style.animationDelay = `${Math.random() * 1.6}s`;
      el.style.animationDuration = `${2 + Math.random() * 2.5}s`;
      el.style.setProperty('--px', `${Math.random() * 80 - 40}px`);
      el.style.setProperty('--py', `${-40 - Math.random() * 90}px`);
      container.appendChild(el);
      return el;
    });
    return () => particles.forEach((p) => p.remove());
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="levelup-overlay" role="dialog" aria-modal="true" aria-label={`Level ${level} unlocked`}>
      <div className="levelup-card">
        <div className="levelup-rays" />
        <div className="levelup-particles" ref={particlesRef} aria-hidden="true" />
        <span className="levelup-kicker">
          <Zap size={15} /> LEVEL UP
        </span>
        <div className="levelup-level" style={{ color: title.color, textShadow: `0 0 30px ${title.color}` }}>
          LEVEL {level}
        </div>
        <span className="levelup-title" style={{ color: title.color }}>
          {title.title}
        </span>
        <p className="levelup-note">Your discipline is compounding. Keep the chain alive.</p>
        <div className="levelup-progress">
          <span className="levelup-progress-label">
            {info.current}/{info.needed} XP to level {level + 1}
          </span>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${Math.min(100, (info.current / info.needed) * 100)}%`, background: title.color }}
            />
          </div>
        </div>
        <NeonButton onClick={onClose}>Continue</NeonButton>
      </div>
    </div>
  );
}
