This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

# Project Title: Saudi Arabia Asset Management System (AMS) & Client Portal

## 1. Role & Objective
Act as a Principal Full-Stack Software Architect and FinTech Developer specializing in Saudi Arabian capital markets (CMA - Capital Market Authority regulations). Build a complete, production-ready web application for an Asset Management System (AMS) consisting of two distinct interfaces:
1. **Back-Office / Admin Portal** (for Admins, Operations Makers, Operations Checkers, and Compliance Officers).
2. **Client Self-Service Portal** (for Individual and Corporate investors).

---

## 2. Core Technical & Architectural Requirements
* **Frontend:** Modern responsive web app (e.g., React/Next.js with Tailwind CSS & Shadcn UI, or equivalent clean enterprise UI). Support clean dashboards, data tables with search/filter/pagination, and modal/drawer workflows.
* **Backend & Database:** Relational database schema (PostgreSQL recommended) with strict audit logging, transactional integrity for financial ledger entries, and Role-Based Access Control (RBAC).
* **Currency & Localization:** Primary currency SAR (Saudi Riyal), with support for multi-currency funds (e.g., USD) if configured. Design the UI so it can easily support English (LTR) and Arabic (RTL) in the future.
* **Audit Trail:** Every create, edit, approve, reject, deposit, withdrawal, and NAV update must log: `user_id`, `role`, `action`, `old_value`, `new_value`, `timestamp`, and `ip_address`.

---

## 3. Maker-Checker Workflow Engine (Global Requirement)
Implement a strict **Maker-Checker (Four-Eyes Principle)** approval architecture across all back-office operations:
* **Maker:** Can create, edit, and submit records (e.g., new client onboarding, fund creation, NAV entries, cash deposits/withdrawals, subscription/redemption orders). All submissions enter a `Pending Approval` queue.
* **Checker:** Cannot create/edit operational records directly (unless explicitly granted dual role). Can view the `Pending Approvals` queue, compare proposed changes (`diff` view), and either **Approve** or **Reject** (with mandatory rejection comments).
* **Client-Initiated Requests:** Any request submitted by a client via the Client Portal (onboarding, subscription, redemption, cash withdrawal) automatically enters the back-office approval queue to be reviewed and approved by a back-office user (Maker verifies/forwards -> Checker approves, or configurable single/two-step back-office approval).

---

## 4. Detailed Modules & Screens

### A. Admin, RBAC & User Management Screen
* **User Management:** Create, edit, deactivate, and reset passwords for internal back-office users. Fields: Full Name, Email, Employee ID, Department, Assigned Role, Account Status.
* **Role & Access Control (RBAC):** Dynamic permission matrix screen to create/manage roles (e.g., Super Admin, Back-Office Maker, Back-Office Checker, Compliance Officer, Viewer).
* **Granular Permissions:** Checkboxes per module (`View`, `Create/Maker`, `Approve/Checker`, `Delete`, `Export`).
* **Maker-Checker Designation:** Explicitly flag users as `Maker`, `Checker`, or `Admin`. Enforce server-side rules preventing a Maker from approving their own submission.

### B. Fund Management Screen
* Create, edit, and manage investment funds (e.g., Money Market, Equity, Real Estate, Sukuk).
* **Fields:** Fund Name (EN/AR), Fund Code/ISIN, Fund Type, Base Currency, Benchmark, Inception Date, Status (Active/Suspended/Closed), Management Fee (%), Subscription/Redemption Fee (%), Minimum Initial Subscription, Minimum Subsequent Subscription, Minimum Redemption, Dealing Frequency (Daily, Weekly, Monthly).
* **Cutoff & Settlement Rules:** Define Dealing Cutoff Time (e.g., 2:00 PM AST), Valuation Day rules (T, T+1), and Settlement Days (T+1, T+2, T+3).

