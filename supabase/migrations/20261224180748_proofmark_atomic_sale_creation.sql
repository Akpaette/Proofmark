
alter table public.sales add column if not exists request_key text;
create unique index if not exists sales_business_request_key_key on public.sales(business_id, request_key) where request_key is not null;

create or replace function public.create_sale_for_current_user(
 p_business_id uuid,
 p_payload jsonb,
 p_request_key text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
 v_user_id uuid := auth.uid();
 v_business public.businesses%rowtype;
 v_existing public.sales%rowtype;
 v_customer_id uuid;
 v_receipt_number text;
 v_sale public.sales%rowtype;
 v_item jsonb;
 v_product public.products%rowtype;
 v_sale_item public.sale_items%rowtype;
 v_qty integer;
 v_unit numeric(12,2);
 v_line_discount numeric(12,2);
 v_line_total numeric(12,2);
 v_warranty_months integer;
 v_subtotal numeric(12,2) := 0;
 v_items_discount numeric(12,2) := 0;
 v_order_discount numeric(12,2) := 0;
 v_tax numeric(12,2) := 0;
 v_total numeric(12,2) := 0;
 v_channels jsonb;
 v_channel text;
 v_recipient text;
 v_start date := current_date;
 v_expiry date;
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_request_key is null or length(trim(p_request_key)) < 12 then
  raise exception 'A valid idempotency request key is required' using errcode='22023';
 end if;
 if not public.has_business_role(p_business_id,array['owner','admin','manager','cashier']::public.business_role[]) then
  raise exception 'Not authorised for this business' using errcode='42501';
 end if;
 select * into v_existing from public.sales where business_id=p_business_id and request_key=p_request_key;
 if found then return jsonb_build_object('saleId',v_existing.id,'receiptNumber',v_existing.receipt_number,'publicToken',v_existing.public_token,'duplicate',true); end if;
 select * into v_business from public.businesses where id=p_business_id;
 if not found or v_business.status <> 'active' then raise exception 'Business is not active' using errcode='22023'; end if;
 if coalesce(trim(p_payload->>'customerName'),'') = '' then raise exception 'Customer name is required' using errcode='22023'; end if;
 if jsonb_typeof(p_payload->'items') <> 'array' or jsonb_array_length(p_payload->'items') = 0 then
  raise exception 'At least one sale item is required' using errcode='22023';
 end if;

 if coalesce(trim(p_payload->>'customerEmail'),'') <> '' or coalesce(trim(p_payload->>'customerWhatsapp'),'') <> '' then
  select id into v_customer_id from public.customers
  where business_id=p_business_id and (
    (nullif(trim(p_payload->>'customerEmail'),'') is not null and lower(email)=lower(trim(p_payload->>'customerEmail')))
    or (nullif(trim(p_payload->>'customerWhatsapp'),'') is not null and whatsapp_phone=trim(p_payload->>'customerWhatsapp'))
  ) order by created_at limit 1;
  if v_customer_id is null then
   insert into public.customers(business_id,full_name,whatsapp_phone,email)
   values(p_business_id,trim(p_payload->>'customerName'),nullif(trim(p_payload->>'customerWhatsapp'),''),nullif(lower(trim(p_payload->>'customerEmail')),''))
   returning id into v_customer_id;
  end if;
 end if;

 for v_item in select value from jsonb_array_elements(p_payload->'items') loop
  v_qty := greatest(1,coalesce((v_item->>'quantity')::integer,1));
  v_unit := greatest(0,coalesce((v_item->>'unitPrice')::numeric,0));
  v_line_discount := greatest(0,coalesce((v_item->>'discountAmount')::numeric,0));
  if v_line_discount > v_qty*v_unit then raise exception 'Line discount exceeds item value' using errcode='22023'; end if;
  v_line_total := round(v_qty*v_unit-v_line_discount,2);
  v_subtotal := v_subtotal + v_qty*v_unit;
  v_items_discount := v_items_discount + v_line_discount;
 end loop;
 v_order_discount := greatest(0,coalesce((p_payload->>'discountAmount')::numeric,0));
 if v_order_discount > v_subtotal-v_items_discount then raise exception 'Order discount exceeds sale value' using errcode='22023'; end if;
 v_tax := round(greatest(0,v_subtotal-v_items_discount-v_order_discount)*v_business.tax_rate_percent/100,2);
 v_total := round(v_subtotal-v_items_discount-v_order_discount+v_tax,2);

 update public.businesses set next_receipt_seq=next_receipt_seq+1,updated_at=now()
 where id=p_business_id returning format('%s-%s-%s',receipt_prefix,to_char(now(),'YYYY'),lpad((next_receipt_seq-1)::text,6,'0')) into v_receipt_number;

 insert into public.sales(
  business_id,customer_id,created_by,receipt_number,request_key,customer_name_snapshot,
  customer_whatsapp_snapshot,customer_email_snapshot,currency,subtotal_amount,discount_amount,
  tax_amount,total_amount,payment_method,payment_status,notes
 ) values (
  p_business_id,v_customer_id,v_user_id,v_receipt_number,p_request_key,trim(p_payload->>'customerName'),
  nullif(trim(p_payload->>'customerWhatsapp'),''),nullif(lower(trim(p_payload->>'customerEmail')),''),
  v_business.currency_code,v_subtotal,v_items_discount+v_order_discount,v_tax,v_total,
  coalesce(p_payload->>'paymentMethod','cash'),'paid',nullif(trim(p_payload->>'notes'),'')
 ) returning * into v_sale;

 for v_item in select value from jsonb_array_elements(p_payload->'items') loop
  v_qty := greatest(1,coalesce((v_item->>'quantity')::integer,1));
  v_unit := greatest(0,coalesce((v_item->>'unitPrice')::numeric,0));
  v_line_discount := greatest(0,coalesce((v_item->>'discountAmount')::numeric,0));
  v_line_total := round(v_qty*v_unit-v_line_discount,2);
  v_warranty_months := greatest(0,coalesce((v_item->>'warrantyDurationMonths')::integer,v_business.default_warranty_months));
  if nullif(v_item->>'productId','') is not null then
   select * into v_product from public.products where id=(v_item->>'productId')::uuid and business_id=p_business_id and not is_archived;
   if not found then raise exception 'Selected product does not belong to this business' using errcode='22023'; end if;
  end if;
  insert into public.sale_items(
   sale_id,business_id,product_id,product_name_snapshot,brand_snapshot,model_snapshot,category_snapshot,
   description_snapshot,serial_or_reference,verification_source,quantity,unit_price,discount_amount,
   line_total,warranty_duration_months
  ) values (
   v_sale.id,p_business_id,case when v_product.id is null then null else v_product.id end,
   coalesce(nullif(trim(v_item->>'productName'),''),v_product.name,'Item'),
   v_product.brand,v_product.model,v_product.category,v_product.description,
   nullif(trim(v_item->>'serialOrReference'),''),'retailer_recorded',v_qty,v_unit,v_line_discount,v_line_total,v_warranty_months
  ) returning * into v_sale_item;
  v_product := null;
  v_expiry := (v_start + make_interval(months=>v_warranty_months))::date;
  insert into public.warranties(sale_item_id,sale_id,business_id,customer_id,start_date,expiry_date,status,coverage_terms)
  values(v_sale_item.id,v_sale.id,p_business_id,v_customer_id,v_start,v_expiry,
   case when v_warranty_months>0 then 'active' else 'expired' end,
   format('%s-month retailer-recorded warranty',v_warranty_months));
  insert into public.product_activity_events(sale_item_id,business_id,event_type,title,description,actor_label)
  values
   (v_sale_item.id,p_business_id,'purchased','Purchased & Recorded',format('Receipt %s issued by %s.',v_sale.receipt_number,v_business.display_name),v_business.display_name),
   (v_sale_item.id,p_business_id,'warranty_activated','Warranty Recorded',format('%s months coverage from %s.',v_warranty_months,v_start), 'Proofmark');
 end loop;

 v_channels := coalesce(p_payload->'channels','[]'::jsonb);
 for v_channel in select jsonb_array_elements_text(v_channels) loop
  v_recipient := case when v_channel='whatsapp' then nullif(trim(p_payload->>'customerWhatsapp'),'')
                      when v_channel='email' then nullif(lower(trim(p_payload->>'customerEmail')),'') else null end;
  if v_recipient is not null then
   insert into public.receipt_deliveries(sale_id,business_id,channel,recipient,status,idempotency_key)
   values(v_sale.id,p_business_id,v_channel,v_recipient,'queued',v_sale.id::text||':'||v_channel||':'||v_recipient)
   on conflict(idempotency_key) do nothing;
  end if;
 end loop;
 return jsonb_build_object('saleId',v_sale.id,'receiptNumber',v_sale.receipt_number,'publicToken',v_sale.public_token,'duplicate',false);
end;
$$;
revoke all on function public.create_sale_for_current_user(uuid,jsonb,text) from public, anon;
grant execute on function public.create_sale_for_current_user(uuid,jsonb,text) to authenticated;

