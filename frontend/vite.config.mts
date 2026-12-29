import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode, command, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), "REACT_APP_");
  const target = env.REACT_APP_BACKEND_URL?.trim().replace(/\/+$/, "") || "";
  const proxyApi =
    command === "serve" && !isPreview && /^https?:\/\//.test(target);
  return {
    plugins: [react()],
    define: {
      "process.env.REACT_APP_BACKEND_URL": JSON.stringify(
        proxyApi ? "/api" : target,
      ),
    },
    server: {
      port: 3000,
      strictPort: true,
      proxy: proxyApi
        ? {
            "^/api/": {
              target,
              changeOrigin: true,
              rewrite: (path) => path.slice(4),
              cookiePathRewrite: { "/auth": "/api/auth" },
              bypass(req) {
                // Validate the browser origin here before making a server-side request.
                const { origin, host } = req.headers;
                if (
                  !/^(localhost|127\.0\.0\.1):3000$/.test(host || "") ||
                  (origin && origin !== "http://" + host) ||
                  (req.method !== "GET" && !origin)
                ) {
                  return false;
                }
                delete req.headers.origin;
                const refresh = req.headers.cookie
                  ?.split(/;\s*/)
                  .find((c) => c.startsWith("et_refresh="));
                delete req.headers.cookie;
                if (refresh && req.url?.startsWith("/api/auth/"))
                  req.headers.cookie = refresh;
              },
            },
          }
        : undefined,
    },
    build: { outDir: "build" },
  };
});
