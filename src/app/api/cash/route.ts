import { NextRequest, NextResponse } from 'next/server';
import { getDb, logAudit, saveDb, uid } from '@/lib/store';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const { clientId, txType, amount, referenceNo, valueDate, proofFileName, notes, source, makerId } = body;
  const numAmount = Number(amount);

  if (!numAmount || numAmount <= 0) {
    return NextResponse.json({ ok: false, error: 'Amount must be greater than 0.' }, { status: 400 });
  }

  const client = db.clients.find((c) => c.id === clientId);
  const cashAcc = db.cashAccounts.find((c) => c.clientId === clientId);
  if (!client || !cashAcc) {
    return NextResponse.json({ ok: false, error: 'Client or Cash Account not found.' }, { status: 404 });
  }

  if (txType === 'WITHDRAWAL' && cashAcc.availableBalance < numAmount) {
    return NextResponse.json(
      { ok: false, error: `Insufficient available balance (SAR ${cashAcc.availableBalance.toLocaleString()}).` },
      { status: 400 }
    );
  }

  const isClientPortal = source === 'CLIENT_PORTAL';
  const maker = !isClientPortal ? db.users.find((u) => u.id === makerId) || db.users[1] : null;
  const ip = req.headers.get('x-forwarded-for') || '10.24.18.42';

  const txId = uid('ctx');
  const now = new Date().toISOString();

  if (txType === 'WITHDRAWAL') {
    // Hold requested withdrawal amount in Blocked Balance immediately
    cashAcc.blockedBalance = Number((cashAcc.blockedBalance + numAmount).toFixed(2));
    cashAcc.availableBalance = Number((cashAcc.cashBalance - cashAcc.blockedBalance).toFixed(2));
    cashAcc.updatedAt = now;
  }

  const tx = {
    id: txId,
    cashAccountId: cashAcc.id,
    clientId: client.id,
    txType: txType as 'DEPOSIT' | 'WITHDRAWAL',
    amount: numAmount,
    currency: cashAcc.currency,
    referenceNo: referenceNo || `REF-${Date.now().toString().slice(-6)}`,
    valueDate: valueDate || now.slice(0, 10),
    proofFileName,
    notes,
    status: 'PENDING_APPROVAL' as const,
    createdAt: now,
    settledAt: null,
  };
  db.cashTransactions.unshift(tx);

  const entityType = txType === 'DEPOSIT' ? 'CASH_DEPOSIT' : 'CASH_WITHDRAWAL';
  db.approvalQueue.unshift({
    id: uid('apr'),
    entityType,
    entityId: txId,
    action: 'CREATE',
    title: `${txType === 'DEPOSIT' ? 'Cash Deposit' : 'Cash Withdrawal'}: SAR ${numAmount.toLocaleString()} for ${client.displayName} (${tx.referenceNo})`,
    oldValue: {
      cashBalance: cashAcc.cashBalance,
      blockedBalance: cashAcc.blockedBalance,
      availableBalance: cashAcc.availableBalance,
    },
    newValue: {
      amount: numAmount,
      referenceNo: tx.referenceNo,
      valueDate: tx.valueDate,
      externalBankIban: client.kycProfile.externalBankIban,
    },
    source: isClientPortal ? 'CLIENT_PORTAL' : 'BACK_OFFICE',
    makerId: maker ? maker.id : null,
    makerName: maker ? maker.fullName : `${client.displayName} (Client Portal)`,
    checkerId: null,
    checkerName: null,
    status: 'PENDING_APPROVAL',
    rejectionComment: null,
    submittedAt: now,
    reviewedAt: null,
  });

  logAudit(db, {
    userId: maker ? maker.id : client.id,
    userName: maker ? maker.fullName : client.displayName,
    role: maker ? 'Back-Office Maker' : 'Client Portal',
    action: `SUBMIT_${entityType}`,
    entityType,
    entityId: txId,
    newValue: { amount: numAmount, referenceNo: tx.referenceNo },
    ipAddress: ip,
  });

  saveDb(db);
  return NextResponse.json({ ok: true, tx, db });
}
