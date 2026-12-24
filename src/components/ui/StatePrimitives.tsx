import React from 'react';
import { AlertCircle, CheckCircle2, Inbox, Loader2 } from 'lucide-react';

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-12 text-surface-muted" role="status">
    <Loader2 className="h-6 w-6 animate-spin text-brand mb-2" />
    <p className="text-sm">{label}</p>
  </div>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800" role="alert">
    <div className="flex items-start gap-2.5">
      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button type="button" onClick={onRetry} className="shrink-0 font-medium text-red-700 underline hover:text-red-900">
        Retry
      </button>
    )}
  </div>
);

export const SuccessBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-verified-soft p-3.5 text-sm text-emerald-900" role="status">
    <CheckCircle2 className="h-4 w-4 shrink-0 text-verified" />
    <span>{message}</span>
  </div>
);

export const EmptyState: React.FC<{ title: string; description: string; action?: React.ReactNode }> = ({
  title,
  description,
  action,
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
    <Inbox className="h-8 w-8 text-slate-400 mb-2" />
    <h3 className="text-sm font-semibold text-surface-ink">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-surface-muted">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
