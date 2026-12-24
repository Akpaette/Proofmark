drop policy if exists businesses_update_setup on public.businesses;
create policy businesses_update_setup on public.businesses for update to authenticated
using(public.has_business_role(id,array['owner','admin']::public.business_role[]))
with check(public.has_business_role(id,array['owner','admin']::public.business_role[]));
create or replace function public.update_business_setup(
 p_business_id uuid,p_display_name text,p_owner_name text,p_email text,p_phone text,p_address_line1 text,
 p_category text,p_currency_code text,p_tax_rate_percent numeric,p_receipt_prefix text,
 p_default_warranty_months integer,p_receipt_footer_message text
) returns void language plpgsql security invoker set search_path=''
as $$
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if not public.has_business_role(p_business_id,array['owner','admin']::public.business_role[]) then raise exception 'Not authorised to update this business' using errcode='42501'; end if;
 if nullif(trim(p_display_name),'') is null or position('@' in p_email)<=1 then raise exception 'A business name and valid email are required' using errcode='22023'; end if;
 if p_currency_code !~ '^[A-Z]{3}$' or p_tax_rate_percent<0 or p_tax_rate_percent>100 or p_default_warranty_months<0 or p_default_warranty_months>120 or p_receipt_prefix !~ '^[A-Z]{2,6}$' then raise exception 'Invalid business settings' using errcode='22023'; end if;
 update public.businesses set display_name=trim(p_display_name),legal_name=trim(p_display_name),owner_name=nullif(trim(p_owner_name),''),
 email=lower(trim(p_email)),phone=nullif(trim(coalesce(p_phone,'')),''),address_line1=nullif(trim(coalesce(p_address_line1,'')),''),
 category=nullif(trim(coalesce(p_category,'')),''),currency_code=p_currency_code,tax_rate_percent=p_tax_rate_percent,
 receipt_prefix=p_receipt_prefix,default_warranty_months=p_default_warranty_months,default_warranty_days=p_default_warranty_months*30,
 receipt_footer_message=nullif(trim(coalesce(p_receipt_footer_message,'')),''),onboarding_completed=true,status='active',
 setup_completed_at=now(),updated_at=now() where id=p_business_id;
 if not found then raise exception 'Business not found'; end if;
end; $$;
revoke all on function public.update_business_setup(uuid,text,text,text,text,text,text,text,numeric,text,integer,text) from public,anon;
grant execute on function public.update_business_setup(uuid,text,text,text,text,text,text,text,numeric,text,integer,text) to authenticated;
revoke all on function public.create_business_for_current_user(text,text,text,text,text,text) from public,anon;
grant execute on function public.create_business_for_current_user(text,text,text,text,text,text) to authenticated;
revoke all on function public.handle_new_auth_user() from public,anon,authenticated;
revoke all on function public.has_business_role(uuid,public.business_role[]) from public,anon;
grant execute on function public.has_business_role(uuid,public.business_role[]) to authenticated;
create or replace function public.is_platform_admin()
returns boolean language sql stable security invoker set search_path=''
as $$ select coalesce((auth.jwt()->'app_metadata'->>'platform_role')='admin',false); $$;
revoke all on function public.is_platform_admin() from public,anon;
grant execute on function public.is_platform_admin() to authenticated;

