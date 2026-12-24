"use client";

import { useState } from "react";

import type { ClientResult } from "@/lib/http/client";

/** The last data that loaded for `key`, so a failed refresh never empties the screen. */
export function useLastData<T>(result: ClientResult<T> | undefined, key: string = ""): T | undefined {
  const [kept, setKept] = useState<{ key: string; data: T }>();
  if (result?.ok && (result.data !== kept?.data || key !== kept.key)) setKept({ key, data: result.data });
  if (result?.ok) return result.data;
  return kept?.key === key ? kept.data : undefined;
}
