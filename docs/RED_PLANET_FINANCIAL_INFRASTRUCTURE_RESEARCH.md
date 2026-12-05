# RED PLANET Financial Infrastructure — Research & Architecture

**Status:** Research shortlist; no provider selected or connected  
**Coordination:** Melvin — Finance / Operations  
**Currency focus:** KES first, with USD reporting where required

## 1. Design principle

Build a finance control plane, not a bank. RED PLANET should keep its own accounting ledger and workflow approvals, while regulated banks, payment providers and accounting/payroll platforms hold or process the relevant funds and statutory records. Do not store bank login passwords or card data. Prefer OAuth, scoped API keys, bank-issued integration credentials and read-only data access.

## 2. Candidate infrastructure

### Banking and account connectivity
- **KCB BUNI** — developer platform advertises account information, cash receipts, reconciliation and bulk payments, plus payment rails to M-PESA, Airtel Money, T-Kash, VOOMA and banks. Candidate for account feeds and payment initiation after corporate onboarding and contract review. Official developer portal: https://buni.kcbgroup.com/
- **Safaricom Daraja 3.0** — official M-PESA API portal for web/mobile payment integration. Candidate for STK Push, C2B/B2C and transaction callbacks subject to product approval and credentials. https://developer.safaricom.co.ke/
- **Equity Bank Developer APIs, Co-operative Bank API Portal, Stanbic Developers, Jenga and Standard Chartered aXess** — listed in Kenya ICT Authority's DevHub API resource hub. Treat as discovery leads; request product documentation, onboarding criteria, pricing, sandbox, scopes, webhooks, settlement and support SLAs before selection. https://devhub.ict.go.ke/resource/

### Payment processing
- **Pesapal** — offers custom API integration and plugins, multiple payment methods and developer documentation. Candidate for local/international merchant checkout; verify settlement timing, currencies, recurring support, refund APIs, fees and current CBK authorisation scope. https://www.pesapal.com/business/online/api-plugins
- **Flutterwave** — already represented in the Red Planet codebase as a payment provider. Keep it in sandbox until current Kenyan entity/authorisation, merchant eligibility, supported currencies, webhook signature validation, refund and settlement terms are checked for the exact RED PLANET entity.
- **M-PESA Daraja** — direct route may reduce intermediary dependencies for M-PESA-specific flows, but it requires Safaricom onboarding and does not replace card or international payment rails.
- Do not choose a provider solely from a marketing page. Check the exact legal contracting entity and service against the latest Central Bank of Kenya authorised PSP directory. CBK directory page: https://www.centralbank.go.ke/2022/09/14/directory-of-payment-service-providers/

### Accounting
- **QuickBooks Online** — mature accounting REST API, OAuth 2.0, sandbox companies and webhooks. Good candidate if its country, tax, bank-feed and accountant workflows meet the entity's Kenyan requirements. https://developer.intuit.com/app/developer/qbo/docs/
- **Xero** — evaluate as a second accounting candidate for multi-currency and API ecosystem; confirm Kenya availability, local tax setup and bank feed support directly before deciding. https://developer.xero.com/
- Keep accounting platform as system of record for posted financial transactions. Red Planet should maintain operational views and reconciliation status, not silently mutate journal entries.

### Payroll / HR
- **Workpay** — advertises REST API, webhooks, sandbox access and payroll/employee/statutory reporting integrations. Strong first candidate for Kenya payroll discovery. https://www.myworkpay.com/integrations
- Evaluate statutory deductions, PAYE, NSSF, SHIF, housing levy handling, payslip controls, approvals, payroll audit trail, bank/M-PESA disbursement and data residency with Melvin before onboarding.
- Payroll employee data must be HR/Finance restricted; ordinary department managers see only approved headcount/cost summaries.

## 3. Recommended initial stack

