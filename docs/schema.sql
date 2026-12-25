-- Saudi Arabia Asset Management System (AMS) — PostgreSQL DDL Schema
-- Includes Four-Eyes Maker-Checker constraints, CMA KYC structures, IBAN Pool, Financial Ledger, and Immutable Audit Trail

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module VARCHAR(64) NOT NULL,
  can_view BOOLEAN NOT NULL DEFAULT FALSE,
  can_create BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete BOOLEAN NOT NULL DEFAULT FALSE,
  can_export BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  UNIQUE (role_id, permission_id)
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(200) NOT NULL,
  email VARCHAR(200) UNIQUE NOT NULL,
  employee_id VARCHAR(50) UNIQUE NOT NULL,
  department VARCHAR(100) NOT NULL,
  password_hash TEXT NOT NULL,
  role_id UUID NOT NULL REFERENCES roles(id),
  maker_checker_type VARCHAR(20) NOT NULL CHECK (maker_checker_type IN ('MAKER', 'CHECKER', 'ADMIN', 'DUAL', 'VIEWER')),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'LOCKED')),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE approval_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(128) NOT NULL,
  action VARCHAR(32) NOT NULL,
  title VARCHAR(255) NOT NULL,
  old_value JSONB,
  new_value JSONB NOT NULL,
  source VARCHAR(32) NOT NULL DEFAULT 'BACK_OFFICE',
  maker_id UUID REFERENCES users(id),
  checker_id UUID REFERENCES users(id),
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED')),
  rejection_comment TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  -- Enforce Four-Eyes Principle at DB level
  CONSTRAINT chk_maker_not_checker CHECK (maker_id IS NULL OR checker_id IS NULL OR maker_id <> checker_id)
);

CREATE INDEX idx_approval_queue_status ON approval_queue(status, entity_type);

CREATE TABLE clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_code VARCHAR(32) UNIQUE NOT NULL,
  client_type VARCHAR(20) NOT NULL CHECK (client_type IN ('INDIVIDUAL', 'CORPORATE')),
  display_name VARCHAR(255) NOT NULL,
  display_name_ar VARCHAR(255),
  email VARCHAR(200) UNIQUE NOT NULL,
  mobile VARCHAR(32) NOT NULL,
  kyc_status VARCHAR(32) NOT NULL DEFAULT 'DRAFT' CHECK (kyc_status IN ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'EXPIRED')),
  risk_rating VARCHAR(16) NOT NULL DEFAULT 'LOW' CHECK (risk_rating IN ('LOW', 'MEDIUM', 'HIGH')),
  kyc_approved_at TIMESTAMPTZ,
  kyc_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE kyc_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID UNIQUE NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  national_id_or_iqama VARCHAR(32),
  date_of_birth DATE,
  nationality VARCHAR(64),
  residency_status VARCHAR(64),
  employer_name VARCHAR(200),
  occupation VARCHAR(128),
  annual_income_sar NUMERIC(18, 2),
  net_worth_sar NUMERIC(18, 2),
  source_of_funds VARCHAR(200),
  is_pep BOOLEAN NOT NULL DEFAULT FALSE,
  pep_details TEXT,
  company_name VARCHAR(255),
  cr_number VARCHAR(64),
  cr_expiry_date DATE,
  unified_national_number VARCHAR(64),
  legal_structure VARCHAR(100),
  authorized_signatories JSONB,
  ubos JSONB,
  building_no VARCHAR(32),
  street VARCHAR(200),
  district VARCHAR(200),
  city VARCHAR(100),
  postal_code VARCHAR(20),
  additional_no VARCHAR(20),
  fatca_crs_classification VARCHAR(100),
  investment_experience VARCHAR(100),
  investment_objective VARCHAR(200),
  external_bank_name VARCHAR(150),
  external_bank_iban VARCHAR(34),
  documents JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE iban_pool (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  iban VARCHAR(34) UNIQUE NOT NULL,
  bank_name VARCHAR(150) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'ASSIGNED')),
  assigned_client_id UUID UNIQUE REFERENCES clients(id),
  assigned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cash_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID UNIQUE NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  currency VARCHAR(3) NOT NULL DEFAULT 'SAR',
  cash_balance NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (cash_balance >= 0),
  blocked_balance NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (blocked_balance >= 0),
  available_balance NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (available_balance >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE cash_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cash_account_id UUID NOT NULL REFERENCES cash_accounts(id) ON DELETE CASCADE,
  tx_type VARCHAR(32) NOT NULL CHECK (tx_type IN ('DEPOSIT', 'WITHDRAWAL', 'SUBSCRIPTION_DEBIT', 'REDEMPTION_CREDIT', 'FEE_DEBIT')),
  amount NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'SAR',
  reference_no VARCHAR(100) NOT NULL,
  value_date DATE NOT NULL,
  proof_file_name VARCHAR(255),
  notes TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

CREATE TABLE funds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fund_code VARCHAR(32) UNIQUE NOT NULL,
  isin VARCHAR(24) UNIQUE NOT NULL,
  name_en VARCHAR(255) NOT NULL,
  name_ar VARCHAR(255) NOT NULL,
  fund_type VARCHAR(32) NOT NULL,
  base_currency VARCHAR(3) NOT NULL DEFAULT 'SAR',
  benchmark VARCHAR(200) NOT NULL,
  inception_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  management_fee_pct NUMERIC(6, 4) NOT NULL,
  subscription_fee_pct NUMERIC(6, 4) NOT NULL,
  redemption_fee_pct NUMERIC(6, 4) NOT NULL,
  min_initial_sub NUMERIC(18, 2) NOT NULL,
  min_subsequent_sub NUMERIC(18, 2) NOT NULL,
  min_redemption NUMERIC(18, 2) NOT NULL,
  dealing_frequency VARCHAR(20) NOT NULL DEFAULT 'DAILY',
  cutoff_time_ast VARCHAR(5) NOT NULL DEFAULT '14:00',
  valuation_day_rule VARCHAR(16) NOT NULL DEFAULT 'T',
  settlement_days INT NOT NULL DEFAULT 2,
  risk_level VARCHAR(16) NOT NULL DEFAULT 'MEDIUM',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE nav_calendar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fund_id UUID REFERENCES funds(id) ON DELETE CASCADE,
  calendar_date DATE NOT NULL,
  is_business_day BOOLEAN NOT NULL DEFAULT TRUE,
  is_dealing_day BOOLEAN NOT NULL DEFAULT TRUE,
  is_valuation_day BOOLEAN NOT NULL DEFAULT TRUE,
  is_holiday BOOLEAN NOT NULL DEFAULT FALSE,
  holiday_name VARCHAR(200),
  UNIQUE (fund_id, calendar_date)
);

