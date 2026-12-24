import { expect, it } from "vitest";

import { isChunkLoadError, shouldReloadOnce } from "./chunkError";

it.each([
  [Object.assign(new Error("x"), { name: "ChunkLoadError" }), true],
  [new TypeError("Failed to fetch dynamically imported module: /_next/a.js"), true],
  [new TypeError("Importing a module script failed."), true],
  [new Error("Loading CSS chunk 12 failed"), true],
  [new Error("Cannot read properties of undefined"), false],
  ["ChunkLoadError", false],
])("%s is a missing file: %s", (error, expected) => {
  expect(isChunkLoadError(error)).toBe(expected);
});

const memory = () => {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
};

it("reloads once, then not again for 30 seconds", () => {
  const storage = memory();
  expect(shouldReloadOnce(storage, 100_000)).toBe(true);
  expect(shouldReloadOnce(storage, 129_000)).toBe(false);
  expect(shouldReloadOnce(storage, 131_000)).toBe(true);
});

it("never reloads when it cannot remember having done so", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  expect(shouldReloadOnce({ getItem: () => null, setItem: blocked }, 100_000)).toBe(false);
  expect(shouldReloadOnce({ getItem: blocked, setItem: blocked }, 100_000)).toBe(false);
});
