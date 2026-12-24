create or replace function public.set_business_slug()
returns trigger language plpgsql set search_path=''
as $$
declare v_base text;
begin
 if new.slug is null or trim(new.slug)='' then
  v_base:=lower(regexp_replace(trim(new.display_name),'[^a-zA-Z0-9]+','-','g'));
  new.slug:=coalesce(nullif(trim(both '-' from v_base),''),'business')||'-'||substr(gen_random_uuid()::text,1,8);
 end if;
 return new;
end; $$;
drop trigger if exists businesses_set_slug on public.businesses;
create trigger businesses_set_slug before insert on public.businesses
for each row execute function public.set_business_slug();

