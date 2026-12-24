import { describe, expect, it } from "vitest";

import { confirmDialog } from "./confirm";

describe("confirmDialog", () => {
  it("answers no to a question that a newer one replaces, instead of leaving it waiting", async () => {
    const first = confirmDialog({ title: "Delete A?" });
    void confirmDialog({ title: "Delete B?" });
    await expect(first).resolves.toBe(false);
  });
});
