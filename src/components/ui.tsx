'use client';

import React from 'react';
import { X } from 'lucide-react';

export function formatMoney(val: number | null | undefined, currency = 'SAR'): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return `${currency} ${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatNum(val: number | null | undefined, decimals = 4): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return val.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function StatusBadge({ status }: { status: string }) {
  const s = status.toUpperCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (
    ['APPROVED', 'ACTIVE', 'SETTLED', 'EXECUTED_ALLOCATED', 'ASSIGNED', 'SENT', 'LOW'].includes(s)
  ) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (
    ['PENDING_APPROVAL', 'PENDING_REVIEW', 'APPROVED_AWAITING_NAV', 'AVAILABLE', 'MEDIUM', 'PENDING'].includes(s)
  ) {
    cls = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (['REJECTED', 'EXPIRED', 'SUSPENDED', 'CLOSED', 'INACTIVE', 'HIGH', 'FAILED'].includes(s)) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (['DRAFT', 'CANCELLED', 'VIEWER'].includes(s)) {
    cls = 'bg-slate-100 text-slate-600 border-slate-200';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {status.replaceAll('_', ' ')}
    </span>
  );
}

export function KpiCard({
  title,
  value,
  subtitle,
  icon,
  accent = 'emerald',
}: {
  title: string;
  value: string;
  subtitle?: string;
  icon?: React.ReactNode;
  accent?: 'emerald' | 'amber' | 'slate' | 'blue';
}) {
  const ring =
    accent === 'emerald'
      ? 'border-l-emerald-600'
      : accent === 'amber'
      ? 'border-l-amber-500'
      : accent === 'blue'
      ? 'border-l-sky-600'
      : 'border-l-slate-600';

  return (
    <div className={`bg-white rounded-xl border border-slate-200 border-l-4 ${ring} p-4 shadow-sm`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {icon && <div className="p-2 rounded-lg bg-slate-50 text-slate-600">{icon}</div>}
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className={`w-full ${maxWidth} bg-white rounded-2xl shadow-2xl border border-slate-200 my-8`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v);
    return `"${s.replaceAll('"', '""')}"`;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
