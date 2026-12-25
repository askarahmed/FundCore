import fs from 'fs';
import path from 'path';
import { createSeedDatabase } from './seed';
import {
  AMSDatabase,
  AuditLog,
  Client,
  CommunicationLog,
  Fund,
  NAVCalendarDay,
  Order,
  User,
} from './types';

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'ams-db.json');

export function getDb(): AMSDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  return JSON.parse(raw) as AMSDatabase;
}

export function saveDb(db: AMSDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

export function resetDb(): AMSDatabase {
  const seed = createSeedDatabase();
  saveDb(seed);
  return seed;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function logAudit(
  db: AMSDatabase,
  params: {
    userId: string;
    userName: string;
    role: string;
    action: string;
    entityType: string;
    entityId: string;
    oldValue?: Record<string, unknown> | null;
    newValue?: Record<string, unknown> | null;
    ipAddress?: string;
  }
): AuditLog {
  const entry: AuditLog = {
    id: uid('aud'),
    userId: params.userId,
    userName: params.userName,
    role: params.role,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    oldValue: params.oldValue ?? null,
    newValue: params.newValue ?? null,
    ipAddress: params.ipAddress || '10.24.18.10',
    timestamp: new Date().toISOString(),
  };
  db.auditLogs.unshift(entry);
  return entry;
}

function renderTemplate(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{{${k}}}`, String(v));
  }
  return out;
}

export function sendAutomatedNotification(
  db: AMSDatabase,
  client: Client,
  templateCode: string,
  trigger: string,
  vars: Record<string, string | number>
): CommunicationLog | null {
  const tpl = db.communicationTemplates.find((t) => t.code === templateCode && t.isActive);
  if (!tpl) return null;
  const log: CommunicationLog = {
    id: uid('comm'),
    clientId: client.id,
    channel: tpl.channel,
    recipient: client.email,
    subject: renderTemplate(tpl.subject, vars),
    body: renderTemplate(tpl.body, vars),
    status: 'SENT',
    trigger,
    sentAt: new Date().toISOString(),
  };
  db.communicationLogs.unshift(log);
  return log;
}

/**
 * Evaluates submission timestamp against Fund's Dealing Cutoff Time (AST = UTC+3)
 * and Saudi Business Calendar (Sun-Thu workweek, Fri/Sat weekend + Saudi Holidays).
 */
export function evaluateCutoffAndValuationDate(
  fund: Fund,
  submittedAtIso: string,
  navCalendar: NAVCalendarDay[]
): { assignedValuationDate: string; rolledForward: boolean; reason: string } {
  const dt = new Date(submittedAtIso);
  // Convert to AST (UTC+3)
  const astMs = dt.getTime() + 3 * 60 * 60 * 1000;
  const astDate = new Date(astMs);

  const [cutH, cutM] = fund.cutoffTimeAst.split(':').map(Number);
  const astHours = astDate.getUTCHours();
  const astMinutes = astDate.getUTCMinutes();
  const afterCutoff = astHours > cutH || (astHours === cutH && astMinutes > cutM);

  const cursor = new Date(Date.UTC(astDate.getUTCFullYear(), astDate.getUTCMonth(), astDate.getUTCDate()));
  let rolledForward = false;
  let reason = `Submitted before ${fund.cutoffTimeAst} AST cutoff on a Dealing Day`;

  if (afterCutoff) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    rolledForward = true;
    reason = `Submitted after ${fund.cutoffTimeAst} AST cutoff; rolled to next Valuation Day`;
  }

  for (let i = 0; i < 30; i++) {
    const dateStr = cursor.toISOString().slice(0, 10);
    const dayOfWeek = cursor.getUTCDay(); // 5 = Fri, 6 = Sat (Saudi Weekend)
    const isSaudiWeekend = dayOfWeek === 5 || dayOfWeek === 6;

    const calOverride = navCalendar.find(
      (c) => c.calendarDate === dateStr && (c.fundId === fund.id || c.fundId === null)
    );
    const isHoliday = calOverride?.isHoliday ?? false;
    const isDealingDay = calOverride ? calOverride.isDealingDay && !isHoliday : !isSaudiWeekend;

    if (isDealingDay) {
      if (fund.valuationDayRule === 'T+1') {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        while (cursor.getUTCDay() === 5 || cursor.getUTCDay() === 6) {
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }
        return {
          assignedValuationDate: cursor.toISOString().slice(0, 10),
          rolledForward: true,
          reason: `${reason} (T+1 Valuation Rule)`,
        };
      }
      return { assignedValuationDate: dateStr, rolledForward, reason };
    }

    rolledForward = true;
    reason = isHoliday
      ? `Rolled past Saudi Holiday (${calOverride?.holidayName || 'Public Holiday'})`
      : 'Rolled past Saudi Weekend (Fri/Sat) to next Dealing Day';
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return {
    assignedValuationDate: cursor.toISOString().slice(0, 10),
    rolledForward,
    reason,
  };
}

export function assignNextAvailableIban(db: AMSDatabase, client: Client): string | null {
  const existing = db.ibanPool.find((i) => i.assignedClientId === client.id);
  if (existing) return existing.iban;

  const nextIban = db.ibanPool.find((i) => i.status === 'AVAILABLE');
  if (!nextIban) return null;

  const now = new Date().toISOString();
  nextIban.status = 'ASSIGNED';
  nextIban.assignedClientId = client.id;
  nextIban.assignedAt = now;

  let cashAcc = db.cashAccounts.find((c) => c.clientId === client.id);
  if (!cashAcc) {
    cashAcc = {
      id: uid('cash'),
      clientId: client.id,
      currency: 'SAR',
      cashBalance: 0,
      blockedBalance: 0,
      availableBalance: 0,
      updatedAt: now,
    };
    db.cashAccounts.push(cashAcc);
  }

  sendAutomatedNotification(db, client, 'KYC_APPROVED', 'EVENT_KYC_APPROVED', {
    client_name: client.displayName,
    iban: nextIban.iban,
  });

  return nextIban.iban;
}

export function executeOrdersForApprovedNav(
  db: AMSDatabase,
  fund: Fund,
  valuationDate: string,
  navPerUnit: number
): Order[] {
  const pendingOrders = db.orders.filter(
    (o) =>
      o.fundId === fund.id &&
      o.assignedValuationDate === valuationDate &&
      o.status === 'APPROVED_AWAITING_NAV'
  );

  const now = new Date().toISOString();
  const executed: Order[] = [];

  for (const order of pendingOrders) {
    const client = db.clients.find((c) => c.id === order.clientId);
    const cashAcc = db.cashAccounts.find((c) => c.clientId === order.clientId);
    let holding = db.holdings.find((h) => h.clientId === order.clientId && h.fundId === fund.id);

    if (order.orderType === 'SUBSCRIPTION' && cashAcc && order.requestedAmount) {
      const netAmt = order.netAmount ?? order.requestedAmount - order.feeAmount;
      const units = Number((netAmt / navPerUnit).toFixed(6));

      // Debit blocked cash
      cashAcc.blockedBalance = Math.max(0, Number((cashAcc.blockedBalance - order.requestedAmount).toFixed(2)));
      cashAcc.cashBalance = Math.max(0, Number((cashAcc.cashBalance - order.requestedAmount).toFixed(2)));
      cashAcc.availableBalance = Number((cashAcc.cashBalance - cashAcc.blockedBalance).toFixed(2));
      cashAcc.updatedAt = now;

      db.cashTransactions.unshift({
        id: uid('ctx'),
        cashAccountId: cashAcc.id,
        clientId: order.clientId,
        txType: 'SUBSCRIPTION_DEBIT',
        amount: order.requestedAmount,
        currency: fund.baseCurrency,
        referenceNo: order.orderNumber,
        valueDate: valuationDate,
        notes: `Subscription allocation for ${fund.fundCode} @ NAV ${navPerUnit}`,
        status: 'SETTLED',
        createdAt: now,
        settledAt: now,
      });

      if (!holding) {
        holding = {
          id: uid('hold'),
          clientId: order.clientId,
          fundId: fund.id,
          unitsHeld: units,
          blockedUnits: 0,
          averageCost: navPerUnit,
          realizedPnl: 0,
          updatedAt: now,
        };
        db.holdings.push(holding);
      } else {
        const totalCost = holding.unitsHeld * holding.averageCost + netAmt;
        const totalUnits = holding.unitsHeld + units;
        holding.averageCost = totalUnits > 0 ? Number((totalCost / totalUnits).toFixed(6)) : navPerUnit;
        holding.unitsHeld = Number(totalUnits.toFixed(6));
        holding.updatedAt = now;
      }

      order.executedNav = navPerUnit;
      order.allocatedUnits = units;
      order.status = 'EXECUTED_ALLOCATED';
      order.executedAt = now;
      order.settledAt = now;
      executed.push(order);

      if (client) {
        sendAutomatedNotification(db, client, 'ORDER_EXECUTED', 'EVENT_ORDER_EXECUTED', {
          client_name: client.displayName,
          order_number: order.orderNumber,
          order_type: order.orderType,
          fund_name: fund.nameEn,
          nav_price: navPerUnit.toFixed(4),
          units: units.toFixed(4),
          amount: netAmt.toLocaleString(),
        });
      }
    } else if (order.orderType === 'REDEMPTION' && holding && cashAcc) {
      const unitsToRedeem =
        order.inputMode === 'FULL_REDEMPTION'
          ? holding.unitsHeld
          : order.requestedUnits ?? Number(((order.requestedAmount ?? 0) / navPerUnit).toFixed(6));

      const grossAmount = Number((unitsToRedeem * navPerUnit).toFixed(2));
      const fee = Number(((grossAmount * fund.redemptionFeePct) / 100).toFixed(2));
      const netProceeds = Number((grossAmount - fee).toFixed(2));

      const costBasis = unitsToRedeem * holding.averageCost;
      holding.realizedPnl = Number((holding.realizedPnl + (netProceeds - costBasis)).toFixed(2));
      holding.blockedUnits = Math.max(0, Number((holding.blockedUnits - unitsToRedeem).toFixed(6)));
      holding.unitsHeld = Math.max(0, Number((holding.unitsHeld - unitsToRedeem).toFixed(6)));
      holding.updatedAt = now;

      cashAcc.cashBalance = Number((cashAcc.cashBalance + netProceeds).toFixed(2));
      cashAcc.availableBalance = Number((cashAcc.cashBalance - cashAcc.blockedBalance).toFixed(2));
      cashAcc.updatedAt = now;

      db.cashTransactions.unshift({
        id: uid('ctx'),
        cashAccountId: cashAcc.id,
        clientId: order.clientId,
        txType: 'REDEMPTION_CREDIT',
        amount: netProceeds,
        currency: fund.baseCurrency,
        referenceNo: order.orderNumber,
        valueDate: valuationDate,
        notes: `Redemption proceeds for ${fund.fundCode} @ NAV ${navPerUnit}`,
        status: 'SETTLED',
        createdAt: now,
        settledAt: now,
      });

      order.executedNav = navPerUnit;
      order.allocatedUnits = unitsToRedeem;
      order.feeAmount = fee;
      order.netAmount = netProceeds;
      order.status = 'EXECUTED_ALLOCATED';
      order.executedAt = now;
      order.settledAt = now;
      executed.push(order);

      if (client) {
        sendAutomatedNotification(db, client, 'ORDER_EXECUTED', 'EVENT_ORDER_EXECUTED', {
          client_name: client.displayName,
          order_number: order.orderNumber,
          order_type: order.orderType,
          fund_name: fund.nameEn,
          nav_price: navPerUnit.toFixed(4),
          units: unitsToRedeem.toFixed(4),
          amount: netProceeds.toLocaleString(),
        });
      }
    }
  }

  return executed;
}

export function processApprovalDecision(
  db: AMSDatabase,
  approvalId: string,
  checker: User,
  decision: 'APPROVED' | 'REJECTED',
  rejectionComment: string | null,
  ipAddress: string
): { ok: boolean; error?: string; details?: string } {
  const item = db.approvalQueue.find((a) => a.id === approvalId);
  if (!item) return { ok: false, error: 'Approval item not found.' };
  if (item.status !== 'PENDING_APPROVAL') {
    return { ok: false, error: `Item is already ${item.status}.` };
  }

  // Enforce Four-Eyes Principle: Maker cannot approve their own submission
  if (item.makerId && item.makerId === checker.id) {
    return {
      ok: false,
      error: 'Four-Eyes Principle Violation: A Maker cannot approve or reject their own submission.',
    };
  }
  if (checker.makerCheckerType === 'MAKER' || checker.makerCheckerType === 'VIEWER') {
    return {
      ok: false,
      error: `User ${checker.fullName} (${checker.makerCheckerType}) does not have Checker approval privileges.`,
    };
  }
  if (decision === 'REJECTED' && (!rejectionComment || !rejectionComment.trim())) {
    return { ok: false, error: 'Mandatory rejection comment is required.' };
  }

  const now = new Date().toISOString();
  item.status = decision;
  item.checkerId = checker.id;
  item.checkerName = checker.fullName;
  item.rejectionComment = decision === 'REJECTED' ? rejectionComment : null;
  item.reviewedAt = now;

  let details = `${decision} ${item.entityType}`;
  const roleObj = db.roles.find((r) => r.id === checker.roleId);

  if (item.entityType === 'CLIENT_KYC') {
    const client = db.clients.find((c) => c.id === item.entityId);
    if (client) {
      if (decision === 'APPROVED') {
        client.kycStatus = 'APPROVED';
        client.kycApprovedAt = now;
        const exp = new Date();
        exp.setFullYear(exp.getFullYear() + 2);
        client.kycExpiresAt = exp.toISOString().slice(0, 10);
        const assignedIban = assignNextAvailableIban(db, client);
        details = assignedIban
          ? `Client KYC approved & IBAN ${assignedIban} auto-assigned.`
          : 'Client KYC approved (Warning: IBAN pool exhausted).';
      } else {
        client.kycStatus = 'REJECTED';
        details = 'Client KYC rejected.';
      }
    }
  } else if (item.entityType === 'FUND') {
    const fund = db.funds.find((f) => f.id === item.entityId);
    if (fund) {
      if (decision === 'APPROVED') {
        fund.status = 'ACTIVE';
        Object.assign(fund, item.newValue);
        details = `Fund ${fund.fundCode} approved and activated.`;
      } else if (item.action === 'CREATE') {
        fund.status = 'CLOSED';
      }
    }
  } else if (item.entityType === 'NAV') {
    const nav = db.navHistory.find((n) => n.id === item.entityId);
    if (nav) {
      if (decision === 'APPROVED') {
        nav.status = 'APPROVED';
        nav.approvedAt = now;
        const fund = db.funds.find((f) => f.id === nav.fundId);
        if (fund) {
          fund.latestNav = nav.navPerUnit;
          const executedOrders = executeOrdersForApprovedNav(db, fund, nav.valuationDate, nav.navPerUnit);
          details = `NAV ${nav.navPerUnit} approved for ${fund.fundCode}. ${executedOrders.length} pending order(s) automatically executed.`;
        }
      } else {
        nav.status = 'REJECTED';
      }
    }
  } else if (item.entityType === 'CASH_DEPOSIT') {
    const tx = db.cashTransactions.find((t) => t.id === item.entityId);
    if (tx) {
      const cashAcc = db.cashAccounts.find((c) => c.id === tx.cashAccountId);
      const client = db.clients.find((c) => c.id === tx.clientId);
      if (decision === 'APPROVED' && cashAcc) {
        tx.status = 'SETTLED';
        tx.settledAt = now;
        cashAcc.cashBalance = Number((cashAcc.cashBalance + tx.amount).toFixed(2));
        cashAcc.availableBalance = Number((cashAcc.cashBalance - cashAcc.blockedBalance).toFixed(2));
        cashAcc.updatedAt = now;
        if (client) {
          sendAutomatedNotification(db, client, 'CASH_DEPOSIT_CREDITED', 'EVENT_CASH_DEPOSIT', {
            client_name: client.displayName,
            amount: tx.amount.toLocaleString(),
            reference_no: tx.referenceNo,
          });
        }
        details = `Deposit of SAR ${tx.amount.toLocaleString()} credited.`;
      } else {
        tx.status = 'REJECTED';
      }
    }
  } else if (item.entityType === 'CASH_WITHDRAWAL') {
    const tx = db.cashTransactions.find((t) => t.id === item.entityId);
    if (tx) {
      const cashAcc = db.cashAccounts.find((c) => c.id === tx.cashAccountId);
      if (cashAcc) {
        cashAcc.blockedBalance = Math.max(0, Number((cashAcc.blockedBalance - tx.amount).toFixed(2)));
        if (decision === 'APPROVED') {
          tx.status = 'SETTLED';
          tx.settledAt = now;
          cashAcc.cashBalance = Math.max(0, Number((cashAcc.cashBalance - tx.amount).toFixed(2)));
          details = `Withdrawal of SAR ${tx.amount.toLocaleString()} approved and settled.`;
        } else {
          tx.status = 'REJECTED';
          details = `Withdrawal rejected; SAR ${tx.amount.toLocaleString()} unblocked.`;
        }
        cashAcc.availableBalance = Number((cashAcc.cashBalance - cashAcc.blockedBalance).toFixed(2));
        cashAcc.updatedAt = now;
      }
    }
  } else if (item.entityType === 'ORDER') {
    const order = db.orders.find((o) => o.id === item.entityId);
    if (order) {
      if (decision === 'APPROVED') {
        order.status = 'APPROVED_AWAITING_NAV';
        // Check if an approved NAV already exists for that valuationDate
        const existingNav = db.navHistory.find(
          (n) => n.fundId === order.fundId && n.valuationDate === order.assignedValuationDate && n.status === 'APPROVED'
        );
        const fund = db.funds.find((f) => f.id === order.fundId);
        if (existingNav && fund) {
          executeOrdersForApprovedNav(db, fund, existingNav.valuationDate, existingNav.navPerUnit);
          details = `Order ${order.orderNumber} approved and immediately executed @ NAV ${existingNav.navPerUnit}.`;
        } else {
          details = `Order ${order.orderNumber} approved; awaiting NAV for ${order.assignedValuationDate}.`;
        }
      } else {
        order.status = 'REJECTED';
        if (order.orderType === 'SUBSCRIPTION' && order.requestedAmount) {
          const cashAcc = db.cashAccounts.find((c) => c.clientId === order.clientId);
          if (cashAcc) {
            cashAcc.blockedBalance = Math.max(0, Number((cashAcc.blockedBalance - order.requestedAmount).toFixed(2)));
            cashAcc.availableBalance = Number((cashAcc.cashBalance - cashAcc.blockedBalance).toFixed(2));
          }
        } else if (order.orderType === 'REDEMPTION' && order.requestedUnits) {
          const holding = db.holdings.find((h) => h.clientId === order.clientId && h.fundId === order.fundId);
          if (holding) {
            holding.blockedUnits = Math.max(0, Number((holding.blockedUnits - order.requestedUnits).toFixed(6)));
          }
        }
        details = `Order ${order.orderNumber} rejected and blocked balance released.`;
      }
    }
  }

  logAudit(db, {
    userId: checker.id,
    userName: checker.fullName,
    role: roleObj?.name || checker.makerCheckerType,
    action: `${decision}_${item.entityType}`,
    entityType: item.entityType,
    entityId: item.entityId,
    oldValue: item.oldValue,
    newValue: { ...item.newValue, decision, rejectionComment },
    ipAddress,
  });

  return { ok: true, details };
}