### C. NAV Calendar & Valuation Screen
* **NAV Calendar Management:** Interactive calendar view and list view to configure Business Days, Saudi Public Holidays (Eid al-Fitr, Eid al-Adha, National Day, Founding Day), Valuation Days, and Dealing Days per fund.
* **NAV Entry & Pricing:** Screen for Makers to upload/enter Daily/Periodic NAV per unit (with bulk CSV/Excel upload option) and Checkers to approve. Approved NAVs automatically update client portfolio valuations and trigger execution of pending subscription/redemption orders tied to that valuation date.

### D. Client Management & Saudi CMA-Compliant KYC Screen
* Back-office screen to create, view, edit, and manage clients. Support two client types: **Individual** and **Corporate**.
* **Saudi Regulatory KYC Fields:**
  * *Individual:* Full Name, National ID / Iqama Number, Date of Birth, Nationality, Residency Status, Saudi National Address (Building No., Street, District, City, Postal Code, Additional No.), Employment & Employer Details, Annual Income & Net Worth, Source of Funds/Wealth, PEP (Politically Exposed Person) declaration, FATCA/CRS tax residency self-certification, Risk Profile / Investment Experience, Suitability Assessment, Document Uploads (ID/Iqama copy, IBAN verification letter).
  * *Corporate:* Company Name, Commercial Registration (CR) Number & Expiry, Unified National Number (700...), Legal Structure, Authorized Signatories (with IDs), Ultimate Beneficial Owners (UBOs >25% ownership), Board Resolution, Articles of Association, Saudi National Address, Financial Statements, FATCA/CRS entity classification, Risk Profile.
* **Compliance Workflow:** Track KYC Status (`Draft`, `Pending Review`, `Approved`, `Rejected`, `Expired`), KYC Renewal Dates, and Risk Rating (`Low`, `Medium`, `High`).

