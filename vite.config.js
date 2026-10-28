import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Served from the root of its own IIS site by the ASP.NET API, so assets are
// requested from /assets/…. The GitHub Pages build serves from a sub-path and
// sets IMS_BASE_PATH=/IMS_UI/ (.github/workflows/static.yml). A base that does
// not match where the page is served makes every asset 404: a blank page.
const base = process.env.IMS_BASE_PATH || "/";

// Optional: the ASP.NET API running locally, e.g. https://localhost:7xxx. With
// it set, the dev server forwards /api there, so requests stay same-origin in
// development as they are in production.
const apiUrl = process.env.IMS_API_URL;

export default defineConfig({
  base,
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: ["my-ims-demo.loca.lt", "localhost", "127.0.0.1"],
    // secure: false because Node does not read the Windows certificate store,
    // so it does not trust the ASP.NET development certificate.
    proxy: apiUrl ? { "/api": { target: apiUrl, secure: false } } : undefined,
  },
});
