"use client";

import { KeyRound, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Surface";
import { getSupabaseBrowserClient } from "@/lib/auth/browserClient";
import { requestJson } from "@/lib/http/client";
import { confirmSignOut } from "@/lib/pwa/confirmSignOut";
import { toastSuccess } from "@/lib/ui/toast";
import { friendlyErrorMessage } from "@/lib/ui/toastMessages";

import { AuthFrame } from "../AuthFrame";
import { IconField } from "../IconField";
import { changePasswordCopy, validateChangePassword } from "./changePasswordForm";

export function ChangePasswordPageClient({ forced }: { forced: boolean }) {
  const copy = changePasswordCopy(forced);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const supabase = getSupabaseBrowserClient();

  function toSignIn() {
    router.replace("/auth/sign-in");
    router.refresh();
  }

  async function signOut() {
    if (!(await confirmSignOut())) return;
    await supabase.auth.signOut();
    toSignIn();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const problem = validateChangePassword({ current, next, confirm });
    setError(problem);
    if (problem) return;

    setIsLoading(true);
    try {
      const res = await requestJson<{ success: boolean }>("/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      if (!res.ok) {
        setError(friendlyErrorMessage(res.code, res.message));
        return;
      }
      // The server revoked every session (including this one) on success, so the
      // old token is dead. Sign out locally and re-authenticate with the new
      // password — this also mints a fresh claim with must_change_password=false.
      await supabase.auth.signOut();
      toastSuccess("Password changed. Sign in with the new one.");
      toSignIn();
    } catch {
      setError("Could not change the password. Try again.");
    } finally {
      setIsLoading(false);
    }
  }

  const box = { type: "password", required: true, placeholder: "••••••••" } as const;

  return (
    <AuthFrame
      title={copy.heading}
      intro={
        <>
          <p>{copy.intro}</p>
          <p className="mt-2 text-sm">You are signed out on every device and sign in again with the new password.</p>
        </>
      }
    >
      <Card>
        <form className="grid gap-4.5 p-1 lg:p-4" onSubmit={handleSubmit}>
          <IconField
            {...box}
            id="currentPassword"
            name="currentPassword"
            label={copy.currentLabel}
            icon={Lock}
            autoComplete="current-password"
            enterKeyHint="next"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <IconField
            {...box}
            id="password"
            name="password"
            label="New password"
            icon={KeyRound}
            autoComplete="new-password"
            enterKeyHint="next"
            value={next}
            onChange={(event) => setNext(event.target.value)}
          />
          <IconField
            {...box}
            id="confirmPassword"
            name="confirmPassword"
            label="New password again"
            icon={KeyRound}
            autoComplete="new-password"
            enterKeyHint="done"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
          {error && (
            <p role="alert" className="rounded-control bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
              {error}
            </p>
          )}
          <Button type="submit" loading={isLoading} className="min-h-14">
            Change password
          </Button>
          <div className="flex justify-center gap-7">
            {copy.canCancel && (
              <ButtonLink variant="link" href="/app/profile">
                Cancel
              </ButtonLink>
            )}
            <Button variant="link" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </form>
      </Card>
    </AuthFrame>
  );
}
