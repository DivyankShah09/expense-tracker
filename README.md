# Expense Tracker

## Introduction

Expense Tracker is a web-based application designed to help users manage and monitor their personal finances. By providing a platform to record and categorize expenses, it enables users to gain insights into their spending habits and make informed financial decisions. The application offers a user-friendly interface for adding, viewing, and analyzing expenses over time.

## Interface

[Landing page](docs/previews/home.png) · [Light dashboard](docs/previews/overview.png) · [Dark dashboard](docs/previews/overview-dark.png) · [Mobile overview](docs/previews/mobile.png) · [Mobile history](docs/previews/history.png)

The previews use sample transactions. The sun/moon control follows the device theme until a preference is saved in this browser. Desktop navigation collapses, and narrow screens use a bottom navigation bar.

Shared forms, transaction rows, dialogs, and theme controls live in `frontend/src/components`. Global colors and typography are defined in `frontend/src/index.css`. Screen layouts and responsive rules are in `frontend/src/App.css`. The dashboard chart code loads on demand.

## Features

### Account transfers

Use **Accounts → Record transfer** to log a CAD movement. Choose two non-card accounts for an internal transfer. On a credit card, use
**Pay credit card** and select the funding account. The payment reduces the
account balance and the amount owed without counting a second expense. For
external transfers select **Sent to someone**, **Received from someone** or
**ATM deposit**. Enter the sender or recipient for third-party transfers.
These entries update recorded balances immediately, including backdated
entries. The app does not initiate bank payments or enforce available funds.

Transfer history includes filters by account and type. Editing or deleting a
transfer reverses its prior effect. To avoid counting money twice, use income
or expense entries for amounts that should appear in those reports, and
avoid recording the same movement again as a transfer.

### Foreign transfers

Open **Foreign Transfers** to record the date, origin and recipient countries, and the
amounts sent and received. Canada is the default origin. Currency choices use
current Unicode CLDR data. The rate is the amount received divided by the
amount sent, rounded half up to two decimals. **Add reason** saves a private
choice for reuse. Edit or delete entries in transfer history. Transfers are
manual records and leave income, expenses and account balances unchanged.

### Income sources

In **Add income** or **Edit income**, choose **+ Add source** to save an
employer, client or income category. The form selects the new source and
keeps your draft. Reuse it from the dropdown on future entries, or choose
**Unassigned** to clear the selection. You can search income history by source.

### Financial institutions

Open **Accounts** to add a bank or brokerage and its accounts. For example,
add chequing and Visa accounts at one bank and a TFSA at Wealthsimple.
These are manual labels. The app never asks for bank credentials or syncs balances.

Choose a Canadian provider from the dropdown or select **Other** to enter a name.
Each account can have an opening balance in CAD. Leave it blank for zero or
enter a negative amount for outstanding debt. Opening balances are displayed
separately and do not create transactions or change income and expense reports.

Accounts show the opening balance plus all linked income minus all linked
expenses. Credit cards show the amount owed, so charges increase it and
income reduces it. A negative opening balance represents debt. Use the
balance before the first linked transaction to avoid double counting.
Edits, deletions and reassignments update balances automatically. Only posted
recurring expenses count. Unassigned records and foreign transfers are excluded.

Choose an account when entering income or expenses, or use **Add account**
without leaving the draft. Recurring expenses carry the account forward.
Filter the dashboard and history by institution, account or unassigned entries.
Linked accounts must be unlinked before deletion.


1. **User Authentication (Login & Signup):** Secure user registration and login system to ensure personalized data management.
2. **Expense Management:** Add, edit, and delete expenses with details such as amount, category, date, and description.
3. **Expense Categorization:** Organize expenses into categories for better tracking and analysis.
4. **Expense Overview:** Visual representation of expenses over time to help users understand their spending patterns.
5. **Responsive Design:** Accessible on various devices, including desktops, tablets, and smartphones.

## Built With

