# Backup with a synced folder (recommended)

This is the simple and safe way to keep an off-device backup. It does not use a
public key, a bucket or SQL rules.

> If you do not want to use a cloud drive folder or browser folder permission,
> use the encrypted backup file instead:
> [docs/backup-encrypted-file.md](./backup-encrypted-file.md).

Use a folder that your cloud service already syncs on your computer (OneDrive,
Google Drive, Dropbox and others). The app writes the backup file in that folder.
Your cloud account then copies it to your cloud storage.

## Set it up

1. On your computer, open your cloud drive sync folder (for example
   `OneDrive` or `Google Drive`).
2. Make a new folder there, for example `WCI-backup`. Wait until the cloud
   service has synced it.
3. Open the app and click **Cloud** in the sidebar.
4. Select the **Dossier synchronisé** (Synced folder) tab.
5. Click **Choisir le dossier** (Choose folder) and select `WCI-backup`.
6. If the browser asks for permission, allow the app to read and write files in
   that folder.

The app writes `wci-audit-backup.json` in the folder at once.

## How it works

- **Sauvegarder** (Backup now) writes a new `wci-audit-backup.json` in the
  folder.
- The app also writes a backup automatically every 5 minutes while a folder is
  selected and the app is open.
- **Restaurer** (Restore) reads `wci-audit-backup.json` from the folder. The app
  asks if you want to merge or replace your local data.
- **Changer de dossier** (Change folder) lets you pick another folder.

## Why this is safer

- The file stays in your own cloud account. It is not in a public bucket.
- The app does not use the Supabase anon key or any other public key.
- No SQL rules are needed in a dashboard.
- Do not share a public link to the folder.

## Limits

- The folder picker needs **Chrome** or **Edge** (Chrome version 86 or newer) on
  a computer. Firefox and Safari do not support it. On those browsers, use
  **Exporter** / **Importer** with a JSON file instead.
- The folder must be synced by your cloud service. The app only writes the file
  on this computer.
- After a page reload, the browser can ask again for permission to use the
  folder. Allow it when asked.
- The 5-minute auto backup runs only while this app is open.

## Restore on another computer

1. Sign in to your cloud service and open the synced folder on the other
   computer.
2. Open the app and click **Cloud** → **Dossier synchronisé**.
3. Click **Choisir le dossier**, select the folder, then click **Restaurer**.

## Supabase Storage

Supabase Storage is still in the app as an advanced option. It needs matching
SQL rules in the Supabase dashboard. If you do not want to change the dashboard,
use the synced folder instead. The old guide is in
[docs/cloud-backup-supabase.md](./cloud-backup-supabase.md).
