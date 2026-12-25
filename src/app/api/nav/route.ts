import { NextRequest, NextResponse } from 'next/server';
import { getDb, logAudit, saveDb, uid } from '@/lib/store';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const maker = db.users.find((u) => u.id === body.makerId) || db.users[1];
  const makerRole = db.roles.find((r) => r.id === maker.roleId)?.name || maker.makerCheckerType;
  const ip = req.headers.get('x-forwarded-for') || '10.24.18.42';

  if (body.kind === 'NAV_ENTRY') {
    const entries: Array<{ fundId: string; valuationDate: string; navPerUnit: number; totalAum: number }> =
      Array.isArray(body.entries) ? body.entries : [body];

    for (const e of entries) {
      const fund = db.funds.find((f) => f.id === e.fundId || f.fundCode === e.fundId);
      if (!fund) continue;

      const navId = uid('nav');
      const navRecord = {
        id: navId,
        fundId: fund.id,
        valuationDate: e.valuationDate,
        navPerUnit: Number(e.navPerUnit),
        totalAum: Number(e.totalAum || 100000000),
        status: 'PENDING_APPROVAL' as const,
        createdAt: new Date().toISOString(),
        approvedAt: null,
      };
      db.navHistory.unshift(navRecord);

      const awaitingCount = db.orders.filter(
        (o) => o.fundId === fund.id && o.assignedValuationDate === e.valuationDate && o.status === 'APPROVED_AWAITING_NAV'
      ).length;

      db.approvalQueue.unshift({
        id: uid('apr'),
        entityType: 'NAV',
        entityId: navId,
        action: 'CREATE',
        title: `NAV Entry: ${fund.fundCode} (${e.valuationDate}) @ ${fund.baseCurrency} ${Number(e.navPerUnit).toFixed(6)}`,
        oldValue: { latestNav: fund.latestNav },
        newValue: {
          fundCode: fund.fundCode,
          valuationDate: e.valuationDate,
          navPerUnit: Number(e.navPerUnit),
          totalAum: navRecord.totalAum,
          pendingOrdersToExecute: awaitingCount,
        },
        source: 'BACK_OFFICE',
        makerId: maker.id,
        makerName: maker.fullName,
        checkerId: null,
        checkerName: null,
        status: 'PENDING_APPROVAL',
        rejectionComment: null,
        submittedAt: new Date().toISOString(),
        reviewedAt: null,
      });

      logAudit(db, {
        userId: maker.id,
        userName: maker.fullName,
        role: makerRole,
        action: 'SUBMIT_NAV_ENTRY',
        entityType: 'NAV',
        entityId: navId,
        oldValue: { latestNav: fund.latestNav },
        newValue: { navPerUnit: navRecord.navPerUnit, valuationDate: e.valuationDate },
        ipAddress: ip,
      });
    }

    saveDb(db);
    return NextResponse.json({ ok: true, db });
  }

  if (body.kind === 'CALENDAR_DAY') {
    const day = {
      id: uid('cal'),
      fundId: body.fundId || null,
      calendarDate: body.calendarDate,
      isBusinessDay: Boolean(body.isBusinessDay),
      isDealingDay: Boolean(body.isDealingDay),
      isValuationDay: Boolean(body.isValuationDay),
      isHoliday: Boolean(body.isHoliday),
      holidayName: body.holidayName || undefined,
    };
    db.navCalendar.unshift(day);
    logAudit(db, {
      userId: maker.id,
      userName: maker.fullName,
      role: makerRole,
      action: 'UPDATE_NAV_CALENDAR',
      entityType: 'NAV_CALENDAR',
      entityId: day.id,
      newValue: day as unknown as Record<string, unknown>,
      ipAddress: ip,
    });
    saveDb(db);
    return NextResponse.json({ ok: true, db });
  }

  return NextResponse.json({ ok: false, error: 'Invalid kind' }, { status: 400 });
}
