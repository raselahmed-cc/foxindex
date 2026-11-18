import { beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyPassword } from '@foxindex/auth';
import { AuthService } from './auth.service';

/** In-memory stand-ins: Redis (string keys with TTL ignored) and the two tables the reset touches. */
function setup(user = { id: 'u1', name: 'Rasel', email: 'rasel@example.com', status: 'active', passwordHash: 'old' }) {
  const store = new Map<string, string>();
  const redis = {
    set: vi.fn(async (k: string, v: string, ...args: unknown[]) => {
      if (args.includes('NX') && store.has(k)) return null;
      store.set(k, v);
      return 'OK';
    }),
    get: vi.fn(async (k: string) => store.get(k) ?? null),
    getdel: vi.fn(async (k: string) => {
      const v = store.get(k) ?? null;
      store.delete(k);
      return v;
    }),
    del: vi.fn(async (...keys: string[]) => keys.filter((k) => store.delete(k)).length),
    ttl: vi.fn(async () => 42),
  };
  const updates: { table: string; values: Record<string, unknown> }[] = [];
  const tx = {
    update: (table: { _: unknown } | object) => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          updates.push({ table: 'passwordHash' in values ? 'users' : 'sessions', values });
          if ('passwordHash' in values) user.passwordHash = values.passwordHash as string;
          void table;
        },
      }),
    }),
  };
  const db = {
    query: { users: { findFirst: vi.fn(async () => (user.email ? user : undefined)) } },
    transaction: async (fn: (t: typeof tx) => Promise<void>) => fn(tx),
  };
  const mailer = { send: vi.fn(async () => undefined) };
  const config = { get: () => 'https://foxindex.net' };
  const auditLog = { record: vi.fn(async () => undefined) };
  const service = new AuthService(db as never, mailer as never, config as never, auditLog as never, {} as never, redis as never, {} as never);
  return { service, mailer, store, updates, user, redis };
}

const linkFrom = (html: string) => /href="([^"]+)"/.exec(html)![1].replace(/&amp;/g, '&');

describe('password reset', () => {
  beforeEach(() => {
    process.env.SMTP_HOST = 'mail.example.com';
  });

  it('emails a one-time link and lets the user set a new password, signing every device out', async () => {
    const { service, mailer, updates, user } = setup();
    await service.forgotPassword({ email: 'rasel@example.com' });
    expect(mailer.send).toHaveBeenCalledTimes(1);
    const [to, subject, html] = mailer.send.mock.calls[0] as unknown as [string, string, string];
    expect(to).toBe('rasel@example.com');
    expect(subject).toMatch(/reset/i);
    const link = new URL(linkFrom(html));
    expect(link.origin + link.pathname).toBe('https://foxindex.net/reset-password');
    const token = link.searchParams.get('token')!;

    expect(await service.checkResetToken(token)).toEqual({ valid: true });
    await service.resetPassword({ token, password: 'brand-new-pass' }, {});
    expect(await verifyPassword(user.passwordHash, 'brand-new-pass')).toBe(true);
    expect(updates.map((u) => u.table)).toEqual(['users', 'sessions']);
    expect(mailer.send).toHaveBeenCalledTimes(2); // "your password was changed"

    // The link is single use.
    expect(await service.checkResetToken(token)).toEqual({ valid: false });
    await expect(service.resetPassword({ token, password: 'another-pass-1' }, {})).rejects.toMatchObject({ details: { reason: 'RESET_LINK_INVALID' } });
  });

  it('answers the same for unknown emails and sends nothing', async () => {
    const { service, mailer } = setup({ id: 'x', name: 'x', email: '', status: 'active', passwordHash: 'x' });
    await expect(service.forgotPassword({ email: 'nobody@example.com' })).resolves.toMatchObject({ ok: true });
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it('a newer link replaces the older one', async () => {
    const { service, mailer, store } = setup();
    await service.forgotPassword({ email: 'rasel@example.com' });
    const first = new URL(linkFrom((mailer.send.mock.calls[0] as unknown as string[])[2])).searchParams.get('token')!;
    store.delete('auth:pwreset-cooldown:rasel@example.com'); // skip the 60s wait
    await service.forgotPassword({ email: 'rasel@example.com' });
    expect(await service.checkResetToken(first)).toEqual({ valid: false });
  });

  it('limits requests to one a minute per email', async () => {
    const { service } = setup();
    await service.forgotPassword({ email: 'rasel@example.com' });
    await expect(service.forgotPassword({ email: 'rasel@example.com' })).rejects.toThrow(/wait/);
  });
});