- [React](https://react.dev/) - JavaScript library for building user interfaces.
- [TypeScript](https://www.typescriptlang.org/) - Superset of JavaScript that adds static typing.
- CSS custom properties, Lucide icons, locally bundled DM Sans and Instrument Serif, and Recharts visualizations.
- [Node.js](https://nodejs.org/) - JavaScript runtime environment.
- [NestJS](https://nestjs.com/) - Node. js framework for building server-side applications.
- [Docker](https://docs.docker.com/) - Platform designed to help developers build, share, and run container applications
- [Google Kubernetes Engine (GKE)](https://cloud.google.com/kubernetes-engine?hl=en) - Kubernetes cluster management

## Deployment

### Prerequisites

- **Frontend:**
  - [Node.js](https://nodejs.org/) - Ensure Node.js is installed to manage dependencies and run the development server.

- **Backend:**
  - [Node.js](https://nodejs.org/) - Required for running the NestJS server.
  - [PostgreSQL](https://www.postgresql.org/) - Access to a PostgreSQL instance, either locally or through a cloud provider.

### Installation

#### Frontend

1. Navigate to the `frontend` directory:

   ```bash
   cd frontend
   ```

2. Install the project dependencies:

   ```bash
   npm ci
   ```

3. Start the development server:

   ```bash
   npm start
   ```

   The application will be accessible at `http://localhost:3000`.

#### Backend with Supabase PostgreSQL

1. Use Node 22.12 or later in the Node 22 series. From `backend/`, run `npm ci`.
2. In a fresh Supabase project, run [supabase.sql](backend/sql/supabase.sql)
   in SQL Editor as the database owner. It creates the private `expense_tracker`
   schema, tables, indexes and ten categories. It includes password recovery.
   You can rerun it without dropping records. It does not migrate existing data or
   alter pre-existing tables to match new definitions.
3. Open **Connect** and copy the **Session pooler** URI (port 5432). Use the
   exact host and username shown by Supabase. Replace the password placeholder
   with your URL-encoded database password. The direct connection also works
   with IPv6 connectivity. See [Supabase connection options](https://supabase.com/docs/guides/database/connecting-to-postgres).
4. Set these backend-only variables in `backend/.env`. Keep your existing JWT
   secret and SMTP settings. The URI below is an example.

```dotenv
DATABASE_URL=postgresql://postgres.PROJECT_REF:ENCODED_PASSWORD@POOLER_HOST:5432/postgres
DATABASE_POOL_SIZE=5
DATABASE_CA_FILE=
PORT=8000
```

5. Run `npm run start:dev`. In the SQL Editor, verify that
   `SELECT count(*) FROM expense_tracker.category;` returns 10.
   Select the `expense_tracker` schema in Table Editor to see the app tables.

The backend verifies TLS certificates. If the endpoint uses a private CA,
set `DATABASE_CA_FILE` to the project CA certificate path readable by the
backend. The pool limit applies per backend process. Schema synchronization
is disabled. For Kubernetes, populate the `et-backend-env` Secret with the
backend environment variables. Skip the legacy MySQL manifests in
`k8s-config/database`.

The application keeps its NestJS JWT login. No Supabase API key or frontend
database credentials are needed. Keep this schema out of exposed API schemas.
RLS is enabled without browser policies. The database owner can access all
rows. NestJS scopes account queries and writes to the authenticated user.

## Upgrading an existing Supabase installation

### Account transfers

If stored account balances are already installed, apply
[account-transfers.sql](backend/migrations/account-transfers.sql) once.
The updated stored balance migration and fresh schema include the same table
and trigger. Use the latest balance migration when reconciling balances so
that transfers are included.

### Stored account balances

After the financial institutions migration, run [account-balances.sql](backend/migrations/account-balances.sql)
as the schema owner before deploying the backend. Fresh installs include it.
The migration briefly locks ledger writes and backfills existing accounts.
PostgreSQL triggers maintain signed `netActivity` in the transaction that
changes the income or expense. The stored generated column `currentBalance`
includes the opening balance and reverses the sign for credit cards. The API
returns it as `balance`. Account reads no longer scan the ledger.

Use ordinary INSERT, UPDATE and DELETE for imports. TRUNCATE and imports with
triggers disabled bypass row triggers. Rerun the migration after such operations
to reconcile balances. Avoid writing `netActivity` directly.

### Transfer sources

After the financial institutions and foreign transfers migrations, run [transfer-sources.sql](backend/migrations/transfer-sources.sql) to link transfers to a financial institution. Existing transfers stay unassigned until edited.

### Foreign transfers

Run [foreign-transfers.sql](backend/migrations/foreign-transfers.sql) in the
Supabase SQL Editor and install backend dependencies with `npm ci` before
starting the updated API. Fresh installations include the tables in the main schema.

### Income sources

Run [income-sources.sql](backend/migrations/income-sources.sql) in the Supabase
SQL Editor before starting the updated backend. Existing income stays unassigned.
Fresh installations include this migration in the main schema.

### Financial institutions

Before starting the updated API, back up the database and run
[financial-institutions.sql](backend/migrations/financial-institutions.sql)
in the Supabase SQL Editor. Existing transactions and schedules remain
unassigned. If you ran the earlier version of this migration, run it again to
add opening balances. Existing accounts start at zero. Fresh installations already include this change in `supabase.sql`.

### Sessions and recurrence

Stop old backend workers first. Take a database backup and run
[sessions-and-recurrence.sql](backend/migrations/sessions-and-recurrence.sql)
in Supabase SQL Editor before starting the updated API. Use the migration
for an existing `expense_tracker` schema. Fresh installs already include it.
The script keeps existing records and initializes each existing schedule's
billing day from its next due date. Check legacy month-end and overdue
schedules before starting workers. Prior billing anchors cannot be inferred
when earlier code already shifted a date. Historical expenses have no schedule
identifier, so check for already-paid overdue bills before enabling catch-up.

Deploy both apps together. Existing tokens are retired and users sign in again.
Keep `FRONTEND_URL` equal to the exact browser origin, without a trailing slash.
Use HTTPS and same-site frontend and API domains in production. Use localhost
for both during development. Set `JWT_SECRET` to a private random value.

### Sessions and API

- Login, refresh and logout are POST requests under `/auth`. They require
  `X-Expense-Client: web` and browser credentials. Login and refresh return
  a 15-minute access token held in memory. A rotating HttpOnly SameSite=Strict
  refresh cookie has an absolute seven-day lifetime. Logout revokes that
  session. Password reset revokes all sessions through the user version.
- Private requests send a Bearer token. `GET /users/me` returns only profile
  fields. The old user directory and direct creation routes are removed.
- Use GET and POST on `/expenses` and `/incomes`, and GET, PATCH or DELETE on
  the corresponding `/:id`. Use optional `year`, `startDate`, `endDate` query
  parameters for lists and `GET /expenses/summary`. Dates use YYYY-MM-DD.
  Never send a user ID. Other accounts' records return 404.
- Use GET and POST on `/recurring-expenses`, PATCH with `{"active":false}`
  or `{"active":true}` on `/recurring-expenses/:id`, and DELETE to cancel.
  Canceling preserves posted expenses. Pausing defers charges. Resuming
  catches up on missed dates. The worker checks every five minutes using UTC
  dates, up to 500 schedules and 100 occurrences per schedule per run.
  Monthly charges use the last available day in shorter months.
- Errors include an HTTP status and a safe `message`. Rate limits apply per
  API instance. Use shared limits when running multiple replicas and
  configure trusted proxy handling for the deployment.

### Verification

Run `npm ci` in each application. In backend run `npm test -- --runInBand`,
`npm run test:e2e` and `npm run build`. In frontend run
`CI=true npm test -- --runInBand` and `npm run build`. The end-to-end tests
start a temporary local PostgreSQL instance, use random credentials, ignore
the application .env file and replace email delivery. They require a platform
supported by embedded-postgres and permissions to bind loopback ports.

## Password recovery setup

Fresh Supabase installations already include the recovery columns. The old
`backend/migrations/password-recovery.sql` targets the legacy default schema
and is unnecessary here.

Set these variables in the backend environment or untracked `backend/.env`.
Use your mail provider's credentials and verified sender.

```dotenv
FRONTEND_URL=http://localhost:3000
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=replace-me
SMTP_PASSWORD=replace-me
SMTP_FROM=Expense Tracker <accounts@example.com>
```

Use an HTTPS frontend origin in production and route direct visits to
`/reset-password` to the React app. Port 465 uses implicit TLS. Other ports
require STARTTLS. Set the frontend's `REACT_APP_BACKEND_URL` to the API base URL.
Keep SMTP credentials on the backend. Missing configuration returns HTTP 503.

The request endpoint returns 202 for valid emails without confirming account
existence. SMTP delivery runs asynchronously in the API process. Monitor backend
logs for delivery failures. A process restart may interrupt pending email.
Wait one minute before requesting a replacement. Only the latest issued link
works and it expires after 15 minutes. Reopen the original email if you refresh
the form, since the app removes the token from the address bar.

Both endpoints allow five requests per minute per IP per backend process.
Configure trusted proxy handling for your deployment and use a shared rate
limiter if running multiple replicas. Avoid logging request bodies or email links.

Run `npm test -- --runInBand password-recovery` in backend and
`CI=true npm test -- --runInBand forgotPassword` in frontend. For a delivery
check, use a test mailbox, request a link, set a new password, then verify
login and the change notification. Reopening a used link must fail on submission.


### Monthly budgets

For existing databases apply [budgets.sql](backend/migrations/budgets.sql) once in
the Supabase SQL editor before starting the new API. Fresh installs already include
the table in [supabase.sql](backend/sql/supabase.sql). The migration adds an
owner-scoped budget table and indexes and leaves existing transactions unchanged.

For local development start the backend with `npm run start:dev` from
`backend/`. In `frontend/` run `REACT_APP_BACKEND_URL=http://localhost:8000 npm start`
to use that API instead of the hosted deployment.

- Open **Budgets**, choose the month and account, then set an overall limit or a category limit in CAD. All accounts and individual accounts have independent plans.
- Purchases count when posted as expenses. Transfers, card payments and pending recurring expenses are excluded.
- A monthly rule continues until the next scheduled rule. A single-month change or skip overrides the series for that month only. Copying the previous month fills missing limits without changing existing ones.
- Rollover applies to consecutive months with rollover enabled for the same account and category. Overspending never carries forward. Historical expense corrections recalculate unused funds.
- Thresholds control in-app warnings. Saving an expense is always allowed. Click a category name or Total spent to review posted expenses.

### Portfolio and Questrade prices

If the portfolio tables already exist, apply [portfolio-purchases.sql](backend/migrations/portfolio-purchases.sql)
before updating the backend. Existing holdings become undated opening positions.
For a database without portfolios use [portfolio.sql](backend/migrations/portfolio.sql).
After either path, run [portfolio-cash.sql](backend/migrations/portfolio-cash.sql) and then [portfolio-sales.sql](backend/migrations/portfolio-sales.sql) before deploying the API. These require stored account balances.
For an existing installation also run [portfolio-symbols.sql](backend/migrations/portfolio-symbols.sql) before deploying. This creates the Questrade listing cache.
Fresh installations include these changes in [the full schema](backend/sql/supabase.sql).

In **Portfolio** choose **Add purchase**. Search Questrade by ticker or the start of a word in a company or fund name. Select a listing with the correct exchange and currency. Review the suggested type, especially for funds listed as stocks. The last trade is for reference only. **Enter manually** lets you bypass search. Enter the exact ticker (for example
`VFV.TO` or `AMD`), asset type, trading currency, date, units bought and price
per unit. Use the button on an existing position to prefill the security and account.
Expand the purchase count to review, correct or remove individual entries.
If you replace an opening position with historical purchases, remove the opening
position to avoid counting the same units twice.

Use **Sell** on a position to record a completed trade. Enter the date, units and net CAD received. USD trades also require the total USD sale value. Linked accounts receive only the CAD proceeds. Sales are excluded from income and budgets. Expand the history to undo a sale, including after closing a position.

Trades are grouped by account, ticker, type and currency. Sales remove the average cost of the units sold at the time of sale. Trades on the same day use entry order. Average cost is the remaining cost basis divided by remaining units. Unrealized gain uses the latest
available price times remaining units minus remaining cost basis. For USD trades enter the USD total or unit price and the actual CAD charge including conversion fees. Cost and gains stay in the trading currency. New linked purchases deduct the CAD charge (units × price rounded to cents for CAD trades). Edits reverse the original debit and apply the correction. Deleting restores cash. Earlier records remain excluded to avoid double counting. Unassigned purchases do not change cash until linked. No trade is placed and spending is unchanged.

#### Optional personal market data

Manual tracking works without any broker secrets. The personal feed is limited
to one configured Expense Tracker user. Other users never receive its prices.
Use a separate authorized connection per user before expanding access.

1. Find the owner's numeric Expense Tracker user ID in the database. This is
   distinct from the Questrade account number.
2. Generate a 32-byte encryption key with `openssl rand -base64 32`. Store
   it securely and keep it stable across backend restarts.
3. Follow [Questrade's personal app instructions](https://www.questrade.com/api/documentation/security)
   to generate a refresh token for market data access. Use a dedicated token
   for each environment. No trading permissions are needed.
4. Configure the following secrets in the backend environment only and restart
   the API. Never put the token or encryption key in Vite or source control.

```dotenv
QUESTRADE_USER_ID=<expense tracker user ID>
QUESTRADE_KEY=<base64 encryption key>
QUESTRADE_REFRESH_TOKEN=<initial personal app refresh token>
```

The first price refresh redeems the token. The server stores the rotated session
encrypted in PostgreSQL. Keep the original environment settings unchanged for
subsequent deployments. If authorization expires or the key is lost, generate
a new refresh token and replace the seed token in the backend environment.

Saving a holding requests prices for the portfolio when configured. **Refresh
prices** requests another snapshot. Only ticker names and symbol IDs are sent
for market lookups. There is no brokerage holdings import or order execution.
[Quote availability and delays](https://www.questrade.com/api/documentation/rest-operations/market-calls/markets-quotes-id)
depend on data entitlements. Prices are last trades with fetch timestamps, not
a live stream. Missing updates retain prior quotes. A currency total is withheld
until every position in that currency has a price. CAD and USD stay separate.
