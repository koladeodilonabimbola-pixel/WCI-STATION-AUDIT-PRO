# Cloud backup with Supabase Storage

This app can back up and restore its audit data to a Supabase Storage bucket.
Use this guide to create the project, bucket, and access rules.

## 1. Create a Supabase project

1. Go to https://supabase.com and create a new project.
2. Note the **Project URL** (e.g. `https://xxxxx.supabase.co`).
3. Note the **anon (publishable) key** from Project Settings → API.

## 2. Create a storage bucket

1. Open Storage in the Supabase dashboard.
2. Create a bucket named `wci-backups` (or any name you choose).
3. Set the bucket to **Private** (not public).

## 3. Row Level Security (RLS) policies

The app uploads and downloads a single file named `wci-audit-backup.json`.
Add policies on the `storage.objects` table for the bucket so the anon key can
read and write that file.

Example policies (SQL, run in the SQL editor):

```sql
-- Allow upload (insert) of the backup file
create policy "wci backup upload"
on storage.objects for insert
to anon
with check (bucket_id = 'wci-backups' and name = 'wci-audit-backup.json');

-- Allow overwrite (update) of the backup file
create policy "wci backup update"
on storage.objects for update
to anon
using (bucket_id = 'wci-backups' and name = 'wci-audit-backup.json');

-- Allow download (select) of the backup file
create policy "wci backup read"
on storage.objects for select
to anon
using (bucket_id = 'wci-backups' and name = 'wci-audit-backup.json');
```

For a single-user setup, restrict further by adding a custom claim or by using
an authenticated role instead of `anon`.

## 4. Configure the app

1. Open the app and click **Cloud** in the sidebar.
2. Select **Supabase Storage**.
3. Enter the Project URL, the anon key, and the bucket name.
4. Click **Save** (Enregistrer).
5. Click **Backup now** (Sauvegarder) to upload.
6. Click **Restore** (Restaurer) to download and replace or merge data.

## Notes

- The anon key is public by design. Security relies on the RLS policies above.
- The backup file is `wci-audit-backup.json` at the bucket root.
- Auto-backup runs every 5 minutes when a provider is configured.
- Keep the generic HTTP endpoint option if you prefer to host your own server.