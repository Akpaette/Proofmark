import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.0';
const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'};
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 const url=new URL(req.url),token=url.searchParams.get('token'),passport=url.searchParams.get('passport');
 const headers={...corsHeaders,'Content-Type':'application/json','Cache-Control':'no-store'};
 if((!token&&!passport)||(token&&passport))return new Response(JSON.stringify({error:'Provide exactly one receipt or passport token'}),{status:400,headers});
 if((token&&!/^[a-f0-9]{64}$/.test(token))||(passport&&!/^[a-f0-9]{48}$/.test(passport)))return new Response(JSON.stringify({error:'Record not found'}),{status:404,headers});
 const projectUrl=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!projectUrl||!key)return new Response(JSON.stringify({error:'Service unavailable'}),{status:503,headers});
 const admin=createClient(projectUrl,key);
 if(token){
  const {data:sale,error}=await admin.from('sales').select('id,receipt_number,customer_name_snapshot,currency,subtotal_amount,discount_amount,tax_amount,total_amount,payment_method,payment_status,notes,issued_at,business_id').eq('public_token',token).maybeSingle();
  if(error||!sale)return new Response(JSON.stringify({error:'Receipt not found'}),{status:404,headers});
  const [{data:business},{data:items},{data:adjustments}]=await Promise.all([
   admin.from('businesses').select('display_name,phone,email,address_line1,logo_path,receipt_footer_message').eq('id',sale.business_id).single(),
   admin.from('sale_items').select('id,product_name_snapshot,brand_snapshot,model_snapshot,serial_or_reference,verification_source,quantity,unit_price,line_total,warranty_duration_months,passport_token,image_path_snapshot').eq('sale_id',sale.id),
   admin.from('receipt_adjustments').select('id,adjustment_type,amount,reason,reference_number,created_at').eq('sale_id',sale.id)
  ]);
  return new Response(JSON.stringify({sale,business,items:items??[],adjustments:adjustments??[]}),{status:200,headers});
 }
 const {data:item,error}=await admin.from('sale_items').select('id,sale_id,business_id,product_name_snapshot,brand_snapshot,model_snapshot,category_snapshot,description_snapshot,serial_or_reference,verification_source,quantity,unit_price,line_total,warranty_duration_months,passport_token,image_path_snapshot,created_at').eq('passport_token',passport).maybeSingle();
 if(error||!item)return new Response(JSON.stringify({error:'Product record not found'}),{status:404,headers});
 const [{data:warranty},{data:events},{data:business}]=await Promise.all([
  admin.from('warranties').select('start_date,expiry_date,status,coverage_terms').eq('sale_item_id',item.id).maybeSingle(),
  admin.from('product_activity_events').select('event_type,title,description,actor_label,created_at').eq('sale_item_id',item.id).order('created_at',{ascending:true}),
  admin.from('businesses').select('display_name,phone,email,address_line1,logo_path').eq('id',item.business_id).single()
 ]);
 return new Response(JSON.stringify({item,warranty,events:events??[],business}),{status:200,headers});
});