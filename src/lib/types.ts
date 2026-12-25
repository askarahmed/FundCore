export type MakerCheckerType = 'MAKER' | 'CHECKER' | 'ADMIN' | 'DUAL' | 'VIEWER';
export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';
export type ApprovalStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type ClientType = 'INDIVIDUAL' | 'CORPORATE';
export type KYCStatus = 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
export type RiskRating = 'LOW' | 'MEDIUM' | 'HIGH';
export type IBANStatus = 'AVAILABLE' | 'ASSIGNED';
export type CashTxType = 'DEPOSIT' | 'WITHDRAWAL' | 'SUBSCRIPTION_DEBIT' | 'REDEMPTION_CREDIT' | 'FEE_DEBIT';
export type CashTxStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SETTLED';
export type FundType = 'MONEY_MARKET' | 'EQUITY' | 'REAL_ESTATE' | 'SUKUK' | 'MULTI_ASSET';
export type FundStatus = 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
export type DealingFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type OrderType = 'SUBSCRIPTION' | 'REDEMPTION';
export type OrderInputMode = 'AMOUNT' | 'UNITS' | 'FULL_REDEMPTION';
export type OrderStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED_AWAITING_NAV'
  | 'EXECUTED_ALLOCATED'
  | 'SETTLED'
  | 'REJECTED'
  | 'CANCELLED';
export type CommChannel = 'EMAIL' | 'SMS' | 'IN_APP';

export type ModuleName =
  | 'APPROVALS'
  | 'USERS'
  | 'ROLES'
  | 'FUNDS'
  | 'NAV'
  | 'CLIENTS'
  | 'CASH'
  | 'ORDERS'
  | 'REPORTS'
  | 'COMMUNICATIONS'
  | 'AUDIT';

export interface ModulePermission {
  module: ModuleName;
  canView: boolean;
  canCreate: boolean;
  canApprove: boolean;
  canDelete: boolean;
  canExport: boolean;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: ModulePermission[];
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  employeeId: string;
  department: string;
  roleId: string;
  makerCheckerType: MakerCheckerType;
  status: AccountStatus;
  lastLoginAt: string;
  createdAt: string;
}

