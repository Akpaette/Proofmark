create policy "Business members read products" on public.products for select to authenticated
using(public.has_business_role(business_id,array['owner','admin','manager','cashier','viewer']::public.business_role[]));
