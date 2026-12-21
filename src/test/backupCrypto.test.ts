import { describe, expect, it } from 'vitest';
import { encryptBackup, decryptBackup, isEncryptedBackup } from '../services/backupCrypto';

describe('encrypted backup', () => {
  it('encrypts and decrypts a payload', async () => {
    const payload = { schemaVersion: 1, data: { stations: [{ id: 's1', name: 'Station Test' }] } };
    const env = await encryptBackup(payload, 'correct-horse-battery');
    expect(isEncryptedBackup(env)).toBe(true);
    expect(JSON.stringify(env)).not.toContain('Station Test');
    await expect(decryptBackup(env, 'correct-horse-battery')).resolves.toEqual(payload);
  });

  it('rejects a wrong passphrase, a changed file and a short passphrase', async () => {
    const env = await encryptBackup({ a: 1 }, 'correct-horse-battery');
    await expect(decryptBackup(env, 'wrong-passphrase')).rejects.toBeTruthy();
    const tampered = { ...env, ciphertext: env.ciphertext.slice(0, -4) + 'AAAA' };
    await expect(decryptBackup(tampered, 'correct-horse-battery')).rejects.toBeTruthy();
    await expect(encryptBackup({ a: 1 }, 'short')).rejects.toBeTruthy();
  });
});