1. **Accounting system of record:** QuickBooks Online sandbox evaluation first; compare Xero in parallel with Melvin/accountant.
2. **Kenyan payroll:** Workpay discovery and sandbox demonstration.
3. **Payment collection:** Keep current Flutterwave/Pesapal evaluation in sandbox; test direct M-PESA Daraja for M-PESA-specific flow.
4. **Bank data / reconciliation:** Start with KCB BUNI read-only account information and reconciliation capability; request a bank-led demo. Do not enable payment initiation in phase one.
5. **Internal dashboard:** RED PLANET Finance workspace reads reconciled accounting summaries and provider settlement records through server-side adapters. Use read-only access first.

This is a candidate stack, not a final vendor selection. Contract terms, entity eligibility, supported countries, actual API scopes, fees and onboarding requirements remain unverified.

## 4. Finance portal modules

- Cash position: available bank balances, settlement receivables, restricted balances, upcoming obligations and last reconciliation time.
- Cash flow: actual receipts/payments, committed obligations, forecast scenarios and variance.
- Revenue: source, customer, product, invoice, payment status, refund and settlement.
- Expenses: vendor, category, approval, invoice/receipt, payment reference and cost centre.
- Budget: approved budget, actuals, committed spend, forecast and variance.
- Payroll: restricted employee records, payroll runs, statutory liabilities and approval history.
- Reconciliation: bank statement lines, payment-provider settlements, accounting transactions and unmatched exceptions.
- Management reporting: revenue, gross margin, operating costs, runway and business-unit performance.

Never conflate cash with credit limits, projected revenue, unpaid invoices or unconfirmed funding.

## 5. Security and approval architecture

- Separate finance schema, RLS policies, service role, secrets and audit log.
- Finance roles: Finance Viewer, Finance Analyst, Payment Initiator, Payment Approver, Payroll Administrator, Finance Controller.
- Dual control: initiator cannot approve own payment; require a second authorized approver above defined thresholds.
- Payment initiation disabled by default; require explicit vendor onboarding, beneficiary allowlist, amount/currency limits, idempotency key, step-up MFA and human confirmation.
- Webhooks: verify provider signature, timestamp and event identity; deduplicate; store raw event safely; reconcile provider state before posting.
- Store only provider tokens in encrypted server-side vault; never expose them to frontend, n8n execution logs or AI prompts.
- AI finance assistant is read-only; it can explain reconciled figures and draft reports, not move funds or edit posted accounting entries.
- Export logs and statements are sensitive; watermark, scope, expire and audit downloads.
- Maintain backup and recovery procedures; test restore.

## 6. Vendor evaluation checklist for Melvin

Request from each candidate:
- Legal entity and regulatory status relevant to Kenya.
- API docs, sandbox, OAuth scopes, webhook signing, idempotency and rate limits.
- Supported currencies, settlement accounts, settlement timing and refund/dispute flows.
- Fees, FX spread, monthly minimums, payout charges and chargeback liability.
- Data protection terms, data residency, subprocessors, breach notification and retention.
- Support escalation, uptime SLA, incident communications and versioning policy.
- Corporate onboarding documents, minimum volumes and production approval path.

## 7. Implementation stages

**Stage A — 2–3 days:** Finance process map with Melvin; chart of accounts, legal entity, currency, roles and approval limits.

**Stage B — 1 week:** Accounting and payroll sandbox comparison; map data fields and sample reconciliation; no live transactions.

**Stage C — 1–2 weeks:** Read-only finance dashboard, data import, reconciliation exceptions, role policies and audit trail.

**Stage D — 1–2 weeks:** Payment collection webhooks and refunds in sandbox; end-to-end idempotency and settlement tests.

**Stage E — after formal approval:** Limited production read-only feeds, then payment initiation only with dual control, legal review and tested rollback.

## 8. Current Red Planet status

Existing repository code includes PayPal and Flutterwave payment flows and refund ledger logic; development Supabase has related migrations recorded. This does not prove production credentials, merchant approval, webhook endpoints, bank settlement or recurring billing are operational. Do not migrate or activate financial provider credentials as part of a website cutover without Melvin's and owner approval.
