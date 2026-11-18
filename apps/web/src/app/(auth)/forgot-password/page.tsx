'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FoxLogo } from '@/components/fox-logo';
import { apiClient, ApiError } from '@/lib/api-client';

const FIELD =
  'w-full rounded-md border border-auth-line bg-auth-bg2 px-3 py-2.5 text-auth-text outline-none placeholder:text-auth-text3 focus:border-auth-accent focus:ring-3 focus:ring-auth-accent-soft';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function send(address: string) {
    setError(null);
    setLoading(true);
    try {
      const r = await apiClient.post<{ cooldownSeconds: number }>('/auth/forgot-password', { email: address });
      setSentTo(address);
      setCooldown(r.cooldownSeconds);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not send the reset link. Please try again.');
      const m = e instanceof ApiError ? /(\d+) seconds/.exec(e.message) : null;
      if (m) setCooldown(Number(m[1]));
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

        {sentTo ? (
          <>
            <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-auth-ok-soft text-lg text-auth-ok" aria-hidden="true">
              ✉
            </div>
            <h1 className="mb-1.5 text-[26px] font-semibold tracking-tight">Check your email</h1>
            <p className="mb-5 text-auth-text2">
              If <b className="font-medium text-auth-text">{sentTo}</b> has a FoxIndex account, we&apos;ve sent it a link to set a new password. The link works once and
              expires in 60 minutes.
            </p>
            {error && (
              <div role="alert" className="mb-4.5 rounded-md border border-auth-bad/30 bg-auth-bad-soft px-3 py-2.5 text-[13.5px] text-auth-bad">
                {error}
              </div>
            )}
            <Link href="/login" className="block w-full rounded-md bg-auth-accent py-3 text-center text-[15px] font-medium text-white hover:bg-auth-accent2">
              Back to log in
            </Link>
            <p className="mt-5 text-center text-sm text-auth-text2">
              Didn&apos;t get it? Check spam, or{' '}
              <button
                type="button"
                onClick={() => void send(sentTo)}
                disabled={loading || cooldown > 0}
                className="text-auth-accent disabled:cursor-not-allowed disabled:text-auth-text3"
              >
                {loading ? 'sending…' : cooldown > 0 ? `send again in ${cooldown}s` : 'send again'}
              </button>
              .
            </p>
          </>
        ) : (
          <>
            <h1 className="mb-1.5 text-[26px] font-semibold tracking-tight">Forgot your password?</h1>
            <p className="mb-6.5 text-auth-text2">Enter the email you log in with and we&apos;ll send you a link to set a new password.</p>
            {error && (
              <div role="alert" className="mb-4.5 rounded-md border border-auth-bad/30 bg-auth-bad-soft px-3 py-2.5 text-[13.5px] text-auth-bad">
                {error}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(email.trim().toLowerCase());
              }}
              className="flex flex-col"
            >
              <div className="mb-5">
                <label htmlFor="email" className="mb-1.5 block text-[13px] text-auth-text2">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={FIELD}
                />
              </div>
              <button
                type="submit"
                disabled={loading || cooldown > 0 || !email.trim()}
                className="w-full rounded-md bg-auth-accent py-3 text-[15px] font-medium text-white transition-colors hover:bg-auth-accent2 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {loading ? 'Sending…' : cooldown > 0 ? `Try again in ${cooldown}s` : 'Send reset link'}
              </button>
            </form>
            <p className="mt-5 text-center text-sm text-auth-text2">
              Remembered it?{' '}
              <Link href="/login" className="text-auth-accent">
                Back to log in
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