CREATE TABLE nav_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fund_id UUID NOT NULL REFERENCES funds(id) ON DELETE CASCADE,
  valuation_date DATE NOT NULL,
  nav_per_unit NUMERIC(18, 6) NOT NULL CHECK (nav_per_unit > 0),
  total_aum NUMERIC(18, 2) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ,
  UNIQUE (fund_id, valuation_date)
);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(40) UNIQUE NOT NULL,
  client_id UUID NOT NULL REFERENCES clients(id),
  fund_id UUID NOT NULL REFERENCES funds(id),
  order_type VARCHAR(20) NOT NULL CHECK (order_type IN ('SUBSCRIPTION', 'REDEMPTION')),
  input_mode VARCHAR(24) NOT NULL CHECK (input_mode IN ('AMOUNT', 'UNITS', 'FULL_REDEMPTION')),
  requested_amount NUMERIC(18, 2),
  requested_units NUMERIC(18, 6),
  fee_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
  net_amount NUMERIC(18, 2),
  assigned_valuation_date DATE NOT NULL,
  executed_nav NUMERIC(18, 6),
  allocated_units NUMERIC(18, 6),
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
  source VARCHAR(32) NOT NULL DEFAULT 'CLIENT_PORTAL',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  executed_at TIMESTAMPTZ,
  settled_at TIMESTAMPTZ
);

CREATE TABLE holdings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id),
  fund_id UUID NOT NULL REFERENCES funds(id),
  units_held NUMERIC(18, 6) NOT NULL DEFAULT 0 CHECK (units_held >= 0),
  blocked_units NUMERIC(18, 6) NOT NULL DEFAULT 0 CHECK (blocked_units >= 0),
  average_cost NUMERIC(18, 6) NOT NULL DEFAULT 0,
  realized_pnl NUMERIC(18, 2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (client_id, fund_id)
);

CREATE TABLE communication_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) UNIQUE NOT NULL,
  name VARCHAR(200) NOT NULL,
  channel VARCHAR(16) NOT NULL CHECK (channel IN ('EMAIL', 'SMS', 'IN_APP')),
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE communication_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id),
  channel VARCHAR(16) NOT NULL,
  recipient VARCHAR(200) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'SENT',
  trigger VARCHAR(64) NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  role VARCHAR(100) NOT NULL,
  action VARCHAR(64) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(128) NOT NULL,
  old_value JSONB,
  new_value JSONB,
  ip_address VARCHAR(64) NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_ts ON audit_logs(timestamp DESC);
