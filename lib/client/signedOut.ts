"use client";

import { useEffect } from "react";

type Problem = { status?: number; code?: string };

/** Where someone the server no longer lets in has to go, or null to stay. */
export function signedOutPath(problem: Problem | undefined): string | null {
  if (problem?.status === 401) return "/auth/sign-in";
  if (problem?.code === "PASSWORD_CHANGE_REQUIRED") return "/auth/change-password";
  return null;
}

/**
 * For pages kept in memory: they open without asking the server, so nothing
 * else would notice that the sign-in has expired. Not for a page with a form
 * on it: leaving would lose what is typed.
 */
export function useLeaveWhenSignedOut(problem: Problem | undefined) {
  const path = signedOutPath(problem);
  useEffect(() => {
    // A full page load, so nothing of the last person stays in memory.
    if (path) window.location.replace(path);
  }, [path]);
}