export interface ApprovalItem {
  id: string;
  entityType: 'CLIENT_KYC' | 'FUND' | 'NAV' | 'CASH_DEPOSIT' | 'CASH_WITHDRAWAL' | 'ORDER';
  entityId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'EXECUTE';
  title: string;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown>;
  source: 'BACK_OFFICE' | 'CLIENT_PORTAL';
  makerId: string | null;
  makerName: string;
  checkerId: string | null;
  checkerName: string | null;
  status: ApprovalStatus;
  rejectionComment: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface AuthorizedSignatory {
  name: string;
  idNumber: string;
  role: string;
}

export interface UBODetail {
  name: string;
  idNumber: string;
  ownershipPct: number;
}

export interface KYCDocument {
  type: string;
  fileName: string;
  uploadedAt: string;
}

export interface KYCProfile {
  // Individual
  nationalIdOrIqama?: string;
  dateOfBirth?: string;
  nationality?: string;
  residencyStatus?: string;
  employerName?: string;
  occupation?: string;
  annualIncomeSar?: number;
  netWorthSar?: number;
  sourceOfFunds?: string;
  isPep?: boolean;
  pepDetails?: string;
  // Corporate
  companyName?: string;
  crNumber?: string;
  crExpiryDate?: string;
  unifiedNationalNumber?: string;
  legalStructure?: string;
  authorizedSignatories?: AuthorizedSignatory[];
  ubos?: UBODetail[];
  // Saudi National Address
  buildingNo: string;
  street: string;
  district: string;
  city: string;
  postalCode: string;
  additionalNo: string;
  // Regulatory
  fatcaCrsClassification: string;
  investmentExperience: string;
  investmentObjective: string;
  externalBankName: string;
  externalBankIban: string;
  documents: KYCDocument[];
}

export interface Client {
  id: string;
  clientCode: string;
  clientType: ClientType;
  displayName: string;
  displayNameAr: string;
  email: string;
  mobile: string;
  kycStatus: KYCStatus;
  riskRating: RiskRating;
  kycApprovedAt: string | null;
  kycExpiresAt: string | null;
  createdAt: string;
  kycProfile: KYCProfile;
}

export interface IBANPoolItem {
  id: string;
  iban: string;
  bankName: string;
  status: IBANStatus;
  assignedClientId: string | null;
  assignedAt: string | null;
}

export interface CashAccount {
  id: string;
  clientId: string;
  currency: string;
  cashBalance: number;
  blockedBalance: number;
  availableBalance: number;
  updatedAt: string;
}

export interface CashTransaction {
  id: string;
  cashAccountId: string;
  clientId: string;
  txType: CashTxType;
  amount: number;
  currency: string;
  referenceNo: string;
  valueDate: string;
  proofFileName?: string;
  notes?: string;
  status: CashTxStatus;
  createdAt: string;
  settledAt: string | null;
}

export interface Fund {
  id: string;
  fundCode: string;
  isin: string;
  nameEn: string;
  nameAr: string;
  fundType: FundType;
  baseCurrency: string;
  benchmark: string;
  inceptionDate: string;
  status: FundStatus;
  managementFeePct: number;
  subscriptionFeePct: number;
  redemptionFeePct: number;
  minInitialSub: number;
  minSubsequentSub: number;
  minRedemption: number;
  dealingFrequency: DealingFrequency;
  cutoffTimeAst: string; // HH:MM
  valuationDayRule: string;
  settlementDays: number;
  riskLevel: RiskRating;
  latestNav: number;
  return1M: number;
  return3M: number;
  returnYtd: number;
  return1Y: number;
}

export interface NAVCalendarDay {
  id: string;
  fundId: string | null; // null = global Saudi calendar
  calendarDate: string; // YYYY-MM-DD
  isBusinessDay: boolean;
  isDealingDay: boolean;
  isValuationDay: boolean;
  isHoliday: boolean;
  holidayName?: string;
}

export interface NAVEntry {
  id: string;
  fundId: string;
  valuationDate: string;
  navPerUnit: number;
  totalAum: number;
  status: ApprovalStatus;
  createdAt: string;
  approvedAt: string | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  clientId: string;
  fundId: string;
  orderType: OrderType;
  inputMode: OrderInputMode;
  requestedAmount: number | null;
  requestedUnits: number | null;
  feeAmount: number;
  netAmount: number | null;
  assignedValuationDate: string;
  executedNav: number | null;
  allocatedUnits: number | null;
  status: OrderStatus;
  source: 'BACK_OFFICE' | 'CLIENT_PORTAL';
  submittedAt: string;
  executedAt: string | null;
  settledAt: string | null;
}

export interface Holding {
  id: string;
  clientId: string;
  fundId: string;
  unitsHeld: number;
  blockedUnits: number;
  averageCost: number;
  realizedPnl: number;
  updatedAt: string;
}

export interface CommunicationTemplate {
  id: string;
  code: string;
  name: string;
  channel: CommChannel;
  subject: string;
  body: string;
  isActive: boolean;
}

export interface CommunicationLog {
  id: string;
  clientId: string | null;
  channel: CommChannel;
  recipient: string;
  subject: string;
  body: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  trigger: string;
  sentAt: string;
}

export interface ScheduledJob {
  id: string;
  name: string;
  frequency: 'MONTHLY' | 'QUARTERLY';
  templateCode: string;
  nextRunAt: string;
  lastRunAt: string | null;
  isActive: boolean;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  role: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  ipAddress: string;
  timestamp: string;
}

export interface AMSDatabase {
  roles: Role[];
  users: User[];
  approvalQueue: ApprovalItem[];
  clients: Client[];
  ibanPool: IBANPoolItem[];
  cashAccounts: CashAccount[];
  cashTransactions: CashTransaction[];
  funds: Fund[];
  navCalendar: NAVCalendarDay[];
  navHistory: NAVEntry[];
  orders: Order[];
  holdings: Holding[];
  communicationTemplates: CommunicationTemplate[];
  communicationLogs: CommunicationLog[];
  scheduledJobs: ScheduledJob[];
  auditLogs: AuditLog[];
}
