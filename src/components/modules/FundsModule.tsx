'use client';

import React, { useState } from 'react';
import { Plus, Landmark } from 'lucide-react';
import { AMSDatabase, DealingFrequency, FundType, RiskRating, User } from '@/lib/types';
import { Modal, StatusBadge, formatMoney } from '../ui';

export function FundsModule({
  db,
  currentUser,
  onRefresh,
  notify,
}: {
  db: AMSDatabase;
  currentUser: User;
  onRefresh: (newDb: AMSDatabase) => void;
  notify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    fundCode: '',
    isin: '',
    nameEn: '',
    nameAr: '',
    fundType: 'MONEY_MARKET' as FundType,
    baseCurrency: 'SAR',
    benchmark: '1M SAIBOR',
    managementFeePct: '0.75',
    subscriptionFeePct: '1.00',
    redemptionFeePct: '0.00',
    minInitialSub: '10000',
    minSubsequentSub: '5000',
    minRedemption: '5000',
    dealingFrequency: 'DAILY' as DealingFrequency,
    cutoffTimeAst: '14:00',
    valuationDayRule: 'T',
    settlementDays: '2',
    riskLevel: 'MEDIUM' as RiskRating,
    initialNav: '10.0000',
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/funds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, makerId: currentUser.id }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`Fund ${form.fundCode.toUpperCase()} submitted to Maker-Checker Approval Queue.`, 'success');
      onRefresh(data.db);
      setShowNew(false);
    } else {
      notify(data.error || 'Failed to submit fund', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Investment Fund Management</h2>
          <p className="text-sm text-slate-500">
            Configure Saudi CMA-regulated funds, fee schedules, dealing frequencies, AST cutoff times, and T+N settlement rules.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800"
        >
          <Plus className="w-4 h-4" /> Create Fund (Maker)
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Code / ISIN</th>
                <th className="px-4 py-3">Fund Name (EN / AR)</th>
                <th className="px-4 py-3">Type / CCY</th>
                <th className="px-4 py-3">Latest NAV</th>
                <th className="px-4 py-3">Fees (Mgmt / Sub / Red)</th>
                <th className="px-4 py-3">Cutoff & Settlement</th>
                <th className="px-4 py-3">Min Initial</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.funds.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-mono font-bold text-emerald-800">{f.fundCode}</div>
                    <div className="font-mono text-xs text-slate-500">{f.isin}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 flex items-center gap-1.5">
                      <Landmark className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      {f.nameEn}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5" dir="rtl">
                      {f.nameAr}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-xs font-medium text-slate-800">{f.fundType.replaceAll('_', ' ')}</div>
                    <div className="text-xs text-slate-500">
                      {f.baseCurrency} · {f.dealingFrequency}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                    {f.baseCurrency} {f.latestNav.toFixed(4)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                    {f.managementFeePct}% / {f.subscriptionFeePct}% / {f.redemptionFeePct}%
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    <div>Cutoff: <strong>{f.cutoffTimeAst} AST</strong></div>
                    <div className="text-slate-500">
                      Val: {f.valuationDayRule} · Settle: T+{f.settlementDays}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800 tabular-nums">
                    {formatMoney(f.minInitialSub, f.baseCurrency)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={f.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={showNew} onClose={() => setShowNew(false)} title="Create New Investment Fund (Submits to Approval Queue)">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Fund Code</label>
              <input
                required
                value={form.fundCode}
                onChange={(e) => setForm({ ...form, fundCode: e.target.value })}
                placeholder="e.g. ASMF2"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ISIN</label>
              <input
                required
                value={form.isin}
                onChange={(e) => setForm({ ...form, isin: e.target.value })}
                placeholder="SA000X9Y8Z76"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Fund Name (English)</label>
              <input
                required
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                placeholder="Al-Riyadah Shariah Tech Fund"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Fund Name (Arabic)</label>
              <input
                dir="rtl"
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                placeholder="صندوق الريادة للتقنية المتوافق مع الشريعة"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Fund Type</label>
              <select
                value={form.fundType}
                onChange={(e) => setForm({ ...form, fundType: e.target.value as FundType })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="MONEY_MARKET">Money Market</option>
                <option value="EQUITY">Equity</option>
                <option value="REAL_ESTATE">Real Estate</option>
                <option value="SUKUK">Sukuk</option>
                <option value="MULTI_ASSET">Multi-Asset</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Base Currency</label>
              <select
                value={form.baseCurrency}
                onChange={(e) => setForm({ ...form, baseCurrency: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="SAR">SAR</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Dealing Frequency</label>
              <select
                value={form.dealingFrequency}
                onChange={(e) => setForm({ ...form, dealingFrequency: e.target.value as DealingFrequency })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Cutoff Time (AST)</label>
              <input
                type="time"
                value={form.cutoffTimeAst}
                onChange={(e) => setForm({ ...form, cutoffTimeAst: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Valuation Rule</label>
              <select
                value={form.valuationDayRule}
                onChange={(e) => setForm({ ...form, valuationDayRule: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="T">T (Same Dealing Day)</option>
                <option value="T+1">T+1</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Settlement Days (T+N)</label>
              <input
                type="number"
                value={form.settlementDays}
                onChange={(e) => setForm({ ...form, settlementDays: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mgmt Fee (%)</label>
              <input
                type="number"
                step="0.01"
                value={form.managementFeePct}
                onChange={(e) => setForm({ ...form, managementFeePct: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sub Fee (%)</label>
              <input
                type="number"
                step="0.01"
                value={form.subscriptionFeePct}
                onChange={(e) => setForm({ ...form, subscriptionFeePct: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Min Initial Sub</label>
              <input
                type="number"
                value={form.minInitialSub}
                onChange={(e) => setForm({ ...form, minInitialSub: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-xl border text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">
              Submit for Approval
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
