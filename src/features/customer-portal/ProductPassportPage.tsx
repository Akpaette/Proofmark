import React,{useEffect,useState} from 'react';
import {useParams} from 'react-router-dom';
import {ProofmarkLogo} from '../../components/brand/ProofmarkLogo';
import {ErrorBanner,LoadingState} from '../../components/ui/StatePrimitives';
import {ProductPassportCard} from '../../components/product/ProductPassportCard';
interface PassportData{item:{product_name_snapshot:string;brand_snapshot:string|null;model_snapshot:string|null;serial_or_reference:string|null;verification_source:'retailer_recorded'|'independently_verified';description_snapshot:string|null};warranty:{start_date:string;expiry_date:string;status:string;coverage_terms:string|null}|null;business:{display_name:string;phone:string|null;email:string;address_line1:string|null}}
export const ProductPassportPage:React.FC=()=>{
 const {passportToken}=useParams<{passportToken:string}>();
 const [data,setData]=useState<PassportData|null>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState<string|null>(null);
 useEffect(()=>{if(!passportToken)return;fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/public-receipt?passport=${encodeURIComponent(passportToken)}`,{headers:{apikey:import.meta.env.VITE_SUPABASE_ANON_KEY}})
  .then(async r=>{if(!r.ok)throw new Error('Product record not found.');return await r.json() as PassportData;})
  .then(setData).catch(e=>setError(e instanceof Error?e.message:'Unable to load product record.')).finally(()=>setLoading(false));},[passportToken]);
 if(loading)return <LoadingState label="Loading product record..."/>;
 if(error||!data)return <div className="max-w-md mx-auto p-6"><ErrorBanner message={error??'Product record unavailable.'}/></div>;
 return <div className="min-h-screen bg-surface-canvas px-4 py-8"><div className="max-w-xl mx-auto space-y-5"><ProofmarkLogo/><div><p className="text-xs text-surface-muted">Retailer-recorded product information</p><h1 className="text-xl font-bold text-surface-ink">{data.business.display_name}</h1></div>
  <ProductPassportCard name={data.item.product_name_snapshot} brand={data.item.brand_snapshot} model={data.item.model_snapshot} serialOrReference={data.item.serial_or_reference} verificationSource={data.item.verification_source} warrantyStart={data.warranty?.start_date} warrantyExpiry={data.warranty?.expiry_date}/>
  {data.item.description_snapshot&&<p className="rounded-xl bg-white p-4 text-sm text-surface-muted">{data.item.description_snapshot}</p>}
  {data.warranty&&<p className="text-xs text-surface-muted">Warranty status: {data.warranty.status}. {data.warranty.coverage_terms??''}</p>}
 </div></div>;
};
