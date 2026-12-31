"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Heart } from "lucide-react";
export default function LoginPage() {
  const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false); const router=useRouter();
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");const supabase=createClient();const {error}=await supabase.auth.signInWithPassword({email,password});if(error){setError(error.message);setBusy(false);return;}router.push("/dashboard");router.refresh();}
  return <main className="auth-page"><Link href="/" className="back-link"><ArrowLeft size={16}/> Back</Link><div className="auth-card"><div className="auth-icon"><Heart size={20}/></div><div className="eyebrow">WELCOME BACK</div><h1>Your year,<br/><em>your space.</em></h1><p>Sign in to pick up where you left off.</p><form onSubmit={submit}><label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password"/></label>{error&&<div className="form-error">{error}</div>}<button className="primary-button full" disabled={busy}>{busy?"Signing in…":"Sign in"}</button></form><div className="auth-switch">New to Our 2027? <Link href="/signup">Create an account</Link></div></div></main>;
}
