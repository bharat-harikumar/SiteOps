import { beforeEach, expect, it, vi } from "vitest";
import { SWRConfig } from "swr";

import { requestJson } from "@/lib/http/client";
import { refreshHome } from "./home";

vi.mock("@/lib/http/client", () => ({ requestJson: vi.fn() }));
const ask = vi.mocked(requestJson);
const cache = SWRConfig.defaultValue.cache;
// As a screen that asked for it leaves it: `_k` is how SWR lists its keys.
const hold = (key: string, data: unknown) => cache.set(key, { data, _k: key } as object);
const kept = (key: string) => cache.get(key)?.data;

beforeEach(() => {
  vi.clearAllMocks();
  for (const key of [...cache.keys()]) cache.delete(key);
});

it("asks again for what Home already holds, in the shape each screen keeps it", async () => {
  hold("/api/dashboard", { sites: ["old"] });
  hold("/api/sites", { ok: true, data: ["old"] });
  hold("/api/dashboard/daily-spend?to=2026-12-30", { days: "old" });
  hold("/api/requests/resource", ["untouched"]);
  ask.mockResolvedValue({ ok: true, data: "new" });
  await refreshHome();
  expect(kept("/api/dashboard")).toBe("new");
  expect(kept("/api/dashboard/daily-spend?to=2026-12-30")).toBe("new");
  expect(kept("/api/sites")).toEqual({ ok: true, data: "new" });
  expect(kept("/api/requests/resource")).toEqual(["untouched"]);
  expect(ask).toHaveBeenCalledTimes(3);
});

it("asks for nothing when Home was never opened", async () => {
  await refreshHome();
  expect(ask).not.toHaveBeenCalled();
});

it("keeps the last figures when the server cannot be reached", async () => {
  hold("/api/dashboard", "old");
  ask.mockResolvedValue({ ok: false, kind: "network_error", message: "x", endpoint: "", method: "GET" });
  await refreshHome();
  expect(kept("/api/dashboard")).toBe("old");
});
