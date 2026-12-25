import { NextRequest, NextResponse } from 'next/server';
import { getDb, logAudit, saveDb, uid } from '@/lib/store';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const actor = db.users.find((u) => u.id === body.actorId) || db.users[0];
  const actorRole = db.roles.find((r) => r.id === actor.roleId)?.name || actor.makerCheckerType;
  const ip = req.headers.get('x-forwarded-for') || '10.24.18.10';

  const rawIbans: string[] = Array.isArray(body.ibans)
    ? body.ibans
    : String(body.ibans || '')
        .split(/[\n,;]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);

  let added = 0;
  for (const iban of rawIbans) {
    if (!db.ibanPool.some((i) => i.iban === iban)) {
      db.ibanPool.push({
        id: uid('iban'),
        iban,
        bankName: body.bankName || 'Riyad Bank (Client Pool)',
        status: 'AVAILABLE',
        assignedClientId: null,
        assignedAt: null,
      });
      added++;
    }
  }

  logAudit(db, {
    userId: actor.id,
    userName: actor.fullName,
    role: actorRole,
    action: 'IMPORT_IBAN_POOL',
    entityType: 'IBAN_POOL',
    entityId: 'batch',
    newValue: { addedCount: added, bankName: body.bankName },
    ipAddress: ip,
  });

  saveDb(db);
  return NextResponse.json({ ok: true, added, db });
}
