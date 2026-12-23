import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { supabase } from "../lib/supabase";

type Staff = {
  id: string;
  name: string;
  email: string;
  status: string;
  status_note: string | null;
};

const STATUS_LABELS: { value: string; label: string; color: string }[] = [
  { value: "in", label: "在席", color: "#16a34a" },
  { value: "away", label: "外出中", color: "#dc2626" },
  { value: "meeting", label: "会議中", color: "#d97706" },
];

export default function StaffStatus() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [list, setList] = useState<Staff[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const authHeaders = async (): Promise<Record<string, string>> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token || "";
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const load = async () => {
    const res = await fetch("/api/my-staff", { headers: await authHeaders() });
    if (res.status === 401) {
      setReady(false);
      return;
    }
    const json = await res.json().catch(() => ({}));
    const data: Staff[] = json.data || [];
    setList(data);
    const n: Record<string, string> = {};
    data.forEach((s) => (n[s.id] = s.status_note || ""));
    setNotes(n);
    setReady(true);
  };

    const checkRole = async (): Promise<boolean> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token || "";
    if (!token) return false;
    const r = await fetch("/api/login-role", { headers: { Authorization: `Bearer ${token}` } });
    const j = await r.json().catch(() => ({}));
    if (j.role === "status") return true;
    await supabase.auth.signOut();
    setLoginError("状態用のアカウントでログインしてください");
    return false;
  };

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      if (await checkRole()) load();
    };
    init();
  }, []);

  const doLogin = async () => {
    setLoginError("");
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail.trim(), password: loginPassword });
    if (error) {
      setLoginError("メールアドレスまたはパスワードが違います");
      return;
    }
    if (await checkRole()) load();
  };

  const flash = (m: string) => {
    setMessage(m);
    setTimeout(() => setMessage(""), 3000);
  };

  const update = async (id: string, status: string) => {
    const res = await fetch("/api/my-staff", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ id, status, status_note: notes[id] || "" }),
    });
    if (res.ok) {
      flash("保存しました");
      load();
    } else {
      flash("保存に失敗しました");
    }
  };

  const add = async () => {
    if (!newName.trim() || !newEmail.trim()) {
      flash("名前とメールを入れてください");
      return;
    }
    const res = await fetch("/api/my-staff", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ name: newName, email: newEmail }),
    });
    if (res.ok) {
      setNewName("");
      setNewEmail("");
      flash("追加しました");
      load();
    } else {
      const j = await res.json().catch(() => ({}));
      if (j.error === "limit reached") flash("登録できるのは20人までです");
      else if (j.error === "invalid email") flash("メールの形式が正しくありません");
      else if (j.error === "invalid name") flash("名前に「,」や「:」は使えません");
      else flash("追加に失敗しました");
    }
  };

  const remove = async (s: Staff) => {
    if (!window.confirm(`${s.name} さんを削除します。よろしいですか？`)) return;
    const res = await fetch("/api/my-staff", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ id: s.id }),
    });
    if (res.ok) {
      flash("削除しました");
      load();
    } else {
      flash("削除に失敗しました");
    }
  };

    if (!ready) {
    return (
      <div style={{ maxWidth: 360, margin: "0 auto", padding: "60px 16px", fontFamily: "sans-serif" }}>
        <h1 style={{ fontSize: 22, marginBottom: 16 }}>担当者の状態</h1>
        <input
          type="email"
          value={loginEmail}
          onChange={(e) => setLoginEmail(e.target.value)}
          placeholder="メールアドレス"
          style={{ width: "100%", boxSizing: "border-box", padding: 10, fontSize: 16, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
        />
        <input
          type="password"
          value={loginPassword}
          onChange={(e) => setLoginPassword(e.target.value)}
          placeholder="パスワード"
          style={{ width: "100%", boxSizing: "border-box", padding: 10, fontSize: 16, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
        />
        {loginError && <div style={{ color: "#dc2626", fontSize: 14, marginBottom: 8 }}>{loginError}</div>}
        <button
          onClick={doLogin}
          style={{ width: "100%", padding: 14, fontSize: 16, fontWeight: "bold", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer" }}
        >
          ログイン
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 560, margin: "0 auto", padding: "20px 16px 60px", fontFamily: "sans-serif" }}>
    <div style={{ textAlign: "right", marginBottom: 8 }}><button onClick={async () => { await supabase.auth.signOut(); setReady(false); setList([]); }} style={{ background: "none", border: "1px solid #999", borderRadius: 6, padding: "6px 12px", fontSize: 13, cursor: "pointer", color: "#555" }}>ログアウト</button></div>   
      <h1 style={{ fontSize: 22, marginBottom: 4 }}>担当者の状態</h1>
      <p style={{ color: "#555", fontSize: 14, marginTop: 0 }}>
        ボタンを押すと、すぐ受付に反映されます。一言メモは、先に入力してからボタンを押してください。
      </p>

      {message && (
        <div style={{ background: "#eef2ff", padding: "10px 12px", borderRadius: 8, marginBottom: 12 }}>{message}</div>
      )}

      {list.length === 0 && <p>担当者が登録されていません。下の欄から追加してください。</p>}

      {list.map((s) => (
        <div key={s.id} style={{ border: "1px solid #ddd", borderRadius: 12, padding: 14, marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span><strong style={{ fontSize: 18 }}>{s.name}</strong><span style={{ marginLeft: 8, fontWeight: "bold", fontSize: 14, color: (STATUS_LABELS.find((x) => x.value === s.status) || STATUS_LABELS[0]).color }}>{(STATUS_LABELS.find((x) => x.value === s.status) || STATUS_LABELS[0]).label}</span>{s.status_note ? <span style={{ marginLeft: 6, fontSize: 13, color: "#555" }}>（{s.status_note}）</span> : null}</span>
            <button
              onClick={() => remove(s)}
              style={{ background: "none", border: "none", color: "#dc2626", fontSize: 14, cursor: "pointer" }}
            >
              削除
            </button>
          </div>
          <div style={{ color: "#777", fontSize: 12, marginBottom: 10 }}>{s.email}</div>
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            {STATUS_LABELS.map((st) => (
              <button
                key={st.value}
                onClick={() => update(s.id, st.value)}
                style={{
                  flex: 1,
                  padding: "16px 4px",
                  fontSize: 16,
                  fontWeight: "bold",
                  borderRadius: 10,
                  cursor: "pointer",
                  border: `2px solid ${st.color}`,
                  background: s.status === st.value ? st.color : "#fff",
                  color: s.status === st.value ? "#fff" : st.color,
                }}
              >
                {st.label}
              </button>
            ))}
          </div>
          <input
            value={notes[s.id] ?? ""}
            onChange={(e) => setNotes({ ...notes, [s.id]: e.target.value })}
            placeholder="一言メモ（例：15時ごろ戻ります）"
            maxLength={100}
            style={{ width: "100%", boxSizing: "border-box", padding: 10, fontSize: 16, borderRadius: 8, border: "1px solid #ccc" }}
          />
           <button
            onClick={() => update(s.id, s.status)}
            style={{ width: "100%", marginTop: 8, padding: 12, fontSize: 15, fontWeight: "bold", borderRadius: 8, border: "1px solid #2563eb", background: "#fff", color: "#2563eb", cursor: "pointer" }}
             >メモを保存</button>
          </div>
      ))}

      <div style={{ borderTop: "1px solid #ddd", marginTop: 24, paddingTop: 16 }}>
        <h2 style={{ fontSize: 17 }}>担当者を追加</h2>
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="名前"
          style={{ width: "100%", boxSizing: "border-box", padding: 10, fontSize: 16, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
        />
        <input
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          placeholder="メールアドレス（追加後は変更できません）"
          style={{ width: "100%", boxSizing: "border-box", padding: 10, fontSize: 16, borderRadius: 8, border: "1px solid #ccc", marginBottom: 8 }}
        />
        <button
          onClick={add}
          style={{ width: "100%", padding: 14, fontSize: 16, fontWeight: "bold", borderRadius: 10, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer" }}
        >
          追加する
        </button>
      </div>
    </div>
  );
}