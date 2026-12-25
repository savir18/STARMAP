/// <reference types="vitest/config" />
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { securityPolicy } from "./scripts/security-policy";

/** For tests only (FAKE_ACCOUNT=1): sign-in is on, with stand-ins for Google and the database. */
const fakeAccount: Plugin = {
  name: "fake-account", enforce: "pre",
  async resolveId(id, from) {
    const hit = /(?:^|\/)(config|account)$/.exec(id);
    if (!hit || !from) return null;
    const real = await this.resolve(id, from, { skipSelf: true });
    return real && /\/src\/account\/(config|account)\.ts$/.test(real.id) ? fileURLToPath(new URL(`./tests/fixtures/account/${hit[1]}.ts`, import.meta.url)) : null;
  },
};

export default defineConfig({
  base: "./",
  plugins: [securityPolicy, ...(process.env.FAKE_ACCOUNT ? [fakeAccount] : [])],
  test: { include: ["tests/**/*.test.ts"] },
});
