'use client';

import React, { useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { AMSDatabase } from '@/lib/types';
import { exportToCsv, formatMoney, formatNum } from '../ui';

type ReportType =
  | 'UNIT_HOLDER_REGISTER'
  | 'ACCOUNT_STATEMENT'
  | 'CONTRACT_NOTES'
  | 'DAILY_NAV'
  | 'MAKER_CHECKER_AUDIT'
  | 'CASH_IBAN_LEDGER'
  | 'KYC_COMPLIANCE';

export function ReportsModule({ db }: { db: AMSDatabase }) {
  const [reportType, setReportType] = useState<ReportType>('UNIT_HOLDER_REGISTER');
  const [scope, setScope] = useState<'ALL' | 'FUND' | 'CLIENT' | 'BOTH'>('ALL');
  const [fundId, setFundId] = useState(db.funds[0]?.id || '');
  const [clientId, setClientId] = useState(db.clients[0]?.id || '');
  const [dateFrom, setDateFrom] = useState('2026-01-01');
  const [dateTo, setDateTo] = useState('2026-12-31');

  const filterFund = scope === 'FUND' || scope === 'BOTH' ? fundId : null;
  const filterClient = scope === 'CLIENT' || scope === 'BOTH' ? clientId : null;

  let headers: string[] = [];
  let rows: (string | number)[][] = [];

  if (reportType === 'UNIT_HOLDER_REGISTER') {
    headers = ['Client Code', 'Client Name', 'ID / CR', 'Fund Code', 'Units Held', 'Avg Cost', 'Latest NAV', 'Market Value (SAR)', 'Unrealized P&L'];
    rows = db.holdings
      .filter((h) => (!filterFund || h.fundId === filterFund) && (!filterClient || h.clientId === filterClient))
      .map((h) => {
        const c = db.clients.find((cl) => cl.id === h.clientId);
        const f = db.funds.find((fn) => fn.id === h.fundId);
        const mv = h.unitsHeld * (f?.latestNav || 0);
        const pnl = mv - h.unitsHeld * h.averageCost;
        return [
          c?.clientCode || '',
          c?.displayName || '',
          c?.clientType === 'CORPORATE' ? c.kycProfile.crNumber || '' : c?.kycProfile.nationalIdOrIqama || '',
          f?.fundCode || '',
          Number(h.unitsHeld.toFixed(4)),
          Number(h.averageCost.toFixed(4)),
          Number((f?.latestNav || 0).toFixed(4)),
          Number(mv.toFixed(2)),
          Number(pnl.toFixed(2)),
        ];
      });
  } else if (reportType === 'ACCOUNT_STATEMENT' || reportType === 'CONTRACT_NOTES') {
    headers = ['Order #', 'Client', 'Fund', 'Type', 'Valuation Date', 'NAV', 'Units', 'Fees', 'Net Amount', 'Status'];
    rows = db.orders
      .filter((o) => (!filterFund || o.fundId === filterFund) && (!filterClient || o.clientId === filterClient))
      .map((o) => {
        const c = db.clients.find((cl) => cl.id === o.clientId);
        const f = db.funds.find((fn) => fn.id === o.fundId);
        return [
          o.orderNumber,
          c?.displayName || '',
          f?.fundCode || '',
          o.orderType,
          o.assignedValuationDate,
          o.executedNav ?? 'Pending',
          o.allocatedUnits ?? o.requestedUnits ?? '—',
          o.feeAmount,
          o.netAmount ?? o.requestedAmount ?? '—',
          o.status,
        ];
      });
  } else if (reportType === 'DAILY_NAV') {
    headers = ['Valuation Date', 'Fund Code', 'Fund Name', 'Currency', 'NAV Per Unit', 'Total AUM', 'Status'];
    rows = db.navHistory
      .filter((n) => (!filterFund || n.fundId === filterFund) && n.valuationDate >= dateFrom && n.valuationDate <= dateTo)
      .map((n) => {
        const f = db.funds.find((fn) => fn.id === n.fundId);
        return [n.valuationDate, f?.fundCode || '', f?.nameEn || '', f?.baseCurrency || 'SAR', n.navPerUnit, n.totalAum, n.status];
      });
  } else if (reportType === 'MAKER_CHECKER_AUDIT') {
    headers = ['Submitted At', 'Entity Type', 'Summary', 'Maker', 'Checker', 'Status', 'Rejection Comment'];
    rows = db.approvalQueue.map((a) => [
      a.submittedAt.slice(0, 19).replace('T', ' '),
      a.entityType,
      a.title,
      a.makerName,
      a.checkerName || '—',
      a.status,
      a.rejectionComment || '—',
    ]);
  } else if (reportType === 'CASH_IBAN_LEDGER') {
    headers = ['Client Code', 'Client Name', 'Assigned IBAN', 'Cash Balance', 'Blocked Balance', 'Available Balance'];
    rows = db.cashAccounts
      .filter((ca) => !filterClient || ca.clientId === filterClient)
      .map((ca) => {
        const c = db.clients.find((cl) => cl.id === ca.clientId);
        const iban = db.ibanPool.find((i) => i.assignedClientId === ca.clientId);
        return [c?.clientCode || '', c?.displayName || '', iban?.iban || '—', ca.cashBalance, ca.blockedBalance, ca.availableBalance];
      });
  } else {
    headers = ['Client Code', 'Client Name', 'Type', 'Risk Rating', 'KYC Status', 'Approved At', 'KYC Expiry Date'];
    rows = db.clients
      .filter((c) => !filterClient || c.id === filterClient)
      .map((c) => [c.clientCode, c.displayName, c.clientType, c.riskRating, c.kycStatus, c.kycApprovedAt?.slice(0, 10) || '—', c.kycExpiresAt || '—']);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Saudi CMA Regulatory Reporting Engine</h2>
          <p className="text-sm text-slate-500">
            Generate Unit Holder Registers, Account Statements, Contract Notes, Daily NAVs, and Compliance Reports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => exportToCsv(`${reportType.toLowerCase()}_${dateTo}.csv`, headers, rows)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800"
          >
            <FileSpreadsheet className="w-4 h-4" /> Export Excel / CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
          >
            <Printer className="w-4 h-4" /> Print / Branded PDF
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-600 mb-1">Report Type</label>
          <select value={reportType} onChange={(e) => setReportType(e.target.value as ReportType)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option value="UNIT_HOLDER_REGISTER">1. Unit Holder Register (CMA Format)</option>
            <option value="ACCOUNT_STATEMENT">2. Unit Holder Account Statement</option>
            <option value="CONTRACT_NOTES">3. Transaction Confirmation / Contract Note</option>
            <option value="DAILY_NAV">4. Daily NAV & Fund Valuation Report</option>
            <option value="MAKER_CHECKER_AUDIT">5. Pending Approvals & Maker-Checker Audit</option>
            <option value="CASH_IBAN_LEDGER">6. Client Cash Ledger & IBAN Allocation</option>
            <option value="KYC_COMPLIANCE">7. KYC Expiry & Compliance Status Report</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Filter Scope</label>
          <select value={scope} onChange={(e) => setScope(e.target.value as 'ALL' | 'FUND' | 'CLIENT' | 'BOTH')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
            <option value="ALL">All Funds & Clients</option>
            <option value="FUND">Fund-wise</option>
            <option value="CLIENT">Client-wise</option>
            <option value="BOTH">Fund + Client</option>
          </select>
        </div>
        {(scope === 'FUND' || scope === 'BOTH') && (
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Select Fund</label>
            <select value={fundId} onChange={(e) => setFundId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {db.funds.map((f) => <option key={f.id} value={f.id}>{f.fundCode}</option>)}
            </select>
          </div>
        )}
        {(scope === 'CLIENT' || scope === 'BOTH') && (
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Select Client</label>
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {db.clients.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Date Range</label>
          <div className="flex gap-1">
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-1/2 rounded-lg border border-slate-300 px-1.5 py-2 text-xs" />
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-1/2 rounded-lg border border-slate-300 px-1.5 py-2 text-xs" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="font-semibold uppercase">Al-Riyadah Capital (CMA Licensed) — {reportType.replaceAll('_', ' ')}</span>
          <span>{rows.length} record(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {r.map((cell, cIdx) => (
                    <td key={cIdx} className="px-4 py-2.5 text-slate-800 font-mono">
                      {typeof cell === 'number' && headers[cIdx]?.includes('Value') ? formatMoney(cell) : typeof cell === 'number' && headers[cIdx]?.includes('Units') ? formatNum(cell) : String(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
