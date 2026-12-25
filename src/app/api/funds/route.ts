import { NextRequest, NextResponse } from 'next/server';
import { getDb, logAudit, saveDb, uid } from '@/lib/store';
import { Fund } from '@/lib/types';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const maker = db.users.find((u) => u.id === body.makerId) || db.users[1];
  const makerRole = db.roles.find((r) => r.id === maker.roleId)?.name || maker.makerCheckerType;
  const ip = req.headers.get('x-forwarded-for') || '10.24.18.42';

  const newFund: Fund = {
    id: uid('fund'),
    fundCode: String(body.fundCode).toUpperCase(),
    isin: String(body.isin).toUpperCase(),
    nameEn: body.nameEn,
    nameAr: body.nameAr || body.nameEn,
    fundType: body.fundType,
    baseCurrency: body.baseCurrency || 'SAR',
    benchmark: body.benchmark || 'SAIBOR',
    inceptionDate: body.inceptionDate || new Date().toISOString().slice(0, 10),
    status: 'SUSPENDED', // Becomes ACTIVE upon Checker approval
    managementFeePct: Number(body.managementFeePct || 1.0),
    subscriptionFeePct: Number(body.subscriptionFeePct || 1.0),
    redemptionFeePct: Number(body.redemptionFeePct || 0),
    minInitialSub: Number(body.minInitialSub || 10000),
    minSubsequentSub: Number(body.minSubsequentSub || 5000),
    minRedemption: Number(body.minRedemption || 5000),
    dealingFrequency: body.dealingFrequency || 'DAILY',
    cutoffTimeAst: body.cutoffTimeAst || '14:00',
    valuationDayRule: body.valuationDayRule || 'T',
    settlementDays: Number(body.settlementDays || 2),
    riskLevel: body.riskLevel || 'MEDIUM',
    latestNav: Number(body.initialNav || 10.0),
    return1M: 0,
    return3M: 0,
    returnYtd: 0,
    return1Y: 0,
  };

  db.funds.push(newFund);
  db.approvalQueue.unshift({
    id: uid('apr'),
    entityType: 'FUND',
    entityId: newFund.id,
    action: 'CREATE',
    title: `New Fund Creation: ${newFund.nameEn} (${newFund.fundCode})`,
    oldValue: null,
    newValue: {
      fundCode: newFund.fundCode,
      isin: newFund.isin,
      fundType: newFund.fundType,
      baseCurrency: newFund.baseCurrency,
      cutoffTimeAst: newFund.cutoffTimeAst,
      managementFeePct: newFund.managementFeePct,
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
    action: 'SUBMIT_NEW_FUND',
    entityType: 'FUND',
    entityId: newFund.id,
    newValue: { fundCode: newFund.fundCode, nameEn: newFund.nameEn },
    ipAddress: ip,
  });

  saveDb(db);
  return NextResponse.json({ ok: true, fund: newFund, db });
}
