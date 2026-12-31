"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Heart } from "lucide-react";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: FormEvent) {
    e.preventDefault(); setError("");
    if (password.length < 8) { setError("Your password must be at least 8 characters."); return; }
    if (password !== confirm) { setError("Those passwords don't match."); return; }
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setError(error.message); setBusy(false); return; }
    await supabase.auth.signOut();
    router.push("/login?password-reset=success");
    router.refresh();
  }

  return <main className="auth-page">
    <Link href="/login" className="back-link"><ArrowLeft size={16}/> Back to sign in</Link>
    <div className="auth-card">
      <div className="auth-icon"><Heart size={20}/></div>
      <div className="eyebrow">SECURE YOUR ACCOUNT</div>
      <h1>Choose a<br/><em>new password.</em></h1>
      <p>Use at least eight characters. You'll be able to sign in with it straight away.</p>
      <form onSubmit={submit}>
        <label>New password<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
        <label>Confirm password<input type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Enter it again"/></label>
        {error && <div className="form-error">{error}</div>}
        <button className="primary-button full" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
      </form>
    </div>
  </main>;
}
