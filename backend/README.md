# Expense Tracker API

Use the Node version in `.node-version`. Run `npm ci` from this directory and follow the [database and environment setup](../README.md#backend-with-supabase-postgresql).

- `npm run start:dev` starts the API in watch mode.
- `npm test -- --runInBand` runs unit tests.
- `npm run test:e2e` runs integration tests with a temporary PostgreSQL instance.
- `npm run build` compiles the API. Run `npm run start:prod` to start the compiled server.

For a fresh database use `sql/supabase.sql`. For an existing database review the applicable scripts in `migrations/` before applying changes.
