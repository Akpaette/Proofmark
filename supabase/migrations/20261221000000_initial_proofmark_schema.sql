-- =============================================================================
-- PROOFMARK MVP - INITIAL MULTI-TENANT SCHEMA
-- =============================================================================

create extension if not exists "pgcrypto";

create type public.user_role as enum ('retailer_owner', 'retailer_staff', 'customer', 'platform_admin');
create type public.subscription_plan as enum ('free_trial', 'starter', 'growth', 'volume');
create type public.account_status as enum ('active', 'suspended', 'pending_verification');
create type public.payment_method as enum ('cash', 'mobile_money', 'card', 'bank_transfer', 'other');
create type public.payment_status as enum ('paid', 'pending', 'partially_paid', 'refunded', 'cancelled');
create type public.delivery_channel as enum ('whatsapp', 'email');
create type public.delivery_status as enum ('queued', 'sent', 'delivered', 'failed', 'bounced');
create type public.adjustment_type as enum ('refund', 'partial_refund', 'cancellation', 'note_correction');
create type public.verification_source as enum ('retailer_recorded', 'independently_verified');
create type public.warranty_status as enum ('active', 'expired', 'voided');
create type public.warranty_claim_status as enum (
  'submitted',
  'under_review',
  'additional_info_required',
  'approved',
  'rejected',
  'resolved'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'customer',
  full_name text not null,
  email text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.retailers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  business_name text not null,
  slug text unique not null,
  category text not null,
  country text not null default 'NG',
  address text,
  email text not null,
  phone text not null,
  logo_url text,
  currency text not null default 'NGN',
  tax_rate_percent numeric(5,2) not null default 0.00 check (tax_rate_percent >= 0 and tax_rate_percent <= 100),
  receipt_prefix text not null default 'PM',
  next_receipt_seq bigint not null default 1 check (next_receipt_seq >= 1),
  receipt_footer_message text default 'Thank you for your purchase! Keep this digital receipt for warranty support.',
  default_warranty_months integer not null default 12 check (default_warranty_months >= 0),
  subscription_plan public.subscription_plan not null default 'free_trial',
  account_status public.account_status not null default 'active',
  terms_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.retailer_members (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'owner' check (member_role in ('owner', 'manager', 'cashier')),
  created_at timestamptz not null default now(),
  unique (retailer_id, user_id)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  auth_user_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  whatsapp_phone text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_contact_required check (whatsapp_phone is not null or email is not null)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  name text not null,
  brand text,
  model text,
  category text,
  description text,
  price numeric(12,2) not null check (price >= 0),
  currency text not null default 'NGN',
  image_url text,
  sku_or_reference text,
  default_serial_pattern text,
  warranty_duration_months integer,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  retailer_id uuid not null references public.retailers(id) on delete restrict,
  customer_id uuid references public.customers(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  receipt_number text not null,
  public_token text not null unique default encode(gen_random_bytes(32), 'hex'),
  customer_name_snapshot text not null,
  customer_whatsapp_snapshot text,
  customer_email_snapshot text,
  currency text not null default 'NGN',
  subtotal_amount numeric(12,2) not null check (subtotal_amount >= 0),
  discount_amount numeric(12,2) not null default 0.00 check (discount_amount >= 0),
  tax_amount numeric(12,2) not null default 0.00 check (tax_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'paid',
  notes text,
  pdf_storage_path text,
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (retailer_id, receipt_number)
);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete restrict,
  retailer_id uuid not null references public.retailers(id) on delete restrict,
  product_id uuid references public.products(id) on delete set null,
  product_name_snapshot text not null,
  brand_snapshot text,
  model_snapshot text,
  category_snapshot text,
  description_snapshot text,
  image_url_snapshot text,
  serial_or_reference text,
  verification_source public.verification_source not null default 'retailer_recorded',
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  discount_amount numeric(12,2) not null default 0.00 check (discount_amount >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  warranty_duration_months integer not null default 0 check (warranty_duration_months >= 0),
  passport_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now()
);

create table public.receipt_adjustments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete restrict,
  retailer_id uuid not null references public.retailers(id) on delete restrict,
  created_by uuid references public.profiles(id) on delete set null,
  adjustment_type public.adjustment_type not null,
  amount numeric(12,2) not null default 0.00 check (amount >= 0),
  reason text not null,
  reference_number text not null,
  created_at timestamptz not null default now(),
  unique (retailer_id, reference_number)
);

create table public.receipt_deliveries (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  channel public.delivery_channel not null,
  recipient text not null,
  status public.delivery_status not null default 'queued',
  idempotency_key text not null unique,
  provider_message_id text,
  error_message text,
  attempt_count integer not null default 1 check (attempt_count >= 1),
  sent_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.warranties (
  id uuid primary key default gen_random_uuid(),
  sale_item_id uuid not null unique references public.sale_items(id) on delete restrict,
  sale_id uuid not null references public.sales(id) on delete restrict,
  retailer_id uuid not null references public.retailers(id) on delete restrict,
  customer_id uuid references public.customers(id) on delete set null,
  start_date date not null,
  expiry_date date not null,
  status public.warranty_status not null default 'active',
  coverage_terms text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_warranty_dates check (expiry_date >= start_date)
);

create table public.warranty_claims (
  id uuid primary key default gen_random_uuid(),
  warranty_id uuid not null references public.warranties(id) on delete restrict,
  retailer_id uuid not null references public.retailers(id) on delete restrict,
  customer_id uuid references public.customers(id) on delete set null,
  submitted_by_user_id uuid references public.profiles(id) on delete set null,
  contact_name text not null,
  contact_info text not null,
  issue_description text not null,
  attachment_urls text[] not null default '{}',
  status public.warranty_claim_status not null default 'submitted',
  retailer_resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.product_activity_events (
  id uuid primary key default gen_random_uuid(),
  sale_item_id uuid not null references public.sale_items(id) on delete cascade,
  retailer_id uuid not null references public.retailers(id) on delete cascade,
  event_type text not null,
  title text not null,
  description text,
  actor_label text,
  created_at timestamptz not null default now()
);

create index idx_retailer_members_user on public.retailer_members(user_id);
create index idx_retailer_members_retailer on public.retailer_members(retailer_id);
create index idx_customers_retailer on public.customers(retailer_id);
create index idx_customers_auth_user on public.customers(auth_user_id) where auth_user_id is not null;
create index idx_products_retailer_active on public.products(retailer_id, is_archived);
create index idx_sales_retailer_issued on public.sales(retailer_id, issued_at desc);
create index idx_sales_public_token on public.sales(public_token);
create index idx_sale_items_sale on public.sale_items(sale_id);
create index idx_sale_items_passport_token on public.sale_items(passport_token);
create index idx_receipt_deliveries_sale on public.receipt_deliveries(sale_id);
create index idx_warranties_retailer_status on public.warranties(retailer_id, status, expiry_date);
create index idx_warranty_claims_retailer_status on public.warranty_claims(retailer_id, status, created_at desc);
create index idx_product_activity_item on public.product_activity_events(sale_item_id, created_at asc);

create or replace function public.is_retailer_member(target_retailer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.retailer_members rm
    where rm.retailer_id = target_retailer_id and rm.user_id = auth.uid()
  );
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'platform_admin'
  );
$$;

create or replace function public.allocate_receipt_number(target_retailer_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prefix text;
  v_seq bigint;
begin
  update public.retailers
  set next_receipt_seq = next_receipt_seq + 1, updated_at = now()
  where id = target_retailer_id
  returning receipt_prefix, next_receipt_seq - 1 into v_prefix, v_seq;
  if not found then
    raise exception 'Retailer not found';
  end if;
  return format('%s-%s-%s', v_prefix, to_char(now(), 'YYYY'), lpad(v_seq::text, 6, '0'));
end;
$$;

alter table public.profiles enable row level security;
alter table public.retailers enable row level security;
alter table public.retailer_members enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.receipt_adjustments enable row level security;
alter table public.receipt_deliveries enable row level security;
alter table public.warranties enable row level security;
alter table public.warranty_claims enable row level security;
alter table public.product_activity_events enable row level security;

create policy "Users view own profile" on public.profiles
  for select using (id = auth.uid() or public.is_platform_admin());
create policy "Users update own profile" on public.profiles
  for update using (id = auth.uid());

create policy "Members view own retailer" on public.retailers
  for select using (public.is_retailer_member(id) or public.is_platform_admin());
create policy "Owners update own retailer" on public.retailers
  for update using (owner_id = auth.uid() or public.is_platform_admin());
create policy "Authenticated users can register retailer" on public.retailers
  for insert with check (owner_id = auth.uid());

create policy "Members view store roster" on public.retailer_members
  for select using (public.is_retailer_member(retailer_id) or public.is_platform_admin());

create policy "Retailer manages own customers" on public.customers
  for all using (public.is_retailer_member(retailer_id) or public.is_platform_admin())
  with check (public.is_retailer_member(retailer_id));
create policy "Customer views own linked records" on public.customers
  for select using (auth_user_id = auth.uid());

create policy "Retailer manages own products" on public.products
  for all using (public.is_retailer_member(retailer_id) or public.is_platform_admin())
  with check (public.is_retailer_member(retailer_id));

create policy "Retailer views own sales" on public.sales
  for select using (public.is_retailer_member(retailer_id) or public.is_platform_admin());
create policy "Customer views own linked sales" on public.sales
  for select using (
    exists (select 1 from public.customers c where c.id = sales.customer_id and c.auth_user_id = auth.uid())
  );

create policy "Retailer views own sale items" on public.sale_items
  for select using (public.is_retailer_member(retailer_id) or public.is_platform_admin());
create policy "Customer views own sale items" on public.sale_items
  for select using (
    exists (
      select 1 from public.sales s join public.customers c on c.id = s.customer_id
      where s.id = sale_items.sale_id and c.auth_user_id = auth.uid()
    )
  );

create policy "Retailer views adjustments" on public.receipt_adjustments
  for select using (public.is_retailer_member(retailer_id) or public.is_platform_admin());
create policy "Retailer creates adjustments" on public.receipt_adjustments
  for insert with check (public.is_retailer_member(retailer_id));

create policy "Retailer views own delivery logs" on public.receipt_deliveries
  for select using (public.is_retailer_member(retailer_id) or public.is_platform_admin());

create policy "Retailer views own warranties" on public.warranties
  for select using (public.is_retailer_member(retailer_id) or public.is_platform_admin());
create policy "Customer views own warranties" on public.warranties
  for select using (
    exists (select 1 from public.customers c where c.id = warranties.customer_id and c.auth_user_id = auth.uid())
  );

create policy "Retailer manages own claims" on public.warranty_claims
  for all using (public.is_retailer_member(retailer_id) or public.is_platform_admin())
  with check (public.is_retailer_member(retailer_id));
create policy "Customer views own claims" on public.warranty_claims
  for select using (submitted_by_user_id = auth.uid());

create policy "Retailer views own product activity" on public.product_activity_events
  for select using (public.is_retailer_member(retailer_id) or public.is_platform_admin());
create policy "Customer views own product activity" on public.product_activity_events
  for select using (
    exists (
      select 1 from public.sale_items si
      join public.sales s on s.id = si.sale_id
      join public.customers c on c.id = s.customer_id
      where si.id = product_activity_events.sale_item_id and c.auth_user_id = auth.uid()
    )
  );
