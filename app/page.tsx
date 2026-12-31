import Link from "next/link";
import { ArrowUpRight, Heart, Sparkles } from "lucide-react";
export default function Home() {
  return <main className="welcome"><div className="welcome-mark"><Heart size={17} strokeWidth={1.8}/><span>OUR 2027</span></div><section className="welcome-copy"><div className="eyebrow"><Sparkles size={14}/> A YEAR LIVED INTENTIONALLY</div><h1>Make this year<br/><em>mean something.</em></h1><p>A private space for the goals you share, the person you’re becoming, and the life you’re building together.</p><Link className="primary-button" href="/login">Open your space <ArrowUpRight size={17}/></Link><div className="welcome-foot">YOUR YEAR. YOUR PACE. TOGETHER.</div></section><div className="welcome-orbit orbit-one"/><div className="welcome-orbit orbit-two"/></main>;
}
