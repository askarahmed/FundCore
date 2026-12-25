import { NextResponse } from 'next/server';
import { getDb, resetDb } from '@/lib/store';

export async function GET() {
  const db = getDb();
  return NextResponse.json(db);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (body.action === 'reset') {
    const db = resetDb();
    return NextResponse.json({ ok: true, db });
  }
  return NextResponse.json({ ok: false, error: 'Unsupported action' }, { status: 400 });
}
