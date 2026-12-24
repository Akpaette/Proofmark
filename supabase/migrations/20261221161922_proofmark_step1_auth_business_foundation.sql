
-- Proofmark Step 1: identity, retailer tenancy, and business onboarding.
create extension if not exists pgcrypto;

do $$ begin
  create type public.business_role as enum ('owner', 'admin', 'manager', 'cashier', 'viewer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.business_status as enum ('pending_setup', 'active', 'suspended', 'closed');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_length check (full_name is null or char_length(full_name) between 1 and 160),
  constraint profiles_phone_length check (phone is null or char_length(phone) <= 32)
);

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null,
  display_name text not null,
  owner_name text,
  email text not null,
  phone text,
  country_code char(2),
  address_line1 text,
  address_line2 text,
  city text,
  state_region text,
  postal_code text,
  category text,
  logo_path text,
  currency_code char(3) not null default 'NGN',
  receipt_footer text,
  default_warranty_days integer not null default 0,
  status public.business_status not null default 'pending_setup',
  onboarding_completed boolean not null default false,
  setup_completed_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint businesses_name_length check (char_length(trim(legal_name)) between 2 and 180),
  constraint businesses_display_name_length check (char_length(trim(display_name)) between 2 and 120),
  constraint businesses_email_format check (position('@' in email) > 1),
  constraint businesses_warranty_nonnegative check (default_warranty_days >= 0 and default_warranty_days <= 36500),
  constraint businesses_currency_format check (currency_code ~ '^[A-Z]{3}$'),
  constraint businesses_country_format check (country_code is null or country_code ~ '^[A-Z]{2}$')
);

create table if not exists public.business_memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.business_role not null default 'viewer',
  is_active boolean not null default true,
  invited_by uuid references auth.users(id),
  joined_at timestamptz not null default now(),
  unique (business_id, user_id),
  unique (business_id, id)
);

create table if not exists public.business_invitations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  email text not null,
  role public.business_role not null,
  token_hash text not null unique,
  invited_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invitation_email_format check (position('@' in email) > 1),
  constraint invitation_expiry check (expires_at > created_at)
);

create index if not exists business_memberships_user_active_idx
  on public.business_memberships(user_id, business_id) where is_active;
create index if not exists business_memberships_business_role_idx
  on public.business_memberships(business_id, role) where is_active;
create index if not exists businesses_created_by_idx on public.businesses(created_by);
create index if not exists businesses_status_idx on public.businesses(status);
create index if not exists business_invitations_business_email_idx
  on public.business_invitations(business_id, lower(email));

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists businesses_set_updated_at on public.businesses;
create trigger businesses_set_updated_at before update on public.businesses
for each row execute function public.set_updated_at();

-- Automatically provision a profile for every newly-created Auth user.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    nullif(trim(coalesce(new.phone, new.raw_user_meta_data ->> 'phone', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_proofmark on auth.users;
create trigger on_auth_user_created_proofmark
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create or replace function public.has_business_role(
  p_business_id uuid,
  p_roles public.business_role[] default array['owner','admin','manager','cashier','viewer']::public.business_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_memberships m
    where m.business_id = p_business_id
      and m.user_id = (select auth.uid())
      and m.is_active
      and m.role = any(p_roles)
  );
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'platform_role') = 'admin', false);
$$;

-- Atomic initial business creation: caller becomes the first owner.
create or replace function public.create_business_for_current_user(
  p_legal_name text,
  p_display_name text,
  p_email text,
  p_phone text default null,
  p_country_code text default null,
  p_category text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_business_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if nullif(trim(p_legal_name), '') is null
     or nullif(trim(p_display_name), '') is null
     or nullif(trim(p_email), '') is null
     or position('@' in p_email) <= 1 then
    raise exception 'Valid business name, display name, and email are required'
      using errcode = '22023';
  end if;

  if p_country_code is not null and upper(p_country_code) !~ '^[A-Z]{2}$' then
    raise exception 'Country code must be ISO 3166-1 alpha-2'
      using errcode = '22023';
  end if;

  insert into public.businesses (
    legal_name, display_name, email, phone, country_code,
    category, created_by, status
  ) values (
    trim(p_legal_name), trim(p_display_name), lower(trim(p_email)),
    nullif(trim(coalesce(p_phone, '')), ''),
    case when p_country_code is null then null else upper(trim(p_country_code)) end,
    nullif(trim(coalesce(p_category, '')), ''),
    v_user_id, 'pending_setup'
  )
  returning id into v_business_id;

  insert into public.business_memberships (business_id, user_id, role)
  values (v_business_id, v_user_id, 'owner');

  return v_business_id;
end;
$$;

revoke all on function public.create_business_for_current_user(text,text,text,text,text,text) from public;
grant execute on function public.create_business_for_current_user(text,text,text,text,text,text) to authenticated;
revoke all on function public.has_business_role(uuid, public.business_role[]) from public;
grant execute on function public.has_business_role(uuid, public.business_role[]) to authenticated;
revoke all on function public.is_platform_admin() from public;
grant execute on function public.is_platform_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_memberships enable row level security;
alter table public.business_invitations enable row level security;

drop policy if exists profiles_select_self on public.profiles;
create policy profiles_select_self on public.profiles
for select to authenticated using (id = (select auth.uid()));

drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self on public.profiles
for insert to authenticated with check (id = (select auth.uid()));

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists businesses_select_members on public.businesses;
create policy businesses_select_members on public.businesses
for select to authenticated
using (
  public.has_business_role(id, array['owner','admin','manager','cashier','viewer']::public.business_role[])
  or public.is_platform_admin()
);

-- Business updates are intentionally not exposed directly to clients.
-- Future business-setting changes will use a validated Edge Function/RPC.

drop policy if exists memberships_select_same_business on public.business_memberships;
create policy memberships_select_same_business on public.business_memberships
for select to authenticated
using (
  user_id = (select auth.uid())
  or public.has_business_role(business_id, array['owner','admin']::public.business_role[])
  or public.is_platform_admin()
);

-- Membership writes and invitation acceptance are reserved for trusted server workflows.
drop policy if exists invitations_select_admins on public.business_invitations;
create policy invitations_select_admins on public.business_invitations
for select to authenticated
using (
  public.has_business_role(business_id, array['owner','admin']::public.business_role[])
  or public.is_platform_admin()
);

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.businesses to authenticated;
grant select on public.business_memberships to authenticated;
grant select on public.business_invitations to authenticated;

comment on table public.businesses is 'Proofmark retailer tenants. Protected fields are changed only through trusted server workflows.';
comment on table public.business_memberships is 'User-to-business membership and role assignments; RLS enforces tenant boundaries.';
comment on function public.create_business_for_current_user(text,text,text,text,text,text) is 'Atomically creates a pending retailer business and assigns the authenticated caller as owner.';

