import { test, expect } from '@playwright/test';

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