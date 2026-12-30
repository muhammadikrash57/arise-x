import { useState } from 'react';
import type { FormEvent } from 'react';
import { Modal } from '../ui/Modal';
import { NeonButton } from '../ui/NeonButton';
import { Field, Input } from '../ui/Form';
import { Cloud, Sparkles } from 'lucide-react';
import { useApp } from '../../data/AppStore';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { login, register } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [syncLocal, setSyncLocal] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password, syncLocal);
      }
      onClose();
      setPassword('');
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'login' ? 'Connect to Cloud Account' : 'Create Operative Account'}
      size="sm"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Mode Selector */}
        <div className="segmented" style={{ width: '100%' }}>
          <button
            type="button"
            className={`segment ${mode === 'login' ? 'segment--active' : ''}`}
            onClick={() => { setMode('login'); setError(null); }}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            Log In
          </button>
          <button
            type="button"
            className={`segment ${mode === 'register' ? 'segment--active' : ''}`}
            onClick={() => { setMode('register'); setError(null); }}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            Sign Up
          </button>
        </div>

        <p style={{ fontSize: '13px', color: 'var(--text-dim)', lineHeight: 1.5, margin: 0 }}>
          {mode === 'login'
            ? 'Sign in to sync your tasks, habits, and discipline score across all your devices.'
            : 'Create an account to keep your habits and mission progress backed up and synced.'}
        </p>

        {error && (
          <div style={{
            padding: '10px 14px',
            borderRadius: '8px',
            background: 'rgba(255, 0, 17, 0.12)',
            border: '1px solid var(--accent)',
            color: '#FF6B6B',
            fontSize: '13px',
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {mode === 'register' && (
            <Field label="Operative Name">
              <div style={{ position: 'relative' }}>
                <Input
                  required
                  placeholder="e.g. Commander Marcus"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </Field>
          )}

          <Field label="Email Address">
            <Input
              type="email"
              required
              placeholder="name@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>

          <Field label="Password">
            <Input
              type="password"
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>

          {mode === 'register' && (
            <label style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '12px',
              color: 'var(--text-dim)',
              cursor: 'pointer',
              marginTop: '4px',
            }}>
              <input
                type="checkbox"
                checked={syncLocal}
                onChange={(e) => setSyncLocal(e.target.checked)}
                style={{ accentColor: 'var(--accent)' }}
              />
              <span>Keep and upload my current local tasks & habits</span>
            </label>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
            <button type="button" className="btn btn--subtle" onClick={onClose}>
              Cancel
            </button>
            <NeonButton type="submit" disabled={busy}>
              {busy ? (
                'Connecting…'
              ) : mode === 'login' ? (
                <>
                  <Cloud size={15} /> Log In & Sync
                </>
              ) : (
                <>
                  <Sparkles size={15} /> Create Account
                </>
              )}
            </NeonButton>
          </div>
        </form>
      </div>
    </Modal>
  );
}
