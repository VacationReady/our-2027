"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Heart } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const router = useRouter();

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setError(error.message); setBusy(false); return; }
    router.push("/dashboard"); router.refresh();
  }

  async function sendRecovery(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    if (error) setError(error.message);
    else setMessage("If an account exists for that email, a password reset link is on its way.");
    setBusy(false);
  }

  return <main className="auth-page">
    <Link href="/" className="back-link"><ArrowLeft size={16}/> Back</Link>
    <div className="auth-card">
      <div className="auth-icon"><Heart size={20}/></div>
      <div className="eyebrow">{recovering ? "ACCOUNT RECOVERY" : "WELCOME BACK"}</div>
      <h1>{recovering ? <>A fresh<br/><em>start.</em></> : <>Your year,<br/><em>your space.</em></>}</h1>
      <p>{recovering ? "Enter your email and we'll send you a secure link to choose a new password." : "Sign in to pick up where you left off."}</p>
      <form onSubmit={recovering ? sendRecovery : submit}>
        <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
        {!recovering && <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password"/></label>}
        {error && <div className="form-error">{error}</div>}
        {message && <div className="setup-note" role="status">{message}</div>}
        <button className="primary-button full" disabled={busy}>{busy ? "Please wait…" : recovering ? "Send reset link" : "Sign in"}</button>
      </form>
      <div className="auth-switch">
        {recovering ? <button type="button" className="text-button" onClick={() => { setRecovering(false); setError(""); setMessage(""); }}>Back to sign in</button> : <>
          <button type="button" className="text-button" onClick={() => { setRecovering(true); setError(""); setMessage(""); }}>Forgot your password?</button>
          <div>New to Our 2027? <Link href="/signup">Create an account</Link></div>
        </>}
      </div>
    </div>
  </main>;
}
