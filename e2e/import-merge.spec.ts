import { test, expect } from '@playwright/test';
import { webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const PAYLOAD = {
  schemaVersion: 1,
  data: {
    auditTasks: [],
    stations: [{ id: 'station-e2e', name: 'E2E Station', district: 'D', city: 'C', has_safe: false, safe_checked_month: null }],
    bankAccounts: [],
    documents: [],
    collections: [],
    expenses: [],
    specialTransactions: [],
    reconciliations: [],
    statementLines: [],
    stationOfficers: [],
    assets: [],
    assetConfirmations: [],
    auditRemarks: [],
  },
};

const ENDPOINT = 'https://cloud.test/backup';

function dialogQueue(page: any) {
  const waiters: ((msg: string) => void)[] = [];
  page.on('dialog', async (d: any) => {
    const msg = d.message();
    await d.accept();
    const w = waiters.shift();
    if (w) w(msg);
  });
  return {
    next: () => new Promise<string>((resolve) => { waiters.push(resolve); }),
  };
}

async function clearStorage(page: any) {
  await page.goto('/');
  await page.evaluate(() => new Promise<void>((resolve) => {
    localStorage.clear();
    const req = indexedDB.deleteDatabase('wci-audit');
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  }));
  await page.reload();
  await page.waitForLoadState('domcontentloaded');
}

async function enterDemo(page: any) {
  const demoBtn = page.getByRole('button', { name: /essayer en démo/i });
  if (await demoBtn.isVisible().catch(() => false)) {
    await demoBtn.click();
  }
  await page.getByRole('button', { name: /exporter/i }).waitFor({ timeout: 20000 });
}

test.describe('Import and merge (browser)', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test('replaces data on import when confirm is dismissed', async ({ page }) => {
    await enterDemo(page);

    let confirmSeen = false;
    page.on('dialog', async (d) => {
      if (d.type() === 'confirm') {
        confirmSeen = true;
        await d.dismiss();
      } else {
        await d.accept();
      }
    });

    const fileInput = page.locator('input[accept="application/json"]');
    const navigationPromise = page.waitForNavigation({ waitUntil: 'load', timeout: 20000 }).catch(() => null);
    await fileInput.setInputFiles({
      name: 'ok.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(PAYLOAD)),
    });
    await navigationPromise;

    await enterDemo(page);
    const stationSelect = page.locator('select[aria-label="Station"]');
    await expect(stationSelect).toContainText('E2E Station', { timeout: 20000 });
    expect(confirmSeen).toBe(true);
  });

  test('merges data on import when confirm is accepted', async ({ page }) => {
    await enterDemo(page);

    page.on('dialog', async (d) => {
      if (d.type() === 'confirm') await d.accept();
      else await d.accept();
    });

    const fileInput = page.locator('input[accept="application/json"]');
    const navigationPromise = page.waitForNavigation({ waitUntil: 'load', timeout: 20000 }).catch(() => null);
    await fileInput.setInputFiles({
      name: 'merge.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(PAYLOAD)),
    });
    await navigationPromise;

    await enterDemo(page);
    const stationSelect = page.locator('select[aria-label="Station"]');
    await expect(stationSelect).toContainText('E2E Station', { timeout: 20000 });
  });
});

test.describe('Supabase Storage backup (browser)', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
    await page.route(`${SUPABASE_URL}/storage/v1/object/**`, async (route) => {
      if (route.request().method() === 'POST' || route.request().method() === 'PUT') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ Id: 'backup-id', Key: 'wci-backups/wci-audit-backup.json' }) });
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ schemaVersion: 1, data: PAYLOAD.data }) });
      }
    });
  });

  test('backs up to Supabase Storage successfully', async ({ page }) => {
    await enterDemo(page);
    const dialogs = dialogQueue(page);

    await page.getByRole('button', { name: /cloud/i }).click();
    await page.getByRole('button', { name: /supabase storage/i }).click();
    await page.getByPlaceholder('https://xxx.supabase.co').fill(SUPABASE_URL);
    const keyInput = page.getByLabel('Supabase anon key');
    await keyInput.fill('anon-key-test');

    const savePromise = dialogs.next();
    await page.getByRole('button', { name: /enregistrer|save/i }).click();
    await savePromise;

    const backupPromise = dialogs.next();
    await page.getByRole('button', { name: /sauvegarder|backup now/i }).click();
    const backupMsg = await backupPromise;
    expect(backupMsg.toLowerCase()).toMatch(/réussie|successful/);
  });

  test('restores data from Supabase Storage', async ({ page }) => {
    await enterDemo(page);

    await page.getByRole('button', { name: /cloud/i }).click();
    await page.getByRole('button', { name: /supabase storage/i }).click();
    await page.getByPlaceholder('https://xxx.supabase.co').fill(SUPABASE_URL);
    const keyInput = page.getByLabel('Supabase anon key');
    await keyInput.fill('anon-key-test');

    const dialogs = dialogQueue(page);
    const savePromise = dialogs.next();
    await page.getByRole('button', { name: /enregistrer|save/i }).click();
    await savePromise;

    page.removeAllListeners('dialog');
    page.on('dialog', async (d) => {
      const msg = d.message().toLowerCase();
      if (msg.includes('restaurer') || msg.includes('restore')) await d.accept();
      else if (msg.includes('fusionner') || msg.includes('merge')) await d.dismiss();
      else await d.accept();
    });

    const navigationPromise = page.waitForNavigation({ waitUntil: 'load', timeout: 20000 }).catch(() => null);
    await page.getByRole('button', { name: /restaurer|restore/i }).click();
    await navigationPromise;

    await enterDemo(page);
    const stationSelect = page.locator('select[aria-label="Station"]');
    await expect(stationSelect).toContainText('E2E Station', { timeout: 20000 });
  });
});

