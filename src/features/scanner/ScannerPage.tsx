import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Flashlight, Image as ImageIcon, ShieldCheck, FileText, History, Package } from 'lucide-react';
import { ProofmarkLogo } from '../../components/brand/ProofmarkLogo';

export const ScannerPage: React.FC = () => {
  const navigate = useNavigate();
  const [tokenInput, setTokenInput] = useState('');
  const [torchOn, setTorchOn] = useState(false);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    if (cleaned.startsWith('passport:')) {
      navigate(`/p/${cleaned.replace('passport:', '')}`);
    } else {
      navigate(`/r/${cleaned}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white px-4 py-6 flex flex-col">
      <div className="max-w-md w-full mx-auto flex-1 flex flex-col justify-between space-y-6">
        <div className="flex items-center justify-between">
          <ProofmarkLogo size="sm" inverted />
          <button type="button" onClick={() => navigate('/login')} className="text-xs text-slate-300 hover:text-white">
            Sign In
          </button>
        </div>

        <div className="space-y-4">
          <div className="relative rounded-3xl border border-slate-800 bg-slate-900 p-6 flex flex-col items-center justify-center min-h-[260px]">
            <div className="absolute top-4 left-4 h-7 w-7 border-t-4 border-l-4 border-brand-hover rounded-tl-lg" />
            <div className="absolute top-4 right-4 h-7 w-7 border-t-4 border-r-4 border-brand-hover rounded-tr-lg" />
            <div className="absolute bottom-4 left-4 h-7 w-7 border-b-4 border-l-4 border-brand-hover rounded-bl-lg" />
            <div className="absolute bottom-4 right-4 h-7 w-7 border-b-4 border-r-4 border-brand-hover rounded-br-lg" />
            <Camera className="h-10 w-10 text-slate-400 mb-2" />
            <p className="text-sm font-medium">Point camera at Proofmark QR</p>
            <p className="text-xs text-slate-400 mt-1">Zero app install required</p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTorchOn((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium ${
                  torchOn ? 'bg-brand text-white' : 'bg-slate-800 text-slate-200'
                }`}
              >
                <Flashlight className="h-3.5 w-3.5" />
                {torchOn ? 'Torch On' : 'Flashlight'}
              </button>
              <label className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 cursor-pointer">
                <ImageIcon className="h-3.5 w-3.5" />
                Gallery
                <input type="file" accept="image/*" className="hidden" />
              </label>
            </div>
          </div>

          <form onSubmit={handleLookup} className="flex gap-2">
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste receipt or passport token..."
              className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
            />
            <button type="submit" className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold hover:bg-brand-hover">
              Open
            </button>
          </form>

          <div className="divide-y divide-slate-800 rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden">
            {[
              { label: 'Proof of Ownership', icon: FileText, to: '/my/home' },
              { label: 'Product Information', icon: Package, to: '/my/products' },
              { label: 'Warranty Status', icon: ShieldCheck, to: '/my/warranties' },
              { label: 'Purchase History', icon: History, to: '/my/home' },
            ].map(({ label, icon: Icon, to }) => (
              <button
                key={label}
                type="button"
                onClick={() => navigate(to)}
                className="w-full flex items-center justify-between px-4 py-3.5 text-sm text-slate-100 hover:bg-slate-800/80"
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 text-verified" />
                  {label}
                </span>
                <span className="text-slate-500">›</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
