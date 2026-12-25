'use client';

import React, { useState } from 'react';
import {
  TrendingUp,
  Copy,
  Check,
  ArrowLeftRight,
  FileText,
  UserPlus,
  Compass,
  Wallet,
  Bell,
} from 'lucide-react';
import { AMSDatabase, Client, ClientType, Fund, OrderInputMode, OrderType } from '@/lib/types';
import { KpiCard, Modal, StatusBadge, exportToCsv, formatMoney, formatNum } from './ui';

type ClientTab = 'DASHBOARD' | 'TRANSACTIONS' | 'STATEMENTS' | 'ONBOARDING';

export function ClientPortal({
  db,
  activeClient,
  onRefresh,
  notify,
}: {
  db: AMSDatabase;
  activeClient: Client;
  onRefresh: (newDb: AMSDatabase) => void;
  notify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [tab, setTab] = useState<ClientTab>('DASHBOARD');
  const [copied, setCopied] = useState(false);

  // Order modal state
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [orderFundId, setOrderFundId] = useState(db.funds[0]?.id || '');
  const [orderType, setOrderType] = useState<OrderType>('SUBSCRIPTION');
  const [inputMode, setInputMode] = useState<OrderInputMode>('AMOUNT');
  const [orderAmount, setOrderAmount] = useState('25000');
  const [orderUnits, setOrderUnits] = useState('500');

  // Withdrawal modal state
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAmt, setWithdrawAmt] = useState('20000');

  // Self-Onboarding Wizard state
  const [wizStep, setWizStep] = useState(1);
  const [wizType, setWizType] = useState<ClientType>('INDIVIDUAL');
  const [wizName, setWizName] = useState('');
  const [wizEmail, setWizEmail] = useState('');
  const [wizMobile, setWizMobile] = useState('+966 55 ');
  const [wizIdOrCr, setWizIdOrCr] = useState('');
  const [wizUnified, setWizUnified] = useState('');
  const [wizCity, setWizCity] = useState('Riyadh');
  const [wizStreet, setWizStreet] = useState('King Fahd Road');
  const [wizIncome, setWizIncome] = useState('500000');
  const [wizIban, setWizIban] = useState('SA');

  const cashAcc = db.cashAccounts.find((c) => c.clientId === activeClient.id);
  const assignedIban = db.ibanPool.find((i) => i.assignedClientId === activeClient.id);
  const myHoldings = db.holdings.filter((h) => h.clientId === activeClient.id && h.unitsHeld > 0);
  const myOrders = db.orders.filter((o) => o.clientId === activeClient.id);
  const myNotifs = db.communicationLogs.filter((l) => l.clientId === activeClient.id);

  const portfolioValue = myHoldings.reduce((sum, h) => {
    const f = db.funds.find((fn) => fn.id === h.fundId);
    return sum + h.unitsHeld * (f?.latestNav || 0);
  }, 0);
  const totalInvested = myHoldings.reduce((sum, h) => sum + h.unitsHeld * h.averageCost, 0);
  const unrealizedPnl = portfolioValue - totalInvested;
  const realizedPnl = myHoldings.reduce((sum, h) => sum + h.realizedPnl, 0);
  const totalPnl = unrealizedPnl + realizedPnl;
  const pnlPct = totalInvested > 0 ? (unrealizedPnl / totalInvested) * 100 : 0;

  function copyIban() {
    if (!assignedIban) return;
    navigator.clipboard?.writeText(assignedIban.iban);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function openSubscribe(fund: Fund) {
    setOrderFundId(fund.id);
    setOrderType('SUBSCRIPTION');
    setInputMode('AMOUNT');
    setOrderModalOpen(true);
  }

  async function submitOrder(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: activeClient.id,
        fundId: orderFundId,
        orderType,
        inputMode,
        amount: inputMode === 'AMOUNT' ? Number(orderAmount) : undefined,
        units: inputMode === 'UNITS' ? Number(orderUnits) : undefined,
        source: 'CLIENT_PORTAL',
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(
        `Request ${data.order.orderNumber} submitted for Back-Office Approval. Valuation Date: ${data.order.assignedValuationDate}.`,
        'success'
      );
      onRefresh(data.db);
      setOrderModalOpen(false);
    } else {
      notify(data.error || 'Order failed', 'error');
    }
  }

  async function submitWithdrawal(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/cash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: activeClient.id,
        txType: 'WITHDRAWAL',
        amount: Number(withdrawAmt),
        referenceNo: `WD-${Date.now().toString().slice(-6)}`,
        valueDate: '2026-12-25',
        source: 'CLIENT_PORTAL',
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`Withdrawal request of SAR ${Number(withdrawAmt).toLocaleString()} submitted & held in Blocked Balance.`, 'success');
      onRefresh(data.db);
      setWithdrawOpen(false);
    } else {
      notify(data.error || 'Withdrawal failed', 'error');
    }
  }

  async function submitSelfOnboarding(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'CLIENT_PORTAL',
        clientType: wizType,
        displayName: wizName,
        email: wizEmail,
        mobile: wizMobile,
        riskRating: 'LOW',
        kycProfile: {
          ...(wizType === 'INDIVIDUAL'
            ? { nationalIdOrIqama: wizIdOrCr, annualIncomeSar: Number(wizIncome), nationality: 'Saudi Arabia', isPep: false }
            : { companyName: wizName, crNumber: wizIdOrCr, unifiedNationalNumber: wizUnified, ubos: [{ name: 'Primary Owner', idNumber: '1011223344', ownershipPct: 100 }] }),
          buildingNo: '3100',
          street: wizStreet,
          district: 'Al Olaya',
          city: wizCity,
          postalCode: '12214',
          additionalNo: '1122',
          fatcaCrsClassification: wizType === 'INDIVIDUAL' ? 'Non-US Saudi Tax Resident' : 'Active NFFE',
          investmentExperience: '3-5 Years',
          investmentObjective: 'Balanced Growth',
          externalBankName: 'Al Rajhi Bank',
          externalBankIban: wizIban,
          documents: [{ type: 'ID / CR Document', fileName: 'uploaded_kyc.pdf', uploadedAt: new Date().toISOString() }],
        },
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify('Self-Onboarding submitted! Your application is now in the Back-Office Approval Queue.', 'success');
      onRefresh(data.db);
      setWizStep(1);
      setTab('DASHBOARD');
    }
  }

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Top Client Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="text-xs text-slate-500">Welcome back, Investor</div>
          <div className="text-lg font-bold text-slate-900 flex items-center gap-2">
            {activeClient.displayName}
            <StatusBadge status={activeClient.kycStatus} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'DASHBOARD', label: 'Portfolio & Funds', icon: <TrendingUp className="w-4 h-4" /> },
              { id: 'TRANSACTIONS', label: 'Subscriptions & Withdrawals', icon: <ArrowLeftRight className="w-4 h-4" /> },
              { id: 'STATEMENTS', label: 'Statements & Alerts', icon: <FileText className="w-4 h-4" /> },
              { id: 'ONBOARDING', label: 'New Account Onboarding', icon: <UserPlus className="w-4 h-4" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                tab === t.id ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'DASHBOARD' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <KpiCard title="Total Portfolio Value" value={formatMoney(portfolioValue)} subtitle="Live NAV Valuation" accent="emerald" />
            <KpiCard title="Total Invested" value={formatMoney(totalInvested)} subtitle="Weighted Cost Basis" accent="slate" />
            <KpiCard
              title="Total P&L (Unrealized + Realized)"
              value={formatMoney(totalPnl)}
              subtitle={`${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}% Unrealized Return`}
              accent={totalPnl >= 0 ? 'emerald' : 'amber'}
            />
            <KpiCard
              title="Available Cash"
              value={formatMoney(cashAcc?.availableBalance || 0)}
              subtitle={`Blocked: ${formatMoney(cashAcc?.blockedBalance || 0)}`}
              accent="blue"
            />
            <div className="bg-gradient-to-br from-emerald-800 to-slate-900 text-white rounded-xl p-4 shadow-sm flex flex-col justify-between">
              <div className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">Dedicated SAR IBAN</div>
              <div className="font-mono text-xs font-bold break-all my-1.5">
                {assignedIban ? assignedIban.iban : 'Pending KYC Approval'}
              </div>
              {assignedIban && (
                <button
                  onClick={copyIban}
                  className="inline-flex items-center gap-1 text-xs bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-lg w-fit transition"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy IBAN'}
                </button>
              )}
            </div>
          </div>

          {/* Charts Row: Allocation & Historical Performance */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-semibold text-slate-900 mb-4">Portfolio Allocation by Fund</h3>
              <div className="space-y-3">
                {myHoldings.map((h) => {
                  const f = db.funds.find((fn) => fn.id === h.fundId);
                  const val = h.unitsHeld * (f?.latestNav || 0);
                  const pct = portfolioValue > 0 ? (val / portfolioValue) * 100 : 0;
                  return (
                    <div key={h.id}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-slate-800">{f?.nameEn}</span>
                        <span className="font-mono text-slate-700">{pct.toFixed(1)}% ({formatMoney(val)})</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-semibold text-slate-900 mb-2">Historical Portfolio Performance (6M)</h3>
              <p className="text-xs text-slate-500 mb-3">Cumulative growth in SAR</p>
              <svg viewBox="0 0 400 130" className="w-full h-36">
                <defs>
                  <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#059669" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#059669" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <path d="M 10 105 L 75 95 L 140 86 L 205 74 L 270 55 L 335 42 L 390 22 L 390 120 L 10 120 Z" fill="url(#perfGrad)" />
                <polyline
                  fill="none"
                  stroke="#059669"
                  strokeWidth="3"
                  strokeLinecap="round"
                  points="10,105 75,95 140,86 205,74 270,55 335,42 390,22"
                />
              </svg>
              <div className="flex justify-between text-[11px] text-slate-400 font-mono px-2">
                <span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span>
              </div>
            </div>
          </div>

          {/* My Holdings Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">My Fund Holdings</h3>
              <button
                onClick={() => {
                  setOrderType('REDEMPTION');
                  setOrderModalOpen(true);
                }}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                Redeem Units →
              </button>
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Fund</th>
                  <th className="px-4 py-3 text-right">Units Held</th>
                  <th className="px-4 py-3 text-right">Avg Cost</th>
                  <th className="px-4 py-3 text-right">Latest NAV</th>
                  <th className="px-4 py-3 text-right">Market Value</th>
                  <th className="px-4 py-3 text-right">Unrealized P&L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myHoldings.map((h) => {
                  const f = db.funds.find((fn) => fn.id === h.fundId);
                  const mv = h.unitsHeld * (f?.latestNav || 0);
                  const pnl = mv - h.unitsHeld * h.averageCost;
                  return (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{f?.nameEn}</div>
                        <div className="text-xs font-mono text-slate-500">{f?.fundCode}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{formatNum(h.unitsHeld)}</td>
                      <td className="px-4 py-3 text-right font-mono">{h.averageCost.toFixed(4)}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">{f?.latestNav.toFixed(4)}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">{formatMoney(mv, f?.baseCurrency)}</td>
                      <td className={`px-4 py-3 text-right font-mono font-semibold ${pnl >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {pnl >= 0 ? '+' : ''}{formatMoney(pnl, f?.baseCurrency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Explore Other Funds */}
          <div className="space-y-3">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-700" /> Explore CMA-Regulated Funds
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {db.funds.filter((f) => f.status === 'ACTIVE').map((f) => (
                <div key={f.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">{f.fundCode}</span>
                      <StatusBadge status={f.riskLevel} />
                    </div>
                    <div className="font-semibold text-slate-900 mt-2">{f.nameEn}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{f.fundType.replaceAll('_', ' ')} · {f.dealingFrequency} Dealing</div>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 rounded-lg p-2 text-xs">
                    <div><div className="text-slate-400">NAV</div><div className="font-mono font-bold">{f.latestNav.toFixed(2)}</div></div>
                    <div><div className="text-slate-400">1M</div><div className="font-mono font-semibold text-emerald-700">+{f.return1M}%</div></div>
                    <div><div className="text-slate-400">YTD</div><div className="font-mono font-semibold text-emerald-700">+{f.returnYtd}%</div></div>
                    <div><div className="text-slate-400">1Y</div><div className="font-mono font-semibold text-emerald-700">+{f.return1Y}%</div></div>
                  </div>
                  <button
                    onClick={() => openSubscribe(f)}
                    className="w-full py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition"
                  >
                    Subscribe Now
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'TRANSACTIONS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                setOrderType('SUBSCRIPTION');
                setInputMode('AMOUNT');
                setOrderModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800"
            >
              + New Subscription Request
            </button>
            <button
              onClick={() => {
                setOrderType('REDEMPTION');
                setInputMode('UNITS');
                setOrderModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-sky-700 text-white text-sm font-medium hover:bg-sky-800"
            >
              + New Redemption Request
            </button>
            <button
              onClick={() => setWithdrawOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50"
            >
              <Wallet className="w-4 h-4" /> Request Cash Withdrawal
            </button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Order #</th>
                  <th className="px-4 py-3">Fund</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Amount / Units</th>
                  <th className="px-4 py-3">Valuation Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myOrders.map((o) => {
                  const f = db.funds.find((fn) => fn.id === o.fundId);
                  return (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-mono text-xs font-bold">{o.orderNumber}</td>
                      <td className="px-4 py-3">{f?.nameEn}</td>
                      <td className="px-4 py-3 text-xs font-semibold">{o.orderType}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs">
                        {o.requestedAmount ? formatMoney(o.requestedAmount) : `${formatNum(o.requestedUnits)} units`}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{o.assignedValuationDate}</td>
                      <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'STATEMENTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm">
            <h3 className="font-semibold text-slate-900">Download Statements & Contract Notes</h3>
            <div className="space-y-2">
              <button
                onClick={() =>
                  exportToCsv(
                    `statement_${activeClient.clientCode}.csv`,
                    ['Fund', 'Units Held', 'Avg Cost', 'Latest NAV', 'Market Value'],
                    myHoldings.map((h) => {
                      const f = db.funds.find((fn) => fn.id === h.fundId);
                      return [f?.nameEn || '', h.unitsHeld, h.averageCost, f?.latestNav || 0, h.unitsHeld * (f?.latestNav || 0)];
                    })
                  )
                }
                className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm"
              >
                <span>Monthly Unit Holder Statement (Dec 2026)</span>
                <span className="text-xs font-semibold text-emerald-700">Download CSV</span>
              </button>
              <button
                onClick={() => window.print()}
                className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm"
              >
                <span>Print Branded Portfolio Valuation PDF</span>
                <span className="text-xs font-semibold text-emerald-700">Print / PDF</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-sm">
            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-700" /> Notification History
            </h3>
            {myNotifs.length === 0 ? (
              <p className="text-xs text-slate-400">No notifications yet.</p>
            ) : (
              myNotifs.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-semibold text-slate-900">{n.subject}</div>
                  <div className="text-slate-600 mt-1">{n.body}</div>
                  <div className="text-slate-400 mt-1">{new Date(n.sentAt).toLocaleString()}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'ONBOARDING' && (
        <form onSubmit={submitSelfOnboarding} className="bg-white rounded-2xl border border-slate-200 p-6 max-w-2xl mx-auto shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">CMA Client Self-Onboarding Wizard</h3>
            <span className="text-xs font-semibold text-emerald-700">Step {wizStep} of 3</span>
          </div>

          {wizStep === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {(['INDIVIDUAL', 'CORPORATE'] as const).map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setWizType(t)}
                    className={`p-4 rounded-xl border text-left ${wizType === t ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200'}`}
                  >
                    <div className="font-semibold text-sm">{t} Investor</div>
                    <div className="text-xs text-slate-500 mt-1">
                      {t === 'INDIVIDUAL' ? 'National ID / Iqama' : 'CR & Unified 700-Number'}
                    </div>
                  </button>
                ))}
              </div>
              <input required value={wizName} onChange={(e) => setWizName(e.target.value)} placeholder={wizType === 'CORPORATE' ? 'Company Legal Name' : 'Full Name'} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input required type="email" value={wizEmail} onChange={(e) => setWizEmail(e.target.value)} placeholder="Email Address" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                <input required value={wizMobile} onChange={(e) => setWizMobile(e.target.value)} placeholder="Mobile (+966...)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <button type="button" onClick={() => setWizStep(2)} className="px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">
                Next: Regulatory KYC →
              </button>
            </div>
          )}

          {wizStep === 2 && (
            <div className="space-y-4">
              <input required value={wizIdOrCr} onChange={(e) => setWizIdOrCr(e.target.value)} placeholder={wizType === 'CORPORATE' ? 'Commercial Registration (CR) Number' : 'National ID / Iqama Number'} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              {wizType === 'CORPORATE' ? (
                <input value={wizUnified} onChange={(e) => setWizUnified(e.target.value)} placeholder="Unified National Number (700...)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              ) : (
                <input value={wizIncome} onChange={(e) => setWizIncome(e.target.value)} placeholder="Annual Income (SAR)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              )}
              <div className="grid grid-cols-2 gap-3">
                <input value={wizCity} onChange={(e) => setWizCity(e.target.value)} placeholder="City (Saudi National Address)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                <input value={wizStreet} onChange={(e) => setWizStreet(e.target.value)} placeholder="Street Name" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setWizStep(1)} className="px-4 py-2 rounded-xl border text-sm">← Back</button>
                <button type="button" onClick={() => setWizStep(3)} className="px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">Next: Bank & Submit →</button>
              </div>
            </div>
          )}

          {wizStep === 3 && (
            <div className="space-y-4">
              <input required value={wizIban} onChange={(e) => setWizIban(e.target.value)} placeholder="External Bank IBAN for Redemptions (SA...)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                Upon Back-Office Checker approval, a dedicated SAR IBAN from our pool will be automatically assigned to your account.
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setWizStep(2)} className="px-4 py-2 rounded-xl border text-sm">← Back</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">Submit Onboarding Application</button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* Order Modal */}
      <Modal open={orderModalOpen} onClose={() => setOrderModalOpen(false)} title={`${orderType === 'SUBSCRIPTION' ? 'Subscribe to' : 'Redeem from'} Fund`} maxWidth="max-w-md">
        <form onSubmit={submitOrder} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Fund</label>
            <select value={orderFundId} onChange={(e) => setOrderFundId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {db.funds.filter((f) => f.status === 'ACTIVE').map((f) => (
                <option key={f.id} value={f.id}>{f.fundCode} — {f.nameEn}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={orderType} onChange={(e) => setOrderType(e.target.value as OrderType)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="SUBSCRIPTION">Subscription</option>
              <option value="REDEMPTION">Redemption</option>
            </select>
            <select value={inputMode} onChange={(e) => setInputMode(e.target.value as OrderInputMode)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="AMOUNT">By Amount</option>
              <option value="UNITS">By Units</option>
              {orderType === 'REDEMPTION' && <option value="FULL_REDEMPTION">Full Redemption</option>}
            </select>
          </div>
          {inputMode === 'AMOUNT' && (
            <input type="number" required value={orderAmount} onChange={(e) => setOrderAmount(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" placeholder="Amount" />
          )}
          {inputMode === 'UNITS' && (
            <input type="number" step="0.0001" required value={orderUnits} onChange={(e) => setOrderUnits(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" placeholder="Units" />
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOrderModalOpen(false)} className="px-4 py-2 rounded-xl border text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">Submit Order</button>
          </div>
        </form>
      </Modal>

      {/* Withdrawal Modal */}
      <Modal open={withdrawOpen} onClose={() => setWithdrawOpen(false)} title="Request Cash Withdrawal" maxWidth="max-w-md">
        <form onSubmit={submitWithdrawal} className="space-y-4">
          <div className="text-xs text-slate-600">
            Available Balance: <strong>{formatMoney(cashAcc?.availableBalance || 0)}</strong>. Funds will be held in Blocked Balance until Back-Office approval.
          </div>
          <input type="number" required value={withdrawAmt} onChange={(e) => setWithdrawAmt(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setWithdrawOpen(false)} className="px-4 py-2 rounded-xl border text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">Submit Withdrawal</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
