'use client';

import React, { useEffect, useState } from 'react';
import { Building2, UserCircle2, RotateCcw, Languages, CheckCircle2, AlertCircle } from 'lucide-react';
import { AMSDatabase } from '@/lib/types';
import { BackOfficePortal } from '@/components/BackOfficePortal';
import { ClientPortal } from '@/components/ClientPortal';

export default function HomePage() {
  const [db, setDb] = useState<AMSDatabase | null>(null);
  const [portalMode, setPortalMode] = useState<'BACK_OFFICE' | 'CLIENT'>('BACK_OFFICE');
  const [activeUserId, setActiveUserId] = useState<string>('user-checker-1');
  const [activeClientId, setActiveClientId] = useState<string>('client-1');
  const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    fetch('/api/state')
      .then((r) => r.json())
      .then((data: AMSDatabase) => setDb(data));
  }, []);

  function notify(msg: string, type: 'success' | 'error' = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 5000);
  }

  async function handleReset() {
    const res = await fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    });
    const data = await res.json();
    if (data.ok) {
      setDb(data.db);
      notify('Demo database reset to initial Saudi market seed state.', 'success');
    }
  }

  if (!db) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Loading Al-Riyadah Capital AMS...
      </div>
    );
  }

  const currentUser = db.users.find((u) => u.id === activeUserId) || db.users[0];
  const approvedClients = db.clients.filter((c) => c.kycStatus === 'APPROVED');
  const activeClient = approvedClients.find((c) => c.id === activeClientId) || db.clients[0];

  return (
    <div dir={dir} className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Global Header */}
      <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold text-sm shadow-sm">
            AR
          </div>
          <div>
            <div className="font-bold text-sm lg:text-base text-slate-900 leading-tight">
              Al-Riyadah Capital — Saudi AMS
            </div>
            <div className="text-[11px] text-slate-500">CMA-Compliant Asset Management & Client Portal</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:gap-3">
          {/* Portal Switcher */}
          <div className="bg-slate-100 p-1 rounded-xl flex items-center">
            <button
              onClick={() => setPortalMode('BACK_OFFICE')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                portalMode === 'BACK_OFFICE' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> Back-Office
            </button>
            <button
              onClick={() => setPortalMode('CLIENT')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                portalMode === 'CLIENT' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600'
              }`}
            >
              <UserCircle2 className="w-3.5 h-3.5" /> Client Portal
            </button>
          </div>

          {/* Persona Selector */}
          {portalMode === 'BACK_OFFICE' ? (
            <select
              value={currentUser.id}
              onChange={(e) => setActiveUserId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
              title="Switch active Back-Office Persona to test Maker-Checker"
            >
              {db.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.makerCheckerType})
                </option>
              ))}
            </select>
          ) : (
            <select
              value={activeClient.id}
              onChange={(e) => setActiveClientId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
            >
              {approvedClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayName} ({c.clientType})
                </option>
              ))}
            </select>
          )}

          {/* LTR / RTL Toggle */}
          <button
            onClick={() => setDir((d) => (d === 'ltr' ? 'rtl' : 'ltr'))}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
            title="Toggle LTR / RTL Layout"
          >
            <Languages className="w-3.5 h-3.5" /> {dir.toUpperCase()}
          </button>

          {/* Reset Demo DB */}
          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100"
            title="Reset Demo Data"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
              toast.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : 'bg-rose-900 text-white border-rose-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            )}
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      {/* Active Portal */}
      {portalMode === 'BACK_OFFICE' ? (
        <BackOfficePortal db={db} currentUser={currentUser} onRefresh={setDb} notify={notify} />
      ) : (
        <ClientPortal db={db} activeClient={activeClient} onRefresh={setDb} notify={notify} />
      )}
    </div>
  );
}
