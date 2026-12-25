import { NextRequest, NextResponse } from 'next/server';
import { evaluateCutoffAndValuationDate, getDb, logAudit, saveDb, uid } from '@/lib/store';
import { Order } from '@/lib/types';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const { clientId, fundId, orderType, inputMode, amount, units, source, makerId, submittedAt } = body;

  const client = db.clients.find((c) => c.id === clientId);
  const fund = db.funds.find((f) => f.id === fundId);
  const cashAcc = db.cashAccounts.find((c) => c.clientId === clientId);
  const holding = db.holdings.find((h) => h.clientId === clientId && h.fundId === fundId);

  if (!client || !fund) {
    return NextResponse.json({ ok: false, error: 'Client or Fund not found.' }, { status: 404 });
  }
  if (fund.status !== 'ACTIVE') {
    return NextResponse.json({ ok: false, error: `Fund ${fund.fundCode} is currently ${fund.status}.` }, { status: 400 });
  }

  const nowIso = submittedAt || new Date().toISOString();
  const cutoffEval = evaluateCutoffAndValuationDate(fund, nowIso, db.navCalendar);

  let reqAmount: number | null = null;
  let reqUnits: number | null = null;
  let feeAmount = 0;
  let netAmount: number | null = null;

  if (orderType === 'SUBSCRIPTION') {
    if (!cashAcc) return NextResponse.json({ ok: false, error: 'Client has no active Cash Account.' }, { status: 400 });

    const gross =
      inputMode === 'UNITS' ? Number((Number(units) * fund.latestNav).toFixed(2)) : Number(amount);
    if (!gross || gross <= 0) {
      return NextResponse.json({ ok: false, error: 'Invalid subscription amount/units.' }, { status: 400 });
    }

    feeAmount = Number(((gross * fund.subscriptionFeePct) / 100).toFixed(2));
    const totalRequired = Number((gross + feeAmount).toFixed(2));

    if (cashAcc.availableBalance < totalRequired) {
      return NextResponse.json(
        {
          ok: false,
          error: `Insufficient Available Cash Balance. Required: ${fund.baseCurrency} ${totalRequired.toLocaleString()} (incl. fee), Available: ${fund.baseCurrency} ${cashAcc.availableBalance.toLocaleString()}.`,
        },
        { status: 400 }
      );
    }

    reqAmount = totalRequired;
    netAmount = gross;

    // Block cash immediately
    cashAcc.blockedBalance = Number((cashAcc.blockedBalance + totalRequired).toFixed(2));
    cashAcc.availableBalance = Number((cashAcc.cashBalance - cashAcc.blockedBalance).toFixed(2));
    cashAcc.updatedAt = nowIso;
  } else if (orderType === 'REDEMPTION') {
    if (!holding || holding.unitsHeld <= 0) {
      return NextResponse.json({ ok: false, error: 'No units held in this fund.' }, { status: 400 });
    }
    const availableUnits = Number((holding.unitsHeld - holding.blockedUnits).toFixed(6));
    let unitsToRedeem = 0;
    if (inputMode === 'FULL_REDEMPTION') {
      unitsToRedeem = availableUnits;
    } else if (inputMode === 'UNITS') {
      unitsToRedeem = Number(units);
    } else {
      unitsToRedeem = Number((Number(amount) / fund.latestNav).toFixed(6));
    }

    if (!unitsToRedeem || unitsToRedeem <= 0) {
      return NextResponse.json({ ok: false, error: 'Invalid redemption units/amount.' }, { status: 400 });
    }
    if (unitsToRedeem > availableUnits + 0.000001) {
      return NextResponse.json(
        {
          ok: false,
          error: `Insufficient Available Units. Requested: ${unitsToRedeem.toFixed(4)}, Available: ${availableUnits.toFixed(4)}.`,
        },
        { status: 400 }
      );
    }

    reqUnits = unitsToRedeem;
    holding.blockedUnits = Number((holding.blockedUnits + unitsToRedeem).toFixed(6));
    holding.updatedAt = nowIso;
  }

  const orderNumber = `ORD-2026-${String(420 + db.orders.length).padStart(5, '0')}`;
  const order: Order = {
    id: uid('ord'),
    orderNumber,
    clientId: client.id,
    fundId: fund.id,
    orderType,
    inputMode,
    requestedAmount: reqAmount,
    requestedUnits: reqUnits,
    feeAmount,
    netAmount,
    assignedValuationDate: cutoffEval.assignedValuationDate,
    executedNav: null,
    allocatedUnits: null,
    status: 'PENDING_APPROVAL',
    source: source === 'BACK_OFFICE' ? 'BACK_OFFICE' : 'CLIENT_PORTAL',
    submittedAt: nowIso,
    executedAt: null,
    settledAt: null,
  };

  db.orders.unshift(order);

  const isClientPortal = order.source === 'CLIENT_PORTAL';
  const maker = !isClientPortal ? db.users.find((u) => u.id === makerId) || db.users[1] : null;
  const ip = req.headers.get('x-forwarded-for') || '10.24.18.42';

  db.approvalQueue.unshift({
    id: uid('apr'),
    entityType: 'ORDER',
    entityId: order.id,
    action: 'CREATE',
    title: `${orderType === 'SUBSCRIPTION' ? 'Subscription' : 'Redemption'} ${orderNumber}: ${fund.fundCode} (${client.displayName})`,
    oldValue: null,
    newValue: {
      orderNumber,
      orderType,
      inputMode,
      requestedAmount: reqAmount,
      requestedUnits: reqUnits,
      assignedValuationDate: cutoffEval.assignedValuationDate,
      cutoffEvaluation: cutoffEval.reason,
    },
    source: order.source,
    makerId: maker ? maker.id : null,
    makerName: maker ? maker.fullName : `${client.displayName} (Client Portal)`,
    checkerId: null,
    checkerName: null,
    status: 'PENDING_APPROVAL',
    rejectionComment: null,
    submittedAt: nowIso,
    reviewedAt: null,
  });

  logAudit(db, {
    userId: maker ? maker.id : client.id,
    userName: maker ? maker.fullName : client.displayName,
    role: maker ? 'Back-Office Maker' : 'Client Portal',
    action: `SUBMIT_${orderType}_ORDER`,
    entityType: 'ORDER',
    entityId: order.id,
    newValue: {
      orderNumber,
      assignedValuationDate: cutoffEval.assignedValuationDate,
      requestedAmount: reqAmount,
      requestedUnits: reqUnits,
    },
    ipAddress: ip,
  });

  saveDb(db);
  return NextResponse.json({ ok: true, order, cutoffEval, db });
}
