import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.49.0';
const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'};
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers:{...corsHeaders,'Content-Type':'application/json'}});
 const projectUrl=Deno.env.get('SUPABASE_URL'),serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!projectUrl||!serviceKey)return new Response(JSON.stringify({error:'Delivery service is not configured'}),{status:503,headers:{...corsHeaders,'Content-Type':'application/json'}});
 const admin=createClient(projectUrl,serviceKey);
 const {saleId,channel,recipient}=await req.json();
 if(!saleId||!['whatsapp','email'].includes(channel)||!recipient)return new Response(JSON.stringify({error:'saleId, supported channel and recipient are required'}),{status:400,headers:{...corsHeaders,'Content-Type':'application/json'}});
 const providerConfigured=channel==='email'?Boolean(Deno.env.get('RESEND_API_KEY')):Boolean(Deno.env.get('WHATSAPP_ACCESS_TOKEN')&&Deno.env.get('WHATSAPP_PHONE_NUMBER_ID'));
 if(!providerConfigured)return new Response(JSON.stringify({error:`${channel} provider credentials are not configured. Delivery remains pending.`,status:'provider_not_configured'}),{status:503,headers:{...corsHeaders,'Content-Type':'application/json'}});
 return new Response(JSON.stringify({error:'Provider adapter is not implemented; message was not marked as sent.'}),{status:501,headers:{...corsHeaders,'Content-Type':'application/json'}});
});