const SUPABASE_URL = 'https://supabase.test';

const ENCRYPTED_PASSPHRASE = 'correct horse battery staple';

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function decryptEnvelope(envelope: any, passphrase: string): Promise<any> {
  const subtle = webcrypto.subtle as any;
  const material = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: decodeBase64(envelope.salt), iterations: envelope.iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const plain = await subtle.decrypt(
    { name: 'AES-GCM', iv: decodeBase64(envelope.iv) },
    key,
    decodeBase64(envelope.ciphertext),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

async function downloadEncryptedBackup(page: any, dialogs: ReturnType<typeof dialogQueue>): Promise<{ name: string; buffer: any }> {
  const downloadPromise = page.waitForEvent('download');
  const alertPromise = dialogs.next();
  await page.getByRole('button', { name: /télécharger la sauvegarde chiffrée|download encrypted backup/i }).click();
  const download = await downloadPromise;
  const alertMsg = await alertPromise;
  expect(alertMsg).toMatch(/téléchargée|downloaded/i);
  const filePath = await download.path();
  return { name: download.suggestedFilename(), buffer: await readFile(filePath) };
}

test.describe('Encrypted backup file (browser)', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
  });

  test('exports an encrypted backup from the default cloud tab', async ({ page }) => {
    await enterDemo(page);
    const dialogs = dialogQueue(page);

    await page.getByRole('button', { name: /cloud/i }).click();

    // The encrypted file tab is the default: no tab click needed.
    const passphraseInput = page.getByLabel('Backup passphrase');
    await expect(passphraseInput).toBeVisible();
    await expect(page.getByRole('button', { name: /télécharger la sauvegarde chiffrée|download encrypted backup/i })).toBeVisible();
    await expect(page.getByPlaceholder('https://...')).toHaveCount(0);

    // A short passphrase is refused.
    await passphraseInput.fill('short');
    const shortAlert = dialogs.next();
    await page.getByRole('button', { name: /télécharger la sauvegarde chiffrée|download encrypted backup/i }).click();
    expect((await shortAlert).toLowerCase()).toMatch(/au moins 8|at least 8/);

    // A valid passphrase downloads an encrypted envelope.
    await passphraseInput.fill(ENCRYPTED_PASSPHRASE);
    const { name, buffer } = await downloadEncryptedBackup(page, dialogs);
    expect(name).toMatch(/^wci-audit-backup-\d{4}-\d{2}-\d{2}\.wci\.json$/);

    const raw = String(buffer);
    expect(raw).not.toContain('WCI-Issia');
    expect(raw).not.toContain(ENCRYPTED_PASSPHRASE);
    expect(raw).not.toContain('schemaVersion');

    const envelope = JSON.parse(raw);
    expect(envelope.format).toBe('wci-encrypted-backup');
    expect(envelope.version).toBe(1);
    expect(envelope.kdf).toBe('PBKDF2-SHA256');
    expect(envelope.iterations).toBeGreaterThanOrEqual(100000);
    expect(typeof envelope.salt).toBe('string');
    expect(typeof envelope.iv).toBe('string');
    expect(typeof envelope.ciphertext).toBe('string');

    const decrypted = await decryptEnvelope(envelope, ENCRYPTED_PASSPHRASE);
    expect(decrypted.schemaVersion).toBe(1);
    const stationNames = decrypted.data.stations.map((s: any) => s.name);
    expect(stationNames).toContain('WCI-Issia');
    expect(stationNames.length).toBeGreaterThanOrEqual(4);
  });

  test('restores an encrypted backup and rejects a wrong passphrase', async ({ page }) => {
    await enterDemo(page);
    const dialogs = dialogQueue(page);

    await page.getByRole('button', { name: /cloud/i }).click();
    await expect(page.getByLabel('Backup passphrase')).toBeVisible();
    await page.getByLabel('Backup passphrase').fill(ENCRYPTED_PASSPHRASE);
    const { buffer } = await downloadEncryptedBackup(page, dialogs);

    // Change local data: merge the E2E station into the demo data.
    page.removeAllListeners('dialog');
    page.on('dialog', async (d) => { await d.accept(); });
    const fileInput = page.locator('input[accept="application/json"]');
    const importNavigation = page.waitForNavigation({ waitUntil: 'load', timeout: 20000 }).catch(() => null);
    await fileInput.setInputFiles({
      name: 'merge.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(PAYLOAD)),
    });
    await importNavigation;
    await enterDemo(page);
    const stationSelect = page.locator('select[aria-label="Station"]');
    await expect(stationSelect).toContainText('E2E Station', { timeout: 20000 });

    // Reopen the cloud modal: encrypted file tab is the default after reload.
    await page.getByRole('button', { name: /cloud/i }).click();
    const passphraseInput = page.getByLabel('Backup passphrase');
    await expect(passphraseInput).toBeVisible();
    const encryptedInput = page.getByLabel('Encrypted backup file');

    // Wrong passphrase: alert, no reload, data unchanged.
    let wrongAlertResolver: ((msg: string) => void) | null = null;
    page.removeAllListeners('dialog');
    page.on('dialog', async (d) => {
      const msg = d.message();
      if (d.type() === 'alert' && /phrase secrète incorrecte|wrong passphrase/i.test(msg)) {
        await d.accept();
        wrongAlertResolver?.(msg);
        return;
      }
      await d.accept();
    });
    await passphraseInput.fill('wrong passphrase value');
    const wrongAlert = new Promise<string>((resolve) => { wrongAlertResolver = resolve; });
    await encryptedInput.setInputFiles({ name: 'backup.wci.json', mimeType: 'application/json', buffer });
    expect(await wrongAlert).toMatch(/phrase secrète incorrecte|wrong passphrase/i);
    await expect(stationSelect).toContainText('E2E Station');

    // Correct passphrase, confirm restore, replace existing data.
    page.removeAllListeners('dialog');
    page.on('dialog', async (d) => {
      const msg = d.message().toLowerCase();
      if (d.type() === 'confirm' && (msg.includes('fusionner') || msg.includes('merge'))) {
        await d.dismiss();
      } else {
        await d.accept();
      }
    });
    await passphraseInput.fill(ENCRYPTED_PASSPHRASE);
    const restoreNavigation = page.waitForNavigation({ waitUntil: 'load', timeout: 20000 }).catch(() => null);
    await encryptedInput.setInputFiles({ name: 'backup.wci.json', mimeType: 'application/json', buffer });
    await restoreNavigation;
    await enterDemo(page);

    const restoredSelect = page.locator('select[aria-label="Station"]');
    await expect(restoredSelect).toContainText('WCI-Issia', { timeout: 20000 });
    await expect(restoredSelect).not.toContainText('E2E Station');
  });
});

