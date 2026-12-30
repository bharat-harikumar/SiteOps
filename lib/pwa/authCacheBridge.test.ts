import { beforeEach, expect, it, vi } from "vitest";

import { startAuthCacheBridge } from "./authCacheBridge";

const effects = { postUser: vi.fn(), clearCaches: vi.fn(), resetTools: vi.fn(), forgetPages: vi.fn() };
const unsubscribe = vi.fn();
let fire: (event: string, userId: string | null) => void;

beforeEach(() => {
  vi.clearAllMocks();
  startAuthCacheBridge(
    {
      onAuthStateChange: (listener) => {
        fire = (event, userId) => listener(event, userId ? { user: { id: userId } } : null);
        return { data: { subscription: { unsubscribe } } };
      },
    },
    effects,
  );
});

it("tells the worker who is signed in from the first event, and clears nothing", () => {
  fire("INITIAL_SESSION", "anil");
  expect(effects.postUser).toHaveBeenCalledWith("anil");
  expect(effects.clearCaches).not.toHaveBeenCalled();
});

it("clears for a different person, not for the same one again", () => {
  fire("INITIAL_SESSION", "anil");
  fire("SIGNED_IN", "anil");
  expect(effects.clearCaches).not.toHaveBeenCalled();
  fire("SIGNED_IN", "ravi");
  expect(effects.clearCaches).toHaveBeenCalledTimes(1);
});

it("clears on sign-out, and when it starts signed out", () => {
  fire("INITIAL_SESSION", null);
  fire("SIGNED_IN", "anil");
  fire("SIGNED_OUT", null);
  expect(effects.clearCaches).toHaveBeenCalledTimes(2);
  expect(effects.postUser).toHaveBeenLastCalledWith(null);
});

it("a refreshed sign-in reloads tool stock only", () => {
  fire("INITIAL_SESSION", "anil");
  effects.resetTools.mockClear();
  fire("TOKEN_REFRESHED", "anil");
  expect(effects.resetTools).toHaveBeenCalledTimes(1);
  expect(effects.clearCaches).not.toHaveBeenCalled();
});

it("drops the pages in memory when the person changes or leaves, and only then", () => {
  fire("INITIAL_SESSION", "anil");
  fire("TOKEN_REFRESHED", "anil");
  expect(effects.forgetPages).not.toHaveBeenCalled();
  fire("SIGNED_IN", "ravi");
  expect(effects.forgetPages).toHaveBeenCalledTimes(1);
  fire("SIGNED_OUT", null);
  expect(effects.forgetPages).toHaveBeenCalledTimes(2);
});

it("a page that opens signed out has nothing in memory to drop", () => {
  fire("INITIAL_SESSION", null);
  fire("SIGNED_IN", "anil");
  expect(effects.forgetPages).not.toHaveBeenCalled();
});
