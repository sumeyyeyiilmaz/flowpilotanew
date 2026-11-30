import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Determinizm (docs/testing.md): saat dilimini test kurulumu kendisi sabitler; check komutundaki
// ortam değişkenine güvenilmez. Worker süreçleri bu değeri devralır.
process.env.TZ = "Europe/Istanbul";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // Varsayılan ortam node; bileşen testleri dosya başında `@vitest-environment jsdom` ister.
    environment: "node",
    env: { TZ: "Europe/Istanbul" },
    // resource hygiene: `vitest run` tek seferliktir; watch modu yoktur.
    watch: false,
  },
});
