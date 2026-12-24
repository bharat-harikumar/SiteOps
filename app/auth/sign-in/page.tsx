"use client";

import { Lock, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import { getSupabaseBrowserClient } from "@/lib/auth/browserClient";

import { AuthFrame } from "../AuthFrame";
import { IconField } from "../IconField";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const supabase = getSupabaseBrowserClient();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        // One message for both, so nobody can find out which emails have an account.
        setError(
          signInError.name === "AuthRetryableFetchError"
            ? "Can't reach SiteOps. Check your connection and try again."
            : "Invalid email or password",
        );
        setIsLoading(false);
        return;
      }
      // Stays busy until Home replaces this page, so it cannot be tapped twice.
      router.replace("/app/dashboard");
      router.refresh();
    } catch {
      setError("Can't reach SiteOps. Check your connection and try again.");
      setIsLoading(false);
    }
  }

  return (
    <AuthFrame title="SiteOps" intro="Sign in to manage your sites">
      <Card>
        <form className="grid gap-4.5 p-1 lg:p-4" onSubmit={handleSubmit}>
          <IconField
            id="email"
            name="email"
            label="Email address"
            icon={Mail}
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            enterKeyHint="next"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
          <IconField
            id="password"
            name="password"
            label="Password"
            icon={Lock}
            type="password"
            autoComplete="current-password"
            enterKeyHint="go"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
          />
          {error && (
            <p role="alert" className="rounded-control bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
              {error}
            </p>
          )}
          <Button type="submit" loading={isLoading} className="min-h-14">
            Sign in
          </Button>
          <p className="text-center text-sm text-ink-muted">No account yet? Ask your admin.</p>
        </form>
      </Card>
    </AuthFrame>
  );
}
