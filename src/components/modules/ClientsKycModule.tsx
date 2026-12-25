'use client';

import React, { useState } from 'react';
import { UserCheck, Building2, User as UserIcon, Eye, Plus } from 'lucide-react';
import { AMSDatabase, Client, ClientType, RiskRating, User } from '@/lib/types';
import { Modal, StatusBadge } from '../ui';

export function ClientsKycModule({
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
  const [inspectClient, setInspectClient] = useState<Client | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [clientType, setClientType] = useState<ClientType>('INDIVIDUAL');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('+966 55 ');
  const [idOrCr, setIdOrCr] = useState('');
  const [unifiedNo, setUnifiedNo] = useState('');
  const [city, setCity] = useState('Riyadh');
  const [riskRating, setRiskRating] = useState<RiskRating>('LOW');
  const [externalIban, setExternalIban] = useState('SA');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'BACK_OFFICE',
        makerId: currentUser.id,
        clientType,
        displayName,
        email,
        mobile,
        riskRating,
        kycProfile: {
          ...(clientType === 'INDIVIDUAL'
            ? { nationalIdOrIqama: idOrCr, nationality: 'Saudi Arabia', residencyStatus: 'Resident Citizen', isPep: false }
            : {
                companyName: displayName,
                crNumber: idOrCr,
                unifiedNationalNumber: unifiedNo,
                legalStructure: 'Limited Liability Company',
                ubos: [{ name: 'Majority Shareholder', idNumber: '1011223344', ownershipPct: 100 }],
              }),
          buildingNo: '4200',
          street: 'King Abdullah Road',
          district: 'Al Yasmin',
          city,
          postalCode: '13325',
          additionalNo: '2210',
          fatcaCrsClassification: clientType === 'INDIVIDUAL' ? 'Non-US Saudi Tax Resident' : 'Active NFFE',
          investmentExperience: '3-5 Years',
          investmentObjective: 'Capital Growth',
          externalBankName: 'Al Rajhi Bank',
          externalBankIban: externalIban,
          documents: [{ type: clientType === 'INDIVIDUAL' ? 'National ID' : 'Commercial Registration', fileName: 'kyc_doc.pdf', uploadedAt: new Date().toISOString() }],
        },
      }),
    });
    const data = await res.json();
    if (data.ok) {
      notify(`Client ${displayName} submitted for KYC Approval & IBAN Auto-Assignment.`, 'success');
      onRefresh(data.db);
      setShowNew(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Clients & Saudi CMA KYC Compliance</h2>
          <p className="text-sm text-slate-500">
            Individual & Corporate onboarding with National Address, CR/700-Number, UBOs (&gt;25%), FATCA/CRS, and Risk Rating.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800"
        >
          <Plus className="w-4 h-4" /> Onboard Client (Maker)
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Client Code</th>
              <th className="px-4 py-3">Client Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">ID / CR Number</th>
              <th className="px-4 py-3">Assigned Pool IBAN</th>
              <th className="px-4 py-3">Risk</th>
              <th className="px-4 py-3">KYC Status</th>
              <th className="px-4 py-3 text-right">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.clients.map((c) => {
              const iban = db.ibanPool.find((i) => i.assignedClientId === c.id);
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">{c.clientCode}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{c.displayName}</div>
                    <div className="text-xs text-slate-500">{c.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                      {c.clientType === 'CORPORATE' ? <Building2 className="w-3.5 h-3.5" /> : <UserIcon className="w-3.5 h-3.5" />}
                      {c.clientType}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {c.clientType === 'CORPORATE' ? `CR ${c.kycProfile.crNumber}` : `ID ${c.kycProfile.nationalIdOrIqama}`}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-emerald-800">
                    {iban ? iban.iban : <span className="text-slate-400 italic">Pending KYC Approval</span>}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={c.riskRating} /></td>
                  <td className="px-4 py-3"><StatusBadge status={c.kycStatus} /></td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setInspectClient(c)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="w-3.5 h-3.5" /> KYC File
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={!!inspectClient} onClose={() => setInspectClient(null)} title="Saudi CMA KYC Compliance File">
        {inspectClient && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <div className="font-bold text-slate-900 text-base">{inspectClient.displayName}</div>
                <div className="text-xs text-slate-500">
                  {inspectClient.clientCode} · {inspectClient.clientType} · {inspectClient.mobile}
                </div>
              </div>
              <div className="flex gap-2">
                <StatusBadge status={inspectClient.riskRating} />
                <StatusBadge status={inspectClient.kycStatus} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 rounded-xl border border-slate-200">
                <div className="text-xs font-semibold uppercase text-slate-500 mb-2">Identity & Regulatory</div>
                {inspectClient.clientType === 'INDIVIDUAL' ? (
                  <div className="space-y-1 text-xs">
                    <div><strong>ID / Iqama:</strong> {inspectClient.kycProfile.nationalIdOrIqama}</div>
                    <div><strong>Nationality:</strong> {inspectClient.kycProfile.nationality}</div>
                    <div><strong>Employer:</strong> {inspectClient.kycProfile.employerName}</div>
                    <div><strong>Source of Funds:</strong> {inspectClient.kycProfile.sourceOfFunds}</div>
                    <div><strong>PEP:</strong> {inspectClient.kycProfile.isPep ? 'YES' : 'No'}</div>
                  </div>
                ) : (
                  <div className="space-y-1 text-xs">
                    <div><strong>CR Number:</strong> {inspectClient.kycProfile.crNumber}</div>
                    <div><strong>Unified 700#:</strong> {inspectClient.kycProfile.unifiedNationalNumber}</div>
                    <div><strong>Structure:</strong> {inspectClient.kycProfile.legalStructure}</div>
                    <div><strong>UBOs (&gt;25%):</strong> {inspectClient.kycProfile.ubos?.map((u) => `${u.name} (${u.ownershipPct}%)`).join(', ')}</div>
                  </div>
                )}
              </div>
              <div className="p-3 rounded-xl border border-slate-200">
                <div className="text-xs font-semibold uppercase text-slate-500 mb-2">Saudi National Address & FATCA</div>
                <div className="space-y-1 text-xs">
                  <div>
                    <strong>Address:</strong> Bldg {inspectClient.kycProfile.buildingNo}, {inspectClient.kycProfile.street},{' '}
                    {inspectClient.kycProfile.district}, {inspectClient.kycProfile.city} {inspectClient.kycProfile.postalCode}
                  </div>
                  <div><strong>FATCA/CRS:</strong> {inspectClient.kycProfile.fatcaCrsClassification}</div>
                  <div><strong>External Bank:</strong> {inspectClient.kycProfile.externalBankName}</div>
                  <div className="font-mono"><strong>External IBAN:</strong> {inspectClient.kycProfile.externalBankIban}</div>
                  <div><strong>KYC Expiry:</strong> {inspectClient.kycExpiresAt || 'Pending'}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={showNew} onClose={() => setShowNew(false)} title="Onboard New Client (Maker)">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Client Type</label>
              <select
                value={clientType}
                onChange={(e) => setClientType(e.target.value as ClientType)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="INDIVIDUAL">Individual</option>
                <option value="CORPORATE">Corporate</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Risk Rating</label>
              <select
                value={riskRating}
                onChange={(e) => setRiskRating(e.target.value as RiskRating)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {clientType === 'CORPORATE' ? 'Company Legal Name' : 'Full Name'}
            </label>
            <input
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mobile</label>
              <input
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {clientType === 'CORPORATE' ? 'CR Number' : 'National ID / Iqama'}
              </label>
              <input
                required
                value={idOrCr}
                onChange={(e) => setIdOrCr(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {clientType === 'CORPORATE' ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Unified National Number (700...)</label>
                <input
                  value={unifiedNo}
                  onChange={(e) => setUnifiedNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">External Verified Bank IBAN</label>
            <input
              required
              value={externalIban}
              onChange={(e) => setExternalIban(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-xl border text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-medium flex items-center gap-1.5">
              <UserCheck className="w-4 h-4" /> Submit for Checker Approval
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
