import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

const TXT: Record<string, { title: string; pw: string; pw2: string; save: string; short: string; mismatch: string; fail: string; done: string; go: string; invalid: string }> = {
  ja: { title: "パスワードを決めてください", pw: "新しいパスワード（8文字以上）", pw2: "もう一度入力", save: "決定", short: "8文字以上にしてください", mismatch: "2つが一致しません", fail: "設定できませんでした。もう一度お試しください", done: "パスワードを設定しました。", go: "ゲームへ進む", invalid: "リンクが無効か、期限が切れています。もう一度メールを送ってください" },
  en: { title: "Set your password", pw: "New password (8+ characters)", pw2: "Enter it again", save: "Save", short: "Use at least 8 characters", mismatch: "The two entries do not match", fail: "Could not save. Please try again", done: "Your password has been set.", go: "Go to the game", invalid: "This link is invalid or has expired. Please request a new email" },
  zh: { title: "请设置密码", pw: "新密码（至少8个字符）", pw2: "再次输入", save: "确定", short: "请至少输入8个字符", mismatch: "两次输入不一致", fail: "设置失败，请重试", done: "密码已设置。", go: "前往游戏", invalid: "链接无效或已过期，请重新发送邮件" },
  id: { title: "Atur kata sandi", pw: "Kata sandi baru (min. 8 karakter)", pw2: "Masukkan lagi", save: "Simpan", short: "Gunakan minimal 8 karakter", mismatch: "Kedua isian tidak sama", fail: "Gagal menyimpan. Silakan coba lagi", done: "Kata sandi telah diatur.", go: "Ke game", invalid: "Tautan tidak valid atau kedaluwarsa. Minta email baru" },
  es: { title: "Elige tu contraseña", pw: "Nueva contraseña (mín. 8 caracteres)", pw2: "Escríbela otra vez", save: "Guardar", short: "Usa al menos 8 caracteres", mismatch: "Las dos entradas no coinciden", fail: "No se pudo guardar. Inténtalo de nuevo", done: "Tu contraseña se ha guardado.", go: "Ir al juego", invalid: "El enlace no es válido o ha caducado. Solicita otro correo" },
};

export default function SetPassword() {
  const [lang, setLang] = useState("en");
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const verifiedRef = useRef(false);
  const t = TXT[lang] || TXT.en;

  // メールのリンクの鍵（token_hash）。あれば、「決定」を押したときに初めて確認する
  const hashParam = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("token_hash") : null;

  useEffect(() => {
    const l = (navigator.language || "en").slice(0, 2);
    setLang(TXT[l] ? l : "en");
    // 鍵がアドレスにあるときは、すぐ入力欄を出す
    if (new URLSearchParams(window.location.search).get("token_hash")) {
      setReady(true);
      return;
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN")) setReady(true);
    });
    const timer = setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) setReady(true);
      else setInvalid(true);
    }, 3000);
    return () => { sub.subscription.unsubscribe(); clearTimeout(timer); };
  }, []);

  const save = async () => {
    setMsg("");
    if (pw.length < 8) { setMsg(t.short); return; }
    if (pw !== pw2) { setMsg(t.mismatch); return; }
    setBusy(true);
    // 鍵があれば、ここで初めて確認する（確認に成功すると、ログインの状態になる）
     if (hashParam && !verifiedRef.current) {
      const { error: vErr } = await supabase.auth.verifyOtp({ token_hash: hashParam, type: "recovery" });
      if (vErr) { setMsg(t.invalid); setBusy(false); return; }
      verifiedRef.current = true; 
    }
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) { setMsg(t.fail); setBusy(false); return; }
    await supabase.auth.signOut();
    setDone(true);
    setBusy(false);
  };

  const box = { width: "100%", boxSizing: "border-box", padding: 12, fontSize: 16, borderRadius: 8, border: "1px solid #ccc", marginBottom: 10 } as const;
  const btn = { width: "100%", padding: 14, fontSize: 16, fontWeight: "bold", borderRadius: 10, border: "none", background: "#7c4dff", color: "#fff", cursor: "pointer", display: "block", textAlign: "center", textDecoration: "none", boxSizing: "border-box" } as const;

  return (
    <div style={{ maxWidth: 380, margin: "0 auto", padding: "60px 16px", fontFamily: "sans-serif" }}>
      <h1 style={{ fontSize: 22, marginBottom: 16 }}>{t.title}</h1>
      {done ? (
        <>
          <p>{t.done}</p>
          <a href="/game" style={btn}>{t.go}</a>
        </>
      ) : ready ? (
        <>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={t.pw} style={box} />
          <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder={t.pw2} style={box} />
          {msg && <p style={{ color: "#dc2626", fontSize: 14 }}>{msg}</p>}
          <button onClick={save} disabled={busy} style={btn}>{t.save}</button>
        </>
      ) : invalid ? (
        <p>{t.invalid}</p>
      ) : (
        <p>…</p>
      )}
    </div>
  );
}