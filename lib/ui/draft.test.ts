import { beforeEach, describe, expect, test } from "vitest";

import { clearDrafts, openDraft } from "./draft";

const DAY = "2026-12-24";
beforeEach(clearDrafts);

describe("a draft", () => {
  test("comes back with the same keys, so sending again cannot save twice", () => {
    const first = openDraft<string>("labour", DAY);
    first.save("4 masons");
    const key = first.idemKeys.keyFor("body");
    const again = openDraft<string>("labour", DAY);
    expect(again.value).toBe("4 masons");
    expect(again.idemKeys.keyFor("body")).toBe(key);
  });

  test("is gone once sent", () => {
    openDraft("labour", DAY).save("4 masons");
    openDraft("labour", DAY).clear();
    expect(openDraft("labour", DAY).value).toBeNull();
  });

  test("is not brought into the next day", () => {
    openDraft("labour", DAY).save("4 masons");
    expect(openDraft("labour", "2026-12-25").value).toBeNull();
  });

  test("belongs to one form", () => {
    openDraft("labour:hilltop", DAY).save("4 masons");
    expect(openDraft("labour:canal", DAY).value).toBeNull();
  });

  test("a form without a key keeps nothing", () => {
    openDraft(null, DAY).save("edit");
    expect(openDraft(null, DAY).value).toBeNull();
  });

  test("goes when the person signs out", () => {
    openDraft("labour", DAY).save("4 masons");
    clearDrafts();
    expect(openDraft("labour", DAY).value).toBeNull();
  });
});
