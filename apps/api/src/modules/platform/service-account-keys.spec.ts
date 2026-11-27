import { describe, expect, it, vi } from 'vitest';
import { encryptSecret } from '../../common/crypto/secret-box';
import { ProvidersService } from './providers.service';

const KEY = 'test-encryption-key-0123456789abcdef';
const keyJson = (email = 'bot@proj.iam.gserviceaccount.com') =>
  JSON.stringify({ type: 'service_account', project_id: 'proj', client_email: email, private_key: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n' });

type Check = Awaited<ReturnType<ProvidersService['google']['checkKey']>>;

function setup(opts: { existing?: { id: string; clientEmail: string } | null; check: Check }) {
  const inserted: Record<string, unknown>[] = [];
  const updated: Record<string, unknown>[] = [];
  const db = {
    query: {
      googleServiceAccounts: {
        findFirst: vi.fn(async () =>
          opts.existing ? { ...opts.existing, privateKeyEncrypted: encryptSecret('stored-key', KEY), isActive: true, dailyQuota: 200 } : undefined,
        ),
      },
    },
    insert: () => ({ values: (v: Record<string, unknown>) => ({ returning: async () => (inserted.push(v), [{ id: 'new-id' }]) }) }),
    update: () => ({ set: (v: Record<string, unknown>) => ({ where: async () => void updated.push(v) }) }),
  };
  const redis = { del: vi.fn(async () => 1), set: vi.fn(async () => 'OK') };
  const config = { getOrThrow: () => KEY };
  const auditLog = { record: vi.fn(async () => undefined) };
  const service = new ProvidersService(db as never, redis as never, config as never, auditLog as never);
  service.google = { checkKey: vi.fn(async () => opts.check) };
  return { service, inserted, updated, redis, auditLog };
}

describe('Google service account keys', () => {
  it('checks the key with Google before saving it', async () => {
    const { service, inserted } = setup({ check: { ok: true } });
    await expect(service.addServiceAccount('admin', { keyJson: keyJson(), dailyQuota: 200 })).resolves.toEqual({ id: 'new-id', replaced: false });
    expect(service.google.checkKey).toHaveBeenCalledTimes(1);
    expect(inserted).toHaveLength(1);
  });

  it('refuses a key Google rejects (e.g. deleted in Google Cloud) and saves nothing', async () => {
    const { service, inserted } = setup({ check: { ok: false, keyRejected: true, status: 400, message: 'invalid_grant: Invalid JWT Signature.' } });
    await expect(service.addServiceAccount('admin', { keyJson: keyJson(), dailyQuota: 200 })).rejects.toMatchObject({
      details: { reason: 'KEY_REJECTED' },
      message: expect.stringContaining('create a new JSON key'),
    });
    expect(inserted).toHaveLength(0);
  });

  it('replaces the key of an account that is already listed, and clears its error', async () => {
    const { service, inserted, updated, redis, auditLog } = setup({ existing: { id: 'acct-1', clientEmail: 'bot@proj.iam.gserviceaccount.com' }, check: { ok: true } });
    await expect(service.addServiceAccount('admin', { keyJson: keyJson(), dailyQuota: 200 })).resolves.toEqual({ id: 'acct-1', replaced: true });
    expect(inserted).toHaveLength(0);
    expect(updated[0]).toMatchObject({ isActive: true });
    expect(redis.del).toHaveBeenCalledWith('keyrejected:gsa:acct-1', 'lasterror:gsa:acct-1');
    expect(auditLog.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'gsa.replace_key' }));
  });

  it('"Test" marks a refused key so the panel shows Key rejected', async () => {
    const { service, redis } = setup({ existing: { id: 'acct-1', clientEmail: 'bot@x' }, check: { ok: false, keyRejected: true, status: 400, message: 'invalid_grant' } });
    const r = await service.testServiceAccount('acct-1');
    expect(r.ok).toBe(false);
    expect(redis.set).toHaveBeenCalledWith('keyrejected:gsa:acct-1', expect.stringContaining('invalid_grant'), 'EX', expect.any(Number));
  });

  it('"Test" clears the error once the key works', async () => {
    const { service, redis } = setup({ existing: { id: 'acct-1', clientEmail: 'bot@x' }, check: { ok: true } });
    expect(await service.testServiceAccount('acct-1')).toMatchObject({ ok: true });
    expect(redis.del).toHaveBeenCalledWith('keyrejected:gsa:acct-1', 'lasterror:gsa:acct-1');
  });
});
