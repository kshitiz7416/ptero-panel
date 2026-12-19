import { FormEvent, useEffect, useState } from "react";
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/session", { credentials: "include", cache: "no-store" })
      .then(r => r.json()).then(v => setAuthenticated(Boolean(v.authenticated)))
      .catch(() => setError("Unable to contact the panel backend.")).finally(() => setReady(true));
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const r = await fetch("/api/login", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Login failed.");
      setAuthenticated(true); setPassword("");
    } catch (e) { setError(e instanceof Error ? e.message : "Login failed."); }
    finally { setBusy(false); }
  }
  if (!ready) return <div style={{minHeight:"100vh",display:"grid",placeItems:"center",background:"#070913",color:"#9aa3bd"}}>Loading WILDMC Control Panel…</div>;
  if (authenticated) return <>{children}</>;
  return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:20,background:"radial-gradient(circle at 50% 0%,#21113f,#070913 55%)",color:"#e7eaf4",fontFamily:"Inter,system-ui"}}>
    <form onSubmit={submit} style={{width:"min(420px,100%)",padding:30,border:"1px solid #282344",borderRadius:16,background:"#0b0f1d",boxShadow:"0 24px 80px #0008"}}>
      <div style={{fontSize:12,letterSpacing:".2em",color:"#a78bfa",fontWeight:800}}>WILDMC</div>
      <h1 style={{fontSize:25,margin:"12px 0 6px"}}>Control Center</h1>
      <p style={{color:"#8c94aa",fontSize:13,marginBottom:24}}>Sign in to manage your Minecraft server.</p>
      <label style={{display:"block",fontSize:12,color:"#aeb5c8",marginBottom:8}}>Admin password</label>
      <input autoFocus type="password" value={password} onChange={e=>setPassword(e.target.value)} required style={{width:"100%",padding:13,borderRadius:8,border:"1px solid #303650",background:"#070a13",color:"#fff",outline:"none"}}/>
      {error && <p role="alert" style={{color:"#fb7185",fontSize:12}}>{error}</p>}
      <button disabled={busy} style={{width:"100%",marginTop:16,padding:13,border:0,borderRadius:8,background:"#713de0",color:"white",fontWeight:700,cursor:"pointer"}}>{busy?"Signing in…":"Sign in"}</button>
    </form>
  </main>;
}
