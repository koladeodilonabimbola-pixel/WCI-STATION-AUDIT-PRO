# Encrypted backup file (recommended)

This is the simplest safe backup. The app encrypts the backup in your browser
with a passphrase, then downloads one file. You can store that file anywhere:
email it to yourself, put it on a USB key, or keep it in any folder you choose.
It needs no cloud account, no public key, no SQL rules and no browser folder
permission.

## Make an encrypted backup

1. Open the app and click **Cloud** in the sidebar.
2. Select the **Fichier chiffré** (Encrypted file) tab.
3. Enter a **phrase secrète** (passphrase) with at least 8 characters.
   Use something hard to guess, for example three or four random words.
4. Click **Télécharger la sauvegarde chiffrée** (Download encrypted backup).
5. The app downloads `wci-audit-backup-YYYY-MM-DD.wci.json`.
6. Move or copy that file to where you keep backups.

The passphrase is **not** saved anywhere. If you lose it, the file cannot be
restored. Keep the passphrase in a safe place, such as a password manager.

## Restore from an encrypted backup

1. Open **Cloud** → **Fichier chiffré**.
2. Enter the same passphrase in the **Phrase secrète** field.
3. Click **Restaurer un fichier chiffré** (Restore encrypted file) and select
   your `.wci.json` file.
4. Confirm the restore, then choose:
   - **OK**: merge the backup with your local data.
   - **Annuler** (Cancel): replace your local data with the backup.

If the passphrase is wrong or the file was changed, the app refuses the file
and shows an error.

## Security

- The file is encrypted with AES-GCM (256-bit key).
- The key comes from your passphrase with PBKDF2-SHA256 and a random salt.
- A random salt and IV are used for each backup.
- The file contains no readable station names or amounts.
- There is no public key in the app and no public bucket. Someone who gets
  the file cannot read it or make a valid change without the passphrase.

## Limits

- This backup is not automatic. You must click **Télécharger la sauvegarde
  chiffrée** after important changes, and copy the file off this device.
- It works in every modern browser (Chrome, Edge, Firefox, Safari).
- For automatic backup, use the **Dossier synchronisé** tab (see
  [docs/backup-synced-folder.md](./backup-synced-folder.md)) or an HTTP endpoint.
- Supabase Storage is still in the app as an advanced option. It needs matching
  SQL rules in the Supabase dashboard. See
  [docs/cloud-backup-supabase.md](./cloud-backup-supabase.md).
