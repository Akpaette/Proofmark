import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.0';
const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:{...corsHeaders,'Content-Type':'application/json'}});
 try{
  const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),authorization=req.headers.get('Authorization');
  if(!url||!anon||!authorization)return new Response(JSON.stringify({error:'Authentication required'}),{status:401,headers:{...corsHeaders,'Content-Type':'application/json'}});
  const client=createClient(url,anon,{global:{headers:{Authorization:authorization}}});
  const {data:userData,error:userError}=await client.auth.getUser();
  if(userError||!userData.user)return new Response(JSON.stringify({error:'Invalid session'}),{status:401,headers:{...corsHeaders,'Content-Type':'application/json'}});
  const payload=await req.json();const businessId=payload.businessId??payload.retailerId;
  if(!businessId||!payload.customerName||!Array.isArray(payload.items)||payload.items.length===0)return new Response(JSON.stringify({error:'Business, customer and at least one item are required'}),{status:400,headers:{...corsHeaders,'Content-Type':'application/json'}});
  const {data,error:rpcError}=await client.rpc('create_sale_for_current_user',{p_business_id:businessId,p_payload:payload,p_request_key:payload.requestKey??crypto.randomUUID()});
  if(rpcError)throw rpcError;
  return new Response(JSON.stringify(data),{status:201,headers:{...corsHeaders,'Content-Type':'application/json'}});
 }catch(error){return new Response(JSON.stringify({error:error instanceof Error?error.message:'Sale creation failed'}),{status:400,headers:{...corsHeaders,'Content-Type':'application/json'}});}
});