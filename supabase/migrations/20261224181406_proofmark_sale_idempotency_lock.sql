do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('public.create_sale_for_current_user(uuid,jsonb,text)'::regprocedure);
 if position('pg_advisory_xact_lock' in v_def)=0 then
  v_def:=replace(v_def,
   ' select * into v_existing from public.sales where business_id=p_business_id and request_key=p_request_key;',
   ' perform pg_advisory_xact_lock(hashtextextended(p_business_id::text || '':'' || p_request_key, 0));'||chr(10)||
   ' select * into v_existing from public.sales where business_id=p_business_id and request_key=p_request_key;');
  if position('pg_advisory_xact_lock' in v_def)=0 then raise exception 'Could not patch idempotency lock into sale function'; end if;
  execute v_def;
 end if;
end $$;
