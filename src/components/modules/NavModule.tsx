'use client';

import React, { useState } from 'react';
import { Calendar, Upload, Plus } from 'lucide-react';
import { AMSDatabase, User } from '@/lib/types';
import { Modal, StatusBadge, formatMoney } from '../ui';

export function NavModule({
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
  const [view, setView] = useState<'PRICING' | 'CALENDAR'>('PRICING');
  const [showNavModal, setShowNavModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showHolidayModal, setShowHolidayModal] = useState(false);

  const [fundId, setFundId] = useState(db.funds[0]?.id || '');
  const [valuationDate, setValuationDate] = useState('2026-12-27');
  const [navPerUnit, setNavPerUnit] = useState('11.4910');
  const [totalAum, setTotalAum] = useState('427500000');

  const [csvText, setCsvText] = useState(
    'ANMRF,2026-12-27,11.4910,427500000\nV30IL,2026-12-27,14.2850,249500000'
  );

  const [holidayDate, setHolidayDate] = useState('2026-12-31');
  const [holidayName, setHolidayName] = useState('Year-End Bank Holiday');

  async function submitSingleNav(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/nav', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'NAV_ENTRY',
        makerId: currentUser.id,
        fundId,
        valuationDate,
        navPerUnit: Number(navPerUnit),
        totalAum: Number(totalAum),
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify('NAV entry submitted to Maker-Checker Approval Queue.', 'success');
      onRefresh(data.db);
      setShowNavModal(false);
    }
  }

  async function submitBulkCsv(e: React.FormEvent) {
    e.preventDefault();
    const entries = csvText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [fCode, vDate, nav, aum] = line.split(',').map((s) => s.trim());
        return {
          fundId: fCode,
          valuationDate: vDate,
          navPerUnit: Number(nav),
          totalAum: Number(aum || 100000000),
        };
      });

    const res = await fetch('/api/nav', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'NAV_ENTRY', makerId: currentUser.id, entries }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`${entries.length} NAV entries queued for Checker approval.`, 'success');
      onRefresh(data.db);
      setShowBulkModal(false);
    }
  }

  async function addHoliday(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/nav', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'CALENDAR_DAY',
        makerId: currentUser.id,
        calendarDate: holidayDate,
        isBusinessDay: false,
        isDealingDay: false,
        isValuationDay: false,
        isHoliday: true,
        holidayName,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`Holiday "${holidayName}" added to Saudi NAV Calendar.`, 'success');
      onRefresh(data.db);
      setShowHolidayModal(false);
    }
  }

  // Generate Dec 2026 calendar grid (Sun-Sat)
  const decDays = Array.from({ length: 31 }, (_, i) => {
    const d = i + 1;
    const dateStr = `2026-12-${String(d).padStart(2, '0')}`;
    const dow = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
    const isWeekend = dow === 5 || dow === 6; // Fri / Sat in Saudi Arabia
    const override = db.navCalendar.find((c) => c.calendarDate === dateStr);
    return { d, dateStr, dow, isWeekend, override };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">NAV Calendar & Fund Valuation</h2>
          <p className="text-sm text-slate-500">
            Approving a NAV automatically updates client portfolio valuations and executes pending orders for that date.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-white border border-slate-200 rounded-xl p-1 flex">
            <button
              onClick={() => setView('PRICING')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                view === 'PRICING' ? 'bg-emerald-700 text-white' : 'text-slate-600'
              }`}
            >
              NAV History & Entry
            </button>
            <button
              onClick={() => setView('CALENDAR')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                view === 'CALENDAR' ? 'bg-emerald-700 text-white' : 'text-slate-600'
              }`}
            >
              Saudi NAV Calendar
            </button>
          </div>
          <button
            onClick={() => setShowBulkModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            <Upload className="w-4 h-4" /> Bulk CSV NAV
          </button>
          <button
            onClick={() => setShowNavModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800"
          >
            <Plus className="w-4 h-4" /> Enter NAV
          </button>
        </div>
      </div>

      {view === 'PRICING' ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Valuation Date</th>
                <th className="px-4 py-3">Fund</th>
                <th className="px-4 py-3">NAV Per Unit</th>
                <th className="px-4 py-3">Total AUM</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Approved At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.navHistory.map((n) => {
                const fund = db.funds.find((f) => f.id === n.fundId);
                return (
                  <tr key={n.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">{n.valuationDate}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-emerald-800 mr-2">{fund?.fundCode}</span>
                      <span className="text-slate-700">{fund?.nameEn}</span>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      {fund?.baseCurrency} {n.navPerUnit.toFixed(6)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {formatMoney(n.totalAum, fund?.baseCurrency || 'SAR')}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={n.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {n.approvedAt ? new Date(n.approvedAt).toLocaleString() : 'Awaiting Checker'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-700" /> December 2026 — Saudi Business & Dealing Calendar
              </h3>
              <button
                onClick={() => setShowHolidayModal(true)}
                className="text-xs font-medium px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                + Add Holiday / Rule
              </button>
            </div>
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500 mb-2">
              <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div><div>Thu</div>
              <div className="text-amber-700">Fri (Wknd)</div><div className="text-amber-700">Sat (Wknd)</div>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {/* Dec 1, 2026 is Tuesday -> 2 blank cells (Sun, Mon) */}
              <div /><div />
              {decDays.map(({ d, dateStr, isWeekend, override }) => {
                const isHoliday = override?.isHoliday;
                return (
                  <div
                    key={dateStr}
                    className={`p-2 rounded-lg border text-xs min-h-[64px] flex flex-col justify-between ${
                      isHoliday
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : isWeekend
                        ? 'bg-slate-50 border-slate-200 text-slate-400'
                        : 'bg-emerald-50/40 border-emerald-200 text-slate-800'
                    }`}
                  >
                    <span className="font-bold">{d}</span>
                    <span className="text-[10px] leading-tight">
                      {isHoliday ? override?.holidayName : isWeekend ? 'Weekend' : 'Dealing / NAV'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="font-semibold text-slate-900 mb-3">Saudi Public Holidays (2026)</h3>
            <div className="space-y-2.5">
              {db.navCalendar
                .filter((c) => c.isHoliday)
                .map((h) => (
                  <div key={h.id} className="p-3 rounded-xl bg-rose-50/60 border border-rose-200 text-xs">
                    <div className="font-semibold text-rose-900">{h.holidayName}</div>
                    <div className="text-rose-700 font-mono mt-0.5">{h.calendarDate} · Non-Dealing Day</div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      <Modal open={showNavModal} onClose={() => setShowNavModal(false)} title="Submit Daily/Periodic NAV (Maker)" maxWidth="max-w-md">
        <form onSubmit={submitSingleNav} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Fund</label>
            <select
              value={fundId}
              onChange={(e) => setFundId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {db.funds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.fundCode} — {f.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Valuation Date</label>
            <input
              type="date"
              required
              value={valuationDate}
              onChange={(e) => setValuationDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NAV Per Unit</label>
              <input
                type="number"
                step="0.000001"
                required
                value={navPerUnit}
                onChange={(e) => setNavPerUnit(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Total AUM</label>
              <input
                type="number"
                required
                value={totalAum}
                onChange={(e) => setTotalAum(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNavModal(false)} className="px-4 py-2 rounded-xl border text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">
              Submit NAV for Approval
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={showBulkModal} onClose={() => setShowBulkModal(false)} title="Bulk CSV NAV Upload" maxWidth="max-w-lg">
        <form onSubmit={submitBulkCsv} className="space-y-4">
          <p className="text-xs text-slate-500">Format: <code>FUND_CODE,YYYY-MM-DD,NAV_PER_UNIT,TOTAL_AUM</code></p>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-xs font-mono"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowBulkModal(false)} className="px-4 py-2 rounded-xl border text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">
              Upload & Queue All
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={showHolidayModal} onClose={() => setShowHolidayModal(false)} title="Add Saudi Public Holiday" maxWidth="max-w-md">
        <form onSubmit={addHoliday} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Holiday Date</label>
            <input
              type="date"
              required
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Holiday Name</label>
            <input
              required
              value={holidayName}
              onChange={(e) => setHolidayName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowHolidayModal(false)} className="px-4 py-2 rounded-xl border text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium">
              Save Holiday
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
