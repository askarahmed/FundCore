'use client';

import React, { useState } from 'react';
import { Send, Play, ShieldCheck } from 'lucide-react';
import { AMSDatabase, CommChannel, User } from '@/lib/types';
import { StatusBadge } from '../ui';

export function CommsAuditModule({
  db,
  currentUser,
  onRefresh,
  notify,
  mode,
}: {
  db: AMSDatabase;
  currentUser: User;
  onRefresh: (newDb: AMSDatabase) => void;
  notify: (msg: string, type?: 'success' | 'error') => void;
  mode: 'COMMS' | 'AUDIT';
}) {
  const [target, setTarget] = useState<'ALL' | 'FUND' | 'CLIENT'>('ALL');
  const [fundId, setFundId] = useState(db.funds[0]?.id || '');
  const [clientId, setClientId] = useState(db.clients[0]?.id || '');
  const [channel, setChannel] = useState<CommChannel>('EMAIL');
  const [subject, setSubject] = useState('Important CMA Fund Valuation & Dealing Notice');
  const [body, setBody] = useState('Dear {{client_name}}, please review your latest portfolio valuation in the Client Portal.');

  async function sendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/communications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'SEND_BROADCAST',
        actorId: currentUser.id,
        target,
        fundId,
        clientId,
        channel,
        subject,
        body,
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`Broadcast delivered to ${data.sentCount} client(s).`, 'success');
      onRefresh(data.db);
    }
  }

  async function runScheduled(jobId: string) {
    const res = await fetch('/api/communications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'RUN_SCHEDULED_STATEMENTS', actorId: currentUser.id, jobId }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`Scheduled statement job executed: ${data.sentCount} statements sent.`, 'success');
      onRefresh(data.db);
    }
  }

  if (mode === 'AUDIT') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-700" /> Immutable CMA Audit Trail
          </h2>
          <p className="text-sm text-slate-500">
            Every create, edit, approve, reject, deposit, withdrawal, and NAV update logs user_id, role, action, old_value, new_value, timestamp, and ip_address.
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">User & Role</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3">New Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{log.userName}</div>
                      <div className="text-slate-500">{log.role} ({log.userId})</div>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-emerald-800">{log.action}</td>
                    <td className="px-4 py-3 font-mono text-slate-700">{log.entityType} / {log.entityId}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{log.ipAddress}</td>
                    <td className="px-4 py-3 font-mono text-slate-700 max-w-xs truncate">
                      {log.newValue ? JSON.stringify(log.newValue) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Client Communication & Automation Engine</h2>
        <p className="text-sm text-slate-500">
          Dynamic templates, manual broadcasts, scheduled Monthly/Quarterly statements, and delivery logs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Manual Broadcast */}
        <form onSubmit={sendBroadcast} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm">
          <h3 className="font-semibold text-slate-900">Send Manual Broadcast</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Audience</label>
              <select value={target} onChange={(e) => setTarget(e.target.value as 'ALL' | 'FUND' | 'CLIENT')} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="ALL">All Approved Clients</option>
                <option value="FUND">Specific Fund Holders</option>
                <option value="CLIENT">Individual Client</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Channel</label>
              <select value={channel} onChange={(e) => setChannel(e.target.value as CommChannel)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="EMAIL">Email</option>
                <option value="SMS">SMS</option>
                <option value="IN_APP">In-App Notification</option>
              </select>
            </div>
          </div>
          {target === 'FUND' && (
            <select value={fundId} onChange={(e) => setFundId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {db.funds.map((f) => <option key={f.id} value={f.id}>{f.fundCode} — {f.nameEn}</option>)}
            </select>
          )}
          {target === 'CLIENT' && (
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
              {db.clients.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
          )}
          <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" placeholder="Subject" />
          <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-xl border border-slate-300 p-3 text-sm" />
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800">
            <Send className="w-4 h-4" /> Send Broadcast
          </button>
        </form>

        {/* Scheduled Statement Jobs & Templates */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="font-semibold text-slate-900">Automated Statement Schedules</h3>
            {db.scheduledJobs.map((job) => (
              <div key={job.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <div className="font-medium text-sm text-slate-900">{job.name}</div>
                  <div className="text-xs text-slate-500">
                    Frequency: {job.frequency} · Next Run: {job.nextRunAt.slice(0, 10)}
                  </div>
                </div>
                <button
                  onClick={() => runScheduled(job.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800"
                >
                  <Play className="w-3.5 h-3.5" /> Run Now
                </button>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2">
            <h3 className="font-semibold text-slate-900">Active Event Templates</h3>
            {db.communicationTemplates.map((t) => (
              <div key={t.id} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/70 text-xs">
                <div className="flex justify-between font-semibold text-slate-800">
                  <span>{t.name} ({t.code})</span>
                  <span className="text-emerald-700">{t.channel}</span>
                </div>
                <div className="text-slate-500 mt-0.5 truncate">{t.subject}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Communication Log */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-semibold text-xs uppercase text-slate-600">
          Communication Delivery Log ({db.communicationLogs.length})
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
            <tr>
              <th className="px-4 py-2.5">Sent At</th>
              <th className="px-4 py-2.5">Channel</th>
              <th className="px-4 py-2.5">Recipient</th>
              <th className="px-4 py-2.5">Trigger</th>
              <th className="px-4 py-2.5">Subject</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.communicationLogs.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-2.5 font-mono text-slate-600">{new Date(l.sentAt).toLocaleString()}</td>
                <td className="px-4 py-2.5 font-semibold text-slate-800">{l.channel}</td>
                <td className="px-4 py-2.5 text-slate-700">{l.recipient}</td>
                <td className="px-4 py-2.5 font-mono text-slate-500">{l.trigger}</td>
                <td className="px-4 py-2.5 text-slate-900">{l.subject}</td>
                <td className="px-4 py-2.5"><StatusBadge status={l.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
