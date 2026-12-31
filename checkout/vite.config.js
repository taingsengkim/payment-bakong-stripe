import { defineConfig } from "vite";

export default defineConfig({
  base: "/checkout/",
  server: {
    host: "127.0.0.1",
    proxy: { "/api": "http://127.0.0.1:8001" },
  },
});
