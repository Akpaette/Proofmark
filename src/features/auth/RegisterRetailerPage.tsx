import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { registerRetailerSchema } from '../../lib/validation';
import { ProofmarkLogo } from '../../components/brand/ProofmarkLogo';
import { ErrorBanner, SuccessBanner } from '../../components/ui/StatePrimitives';

export const RegisterRetailerPage: React.FC = () => {
 const [form,setForm] = useState({businessName:'',ownerName:'',email:'',phone:'',country:'Nigeria',address:'',category:'Electronics & Appliances',password:'',acceptTerms:false});
 const [error,setError] = useState<string|null>(null);
 const [notice,setNotice] = useState<string|null>(null);
 const [submitting,setSubmitting] = useState(false);

 const handleSubmit = async (e:React.FormEvent) => {
  e.preventDefault(); setError(null); setNotice(null);
  const parsed=registerRetailerSchema.safeParse(form);
  if(!parsed.success){setError(parsed.error.issues[0]?.message ?? 'Please check your details.');return;}
  setSubmitting(true);
  try{
   const countryCode:Record<string,string>={Nigeria:'NG',Ghana:'GH',Kenya:'KE',SouthAfrica:'ZA',UnitedKingdom:'GB',UnitedStates:'US'};
   const {data:authData,error:signUpError}=await supabase.auth.signUp({
    email:parsed.data.email,password:parsed.data.password,
    options:{data:{full_name:parsed.data.ownerName,phone:parsed.data.phone,pending_business:{
     legal_name:parsed.data.businessName,display_name:parsed.data.businessName,email:parsed.data.email,
     phone:parsed.data.phone,country_code:countryCode[parsed.data.country] ?? 'NG',category:parsed.data.category,
     address_line1:parsed.data.address,owner_name:parsed.data.ownerName
    }}}
   });
   if(signUpError) throw signUpError;
   if(!authData.session){
    setNotice('Your account has been created. Check your email to verify your address, then sign in to complete business setup. Your business details are saved with the registration.');
    return;
   }
   const {data:businessId,error:createError}=await supabase.rpc('create_business_for_current_user',{
    p_legal_name:parsed.data.businessName,p_display_name:parsed.data.businessName,
    p_email:parsed.data.email,p_phone:parsed.data.phone,
    p_country_code:countryCode[parsed.data.country] ?? 'NG',p_category:parsed.data.category
   });
   if(createError) throw createError;
   const {error:updateError}=await supabase.rpc('update_business_setup',{
    p_business_id:businessId,p_display_name:parsed.data.businessName,p_owner_name:parsed.data.ownerName,
    p_email:parsed.data.email,p_phone:parsed.data.phone,p_address_line1:parsed.data.address,
    p_category:parsed.data.category,p_currency_code:'NGN',p_tax_rate_percent:0,
    p_receipt_prefix:'PM',p_default_warranty_months:12,
    p_receipt_footer_message:'Thank you for your purchase! Keep this digital receipt for warranty support.'
   });
   if(updateError) throw updateError;
   window.location.assign('/app/dashboard');
  }catch(err){
   const authError=err as {message?:string;code?:string;status?:number};
   const message=(authError?.message ?? '').toLowerCase();
   if(authError?.code==='over_email_send_rate_limit'||message.includes('email rate limit exceeded')){
    setError('We cannot send your verification email right now because Proofmark’s email provider has reached its sending limit. Please do not keep retrying. Try again later, or contact Proofmark support while we configure dedicated email delivery.');
   }else if(authError?.code==='email_address_not_authorized'||message.includes('email address not authorized')){
    setError('Proofmark’s current email service cannot send to this address yet. Dedicated email delivery needs to be configured before public retailer registration can work reliably.');
   }else{
    setError(err instanceof Error?err.message:'Registration failed. Please check your details and try again.');
   }
  }
  finally{setSubmitting(false);}
 };

 return <div className="min-h-screen bg-surface-canvas px-4 py-8 flex items-center justify-center">
  <div className="w-full max-w-lg rounded-2xl bg-white p-6 sm:p-8 shadow-card border border-slate-200/80">
   <ProofmarkLogo showTagline/>
   <h1 className="mt-5 text-xl font-bold text-surface-ink">Create Retailer Account</h1>
   {error&&<div className="mt-4"><ErrorBanner message={error}/></div>}
   {notice&&<div className="mt-4"><SuccessBanner message={notice}/></div>}
   <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
     <input required placeholder="Business Name" value={form.businessName} onChange={e=>setForm({...form,businessName:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"/>
     <input required placeholder="Owner Full Name" value={form.ownerName} onChange={e=>setForm({...form,ownerName:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"/>
     <input required type="email" placeholder="Email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"/>
     <input required type="tel" placeholder="Phone / WhatsApp" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"/>
     <select value={form.country} onChange={e=>setForm({...form,country:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
      <option>Nigeria</option><option>Ghana</option><option>Kenya</option><option>SouthAfrica</option><option>UnitedKingdom</option><option>UnitedStates</option>
     </select>
     <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
      <option>Electronics & Appliances</option><option>Fashion & Apparel</option><option>Furniture & Home</option><option>General Retail</option>
     </select>
    </div>
    <input required placeholder="Business Address" value={form.address} onChange={e=>setForm({...form,address:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/>
    <input required type="password" minLength={8} placeholder="Password (8+ chars)" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"/>
    <label className="flex items-start gap-2 text-xs text-surface-muted"><input type="checkbox" checked={form.acceptTerms} onChange={e=>setForm({...form,acceptTerms:e.target.checked})} className="mt-0.5"/><span>I accept Proofmark terms and confirm receipts reflect retailer-recorded sales.</span></label>
    <button type="submit" disabled={submitting} className="w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">{submitting?'Creating Account...':'Create Retailer Account'}</button>
   </form>
   <div className="mt-4 flex justify-between text-xs text-surface-muted"><Link to="/login" className="text-brand font-medium hover:underline">Sign in</Link><Link to="/scan" className="hover:underline">Continue as Guest</Link></div>
  </div>
 </div>;
};
