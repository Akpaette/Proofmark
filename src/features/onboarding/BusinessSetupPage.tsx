import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../app/providers/AuthProvider';
import { businessSetupSchema, type BusinessSetupInput } from '../../lib/validation';
import { ProofmarkLogo } from '../../components/brand/ProofmarkLogo';
import { ErrorBanner, LoadingState, SuccessBanner } from '../../components/ui/StatePrimitives';

export const BusinessSetupPage: React.FC = () => {
 const navigate=useNavigate();
 const {retailer,loading,refreshRetailer}=useAuth();
 const [error,setError]=useState<string|null>(null);
 const [saved,setSaved]=useState<string|null>(null);
 const [saving,setSaving]=useState(false);
 const [form,setForm]=useState<BusinessSetupInput>({
  businessName:'',phone:'',email:'',address:'',currency:'NGN',taxRatePercent:0,
  receiptPrefix:'PM',defaultWarrantyMonths:12,
  receiptFooterMessage:'Thank you for your purchase! Keep this digital receipt for warranty support.',
  subscriptionPlan:'free_trial'
 });
 useEffect(()=>{
  if(!retailer)return;
  setForm({businessName:retailer.business_name,phone:retailer.phone,email:retailer.email,address:retailer.address??'',
   currency:(retailer.currency as BusinessSetupInput['currency'])||'NGN',taxRatePercent:retailer.tax_rate_percent??0,
   receiptPrefix:retailer.receipt_prefix||'PM',defaultWarrantyMonths:retailer.default_warranty_months??12,
   receiptFooterMessage:retailer.receipt_footer_message??'',subscriptionPlan:retailer.subscription_plan||'free_trial'});
 },[retailer]);
 if(loading)return <LoadingState label="Loading business profile..."/>;
 if(!retailer)return <div className="max-w-lg mx-auto p-6"><ErrorBanner message="No business is linked to this account. Please complete retailer registration."/></div>;
 const handleSave=async(e:React.FormEvent)=>{
  e.preventDefault();setError(null);setSaved(null);
  const parsed=businessSetupSchema.safeParse(form);
  if(!parsed.success){setError(parsed.error.issues[0]?.message??'Invalid settings.');return;}
  setSaving(true);
  try{
   const {error:saveError}=await supabase.rpc('update_business_setup',{
    p_business_id:retailer.id,p_display_name:parsed.data.businessName,p_owner_name:retailer.owner_name ?? '',
    p_email:parsed.data.email,p_phone:parsed.data.phone,p_address_line1:parsed.data.address,
    p_category:retailer.category,p_currency_code:parsed.data.currency,p_tax_rate_percent:parsed.data.taxRatePercent,
    p_receipt_prefix:parsed.data.receiptPrefix,p_default_warranty_months:parsed.data.defaultWarrantyMonths,
    p_receipt_footer_message:parsed.data.receiptFooterMessage
   });
   if(saveError)throw saveError;
   await refreshRetailer();setSaved('Business settings saved.');navigate('/app/dashboard',{replace:true});
  }catch(err){setError(err instanceof Error?err.message:'Failed to save setup.');}
  finally{setSaving(false);}
 };
 return <div className="min-h-screen bg-surface-canvas px-4 py-8"><div className="max-w-2xl mx-auto rounded-2xl bg-white p-6 sm:p-8 shadow-card border border-slate-200/80">
  <ProofmarkLogo/><h1 className="mt-4 text-xl font-bold text-surface-ink">Business Setup</h1>
  <div className="mt-3 space-y-2">{error&&<ErrorBanner message={error}/ >}{saved&&<SuccessBanner message={saved}/>}</div>
  <form onSubmit={handleSave} className="mt-5 space-y-4">
   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <input required value={form.businessName} onChange={e=>setForm({...form,businessName:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Business Name"/>
    <select value={form.currency} onChange={e=>setForm({...form,currency:e.target.value as BusinessSetupInput['currency']})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"><option value="NGN">NGN (₦)</option><option value="USD">USD ($)</option><option value="GBP">GBP (£)</option><option value="EUR">EUR (€)</option></select>
    <input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Business Phone"/>
    <input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Business Email"/>
    <input maxLength={6} value={form.receiptPrefix} onChange={e=>setForm({...form,receiptPrefix:e.target.value.toUpperCase()})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Receipt Prefix (PM)"/>
    <input type="number" min={0} max={120} value={form.defaultWarrantyMonths} onChange={e=>setForm({...form,defaultWarrantyMonths:Number(e.target.value)})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Warranty Months"/>
    <input type="number" min={0} max={100} step="0.01" value={form.taxRatePercent} onChange={e=>setForm({...form,taxRatePercent:Number(e.target.value)})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Tax Rate (%)"/>
    <input value={form.address} onChange={e=>setForm({...form,address:e.target.value})} className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2" placeholder="Business Address"/>
   </div>
   <textarea rows={3} value={form.receiptFooterMessage} onChange={e=>setForm({...form,receiptFooterMessage:e.target.value})} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Receipt footer message"/>
   <button type="submit" disabled={saving} className="w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">{saving?'Saving Setup...':'Save & Continue'}</button>
  </form>
 </div></div>;
};
