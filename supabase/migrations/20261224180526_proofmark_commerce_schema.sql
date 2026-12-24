
-- Proofmark commerce schema: additive extension of the existing businesses/memberships foundation.
alter table public.businesses
  add column if not exists slug text,
  add column if not exists tax_rate_percent numeric(5,2) not null default 0 check (tax_rate_percent >= 0 and tax_rate_percent <= 100),
  add column if not exists receipt_prefix text not null default 'PM',
  add column if not exists next_receipt_seq bigint not null default 1 check (next_receipt_seq >= 1),
  add column if not exists receipt_footer_message text,
  add column if not exists subscription_plan text not null default 'free_trial'
    check (subscription_plan in ('free_trial','starter','growth','volume'));
update public.businesses
set slug = lower(regexp_replace(trim(display_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(id::text,1,8)
where slug is null;
alter table public.businesses alter column slug set not null;
create unique index if not exists businesses_slug_key on public.businesses(slug);

create table if not exists public.customers (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete cascade,
 auth_user_id uuid references auth.users(id) on delete set null,
 full_name text not null,
 whatsapp_phone text,
 email text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint customer_contact_required check (whatsapp_phone is not null or email is not null)
);
create table if not exists public.products (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete cascade,
 name text not null,
 brand text,
 model text,
 category text,
 description text,
 price numeric(12,2) not null check(price >= 0),
 currency text not null default 'NGN',
 image_path text,
 sku_or_reference text,
 default_serial_pattern text,
 warranty_duration_months integer not null default 0 check(warranty_duration_months >= 0),
 is_archived boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.sales (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete restrict,
 customer_id uuid references public.customers(id) on delete set null,
 created_by uuid references auth.users(id) on delete set null,
 receipt_number text not null,
 public_token text not null unique default encode(gen_random_bytes(32),'hex'),
 customer_name_snapshot text not null,
 customer_whatsapp_snapshot text,
 customer_email_snapshot text,
 currency text not null default 'NGN',
 subtotal_amount numeric(12,2) not null check(subtotal_amount >= 0),
 discount_amount numeric(12,2) not null default 0 check(discount_amount >= 0),
 tax_amount numeric(12,2) not null default 0 check(tax_amount >= 0),
 total_amount numeric(12,2) not null check(total_amount >= 0),
 payment_method text not null check(payment_method in ('cash','mobile_money','card','bank_transfer','other')),
 payment_status text not null default 'paid' check(payment_status in ('paid','pending','partially_paid','refunded','cancelled')),
 notes text,
 pdf_storage_path text,
 issued_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 unique(business_id,receipt_number)
);
create table if not exists public.sale_items (
 id uuid primary key default gen_random_uuid(),
 sale_id uuid not null references public.sales(id) on delete restrict,
 business_id uuid not null references public.businesses(id) on delete restrict,
 product_id uuid references public.products(id) on delete set null,
 product_name_snapshot text not null,
 brand_snapshot text,
 model_snapshot text,
 category_snapshot text,
 description_snapshot text,
 image_path_snapshot text,
 serial_or_reference text,
 verification_source text not null default 'retailer_recorded' check(verification_source in ('retailer_recorded','independently_verified')),
 quantity integer not null check(quantity > 0),
 unit_price numeric(12,2) not null check(unit_price >= 0),
 discount_amount numeric(12,2) not null default 0 check(discount_amount >= 0),
 line_total numeric(12,2) not null check(line_total >= 0),
 warranty_duration_months integer not null default 0 check(warranty_duration_months >= 0),
 passport_token text not null unique default encode(gen_random_bytes(24),'hex'),
 created_at timestamptz not null default now()
);
create table if not exists public.receipt_adjustments (
 id uuid primary key default gen_random_uuid(),
 sale_id uuid not null references public.sales(id) on delete restrict,
 business_id uuid not null references public.businesses(id) on delete restrict,
 created_by uuid references auth.users(id) on delete set null,
 adjustment_type text not null check(adjustment_type in ('refund','partial_refund','cancellation','note_correction')),
 amount numeric(12,2) not null default 0 check(amount >= 0),
 reason text not null,
 reference_number text not null,
 created_at timestamptz not null default now(),
 unique(business_id,reference_number)
);
create table if not exists public.receipt_deliveries (
 id uuid primary key default gen_random_uuid(),
 sale_id uuid not null references public.sales(id) on delete cascade,
 business_id uuid not null references public.businesses(id) on delete cascade,
 channel text not null check(channel in ('whatsapp','email')),
 recipient text not null,
 status text not null default 'queued' check(status in ('queued','sent','delivered','failed','bounced')),
 idempotency_key text not null unique,
 provider_message_id text,
 error_message text,
 attempt_count integer not null default 1 check(attempt_count >= 1),
 sent_at timestamptz,
 delivered_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.warranties (
 id uuid primary key default gen_random_uuid(),
 sale_item_id uuid not null unique references public.sale_items(id) on delete restrict,
 sale_id uuid not null references public.sales(id) on delete restrict,
 business_id uuid not null references public.businesses(id) on delete restrict,
 customer_id uuid references public.customers(id) on delete set null,
 start_date date not null,
 expiry_date date not null,
 status text not null default 'active' check(status in ('active','expired','voided')),
 coverage_terms text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(expiry_date >= start_date)
);
create table if not exists public.warranty_claims (
 id uuid primary key default gen_random_uuid(),
 warranty_id uuid not null references public.warranties(id) on delete restrict,
 business_id uuid not null references public.businesses(id) on delete restrict,
 customer_id uuid references public.customers(id) on delete set null,
 submitted_by_user_id uuid references auth.users(id) on delete set null,
 contact_name text not null,
 contact_info text not null,
 issue_description text not null,
 attachment_paths text[] not null default '{}',
 status text not null default 'submitted' check(status in ('submitted','under_review','additional_info_required','approved','rejected','resolved')),
 retailer_resolution_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.product_activity_events (
 id uuid primary key default gen_random_uuid(),
 sale_item_id uuid not null references public.sale_items(id) on delete cascade,
 business_id uuid not null references public.businesses(id) on delete cascade,
 event_type text not null,
 title text not null,
 description text,
 actor_label text,
 created_at timestamptz not null default now()
);

create index if not exists customers_business_idx on public.customers(business_id);
create index if not exists products_business_active_idx on public.products(business_id,is_archived);
create index if not exists sales_business_issued_idx on public.sales(business_id,issued_at desc);
create index if not exists sales_public_token_idx on public.sales(public_token);
create index if not exists sale_items_sale_idx on public.sale_items(sale_id);
create index if not exists sale_items_passport_token_idx on public.sale_items(passport_token);
create index if not exists deliveries_sale_idx on public.receipt_deliveries(sale_id);
create index if not exists warranties_business_status_idx on public.warranties(business_id,status,expiry_date);
create index if not exists claims_business_status_idx on public.warranty_claims(business_id,status,created_at desc);

alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.receipt_adjustments enable row level security;
alter table public.receipt_deliveries enable row level security;
alter table public.warranties enable row level security;
alter table public.warranty_claims enable row level security;
alter table public.product_activity_events enable row level security;

create policy "Business members manage customers" on public.customers for all to authenticated
 using (public.has_business_role(business_id, array['owner','admin','manager','cashier']::public.business_role[]))
 with check (public.has_business_role(business_id, array['owner','admin','manager','cashier']::public.business_role[]));
create policy "Business members manage products" on public.products for all to authenticated
 using (public.has_business_role(business_id, array['owner','admin','manager']::public.business_role[]))
 with check (public.has_business_role(business_id, array['owner','admin','manager']::public.business_role[]));
create policy "Business members read sales" on public.sales for select to authenticated
 using (public.has_business_role(business_id, array['owner','admin','manager','cashier','viewer']::public.business_role[]));
create policy "Business members read sale items" on public.sale_items for select to authenticated
 using (public.has_business_role(business_id, array['owner','admin','manager','cashier','viewer']::public.business_role[]));
create policy "Business members read receipt adjustments" on public.receipt_adjustments for select to authenticated
 using (public.has_business_role(business_id, array['owner','admin','manager','cashier','viewer']::public.business_role[]));
create policy "Business managers create receipt adjustments" on public.receipt_adjustments for insert to authenticated
 with check (public.has_business_role(business_id, array['owner','admin','manager']::public.business_role[]));
create policy "Business members read delivery logs" on public.receipt_deliveries for select to authenticated
 using (public.has_business_role(business_id, array['owner','admin','manager','cashier','viewer']::public.business_role[]));
create policy "Business members read warranties" on public.warranties for select to authenticated
 using (public.has_business_role(business_id, array['owner','admin','manager','cashier','viewer']::public.business_role[]));
create policy "Business members manage warranty claims" on public.warranty_claims for all to authenticated
 using (public.has_business_role(business_id, array['owner','admin','manager']::public.business_role[]))
 with check (public.has_business_role(business_id, array['owner','admin','manager']::public.business_role[]));
create policy "Business members read product activity" on public.product_activity_events for select to authenticated
 using (public.has_business_role(business_id, array['owner','admin','manager','cashier','viewer']::public.business_role[]));

create or replace function public.allocate_business_receipt_number(p_business_id uuid)
returns text language plpgsql security invoker set search_path = ''
as $$
declare v_prefix text; v_seq bigint;
begin
 if not public.has_business_role(p_business_id, array['owner','admin','manager','cashier']::public.business_role[]) then
   raise exception 'Not authorised for this business' using errcode='42501';
 end if;
 update public.businesses
 set next_receipt_seq = next_receipt_seq + 1, updated_at = now()
 where id = p_business_id
 returning receipt_prefix, next_receipt_seq - 1 into v_prefix, v_seq;
 if not found then raise exception 'Business not found'; end if;
 return format('%s-%s-%s',v_prefix,to_char(now(),'YYYY'),lpad(v_seq::text,6,'0'));
end; $$;

