# Expense Tracker frontend

Use Node 22.12 or newer in the Node 22 series and run `npm ci` from this directory.

- `npm start` serves the application at http://localhost:3000 with Vite.
- `npm test -- --runInBand` runs Jest and React Testing Library.
- `npm run build` type-checks the application and writes production files to `build/`. Configure the web server to fall back to `index.html` on client routes.

Set `REACT_APP_BACKEND_URL` in `.env.local` to override the API URL. Restart the dev server or rebuild after changing it. This URL is public in the browser bundle.

Run `npm audit` after dependency changes. The overrides in package.json keep transitive test dependencies on patched versions. Check whether the upstream packages have adopted these fixes before removing the overrides.
