import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";

/** Serves the /api functions during local development, the way Vercel does in production. */
const devApi = (): Plugin => ({
  name: "dev-api",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const m = req.url?.match(/^\/api\/(daily)(\?|$)/);
      if (!m) return next();
      try {
        const mod = await server.ssrLoadModule(`/api/${m[1]}.ts`);
        const handler = mod[req.method ?? "GET"];
        if (!handler) return next();
        const r: Response = await handler(new Request(`http://localhost${req.url}`, { method: req.method }));
        res.statusCode = r.status;
        r.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(await r.text());
      } catch (err) {
        next(err);
      }
    });
  },
});

export default defineConfig({
  plugins: [react(), devApi()],
  define: { "process.env": {}, global: "globalThis" },
  build: { chunkSizeWarningLimit: 1500 },
});
