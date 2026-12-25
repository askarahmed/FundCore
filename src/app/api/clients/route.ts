import { NextRequest, NextResponse } from 'next/server';
import { getDb, logAudit, saveDb, uid } from '@/lib/store';
import { Client } from '@/lib/types';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const source = body.source === 'CLIENT_PORTAL' ? 'CLIENT_PORTAL' : 'BACK_OFFICE';
  const maker = source === 'BACK_OFFICE' ? db.users.find((u) => u.id === body.makerId) || db.users[1] : null;
  const ip = req.headers.get('x-forwarded-for') || '10.24.18.42';

  const clientCode = `CL-${10001 + db.clients.length}`;
  const newClient: Client = {
    id: uid('client'),
    clientCode,
    clientType: body.clientType,
    displayName: body.displayName,
    displayNameAr: body.displayNameAr || body.displayName,
    email: body.email,
    mobile: body.mobile,
    kycStatus: 'PENDING_REVIEW',
    riskRating: body.riskRating || 'LOW',
    kycApprovedAt: null,
    kycExpiresAt: null,
    createdAt: new Date().toISOString(),
    kycProfile: body.kycProfile,
  };

  db.clients.unshift(newClient);
  db.approvalQueue.unshift({
    id: uid('apr'),
    entityType: 'CLIENT_KYC',
    entityId: newClient.id,
    action: 'CREATE',
    title: `${newClient.clientType === 'CORPORATE' ? 'Corporate' : 'Individual'} Onboarding: ${newClient.displayName} (${clientCode})`,
    oldValue: null,
    newValue: {
      clientCode,
      clientType: newClient.clientType,
      displayName: newClient.displayName,
      riskRating: newClient.riskRating,
      identifier:
        newClient.clientType === 'CORPORATE'
          ? `CR ${newClient.kycProfile.crNumber || 'N/A'}`
          : `ID/Iqama ${newClient.kycProfile.nationalIdOrIqama || 'N/A'}`,
      ibanAction: 'Auto-assign next AVAILABLE IBAN upon approval',
    },
    source,
    makerId: maker ? maker.id : null,
    makerName: maker ? maker.fullName : 'Client Portal (Self-Onboarding)',
    checkerId: null,
    checkerName: null,
    status: 'PENDING_APPROVAL',
    rejectionComment: null,
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
  });

  logAudit(db, {
    userId: maker ? maker.id : 'client-self',
    userName: maker ? maker.fullName : newClient.displayName,
    role: maker ? 'Back-Office Maker' : 'Client Self-Onboarding',
    action: 'SUBMIT_CLIENT_ONBOARDING',
    entityType: 'CLIENT_KYC',
    entityId: newClient.id,
    newValue: { clientCode, displayName: newClient.displayName, clientType: newClient.clientType },
    ipAddress: ip,
  });

  saveDb(db);
  return NextResponse.json({ ok: true, client: newClient, db });
}
