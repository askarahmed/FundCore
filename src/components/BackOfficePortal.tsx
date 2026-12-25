'use client';

import React, { useState } from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  Users,
  Landmark,
  CalendarDays,
  UserCheck,
  Wallet,
  ArrowLeftRight,
  FileBarChart2,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { AMSDatabase, User } from '@/lib/types';
import { KpiCard, StatusBadge, formatMoney } from './ui';
import { ApprovalsModule } from './modules/ApprovalsModule';
import { UsersRbacModule } from './modules/UsersRbacModule';
import { FundsModule } from './modules/FundsModule';
import { NavModule } from './modules/NavModule';
import { ClientsKycModule } from './modules/ClientsKycModule';
import { CashIbanModule } from './modules/CashIbanModule';
import { OrdersModule } from './modules/OrdersModule';
import { ReportsModule } from './modules/ReportsModule';
import { CommsAuditModule } from './modules/CommsAuditModule';

type BoTab =
  | 'DASHBOARD'
  | 'APPROVALS'
  | 'USERS'
  | 'FUNDS'
  | 'NAV'
  | 'CLIENTS'
  | 'CASH'
  | 'ORDERS'
  | 'REPORTS'
  | 'COMMS'
  | 'AUDIT';

export function BackOfficePortal({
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
  const [tab, setTab] = useState<BoTab>('DASHBOARD');
  const pendingCount = db.approvalQueue.filter((a) => a.status === 'PENDING_APPROVAL').length;
  const availableIbans = db.ibanPool.filter((i) => i.status === 'AVAILABLE').length;
  const totalAum = db.holdings.reduce((sum, h) => {
    const f = db.funds.find((fn) => fn.id === h.fundId);
    return sum + h.unitsHeld * (f?.latestNav || 0);
  }, 0);
  const totalCash = db.cashAccounts.reduce((s, c) => s + c.cashBalance, 0);

  const navItems: { id: BoTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'DASHBOARD', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'APPROVALS', label: 'Pending Approvals', icon: <CheckSquare className="w-4 h-4" />, badge: pendingCount },
    { id: 'USERS', label: 'Users & RBAC', icon: <Users className="w-4 h-4" /> },
    { id: 'FUNDS', label: 'Funds', icon: <Landmark className="w-4 h-4" /> },
    { id: 'NAV', label: 'NAV Calendar', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'CLIENTS', label: 'Clients & KYC', icon: <UserCheck className="w-4 h-4" /> },
    { id: 'CASH', label: 'IBAN & Cash', icon: <Wallet className="w-4 h-4" /> },
    { id: 'ORDERS', label: 'Orders', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { id: 'REPORTS', label: 'Reports', icon: <FileBarChart2 className="w-4 h-4" /> },
    { id: 'COMMS', label: 'Communications', icon: <Mail className="w-4 h-4" /> },
    { id: 'AUDIT', label: 'Audit Trail', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  return (
    <div className="flex flex-col lg:flex-row min-h-[calc(100vh-64px)]">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-slate-900 text-slate-200 shrink-0 p-4 space-y-1">
        <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Back-Office Operations
        </div>
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition ${
              tab === item.id
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              {item.icon}
              {item.label}
            </span>
            {item.badge !== undefined && item.badge > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-400 text-slate-900">
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 bg-slate-50 overflow-x-hidden">
        {tab === 'DASHBOARD' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Operations & Compliance Executive Overview</h2>
              <p className="text-sm text-slate-500">
                Real-time Saudi CMA asset management ledger, Maker-Checker queue, and IBAN pool telemetry.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <KpiCard
                title="Client Holdings AUM"
                value={formatMoney(totalAum)}
                subtitle={`${db.funds.filter((f) => f.status === 'ACTIVE').length} Active CMA Funds`}
                accent="emerald"
              />
              <KpiCard
                title="Pending Approvals"
                value={String(pendingCount)}
                subtitle="Awaiting Four-Eyes Checker"
                accent="amber"
              />
              <KpiCard
                title="Client Cash Balances"
                value={formatMoney(totalCash)}
                subtitle="Across Segregated Accounts"
                accent="blue"
              />
              <KpiCard
                title="Available IBAN Pool"
                value={`${availableIbans} / ${db.ibanPool.length}`}
                subtitle="Ready for Auto-Assignment"
                accent="slate"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-slate-900">Pending Maker-Checker Queue</h3>
                  <button onClick={() => setTab('APPROVALS')} className="text-xs font-medium text-emerald-700 hover:underline">
                    Open Queue →
                  </button>
                </div>
                <div className="space-y-2.5">
                  {db.approvalQueue
                    .filter((a) => a.status === 'PENDING_APPROVAL')
                    .slice(0, 5)
                    .map((a) => (
                      <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-mono text-emerald-800 font-semibold">{a.entityType}</div>
                          <div className="text-sm font-medium text-slate-900">{a.title}</div>
                          <div className="text-xs text-slate-500">Maker: {a.makerName}</div>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                    ))}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-slate-900">Recent Immutable Audit Trail</h3>
                  <button onClick={() => setTab('AUDIT')} className="text-xs font-medium text-emerald-700 hover:underline">
                    Full Audit Log →
                  </button>
                </div>
                <div className="space-y-2.5">
                  {db.auditLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-slate-800">{log.action}</span>
                        <div className="text-slate-500 mt-0.5">
                          {log.userName} ({log.role}) · IP {log.ipAddress}
                        </div>
                      </div>
                      <span className="text-slate-400 font-mono">{new Date(log.timestamp).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'APPROVALS' && <ApprovalsModule db={db} currentUser={currentUser} onRefresh={onRefresh} notify={notify} />}
        {tab === 'USERS' && <UsersRbacModule db={db} currentUser={currentUser} onRefresh={onRefresh} notify={notify} />}
        {tab === 'FUNDS' && <FundsModule db={db} currentUser={currentUser} onRefresh={onRefresh} notify={notify} />}
        {tab === 'NAV' && <NavModule db={db} currentUser={currentUser} onRefresh={onRefresh} notify={notify} />}
        {tab === 'CLIENTS' && <ClientsKycModule db={db} currentUser={currentUser} onRefresh={onRefresh} notify={notify} />}
        {tab === 'CASH' && <CashIbanModule db={db} currentUser={currentUser} onRefresh={onRefresh} notify={notify} />}
        {tab === 'ORDERS' && <OrdersModule db={db} currentUser={currentUser} onRefresh={onRefresh} notify={notify} />}
        {tab === 'REPORTS' && <ReportsModule db={db} />}
        {tab === 'COMMS' && <CommsAuditModule db={db} currentUser={currentUser} onRefresh={onRefresh} notify={notify} mode="COMMS" />}
        {tab === 'AUDIT' && <CommsAuditModule db={db} currentUser={currentUser} onRefresh={onRefresh} notify={notify} mode="AUDIT" />}
      </main>
    </div>
  );
}