test.describe('Cloud backup (browser)', () => {
  test.beforeEach(async ({ page }) => {
    await clearStorage(page);
    await page.route(ENDPOINT, async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ schemaVersion: 1, data: PAYLOAD.data }) });
      }
    });
  });

  test('backs up to cloud successfully', async ({ page }) => {
    await enterDemo(page);
    const dialogs = dialogQueue(page);

    await page.getByRole('button', { name: /cloud/i }).click();
    await page.getByRole('button', { name: /endpoint http/i }).click();
    await page.getByPlaceholder('https://...').fill(ENDPOINT);

    const savePromise = dialogs.next();
    await page.getByRole('button', { name: /enregistrer|save/i }).click();
    const saveMsg = await savePromise;
    expect(saveMsg).toBeTruthy();

    const backupPromise = dialogs.next();
    await page.getByRole('button', { name: /sauvegarder|backup now/i }).click();
    const backupMsg = await backupPromise;
    expect(backupMsg.toLowerCase()).toMatch(/réussie|successful/);
  });

  test('restores data from cloud', async ({ page }) => {
    await enterDemo(page);

    const dialogs = dialogQueue(page);

    await page.getByRole('button', { name: /cloud/i }).click();
    await page.getByRole('button', { name: /endpoint http/i }).click();
    await page.getByPlaceholder('https://...').fill(ENDPOINT);

    const savePromise = dialogs.next();
    await page.getByRole('button', { name: /enregistrer|save/i }).click();
    await savePromise;

    // restore triggers two confirms then reload; handle via persistent dialog override
    page.removeAllListeners('dialog');
    page.on('dialog', async (d) => {
      const msg = d.message().toLowerCase();
      if (msg.includes('restaurer') || msg.includes('restore')) await d.accept();
      else if (msg.includes('fusionner') || msg.includes('merge')) await d.dismiss();
      else await d.accept();
    });

    const navigationPromise = page.waitForNavigation({ waitUntil: 'load', timeout: 20000 }).catch(() => null);
    await page.getByRole('button', { name: /restaurer|restore/i }).click();
    await navigationPromise;

    await enterDemo(page);
    const stationSelect = page.locator('select[aria-label="Station"]');
    await expect(stationSelect).toContainText('E2E Station', { timeout: 20000 });
  });
});