# Saudi Arabia Asset Management System (AMS) — RESTful API Architecture

All endpoints are served under `/api/*` and protected by session/JWT authentication (`X-User-Id` / cookie) and Role-Based Access Control (RBAC) middleware (`requirePermission(module, action)`).

Every state-changing endpoint (`POST`, `PUT`, `PATCH`, `DELETE`) automatically writes an immutable record to `audit_logs` capturing `user_id`, `role`, `action`, `old_value`, `new_value`, `timestamp`, and `ip_address`.

---

## 1. Authentication & Session Context
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/state` | Hydrate active workspace state (role-scoped) | `authRequired` |
| `POST` | `/api/auth/switch` | Switch active demo persona (Back-Office / Client) | `public` |

## 2. Maker-Checker Approval Engine
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/approvals` | List all `Pending Approval`, `Approved`, `Rejected` items with diff payloads | `requirePermission('APPROVALS', 'VIEW')` |
| `POST` | `/api/approvals/:id/decision` | Approve or Reject a queued item (enforces `makerId !== checkerId`) | `requirePermission('APPROVALS', 'APPROVE')` |

## 3. Admin, Users & RBAC
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | List internal back-office users | `requirePermission('USERS', 'VIEW')` |
| `POST` | `/api/users` | Create internal user | `requirePermission('USERS', 'CREATE')` |
| `PATCH` | `/api/users/:id` | Update user role, status, or reset password | `requirePermission('USERS', 'CREATE')` |
| `GET` | `/api/roles` | List roles and granular module permission matrix | `requirePermission('ROLES', 'VIEW')` |
| `POST` | `/api/roles` | Create or update role permission matrix | `requirePermission('ROLES', 'CREATE')` |

## 4. Fund Management
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/funds` | List all funds with latest approved NAV and performance metrics | `authRequired` |
| `POST` | `/api/funds` | Maker submits new fund creation to Approval Queue | `requirePermission('FUNDS', 'CREATE')` |
| `PATCH` | `/api/funds/:id` | Maker submits fund parameter update to Approval Queue | `requirePermission('FUNDS', 'CREATE')` |

## 5. NAV Calendar & Valuation
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/nav` | Get NAV history and Saudi/Fund holiday calendar | `authRequired` |
| `POST` | `/api/nav/entry` | Maker submits single or bulk CSV NAV entry to Approval Queue | `requirePermission('NAV', 'CREATE')` |
| `POST` | `/api/nav/calendar` | Configure Saudi holidays, business days, and dealing days | `requirePermission('NAV', 'CREATE')` |

> **NAV Approval Side-Effect:** When a Checker approves a NAV entry for `(fundId, valuationDate)`, the backend transactionally updates `holdings` market valuations and automatically executes all `APPROVED_AWAITING_NAV` orders assigned to that `valuationDate`.

## 6. Client Management & Saudi CMA KYC
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/clients` | List Individual & Corporate clients with KYC status and risk rating | `requirePermission('CLIENTS', 'VIEW')` |
| `POST` | `/api/clients` | Submit new client onboarding (Back-Office Maker or Client Self-Onboarding) | `authOrSelfOnboarding` |
| `PATCH` | `/api/clients/:id` | Update KYC profile or renewal dates (enters Approval Queue) | `requirePermission('CLIENTS', 'CREATE')` |

> **Onboarding Approval Side-Effect:** When a Checker approves a client's onboarding, the backend atomically picks the next `AVAILABLE` IBAN from `iban_pool`, marks it `ASSIGNED`, creates the client's `cash_accounts` record, and triggers a Welcome + IBAN Notification.

## 7. IBAN Pool & Cash Ledger
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/iban` | List IBAN pool (`Available` / `Assigned`) | `requirePermission('CASH', 'VIEW')` |
| `POST` | `/api/iban/import` | Bulk import or manually add SAR IBANs to pool | `requirePermission('CASH', 'CREATE')` |
| `POST` | `/api/cash/deposit` | Maker records cash deposit (enters Approval Queue) | `requirePermission('CASH', 'CREATE')` |
| `POST` | `/api/cash/withdrawal` | Client or Maker submits withdrawal (blocks cash immediately; enters Approval Queue) | `authRequired` |

## 8. Subscription & Redemption Orders
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/orders` | List orders (filtered by client for Client Portal) | `authRequired` |
| `POST` | `/api/orders` | Submit Subscription or Redemption (Amount / Units / Full Redemption) with automatic Cutoff Time & Holiday NAV Date assignment | `authRequired` |

## 9. Regulatory Reporting & Audit
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reports` | Generate Unit Holder Register, Account Statement, Contract Note, Daily NAV, Maker-Checker Audit, Cash/IBAN, or KYC Expiry reports (JSON / CSV export) | `requirePermission('REPORTS', 'VIEW')` |
| `GET` | `/api/audit` | Query immutable audit trail | `requirePermission('AUDIT', 'VIEW')` |

## 10. Communications & Scheduled Statements
| Method | Endpoint | Description | Middleware |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/communications` | List templates, scheduled jobs, and delivery logs | `requirePermission('COMMUNICATIONS', 'VIEW')` |
| `POST` | `/api/communications/templates` | Create/update Email/SMS/In-App template | `requirePermission('COMMUNICATIONS', 'CREATE')` |
| `POST` | `/api/communications/broadcast` | Send manual broadcast or trigger scheduled monthly/quarterly statements | `requirePermission('COMMUNICATIONS', 'CREATE')` |
