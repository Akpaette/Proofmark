import React, { useState } from 'react';
import { Check, Copy, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { VerificationSource } from '../../types/database.types';

interface Props {
  name: string;
  brand?: string | null;
  model?: string | null;
  serialOrReference?: string | null;
  imageUrl?: string | null;
  verificationSource: VerificationSource;
  warrantyStart?: string;
  warrantyExpiry?: string;
  remainingPercent?: number;
  onClaimSupport?: () => void;
}

export const ProductPassportCard: React.FC<Props> = ({
  name,
  brand,
  model,
  serialOrReference,
  imageUrl,
  verificationSource,
  warrantyStart,
  warrantyExpiry,
  remainingPercent = 0,
  onClaimSupport,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!serialOrReference) return;
    await navigator.clipboard?.writeText(serialOrReference);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const isIndependent = verificationSource === 'independently_verified';

  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-card p-5 space-y-4">
      <div className="flex items-start gap-4">
        <div className="h-16 w-16 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-xs text-slate-400">
          {imageUrl ? <img src={imageUrl} alt={name} className="h-full w-full object-cover" /> : 'No image'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-surface-ink truncate">{name}</h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                isIndependent ? 'bg-verified-soft text-verified' : 'bg-brand-soft text-brand'
              }`}
            >
              {isIndependent ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
              {isIndependent ? 'Independently Verified' : 'Retailer-Supplied Info'}
            </span>
          </div>
          <p className="text-xs text-surface-muted mt-0.5">
            {[brand, model].filter(Boolean).join(' • ') || 'Standard Product Record'}
          </p>
          {serialOrReference && (
            <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1 text-xs font-mono text-surface-ink">
              <span>SN: {serialOrReference}</span>
              <button type="button" onClick={handleCopy} className="text-brand hover:underline inline-flex items-center gap-1">
                {copied ? <Check className="h-3.5 w-3.5 text-verified" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}
        </div>
      </div>

      {warrantyStart && warrantyExpiry && (
        <div className="rounded-xl bg-slate-50 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-surface-ink">Warranty Coverage</span>
            <span className="text-verified font-medium">{remainingPercent}% remaining</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div className="h-full rounded-full bg-verified transition-all" style={{ width: `${remainingPercent}%` }} />
          </div>
          <div className="flex items-center justify-between text-[11px] text-surface-muted">
            <span>Start: {warrantyStart}</span>
            <span>Expires: {warrantyExpiry}</span>
          </div>
        </div>
      )}

      {onClaimSupport && (
        <button
          type="button"
          onClick={onClaimSupport}
          className="w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Claim / Request Support
        </button>
      )}
    </div>
  );
};
