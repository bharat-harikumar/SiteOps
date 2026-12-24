import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Surface";

import { AuthFrame } from "../AuthFrame";

// SiteOps is closed / invite-only: self-signup is disabled. Admins provision
// every account; users only log in. This page is kept (not deleted) so signup
// can be re-enabled in future — the original form is preserved in the comment
// block below.
export default function SignUpPage() {
  return (
    <AuthFrame title="Ask your admin" intro="SiteOps accounts are made by an admin. Ask yours to add you.">
      <Card>
        <ButtonLink href="/auth/sign-in" variant="raised" className="w-full">
          Back to sign in
        </ButtonLink>
      </Card>
    </AuthFrame>
  );
}

/* --- Original self-signup form (kept for future re-enable) ---
'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Mail, Lock, User, UserPlus, Loader2, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { getSupabaseBrowserClient } from '@/lib/auth/browserClient';
import { requestJson } from '@/lib/http/client';
import { toastSuccess } from '@/lib/ui/toast';

export default function SignUpPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const supabase = getSupabaseBrowserClient();

  async function ensureProfileExists() {
    // Best-effort; requestJson never throws and gives up after
    // REQUEST_TIMEOUT_MS, so a stalled connection can't block sign-up.
    await requestJson('/api/auth/create-profile', { method: 'POST' });
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      setIsLoading(false);
      return;
    }
    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (signUpError) {
        toast.error(signUpError.message);
        return;
      }
      await ensureProfileExists();
      toastSuccess('Account created');
      router.replace('/app/dashboard');
      router.refresh();
    } catch {
      toast.error('Sign-up failed');
    } finally {
      setIsLoading(false);
    }
  };

  // ...original form JSX omitted for brevity; see git history pre-RBAC...
}
*/
