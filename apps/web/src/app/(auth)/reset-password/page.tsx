'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { FoxLogo } from '@/components/fox-logo';
import { apiClient, ApiError } from '@/lib/api-client';

const FIELD =
  'w-full rounded-md border border-auth-line bg-auth-bg2 px-3 py-2.5 text-auth-text outline-none placeholder:text-auth-text3 focus:border-auth-accent focus:ring-3 focus:ring-auth-accent-soft';

const BUTTON = 'block w-full rounded-md bg-auth-accent py-3 text-center text-[15px] font-medium text-white hover:bg-auth-accent2';

function ResetPasswordForm() {
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<'checking' | 'ready' | 'invalid' | 'done'>(token ? 'checking' : 'invalid');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    apiClient
      .get<{ valid: boolean }>(`/auth/reset-password/check?token=${encodeURIComponent(token)}`)
      .then((r) => setState(r.valid ? 'ready' : 'invalid'))
      .catch(() => setState('ready')); // the submit gives the real answer
  }, [token]);

  const mismatch = confirm.length > 0 && confirm !== password;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== confirm) return;
    setError(null);
    setLoading(true);
    try {
      await apiClient.post('/auth/reset-password', { token, password });
      setState('done');
    } catch (e) {
      const reason = e instanceof ApiError ? (e.details as { reason?: string } | undefined)?.reason : undefined;
      if (reason === 'RESET_LINK_INVALID') setState('invalid');
      else setError(e instanceof ApiError ? e.message : 'Could not reset your password');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-auth-bg px-6 py-10 text-auth-text">
      <div className="w-full max-w-[440px]">
        <Link href="/" className="mb-8 flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">
          <FoxLogo className="h-7 w-7" />
          FoxIndex
        </Link>

        {state === 'checking' && <p className="text-auth-text2">Checking your link…</p>}

        {state === 'invalid' && (
          <>
            <h1 className="mb-1.5 text-[26px] font-semibold tracking-tight">This link has expired</h1>
            <p className="mb-6.5 text-auth-text2">Reset links work once and only for 60 minutes. Request a new one and use the most recent email we send.</p>
            <Link href="/forgot-password" className={BUTTON}>
              Send a new link
            </Link>
          </>
        )}

        {state === 'done' && (
          <>
            <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-auth-ok-soft text-lg text-auth-ok" aria-hidden="true">
              ✓
            </div>
            <h1 className="mb-1.5 text-[26px] font-semibold tracking-tight">Password updated</h1>
            <p className="mb-6.5 text-auth-text2">For your security we signed you out on every device. Log in with your new password.</p>
            <Link href="/login" className={BUTTON}>
              Go to log in
            </Link>
          </>
        )}

        {state === 'ready' && (
          <>
            <h1 className="mb-1.5 text-[26px] font-semibold tracking-tight">Set a new password</h1>
            <p className="mb-6.5 text-auth-text2">Use at least 8 characters. You&apos;ll be signed out on every other device.</p>
            {error && (
              <div role="alert" className="mb-4.5 rounded-md border border-auth-bad/30 bg-auth-bad-soft px-3 py-2.5 text-[13.5px] text-auth-bad">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="flex flex-col">
              <div className="mb-4">
                <label htmlFor="password" className="mb-1.5 block text-[13px] text-auth-text2">
                  New password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={show ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoFocus
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${FIELD} pr-16`}
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[13px] text-auth-text3 hover:text-auth-text"
                  >
                    {show ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
              <div className="mb-5">
                <label htmlFor="confirm" className="mb-1.5 block text-[13px] text-auth-text2">
                  Confirm new password
                </label>
                <input
                  id="confirm"
                  type={show ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  aria-invalid={mismatch}
                  className={FIELD}
                />
                {mismatch && <p className="mt-1.5 text-[13px] text-auth-bad">Passwords don&apos;t match</p>}
              </div>
              <button
                type="submit"
                disabled={loading || password.length < 8 || password !== confirm}
                className="w-full rounded-md bg-auth-accent py-3 text-[15px] font-medium text-white transition-colors hover:bg-auth-accent2 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {loading ? 'Saving…' : 'Save new password'}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
