import { afterEach, describe, expect, it, vi } from "vitest";

import { withDeadline } from "./deadline";

describe("withDeadline", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const never = () => new Promise<string>(() => {});

  it("returns the network result when it arrives in time", async () => {
    const onDeadline = vi.fn();
    await expect(withDeadline(Promise.resolve("net"), 1000, onDeadline)).resolves.toBe("net");
    expect(onDeadline).not.toHaveBeenCalled();
  });

  it("passes an early network failure through (offline -> fallback page)", async () => {
    const err = new Error("offline");
    await expect(withDeadline(Promise.reject(err), 1000, vi.fn())).rejects.toBe(err);
  });

  it("serves what onDeadline finds (a cached copy) when the network stalls", async () => {
    vi.useFakeTimers();
    const pending = withDeadline(never(), 10_000, async () => "cached");
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(pending).resolves.toBe("cached");
  });

  it("resolves undefined when the network stalls and nothing is cached", async () => {
    vi.useFakeTimers();
    const pending = withDeadline(never(), 10_000, async () => undefined);
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(pending).resolves.toBeUndefined();
  });

  it("does not fire onDeadline before the deadline", async () => {
    vi.useFakeTimers();
    const onDeadline = vi.fn(async () => "cached");
    void withDeadline(never(), 10_000, onDeadline);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(onDeadline).not.toHaveBeenCalled();
  });
});
