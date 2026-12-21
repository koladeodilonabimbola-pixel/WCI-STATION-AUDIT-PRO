# Cloud backup with Supabase Storage (advanced option)

> **Recommended alternative:** use the encrypted backup file. It needs no cloud
> account, no public key, no bucket and no SQL rules. See
> [docs/backup-encrypted-file.md](./backup-encrypted-file.md). A synced folder
> is another option: [docs/backup-synced-folder.md](./backup-synced-folder.md).
>
> Supabase Storage is optional and advanced. If an upload fails with a
> row-level security error, the SQL rules do not match the private folder in the
> app.

This app can back up and restore its audit data to a Supabase Storage bucket.

## How access is protected

The app is standalone: each user has no login, and the anon (publishable) key is
public in the browser. The anon key alone must not be able to read or overwrite
backups.

The app stores the backup at one exact path:

```
<private-folder>/wci-audit-backup.json
```

`<private-folder>` is a random secret generated in the app (for example
`wci-9f2c...`). The storage rules (RLS policies) allow the `anon` role to read,
create and update only that exact file in the bucket. Other objects in the
bucket stay closed.

Treat the private folder like a password:

- Do not put it in a shared document, a website or a public repository.
- The anon key alone is not enough to read or overwrite the backup.
- Any device that must restore the backup needs the same folder value.

## 1. Create a Supabase project

1. Go to https://supabase.com and create a new project.
2. Note the **Project URL** (e.g. `https://xxxxx.supabase.co`).
3. Note the **anon (publishable) key** from Project Settings → API.
   Do not use the `service_role` key in the app.

## 2. Create a storage bucket

1. Open **Storage** in the Supabase dashboard.
2. Create a bucket named `wci-backups` (or any name you choose).
3. Keep the bucket **Private** (not public).

## 3. Get the private folder key in the app

1. Open the app and click **Cloud** in the sidebar.
2. Select **Supabase Storage**.
3. Enter the Project URL, the anon key and the bucket name.
4. The app shows a generated **Private folder (secret)**. Click **Generate**
   to make a new one if you want.
5. Click **Save** (Enregistrer) and copy the folder value. You need it in step 4.

## 4. Add the narrow rules (RLS)

Open **SQL Editor** → **New query** in the Supabase dashboard.

First remove the old rules (from the first version of this guide), if they exist:

```sql
drop policy if exists "wci backup upload" on storage.objects;
drop policy if exists "wci backup update" on storage.objects;
drop policy if exists "wci backup read" on storage.objects;
```

Then create rules that allow only the exact backup file. Replace
`<PRIVATE_FOLDER_KEY>` with the folder value from the app (for example
`wci-9f2c...`), and change `wci-backups` if your bucket has another name:

```sql
-- Allow upload (insert) of only this exact file
create policy "wci private backup upload"
on storage.objects for insert
to anon
with check (
  bucket_id = 'wci-backups'
  and name = '<PRIVATE_FOLDER_KEY>/wci-audit-backup.json'
);

-- Allow overwrite (update) of only this exact file
create policy "wci private backup update"
on storage.objects for update
to anon
using (
  bucket_id = 'wci-backups'
  and name = '<PRIVATE_FOLDER_KEY>/wci-audit-backup.json'
)
with check (
  bucket_id = 'wci-backups'
  and name = '<PRIVATE_FOLDER_KEY>/wci-audit-backup.json'
);

-- Allow download (select) of only this exact file
create policy "wci private backup read"
on storage.objects for select
to anon
using (
  bucket_id = 'wci-backups'
  and name = '<PRIVATE_FOLDER_KEY>/wci-audit-backup.json'
);
```

Click **Run**. The rules do not allow delete, listing of other files, or access
to any other path.

## 5. Remove the old public backup file

If you used the earlier version of this app, the bucket may still contain
`wci-audit-backup.json` at the bucket root.

1. Open **Storage** → `wci-backups`.
2. Select `wci-audit-backup.json` at the root (not inside your private folder).
3. Click **Delete**.

The old rules are gone after step 4, so the anon key can no longer reach that
file. Delete it to avoid a stale copy.

## 6. Use the backup

1. In the app, open **Cloud** → **Supabase Storage**.
2. Click **Backup now** (Sauvegarder). The app uploads
   `<private-folder>/wci-audit-backup.json`.
3. Click **Restore** (Restaurer). The app downloads that file and replaces or
   merges the local data.

## If the backup fails with a row-level security error

The folder in the SQL rule and the folder in the app do not match. Open the app,
copy the **Private folder (secret)** value, and replace the value in all three
policies. The app also saves the folder when you edit the field or click
**Generate**, but click **Save** after any change.

To check the rules in the SQL Editor:

```sql
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and policyname like 'wci private backup%';
```

You must see three rules (`INSERT`, `UPDATE`, `SELECT`). Each rule must contain
the same folder value as the app.

## If the private folder leaks

1. In the app, click **Generate** to make a new private folder, then click
   **Save**.
2. In the Supabase dashboard, drop the three `wci private backup ...` policies
   and create them again with the new folder value (step 4).
3. Delete the old folder in **Storage** → `wci-backups`.
4. Click **Backup now** to upload a fresh backup to the new folder.

## Notes

- The anon key is public by design. Security comes from the secret folder and
  the exact-path rules above.
- The private folder is stored in this browser's local storage, together with
  the other cloud settings. Enter the same folder on another device to restore
  the same backup there.
- Auto-backup runs every 5 minutes for the synced folder option and for a generic HTTP endpoint. Supabase Storage backup runs only when you click Backup now.
- Keep the generic HTTP endpoint option if you prefer to host your own server.
