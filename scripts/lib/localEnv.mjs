import fs from "node:fs";
import { parseEnv } from "node:util";

/**
 * An environment in which no test or build can reach a live service.
 *
 * .env.local holds production settings. Next and dotenv both leave a variable
 * alone when it is already set, so every name those files define is set to a
 * dead local value. Taking the names from the files covers secrets added later.
 * Run from the repo root.
 * @param {string} [database] a disposable database; the default accepts no connection
 * @returns {Record<string, string>}
 */
export function localEnv(database = "postgres://x:x@127.0.0.1:1/x") {
  const env = {};
  for (const file of fs.readdirSync(".").filter((name) => /^\.env(\.|$)/.test(name) && name !== ".env.example")) {
    for (const name of Object.keys(parseEnv(fs.readFileSync(file, "utf8")))) env[name] = "local-test-only";
  }
  return Object.assign(env, {
    DATABASE_URL: database,
    DIRECT_URL: database,
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55440",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test-only",
    UPSTASH_REDIS_REST_URL: "http://127.0.0.1:55441",
    UPSTASH_REDIS_REST_TOKEN: "local-test-only",
    // Empty turns analytics off, so test visits never reach the real project.
    NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: "",
    NEXT_PUBLIC_POSTHOG_HOST: "",
  });
}
