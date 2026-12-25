'use client';

import React, { useState } from 'react';
import { ArrowLeftRight, Plus } from 'lucide-react';
import { AMSDatabase, OrderInputMode, OrderType, User } from '@/lib/types';
import { Modal, StatusBadge, formatMoney, formatNum } from '../ui';

export function OrdersModule({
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
  const approvedClients = db.clients.filter((c) => c.kycStatus === 'APPROVED');
  const activeFunds = db.funds.filter((f) => f.status === 'ACTIVE');

  const [clientId, setClientId] = useState(approvedClients[0]?.id || '');
  const [fundId, setFundId] = useState(activeFunds[0]?.id || '');
  const [orderType, setOrderType] = useState<OrderType>('SUBSCRIPTION');
  const [inputMode, setInputMode] = useState<OrderInputMode>('AMOUNT');
  const [amount, setAmount] = useState('50000');
  const [units, setUnits] = useState('1000');

  const selectedFund = db.funds.find((f) => f.id === fundId);
  const selectedCash = db.cashAccounts.find((c) => c.clientId === clientId);
  const selectedHolding = db.holdings.find((h) => h.clientId === clientId && h.fundId === fundId);

  async function submitOrder(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId,
        fundId,
        orderType,
        inputMode,
        amount: inputMode === 'AMOUNT' ? Number(amount) : undefined,
        units: inputMode === 'UNITS' ? Number(units) : undefined,
        source: 'BACK_OFFICE',
        makerId: currentUser.id,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(
        `Order ${data.order.orderNumber} queued! Assigned Valuation Date: ${data.order.assignedValuationDate} (${data.cutoffEval.reason}).`,
        'success'
      );
      onRefresh(data.db);
      setShowNew(false);
    } else {
      notify(data.error || 'Order validation failed', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Subscription & Redemption Orders</h2>
          <p className="text-sm text-slate-500">
            Automatic AST Cutoff Time & Saudi Holiday NAV date assignment, cash/unit blocking, and NAV execution.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800"
        >
          <Plus className="w-4 h-4" /> Initiate Order (Maker)
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Fund</th>
                <th className="px-4 py-3">Type / Mode</th>
                <th className="px-4 py-3 text-right">Requested</th>
                <th className="px-4 py-3">Valuation Date</th>
                <th className="px-4 py-3 text-right">Exec NAV / Units</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.orders.map((o) => {
                const client = db.clients.find((c) => c.id === o.clientId);
                const fund = db.funds.find((f) => f.id === o.fundId);
                return (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">{o.orderNumber}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{client?.displayName}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-emerald-800">{fund?.fundCode}</span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className={`font-semibold ${o.orderType === 'SUBSCRIPTION' ? 'text-emerald-700' : 'text-sky-700'}`}>
                        {o.orderType}
                      </span>
                      <div className="text-slate-500">{o.inputMode.replaceAll('_', ' ')}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-800">
                      {o.requestedAmount ? formatMoney(o.requestedAmount, fund?.baseCurrency || 'SAR') : `${formatNum(o.requestedUnits)} units`}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{o.assignedValuationDate}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                      {o.executedNav ? `${o.executedNav.toFixed(4)} / ${formatNum(o.allocatedUnits)}` : 'Awaiting NAV'}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={showNew} onClose={() => setShowNew(false)} title="Initiate Subscription / Redemption Order (Maker)" maxWidth="max-w-lg">
        <form onSubmit={submitOrder} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Client</label>
              <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {approvedClients.map((c) => (
                  <option key={c.id} value={c.id}>{c.displayName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Fund</label>
              <select value={fundId} onChange={(e) => setFundId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {activeFunds.map((f) => (
                  <option key={f.id} value={f.id}>{f.fundCode} — {f.nameEn}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap justify-between gap-2">
            <div>Available Cash: <strong>{formatMoney(selectedCash?.availableBalance || 0)}</strong></div>
            <div>Available Units: <strong>{formatNum((selectedHolding?.unitsHeld || 0) - (selectedHolding?.blockedUnits || 0))}</strong></div>
            <div>Cutoff: <strong>{selectedFund?.cutoffTimeAst} AST</strong></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Order Type</label>
              <select
                value={orderType}
                onChange={(e) => {
                  const t = e.target.value as OrderType;
                  setOrderType(t);
                  if (t === 'SUBSCRIPTION' && inputMode === 'FULL_REDEMPTION') setInputMode('AMOUNT');
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="SUBSCRIPTION">Subscription</option>
                <option value="REDEMPTION">Redemption</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Order By</label>
              <select value={inputMode} onChange={(e) => setInputMode(e.target.value as OrderInputMode)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="AMOUNT">Amount ({selectedFund?.baseCurrency || 'SAR'})</option>
                <option value="UNITS">Units</option>
                {orderType === 'REDEMPTION' && <option value="FULL_REDEMPTION">Full Redemption</option>}
              </select>
            </div>
          </div>

          {inputMode === 'AMOUNT' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount ({selectedFund?.baseCurrency || 'SAR'})</label>
              <input type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
          )}
          {inputMode === 'UNITS' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Units</label>
              <input type="number" step="0.0001" required value={units} onChange={(e) => setUnits(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-xl border text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium flex items-center gap-1.5">
              <ArrowLeftRight className="w-4 h-4" /> Submit Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
