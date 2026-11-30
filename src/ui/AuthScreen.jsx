import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { BrandMark } from './Shell';

function friendly(err) {
  const m = String(err?.message || err || '');
  if (/invalid login credentials/i.test(m)) return 'That email and password don’t match. Try again, or create an account.';
  if (/email not confirmed/i.test(m)) return 'Open the link we emailed you first, then sign in here.';
  if (/password should be at least|weak password/i.test(m)) return 'Use a longer password: at least 6 characters.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute, then try again.';
  if (/fetch|network|failed to/i.test(m)) return 'Can’t reach the internet. Check the connection and try again.';
  return m || 'Something went wrong. Please try again.';
}

/** Teacher sign in / sign up. Guests can skip it and keep everything in this browser. */
export default function AuthScreen({ onGuest }) {
  const [mode, setMode] = useState('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const signingUp = mode === 'up';

  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setMsg(null);
    try {
      const addr = email.trim();
      if (signingUp) {
        const { data, error } = await supabase.auth.signUp({ email: addr, password, options: { emailRedirectTo: location.origin } });
        if (error) throw error;
        if (!data.session) {
          setMsg({ text: `Almost done. We sent a link to ${addr}. Open it, then sign in here.` });
          setMode('in'); setPassword('');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: addr, password });
        if (error) throw error;
      }
    } catch (err) {
      setMsg({ text: friendly(err), warn: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit} aria-labelledby="authTitle">
        <div className="auth-brand"><BrandMark lg /><b>Teacher Rosh Tools</b></div>
        <h1 id="authTitle">{signingUp ? 'Create your account' : 'Welcome back'}</h1>
        <p className="sub">
          {signingUp ? 'One account keeps your students, lessons and notes on every computer.' : 'Sign in to open your rewards, schedule, notes, lesson plans and students.'}
        </p>
        {msg && <p className={'auth-note' + (msg.warn ? ' warn' : '')} role="alert">{msg.text}</p>}
        <label className="fld">
          <span>Email</span>
          <input className="input" type="email" name="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        <label className="fld">
          <span>Password</span>
          <input
            className="input" type="password" name="password" required minLength={6}
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            value={password} onChange={e => setPassword(e.target.value)}
          />
          {signingUp && <small>At least 6 characters.</small>}
        </label>
        <button className="button primary lg block" type="submit" disabled={busy}>
          {busy ? 'One moment…' : signingUp ? 'Create account' : 'Sign in'}
        </button>
        <button className="auth-switch" type="button" onClick={() => { setMode(signingUp ? 'in' : 'up'); setMsg(null); }}>
          {signingUp ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </button>
        <div className="auth-or" aria-hidden="true">or</div>
        <button className="button block" type="button" onClick={onGuest}>Use without an account</button>
        <p className="auth-small">Everything stays in this browser only.</p>
      </form>
    </div>
  );
}