### E. Client Cash Account & Automated IBAN Assignment
* **Pre-loaded IBAN Pool:** Create an Admin screen/import tool to upload a master list of unique bank IBAN numbers (e.g., via CSV/manual entry). Track IBAN status (`Available`, `Assigned`).
* **Auto-Assignment:** When a client's onboarding is approved, the system automatically picks the next `Available` IBAN from the pool and permanently assigns it to that client's Cash Account.
* **Cash Ledger:** Track real-time Cash Balance, Blocked/Pending Balance (for pending subscriptions/withdrawals), and Available Balance.
* **Back-Office Cash Operations:**
  * Makers can record **Cash Deposits** (manual credit with bank reference number, value date, proof upload) and **Cash Withdrawals** (debit to client's verified external bank account). Checkers must approve before balances update.
* **Client Withdrawal Requests:** Clients can only *request* cash withdrawals from the Client Portal. Requests go to the back-office approval queue, hold the requested amount in `Blocked Balance`, and finalize upon back-office approval.

### F. Subscription & Redemption Workflow (Back-Office & Client)
* **Order Initiation:** Both Clients (via portal) and Back-Office Makers (on behalf of clients) can initiate Subscription or Redemption requests.
* **Order Types:** Support ordering by **Amount (SAR)** OR **Units** (e.g., "Subscribe for SAR 50,000" or "Redeem 1,000 units", plus a "Full Redemption" option).
* **Cutoff Date & NAV Assignment Logic:**
  * Automatically evaluate the submission timestamp against the fund's **Dealing Cutoff Time** and **NAV Calendar**.
  * If submitted *before* cutoff on a Dealing Day -> assign current Valuation Day's NAV.
  * If submitted *after* cutoff or on a non-dealing day/holiday -> automatically roll forward and assign the *next* eligible Valuation Day's NAV.
* **Order Lifecycle:** `Pending Approval` -> `Approved / Awaiting NAV` -> `Executed / Allocated` (units calculated using approved NAV, cash settled from/to client cash account) -> `Settled` (or `Rejected` / `Cancelled`).
* **Validation:** Block subscriptions if Available Cash Balance < Order Amount (plus fees). Block redemptions if Available Units < Requested Units.

### G. Reporting Engine (Saudi Regulatory Reports)
* Dedicated reporting screen with filters: **Report Type**, **Fund-wise**, **Client-wise**, or **Both (Fund + Client)**, plus Date Range.
* Export options: **PDF** (branded, print-ready) and **Excel/CSV**.
* **Required Reports:**
  1. **Unit Holder Register** (CMA format: client details, ID/CR, units held, % ownership, average cost, market value).
  2. **Unit Holder Account Statement** (opening balance, subscriptions, redemptions, fees, closing units, market value, unrealized/realized P&L, cash account transactions).
  3. **Transaction Confirmation / Contract Note** (trade date, valuation date, NAV, units, gross amount, fees, net amount).
  4. **Daily NAV & Fund Valuation Report**.
  5. **Pending Approvals & Maker-Checker Audit Report**.
  6. **Client Cash Account Ledger & IBAN Allocation Report**.
  7. **KYC Expiry & Compliance Status Report**.

### H. Client Communication & Automation Engine
* **Template Manager:** Create and edit Email/SMS/In-App templates with dynamic placeholders (e.g., `{{client_name}}`, `{{fund_name}}`, `{{units}}`, `{{nav_price}}`, `{{iban}}`).
* **Manual Broadcasts:** Screen for back-office users to send announcements or statements to individual clients, fund holders, or all clients.
* **Automated Triggers & Scheduling:**
  * **Scheduled Statements:** Configure automated cron/background jobs to generate and email **Monthly** or **Quarterly** Unit Holder Statements to all active clients automatically.
  * **Event-Driven Notifications:** Automatically send **Transaction Confirmation** emails/notifications immediately when a Subscription or Redemption is executed, plus alerts for KYC Approval/Rejection, Cash Deposit credited, and Withdrawal processed.
* **Communication Log:** Track delivery history (`Sent`, `Failed`, `Pending`), recipient, timestamp, and attachment preview.

---

### I. Client Self-Service Portal
1. **Self-Onboarding Flow:** Step-by-step wizard for new **Individual** or **Corporate** clients to register, select client type, complete all Saudi regulatory KYC fields, upload required documents, and submit for back-office manual approval.
2. **Home Dashboard:**
   * KPI Cards: Total Portfolio Value, Total Invested Amount, Unrealized/Realized Profit & Loss (SAR & %), Available Cash Balance, Assigned IBAN (with copy button).
   * Interactive Charts: Portfolio Allocation by Fund, Historical Portfolio Performance.
   * **My Holdings Table:** Fund Name, Units Held, Latest NAV Price, Average Cost, Current Market Value, P&L.
   * **Explore Other Funds:** Performance comparison table/cards of all other available funds (Latest NAV, 1M/3M/YTD/1Y Return %, Risk Level, Fact Sheet) with a quick "Subscribe" button.
3. **Transactions:** Easy screens to submit Subscription requests, Redemption requests (by Amount or Units), and Cash Withdrawal requests.
4. **Statements & Notifications:** Download monthly/quarterly statements, transaction confirmations, and view in-app notification history.

---

## 5. Deliverables Requested
1. **Database Schema (SQL / Prisma):** Complete entity-relationship design covering Users, Roles, Permissions, ApprovalQueue (Maker-Checker), Clients, KYC, IBAN_Pool, CashAccounts, CashTransactions, Funds, NAV_Calendar, NAV_History, Orders, Holdings, CommunicationTemplates, and AuditLogs.
2. **API Architecture:** RESTful endpoint list grouped by module with role-based middleware protection.
3. **Frontend Application:** Fully functional interactive UI with clean navigation separating the **Back-Office Portal** (with a sidebar for Dashboard, Pending Approvals, Users & RBAC, Funds, NAV Calendar, Clients & KYC, IBAN & Cash, Orders, Reports, Communications) and the **Client Portal**, pre-populated with realistic Saudi market mock data so all workflows (Maker-Checker approval, IBAN auto-assignment, cutoff NAV assignment, subscription/redemption) can be tested immediately.

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
