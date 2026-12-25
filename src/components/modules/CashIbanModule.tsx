'use client';

import React, { useState } from 'react';
import { Wallet, Upload, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { AMSDatabase, User } from '@/lib/types';
import { Modal, StatusBadge, formatMoney } from '../ui';

export function CashIbanModule({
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
  const [tab, setTab] = useState<'ACCOUNTS' | 'IBAN_POOL' | 'LEDGER'>('ACCOUNTS');
  const [showImport, setShowImport] = useState(false);
  const [showCashModal, setShowCashModal] = useState<'DEPOSIT' | 'WITHDRAWAL' | null>(null);

  const [ibanInput, setIbanInput] = useState('SA4420000001000088001011\nSA4420000001000088001012');
  const [bankName, setBankName] = useState('Riyad Bank (Client Pool)');

  const approvedClients = db.clients.filter((c) => c.kycStatus === 'APPROVED');
  const [clientId, setClientId] = useState(approvedClients[0]?.id || '');
  const [amount, setAmount] = useState('100000');
  const [referenceNo, setReferenceNo] = useState(`SARIE-${Date.now().toString().slice(-6)}`);
  const [valueDate, setValueDate] = useState('2026-12-25');
  const [notes, setNotes] = useState('');

  async function importIbans(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/iban', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actorId: currentUser.id, ibans: ibanInput, bankName }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`Imported ${data.added} new IBAN(s) to the pool.`, 'success');
      onRefresh(data.db);
      setShowImport(false);
    }
  }

  async function submitCash(e: React.FormEvent) {
    e.preventDefault();
    if (!showCashModal) return;
    const res = await fetch('/api/cash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId,
        txType: showCashModal,
        amount: Number(amount),
        referenceNo,
        valueDate,
        notes,
        proofFileName: 'sarie_bank_slip.pdf',
        source: 'BACK_OFFICE',
        makerId: currentUser.id,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`${showCashModal} submitted to Maker-Checker Approval Queue.`, 'success');
      onRefresh(data.db);
      setShowCashModal(null);
    } else {
      notify(data.error || 'Cash operation failed', 'error');
    }
  }

  const availableIbans = db.ibanPool.filter((i) => i.status === 'AVAILABLE').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Client Cash Accounts & Automated IBAN Pool</h2>
          <p className="text-sm text-slate-500">
            Pre-loaded SAR IBAN pool ({availableIbans} Available / {db.ibanPool.length} Total). Approved KYC auto-assigns the next available IBAN.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowCashModal('DEPOSIT')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800"
          >
            <ArrowDownLeft className="w-4 h-4" /> Record Deposit
          </button>
          <button
            onClick={() => setShowCashModal('WITHDRAWAL')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-medium hover:bg-slate-900"
          >
            <ArrowUpRight className="w-4 h-4" /> Record Withdrawal
          </button>
          <button
            onClick={() => setShowImport(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
          >
            <Upload className="w-4 h-4" /> Import IBANs
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-1 inline-flex">
        {(['ACCOUNTS', 'IBAN_POOL', 'LEDGER'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
              tab === t ? 'bg-emerald-700 text-white' : 'text-slate-600'
            }`}
          >
            {t === 'ACCOUNTS' ? 'Client Cash Balances' : t === 'IBAN_POOL' ? `IBAN Pool (${db.ibanPool.length})` : 'Cash Ledger'}
          </button>
        ))}
      </div>

      {tab === 'ACCOUNTS' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Assigned SAR IBAN</th>
                <th className="px-4 py-3 text-right">Total Cash Balance</th>
                <th className="px-4 py-3 text-right">Blocked / Pending</th>
                <th className="px-4 py-3 text-right">Available Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.cashAccounts.map((acc) => {
                const client = db.clients.find((c) => c.id === acc.clientId);
                const iban = db.ibanPool.find((i) => i.assignedClientId === acc.clientId);
                return (
                  <tr key={acc.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{client?.displayName}</div>
                      <div className="text-xs text-slate-500">{client?.clientCode}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-emerald-800">{iban?.iban || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
                      {formatMoney(acc.cashBalance, acc.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-700">
                      {formatMoney(acc.blockedBalance, acc.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700">
                      {formatMoney(acc.availableBalance, acc.currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'IBAN_POOL' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">IBAN</th>
                <th className="px-4 py-3">Bank Pool</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assigned Client</th>
                <th className="px-4 py-3">Assigned At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.ibanPool.map((item) => {
                const client = db.clients.find((c) => c.id === item.assignedClientId);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{item.iban}</td>
                    <td className="px-4 py-3 text-slate-700">{item.bankName}</td>
                    <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
                    <td className="px-4 py-3 text-slate-700">{client ? `${client.displayName} (${client.clientCode})` : '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {item.assignedAt ? new Date(item.assignedAt).toLocaleString() : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'LEDGER' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Value Date</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.cashTransactions.map((tx) => {
                const client = db.clients.find((c) => c.id === tx.clientId);
                return (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{tx.valueDate}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{client?.displayName}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{tx.txType.replaceAll('_', ' ')}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{tx.referenceNo}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
                      {formatMoney(tx.amount, tx.currency)}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={tx.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={showImport} onClose={() => setShowImport(false)} title="Bulk Import Pre-Loaded IBAN Pool" maxWidth="max-w-md">
        <form onSubmit={importIbans} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Pool Bank Name</label>
            <input value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Saudi IBANs (one per line or comma-separated)</label>
            <textarea rows={4} value={ibanInput} onChange={(e) => setIbanInput(e.target.value)} className="w-full rounded-xl border border-slate-300 p-3 text-xs font-mono" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowImport(false)} className="px-4 py-2 rounded-xl border text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">Import IBANs</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!showCashModal}
        onClose={() => setShowCashModal(null)}
        title={showCashModal === 'DEPOSIT' ? 'Record Cash Deposit (Maker)' : 'Record Cash Withdrawal (Maker)'}
        maxWidth="max-w-md"
      >
        <form onSubmit={submitCash} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Client</label>
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {approvedClients.map((c) => (
                <option key={c.id} value={c.id}>{c.displayName} ({c.clientCode})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount (SAR)</label>
              <input type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Value Date</label>
              <input type="date" required value={valueDate} onChange={(e) => setValueDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Bank / SARIE Reference No.</label>
            <input required value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional remarks" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCashModal(null)} className="px-4 py-2 rounded-xl border text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium flex items-center gap-1.5">
              <Wallet className="w-4 h-4" /> Submit for Checker Approval
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
