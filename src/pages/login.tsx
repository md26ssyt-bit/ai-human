import { useState } from "react";
import { useRouter } from "next/router";
import { supabase } from "../lib/supabase";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

     const handleLogin = async () => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setError("メールアドレスまたはパスワードが違います");
      return;
    }

    // 状態入力用アカウントは、受付の二重ログイン防止の対象外
    const roleRes = await fetch('/api/login-role', {
      headers: { Authorization: `Bearer ${data.session?.access_token || ''}` },
    });
    const roleJson = await roleRes.json().catch(() => ({}));
    if (roleJson.role === 'status') {
      router.push("/staff-status");
      return;
    }
    if (roleJson.role === 'none') {
      await supabase.auth.signOut();
      setError("このアカウントは、受付用ではありません");
      return;
    }
    // ログイン後（認証済み）に、他の端末の使用状況を確認する
    const { data: existingCustomer } = await supabase
      .from('customers')
      .select('session_updated_at')
      .eq('email', email)
      .single();

    if (existingCustomer?.session_updated_at) {
      const lastUpdate = new Date(existingCustomer.session_updated_at + 'Z').getTime();
      if (Date.now() - lastUpdate < 8000) {
        await supabase.auth.signOut();
        setError("他のデバイスで使用中のため、ログインできません");
        return;
      }
    }

    const newSessionId = crypto.randomUUID();
    localStorage.setItem('mySessionId', newSessionId);
    await supabase
      .from('customers')
      .update({ session_id: newSessionId })
      .eq('email', email);
    router.push("/kiosk");
  };
  return (
  <>
  <style>{`@import url('https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap');`}</style>
  <div style={{
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    gap: "16px",
    position: "relative"
  }}>
    {/* 右下の会社名 */}
    <div style={{
      position: "absolute",
      bottom: "16px",
      right: "16px",
      fontSize: "18px",
      color: "#333"
    }}>
     ADIKIO Technologies
    </div>
    <h1 style={{ fontSize: "32px", marginBottom: "10px" }}>AI <span style={{ fontFamily: "'Great Vibes', cursive", fontSize: "48px", fontWeight: "normal" }}>Concierge</span></h1>
    
    <input
      type="email"
      placeholder="メールアドレス"
      value={email}
      onChange={e => setEmail(e.target.value)}
      style={{ padding: "8px", width: "300px" }}
    />
    <input
      type="password"
      placeholder="パスワード"
      value={password}
      onChange={e => setPassword(e.target.value)}
      style={{ padding: "8px", width: "300px" }}
    />
    {error && <p style={{ color: "red" }}>{error}</p>}
    <button
      onClick={handleLogin}
      style={{ padding: "10px 40px", cursor: "pointer" }}
    >
      ログイン
        </button>
  </div>
  </>
  );
}