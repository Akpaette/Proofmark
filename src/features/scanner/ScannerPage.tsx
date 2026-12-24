import React,{useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Camera,ShieldCheck} from 'lucide-react';
import {ProofmarkLogo} from '../../components/brand/ProofmarkLogo';

export const ScannerPage:React.FC=()=>{
 const navigate=useNavigate();const [tokenInput,setTokenInput]=useState('');
 const handleLookup=(e:React.FormEvent)=>{
  e.preventDefault();const value=tokenInput.trim();if(!value)return;
  if(value.startsWith('passport:')){navigate(`/p/${value.slice(9)}`);return;}
  try{
   const parsed=new URL(value);const parts=parsed.pathname.split('/').filter(Boolean);
   const receiptIndex=parts.lastIndexOf('r'),passportIndex=parts.lastIndexOf('p');
   if(receiptIndex>=0&&parts[receiptIndex+1]){navigate(`/r/${parts[receiptIndex+1]}`);return;}
   if(passportIndex>=0&&parts[passportIndex+1]){navigate(`/p/${parts[passportIndex+1]}`);return;}
  }catch{/* The input may be a raw token rather than a URL. */}
  navigate(`/r/${value}`);
 };
 return <div className="min-h-screen bg-slate-950 text-white px-4 py-6 flex flex-col"><div className="max-w-md w-full mx-auto flex-1 flex flex-col justify-between space-y-6">
  <div className="flex items-center justify-between"><ProofmarkLogo size="sm" inverted/><button type="button" onClick={()=>navigate('/login')} className="text-xs text-slate-300 hover:text-white">Sign In</button></div>
  <div className="space-y-4">
   <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 flex flex-col items-center justify-center min-h-[220px] text-center">
    <Camera className="h-10 w-10 text-slate-400 mb-3"/><p className="text-sm font-medium">Open a Proofmark QR link</p>
    <p className="text-xs text-slate-400 mt-2 max-w-xs">Camera scanning is not enabled in this MVP yet. Use the receipt or product-passport link, or paste its token below.</p>
   </div>
   <form onSubmit={handleLookup} className="space-y-2"><input type="text" required value={tokenInput} onChange={e=>setTokenInput(e.target.value)} placeholder="Paste receipt URL or token..." className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-3 text-sm text-white placeholder:text-slate-500"/>
    <button type="submit" className="w-full rounded-xl bg-brand px-4 py-3 text-sm font-semibold hover:bg-brand-hover">Open Record</button>
   </form>
   <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 flex items-start gap-3"><ShieldCheck className="h-5 w-5 text-verified shrink-0"/><p className="text-xs text-slate-300">Guest access is available. You do not need to create an account to view a retailer-recorded receipt or product record.</p></div>
  </div>
 </div></div>;
};
