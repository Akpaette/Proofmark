
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'business-assets',
  'business-assets',
  false,
  5242880,
  array['image/png','image/jpeg','image/webp','image/svg+xml']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists proofmark_business_assets_read on storage.objects;
create policy proofmark_business_assets_read
on storage.objects for select to authenticated
using (
  bucket_id = 'business-assets'
  and (storage.foldername(name))[1] is not null
  and public.has_business_role(
    ((storage.foldername(name))[1])::uuid,
    array['owner','admin','manager','viewer','cashier']::public.business_role[]
  )
);

drop policy if exists proofmark_business_assets_insert on storage.objects;
create policy proofmark_business_assets_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'business-assets'
  and (storage.foldername(name))[1] is not null
  and public.has_business_role(
    ((storage.foldername(name))[1])::uuid,
    array['owner','admin']::public.business_role[]
  )
);

drop policy if exists proofmark_business_assets_update on storage.objects;
create policy proofmark_business_assets_update
on storage.objects for update to authenticated
using (
  bucket_id = 'business-assets'
  and public.has_business_role(
    ((storage.foldername(name))[1])::uuid,
    array['owner','admin']::public.business_role[]
  )
)
with check (
  bucket_id = 'business-assets'
  and public.has_business_role(
    ((storage.foldername(name))[1])::uuid,
    array['owner','admin']::public.business_role[]
  )
);

drop policy if exists proofmark_business_assets_delete on storage.objects;
create policy proofmark_business_assets_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'business-assets'
  and public.has_business_role(
    ((storage.foldername(name))[1])::uuid,
    array['owner','admin']::public.business_role[]
  )
);

