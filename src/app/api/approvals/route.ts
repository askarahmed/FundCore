import { NextRequest, NextResponse } from 'next/server';
import { getDb, processApprovalDecision, saveDb } from '@/lib/store';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { approvalId, checkerId, decision, rejectionComment } = body;
  const db = getDb();

  const checker = db.users.find((u) => u.id === checkerId);
  if (!checker) {
    return NextResponse.json({ ok: false, error: 'Checker user not found.' }, { status: 404 });
  }

  const ip = req.headers.get('x-forwarded-for') || '10.24.18.19';
  const result = processApprovalDecision(db, approvalId, checker, decision, rejectionComment || null, ip);

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }

  saveDb(db);
  return NextResponse.json({ ok: true, details: result.details, db });
}
