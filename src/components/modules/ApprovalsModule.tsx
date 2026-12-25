'use client';

import React, { useState } from 'react';
import { CheckCircle2, XCircle, ShieldAlert, ArrowRight, Eye } from 'lucide-react';
import { AMSDatabase, ApprovalItem, User } from '@/lib/types';
import { Modal, StatusBadge } from '../ui';

export function ApprovalsModule({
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
  const [filter, setFilter] = useState<'ALL' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED'>('PENDING_APPROVAL');
  const [selected, setSelected] = useState<ApprovalItem | null>(null);
  const [rejectItem, setRejectItem] = useState<ApprovalItem | null>(null);
  const [rejectComment, setRejectComment] = useState('');
  const [loading, setLoading] = useState(false);

  const items = db.approvalQueue.filter((a) => (filter === 'ALL' ? true : a.status === filter));

  async function handleDecision(item: ApprovalItem, decision: 'APPROVED' | 'REJECTED', comment?: string) {
    setLoading(true);
    try {
      const res = await fetch('/api/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvalId: item.id,
          checkerId: currentUser.id,
          decision,
          rejectionComment: comment || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify(data.error || 'Action failed', 'error');
      } else {
        notify(data.details || `Record ${decision}`, 'success');
        onRefresh(data.db);
        setSelected(null);
        setRejectItem(null);
        setRejectComment('');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Maker-Checker Approval Queue</h2>
          <p className="text-sm text-slate-500">
            Four-Eyes Principle enforced server-side. Makers cannot approve their own submissions.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-1">
          {(['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                filter === tab ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.replaceAll('_', ' ')} (
              {tab === 'ALL'
                ? db.approvalQueue.length
                : db.approvalQueue.filter((i) => i.status === tab).length}
              )
            </button>
          ))}
        </div>
      </div>

      {currentUser.makerCheckerType === 'MAKER' && (
        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>
            You are currently acting as <strong>{currentUser.fullName} (MAKER)</strong>. Switch to{' '}
            <strong>Faisal Al-Harbi (CHECKER)</strong> or <strong>Tariq Al-Mansoor (ADMIN)</strong> in the top bar to
            approve/reject items.
          </span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Request Summary</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Maker / Initiator</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No items in this queue.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isSelfMaker = item.makerId === currentUser.id;
                  const canApprove =
                    item.status === 'PENDING_APPROVAL' &&
                    !isSelfMaker &&
                    ['CHECKER', 'ADMIN', 'DUAL'].includes(currentUser.makerCheckerType);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{item.entityType}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{item.title}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {item.source.replaceAll('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{item.makerName}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(item.submittedAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => setSelected(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="w-3.5 h-3.5" /> Diff
                          </button>
                          {item.status === 'PENDING_APPROVAL' && (
                            <>
                              <button
                                disabled={!canApprove || loading}
                                onClick={() => handleDecision(item, 'APPROVED')}
                                title={
                                  isSelfMaker
                                    ? 'Four-Eyes Violation: Cannot approve your own submission'
                                    : !canApprove
                                    ? 'Checker privileges required'
                                    : 'Approve'
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                              </button>
                              <button
                                disabled={!canApprove || loading}
                                onClick={() => setRejectItem(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Diff Inspection Modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title="Maker-Checker Payload Diff Review">
        {selected && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm">
              <div className="font-semibold text-slate-900">{selected.title}</div>
              <div className="text-xs text-slate-500 mt-1">
                Entity: {selected.entityType} | Action: {selected.action} | Maker: {selected.makerName}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 p-3 bg-rose-50/30">
                <div className="text-xs font-semibold uppercase text-rose-700 mb-2">Previous State (Old Value)</div>
                <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono overflow-x-auto">
                  {selected.oldValue ? JSON.stringify(selected.oldValue, null, 2) : '— New Record (No Prior State) —'}
                </pre>
              </div>
              <div className="rounded-xl border border-emerald-200 p-3 bg-emerald-50/30">
                <div className="text-xs font-semibold uppercase text-emerald-700 mb-2 flex items-center gap-1">
                  <ArrowRight className="w-3.5 h-3.5" /> Proposed State (New Value)
                </div>
                <pre className="text-xs text-slate-800 whitespace-pre-wrap font-mono overflow-x-auto">
                  {JSON.stringify(selected.newValue, null, 2)}
                </pre>
              </div>
            </div>

            {selected.rejectionComment && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                <strong>Rejection Comment:</strong> {selected.rejectionComment}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal open={!!rejectItem} onClose={() => setRejectItem(null)} title="Reject Submission (Mandatory Comment)" maxWidth="max-w-md">
        {rejectItem && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Provide a clear compliance/operational reason for rejecting: <strong>{rejectItem.title}</strong>
            </p>
            <textarea
              rows={3}
              value={rejectComment}
              onChange={(e) => setRejectComment(e.target.value)}
              placeholder="e.g., Missing UBO ID verification or incorrect bank reference..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                disabled={!rejectComment.trim() || loading}
                onClick={() => handleDecision(rejectItem, 'REJECTED', rejectComment)}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
