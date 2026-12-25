import { NextRequest, NextResponse } from 'next/server';
import { getDb, logAudit, saveDb, sendAutomatedNotification, uid } from '@/lib/store';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const actor = db.users.find((u) => u.id === body.actorId) || db.users[0];
  const actorRole = db.roles.find((r) => r.id === actor.roleId)?.name || actor.makerCheckerType;
  const ip = req.headers.get('x-forwarded-for') || '10.24.18.10';

  if (body.kind === 'SAVE_TEMPLATE') {
    const tpl = db.communicationTemplates.find((t) => t.id === body.id);
    if (tpl) {
      tpl.subject = body.subject;
      tpl.body = body.body;
      tpl.channel = body.channel;
      tpl.isActive = Boolean(body.isActive);
    } else {
      db.communicationTemplates.push({
        id: uid('tpl'),
        code: String(body.code).toUpperCase(),
        name: body.name,
        channel: body.channel || 'EMAIL',
        subject: body.subject,
        body: body.body,
        isActive: true,
      });
    }
    logAudit(db, {
      userId: actor.id,
      userName: actor.fullName,
      role: actorRole,
      action: 'SAVE_COMM_TEMPLATE',
      entityType: 'COMMUNICATION',
      entityId: body.code || body.id,
      newValue: { subject: body.subject, channel: body.channel },
      ipAddress: ip,
    });
    saveDb(db);
    return NextResponse.json({ ok: true, db });
  }

  if (body.kind === 'SEND_BROADCAST') {
    const targetClients =
      body.target === 'ALL'
        ? db.clients.filter((c) => c.kycStatus === 'APPROVED')
        : body.target === 'CLIENT'
        ? db.clients.filter((c) => c.id === body.clientId)
        : db.clients.filter((c) =>
            db.holdings.some((h) => h.clientId === c.id && h.fundId === body.fundId && h.unitsHeld > 0)
          );

    for (const c of targetClients) {
      db.communicationLogs.unshift({
        id: uid('comm'),
        clientId: c.id,
        channel: body.channel || 'EMAIL',
        recipient: c.email,
        subject: body.subject,
        body: body.body.replaceAll('{{client_name}}', c.displayName),
        status: 'SENT',
        trigger: 'MANUAL_BROADCAST',
        sentAt: new Date().toISOString(),
      });
    }

    logAudit(db, {
      userId: actor.id,
      userName: actor.fullName,
      role: actorRole,
      action: 'SEND_MANUAL_BROADCAST',
      entityType: 'COMMUNICATION',
      entityId: 'broadcast',
      newValue: { recipients: targetClients.length, subject: body.subject },
      ipAddress: ip,
    });
    saveDb(db);
    return NextResponse.json({ ok: true, sentCount: targetClients.length, db });
  }

  if (body.kind === 'RUN_SCHEDULED_STATEMENTS') {
    const job = db.scheduledJobs.find((j) => j.id === body.jobId);
    const activeClients = db.clients.filter((c) => c.kycStatus === 'APPROVED');
    for (const c of activeClients) {
      const holdingsVal = db.holdings
        .filter((h) => h.clientId === c.id)
        .reduce((sum, h) => {
          const f = db.funds.find((fn) => fn.id === h.fundId);
          return sum + h.unitsHeld * (f?.latestNav || 0);
        }, 0);
      sendAutomatedNotification(db, c, 'MONTHLY_STATEMENT', 'SCHEDULED_STATEMENT', {
        client_name: c.displayName,
        period: 'Dec 2026',
        portfolio_value: holdingsVal.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      });
    }
    if (job) {
      job.lastRunAt = new Date().toISOString();
    }
    logAudit(db, {
      userId: actor.id,
      userName: actor.fullName,
      role: actorRole,
      action: 'TRIGGER_SCHEDULED_STATEMENTS',
      entityType: 'SCHEDULED_JOB',
      entityId: body.jobId || 'monthly',
      newValue: { sentCount: activeClients.length },
      ipAddress: ip,
    });
    saveDb(db);
    return NextResponse.json({ ok: true, sentCount: activeClients.length, db });
  }

  return NextResponse.json({ ok: false, error: 'Invalid kind' }, { status: 400 });
}
