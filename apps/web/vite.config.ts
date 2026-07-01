import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { existsSync, readFileSync } from "node:fs";

// HTTPS local via mkcert: ativa só se os certificados existirem em /certs.
const certPath = fileURLToPath(new URL("../../certs/dev-cert.pem", import.meta.url));
const keyPath = fileURLToPath(new URL("../../certs/dev-key.pem", import.meta.url));
const https =
  existsSync(certPath) && existsSync(keyPath)
    ? { cert: readFileSync(certPath), key: readFileSync(keyPath) }
    : undefined;

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Lê o .env único da raiz do monorepo (compartilhado com a API)
  envDir: fileURLToPath(new URL("../../", import.meta.url)),
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    host: true, // 0.0.0.0 — permite acesso pelo celular na mesma rede
    port: 5173,
    https, // habilita HTTPS quando há certificado mkcert
  },
});
