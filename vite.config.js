import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/IMS_UI/",
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: ["my-ims-demo.loca.lt", "localhost", "127.0.0.1"],
  },
});
