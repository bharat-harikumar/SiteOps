import { expect, it } from "vitest";

import { signedOutPath } from "./signedOut";

it("an expired sign-in goes to sign-in, a password that must change to its page", () => {
  expect(signedOutPath({ status: 401 })).toBe("/auth/sign-in");
  expect(signedOutPath({ status: 403, code: "PASSWORD_CHANGE_REQUIRED" })).toBe("/auth/change-password");
});

it("no signal, a server fault or a missing permission stays on the page", () => {
  for (const problem of [undefined, {}, { status: 500 }, { status: 403, code: "FORBIDDEN" }]) expect(signedOutPath(problem)).toBeNull();
});
