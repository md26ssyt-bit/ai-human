import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import dynamic from "next/dynamic";
import { UI, UI_LANGS, LANG_NAME } from "@/lib/game/ui";
import type { UiLang } from "@/lib/game/ui";
import { UI_RPS, RPS_ICONS } from "@/lib/game/uiRps";
import DuelPanel from "@/components/DuelPanel";
import { supabase } from "@/lib/supabase";
// 3Dの舞台は、ブラウザだけで動かす（サーバー側の描画では、使わない）
const GameStage = dynamic(() => import("../components/GameStage"), {
  ssr: false,
  loading: () => <div style={{ height: 340 }} />,
});
// ログイン画面と、ニックネーム画面の文字（5言語）
const AUTH_TXT: Record<string, {
  loginTitle: string; email: string; password: string; login: string; loginFail: string;
  notPaid: string; goRoom: string; profileTitle: string; nickname: string; nicknameNote: string;
  country: string; save: string; taken: string; invalidNick: string; logout: string; saveFail: string; banned: string; forgot: string; resetSent: string;
}> = {
  ja: {
    loginTitle: "ログイン", email: "メールアドレス", password: "パスワード", login: "ログイン",
    loginFail: "メールアドレスまたはパスワードが違います",
    notPaid: "このゲームは、プレミアムプランの会員だけが遊べます。", goRoom: "プレミアムプランのご案内へ",
    profileTitle: "ニックネームと国を選んでください", nickname: "ニックネーム（2〜16文字）",
    nicknameNote: "ランキングに表示されます。本名やメールアドレスは使わないでください。",
    country: "国", save: "決定", taken: "そのニックネームは、すでに使われています",
    invalidNick: "2〜16文字で入力してください", logout: "ログアウト", saveFail: "保存できませんでした。もう一度お試しください", banned: "このニックネームは使えません。別の名前にしてください", forgot: "パスワードを忘れた方・初めての方", resetSent: "パスワード設定のメールを送りました。メールのリンクから設定してください。",
   },
  en: {
    loginTitle: "Log in", email: "Email", password: "Password", login: "Log in",
    loginFail: "Incorrect email or password",
    notPaid: "This game is for Premium Plan members only.", goRoom: "About the Premium Plan",
    profileTitle: "Choose your nickname and country", nickname: "Nickname (2-16 characters)",
    nicknameNote: "Shown on the ranking. Please do not use your real name or email address.",
    country: "Country", save: "Save", taken: "That nickname is already taken",
    invalidNick: "Please enter 2-16 characters", logout: "Log out", saveFail: "Could not save. Please try again", banned: "That nickname can't be used. Please choose another", forgot: "Forgot your password? / First time?", resetSent: "We sent you an email. Please set your password from the link.",
  },
  zh: {
    loginTitle: "登录", email: "邮箱", password: "密码", login: "登录",
    loginFail: "邮箱或密码不正确",
    notPaid: "本游戏仅限高级会员游玩。", goRoom: "了解高级计划",
    profileTitle: "请选择昵称和国家", nickname: "昵称（2-16个字符）",
    nicknameNote: "将显示在排行榜上。请勿使用真实姓名或邮箱。",
    country: "国家", save: "确定", taken: "该昵称已被使用",
    invalidNick: "请输入2-16个字符", logout: "退出登录", saveFail: "保存失败，请重试", banned: "该昵称无法使用，请换一个", forgot: "忘记密码 / 首次使用", resetSent: "已发送邮件，请通过邮件中的链接设置密码。",
  },
  id: {
    loginTitle: "Masuk", email: "Email", password: "Kata sandi", login: "Masuk",
    loginFail: "Email atau kata sandi salah",
    notPaid: "Game ini hanya untuk anggota Paket Premium.", goRoom: "Tentang Paket Premium",
    profileTitle: "Pilih nama panggilan dan negara", nickname: "Nama panggilan (2-16 karakter)",
    nicknameNote: "Akan tampil di peringkat. Jangan gunakan nama asli atau alamat email.",
    country: "Negara", save: "Simpan", taken: "Nama panggilan itu sudah dipakai",
    invalidNick: "Masukkan 2-16 karakter", logout: "Keluar", saveFail: "Gagal menyimpan. Silakan coba lagi", banned: "Nama panggilan itu tidak dapat digunakan. Pilih yang lain", forgot: "Lupa kata sandi? / Pertama kali?", resetSent: "Email telah dikirim. Atur kata sandi lewat tautan di email.",
  },
  es: {
    loginTitle: "Iniciar sesión", email: "Correo electrónico", password: "Contraseña", login: "Iniciar sesión",
    loginFail: "Correo o contraseña incorrectos",
    notPaid: "Este juego es solo para miembros del Plan Premium.", goRoom: "Sobre el Plan Premium",
    profileTitle: "Elige tu apodo y tu país", nickname: "Apodo (2-16 caracteres)",
    nicknameNote: "Se mostrará en el ranking. No uses tu nombre real ni tu correo.",
    country: "País", save: "Guardar", taken: "Ese apodo ya está en uso",
    invalidNick: "Escribe de 2 a 16 caracteres", logout: "Cerrar sesión", saveFail: "No se pudo guardar. Inténtalo de nuevo", banned: "Ese apodo no se puede usar. Elige otro", forgot: "¿Olvidaste tu contraseña? / ¿Primera vez?", resetSent: "Te enviamos un correo. Configura tu contraseña desde el enlace.",
    },
};

// 選べる国（国コード）。必要なら、あとで足せる
const COUNTRY_CODES = [
  "JP", "US", "GB", "CA", "AU", "NZ", "CN", "TW", "HK", "KR", "SG", "MY", "TH", "VN", "ID", "PH", "IN",
  "FR", "DE", "IT", "ES", "PT", "NL", "BE", "CH", "AT", "SE", "NO", "DK", "FI", "IE", "PL", "CZ", "GR", "TR", "RU", "UA",
  "MX", "BR", "AR", "CL", "CO", "PE", "AE", "SA", "IL", "EG", "ZA", "NG", "KE",
];

// 国コードから、国旗の絵文字を作る（Windows の Chrome では、旗でなく「JP」のような文字で出ることがある）
const flagOf = (code: string) =>
  String.fromCodePoint(...code.split("").map((c) => 0x1f1a5 + c.charCodeAt(0)));

// 国名は、ブラウザの機能で、選んだ言語に訳して出す
const countryName = (code: string, l: string) => {
  try {
    return new Intl.DisplayNames([l], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
};
// 恋愛ランゲーム（試作）。ゲームの進行と点数の計算は、すべて、サーバー（/api/game/*）が行う。
// この画面は、表示と、選択の送信、音声の再生だけを担当する。

type Expr = "happy" | "neutral" | "sad" | "angry" | "surprised";
type Gesture = "idle" | "nod" | "tilt" | "look_away" | "lean_in" | "arms_crossed" | "wave";
type View = {
  partnerIndex: number; turn: number; maxTurns: number;
  partnerLine: string; partnerExpr: Expr; partnerAudio: string;
  choices: { id: number; text: string }[];
  stats: { spark: number; trust: number; wary: number };
  threshold: number; wariLimit: number; multiplier: number; total: number; cleared: number;
  rps: boolean; // true のとき、じゃんけんの画面を出す
  duel: boolean; // true のとき、早撃ちの画面を出す
  scene: { bg: string; rain: boolean }; // いまの場面の見た目
};
type Breakdown = { feeling: number; balance: number; speed: number; event: number; low: number; subtotal: number };
type StepResp = {
  bucket: "good" | "normal" | "bad";
  reaction: { text: string; expr: Expr };
  reactionAudio: string;
  outcome: "continue" | "cleared" | "rejected" | "friend";
  animation: "fall" | "smoke" | null;
  partnerType: string | null;
  breakdown: Breakdown | null;
  partnerPoints: number | null;
  playerGesture: Gesture;
  playerExpr: Expr;
  partnerGesture: Gesture;
  endLine: string | null;
  endAudio: string | null;
  final: { total: number; cleared: number } | null;
  token: string | null;
  view: View | null;
};
type RpsResp = {
  result: "win" | "lose" | "draw";
  cpuHand: number;
  winLine: string | null;
  winAudio: string | null;
  token: string;
  view: View;
};

export default function Game() {
  const [lang, setLang] = useState<UiLang>("ja");
  const [sound, setSound] = useState(true);
  const [stage, setStage] = useState<"login" | "profile" | "age" | "role" | "play" | "end">("login");
  const [role, setRole] = useState<"W" | "M">("W");
  const [token, setToken] = useState<string | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [resp, setResp] = useState<StepResp | null>(null); // 選択のあとの、相手の反応
  const [pending, setPending] = useState<{ token: string | null; view: View | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [anim, setAnim] = useState<"fall" | "smoke" | null>(null);

  // ログイン（有料会員だけが遊べる）
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [nickname, setNickname] = useState("");
  const [country, setCountry] = useState("JP");
  const [notPaid, setNotPaid] = useState(false);
  // じゃんけん
  const [rpsRes, setRpsRes] = useState<RpsResp | null>(null);
  const [myHand, setMyHand] = useState(0);
  const [near, setNear] = useState(false); // 勝ったとき、相手が近づく

  // 早撃ち（画面の中身は、DuelPanel が担当。ここでは、花びらと、相手の表情だけを持つ）
  const [petal, setPetal] = useState<{ ms: number; key: number } | null>(null);
  const [duelMood, setDuelMood] = useState<Expr | null>(null);
  const [hug, setHug] = useState(false); // 早撃ちで勝ち越したとき、相手が抱きつく

  // アバターの動き
  const [playerExpr, setPlayerExpr] = useState<Expr>("neutral");
  const [playerGesture, setPlayerGesture] = useState<Gesture>("idle");
  const [partnerGesture, setPartnerGesture] = useState<Gesture>("idle");
  const [playerKey, setPlayerKey] = useState(0);
  const [partnerKey, setPartnerKey] = useState(0);
  const [speaking, setSpeaking] = useState(false);

  const t = UI[lang];
  const r = UI_RPS[lang];
  const a = AUTH_TXT[lang] || AUTH_TXT.en;
  // 音声（public/game-audio/言語/ID.mp3）。順番に、続けて再生する。ファイルがなくても、エラーにはしない
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopAudio = () => {
    const a = audioRef.current;
    if (a) { a.onended = null; a.onerror = null; a.pause(); audioRef.current = null; }
    setSpeaking(false);
  };
  const play = (ids: (string | null | undefined)[], l: UiLang) => {
    stopAudio();
    if (!sound) return;
    const list = ids.filter((x): x is string => !!x);
    let i = 0;
    const go = () => {
      if (i >= list.length) { setSpeaking(false); return; }
      const a = new Audio(`/game-audio/${l}/${list[i]}.mp3`);
      audioRef.current = a;
      a.onended = () => { i++; go(); };
      a.onerror = () => { setSpeaking(false); };
      a.onplaying = () => setSpeaking(true);
      a.play().catch(() => { /* 再生が許可されないときは、何もしない */ });
    };
    go();
  };
  const toggleSound = () => {
    if (sound) stopAudio();
    setSound(!sound);
  };

  const resetMotion = () => {
    setPlayerExpr("neutral"); setPlayerGesture("idle"); setPartnerGesture("idle");
    setPlayerKey((k) => k + 1); setPartnerKey((k) => k + 1);
  };

  const resetDuel = () => { setPetal(null); setDuelMood(null); setHug(false); };

  const start = async (rl: "W" | "M") => {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/game/start", {
        method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ role: rl, lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "failed");
      setRole(rl); setToken(data.token); setView(data.view); setResp(null); setPending(null); setAnim(null);
      setRpsRes(null); setNear(false); resetDuel();
      resetMotion();
      setStage("play");
      play([data.view.partnerAudio], lang);
    } catch (e) { setError(t.startFail); }
    setBusy(false);
  };

  const choose = async (id: number) => {
    if (!token || busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/game/choose", {
        method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ token, choice: id, lang }),
      });
      const data: StepResp & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || "failed");
      setResp(data);
      setPending({ token: data.token, view: data.view });
      setPlayerExpr(data.playerExpr); setPlayerGesture(data.playerGesture); setPlayerKey((k) => k + 1);
      setPartnerGesture(data.partnerGesture); setPartnerKey((k) => k + 1);
      if (data.outcome === "rejected") setAnim(data.animation);
      play([data.reactionAudio, data.endAudio], lang);
    } catch (e) { setError(t.commFail); }
    setBusy(false);
  };

  const next = () => {
    if (!resp || !pending) return;
    if (resp.outcome === "rejected" || resp.outcome === "friend") { stopAudio(); setStage("end"); return; }
    setToken(pending.token); setView(pending.view); setResp(null); setPending(null);
    setRpsRes(null); setNear(false); resetDuel();
    resetMotion();
    // じゃんけん・早撃ちのときは、相手のセリフは、まだ流さない
    if (pending.view && !pending.view.rps && !pending.view.duel) play([pending.view.partnerAudio], lang);
    else stopAudio();
  };

  // じゃんけん：手を出す（勝ち負けは、サーバーが決める）
  const playHand = async (hand: number) => {
    if (!token || busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/game/rps", {
       method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ token, hand, lang }),
      });
      const data: RpsResp & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || "failed");
      setMyHand(hand);
      setRpsRes(data);
      if (data.result === "draw") {
        setToken(data.token); // あいこ：状態は、変わらない。もう一度、選べる
      } else {
        setPending({ token: data.token, view: data.view });
        if (data.result === "win") {
          setNear(true);
          setPartnerGesture("lean_in"); setPartnerKey((k) => k + 1);
          play([data.winAudio], lang);
        }
      }
    } catch (e) { setError(t.commFail); }
    setBusy(false);
  };

  // じゃんけんのあと、次の画面（早撃ち、または、次の相手）へ
  const nextFromRps = () => {
    if (!pending || !pending.view) return;
    setToken(pending.token); setView(pending.view); setPending(null);
    setRpsRes(null); setNear(false); resetDuel();
    resetMotion();
    if (pending.view.duel) stopAudio();
    else play([pending.view.partnerAudio], lang);
  };

  // 早撃ち（3回）が終わって、次の相手へ
  const nextFromDuel = (tk: string, v: unknown) => {
    const nv = v as View;
    setToken(tk); setView(nv);
    resetDuel();
    resetMotion();
    play([nv.partnerAudio], lang);
  };

    // ログインの記録（トークン）を、APIへ送る
  const authHeaders = async (): Promise<Record<string, string>> => {
    const { data } = await supabase.auth.getSession();
    const tk = data.session?.access_token || "";
    return tk ? { Authorization: `Bearer ${tk}` } : {};
  };

  // ログイン済みか、ニックネームを登録済みかを確かめて、次の画面を決める
  const checkProfile = async () => {
    const res = await fetch("/api/game/profile", { headers: await authHeaders() });
    if (res.status === 401) { setStage("login"); return; }
    if (res.status === 403) { setNotPaid(true); setStage("login"); return; }
    const data = await res.json().catch(() => ({}));
    if (data.profile) {
      setNickname(data.profile.nickname);
      setCountry(data.profile.country);
      setStage("age");
    } else {
      setStage("profile");
    }
  };

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) checkProfile();
    };
    init();
  }, []);

  const doLogin = async () => {
    setAuthError(""); setNotPaid(false); setBusy(true);
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (e) { setAuthError(a.loginFail); setBusy(false); return; }
    await checkProfile();
    setBusy(false);
  };

  const saveProfile = async () => {
    setAuthError(""); setBusy(true);
    const res = await fetch("/api/game/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify({ nickname, country }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) setStage("age");
    else if (data.error === "nickname_taken") setAuthError(a.taken);
    else if (data.error === "nickname_banned") setAuthError(a.banned); else if (data.error === "invalid_nickname") setAuthError(a.invalidNick);
    else setAuthError(a.saveFail);
    setBusy(false);
  };
  // パスワード設定のメールを送る（行き先は /set-password）
  const sendReset = async () => {
    setAuthError("");
    if (!email.trim()) return;
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/set-password` });
    setAuthError(a.resetSent);
    setBusy(false);
  };
    // /room で選んだ言語を引き継ぐ（保存名は adikioLang。room.tsx と同じ）
  useEffect(() => {
    try {
      const saved = localStorage.getItem("adikioLang");
      if (saved && (UI_LANGS as readonly string[]).includes(saved)) setLang(saved as UiLang);
    } catch (e) {}
  }, []);

  // 言語を変えたとき、保存する（/room に戻っても同じ言語になる）
  const changeLang = (l: UiLang) => {
    setLang(l);
    try { localStorage.setItem("adikioLang", l); } catch (e) {}
  };
  const doLogout = async () => {
    await supabase.auth.signOut();
    stopAudio();
    setNotPaid(false); setNickname(""); setPassword("");
    setStage("login");
  };
  const pct = (v: number) => Math.max(0, Math.min(100, v));

  // 言語ボタンと音声ボタン
  const langBar = (
    <div className="langbar">
      {UI_LANGS.map((l) => (
        <button key={l} className={`lang ${l === lang ? "on" : ""}`} onClick={() => changeLang(l)}>{LANG_NAME[l]}</button>
      ))}
      <button className="lang snd" onClick={toggleSound}>{sound ? t.soundOn : t.soundOff}</button>
       {stage !== "login" && <button className="lang" onClick={doLogout}>{a.logout}</button>} 
    </div>
  );

  const rpsDone = !!rpsRes && rpsRes.result !== "draw";

  // 相手の表情
  const partnerExprNow: Expr = resp
    ? resp.reaction.expr
    : view?.rps && rpsRes?.result === "win"
    ? "happy"
    : view?.duel && duelMood
    ? duelMood
    : (view?.partnerExpr ?? "neutral");

  return (
    <div className="page">
      <Head><title>{t.title} | ADIKIO Technologies</title></Head>

            {stage === "login" && (
        <div className="card center">
          {langBar}
          <h1>{a.loginTitle}</h1>
          {notPaid ? (
            <>
              <p>{a.notPaid}</p>
              <p className="small"><a href="/room">{a.goRoom}</a></p>
              <button className="btn alt" onClick={doLogout}>{a.logout}</button>
            </>
          ) : (
            <>
              <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={a.email} />
              <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={a.password} />
              {authError && <p className="err">{authError}</p>}
              <button className="btn" disabled={busy || !email || !password} onClick={doLogin}>{a.login}</button>          
              <button className="btn alt" disabled={busy || !email} onClick={sendReset}>{a.forgot}</button>
            </>
          )}
          <p className="small"><a href="/room">{t.backTop}</a></p>
        </div>
      )}

      {stage === "profile" && (
        <div className="card center">
          {langBar}
          <h1>{a.profileTitle}</h1>
          <input className="field" type="text" maxLength={16} value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder={a.nickname} />
          <p className="small">{a.nicknameNote}</p>
          <select className="field" value={country} onChange={(e) => setCountry(e.target.value)} aria-label={a.country}>
            {COUNTRY_CODES.map((c) => (
              <option key={c} value={c}>{flagOf(c)} {countryName(c, lang)}</option>
            ))}
          </select>
          {authError && <p className="err">{authError}</p>}
          <button className="btn" disabled={busy || nickname.trim().length < 2} onClick={saveProfile}>{a.save}</button>
          <button className="btn alt" onClick={doLogout}>{a.logout}</button>
        </div>
      )}
         {stage === "age" && (
        <div className="card center">
          {langBar}
          <h1>{t.title}</h1>
          <p>{t.ageIntro}</p>
          <p className="small">{t.ageNote}</p>
          <button className="btn" onClick={() => setStage("role")}>{t.ageButton}</button>
          <RankBoard lang={lang} />
          <p className="small"><a href="/room">{t.backTop}</a></p>
        </div>
      )}

      {stage === "role" && (
        <div className="card center">
          {langBar}
          <h1>{t.roleTitle}</h1>
          <button className="btn" disabled={busy} onClick={() => start("W")}>{t.roleW}</button>
          <button className="btn alt" disabled={busy} onClick={() => start("M")}>{t.roleM}</button>
          <p className="small">{t.roleNote}</p>
          {error && <p className="err">{error}</p>}
        </div>
      )}

      {stage === "play" && view && (
        <div className="card">
          <div className="hud">
            <span className="chip">{t.nth(view.partnerIndex)}</span>
            <span className="chip gold">{t.combo} ×{view.multiplier.toFixed(2)}</span>
            <span className="chip">{view.total.toLocaleString()} {t.points}</span>
            <button className="chip sndbtn" onClick={toggleSound}>{sound ? "🔊" : "🔇"}</button>
          </div>

          {!view.rps && !view.duel && (
            <>
              <div className="bars">
                <Bar label={t.spark} v={view.stats.spark} mark={view.threshold} color="#f07aa8" />
                <Bar label={t.trust} v={view.stats.trust} mark={view.threshold} color="#6eaaf0" />
                <Bar label={t.wary} v={pct((view.stats.wary / view.wariLimit) * 100)} shown={view.stats.wary} color="#f09650" danger={view.stats.wary / view.wariLimit > 0.7} />
              </div>
              <p className="small hint">{t.hint}</p>
            </>
          )}

          <div className="stagebox" style={{ background: view.scene?.bg }}>
            {(view.scene?.rain ?? true) && <div className="rain" />}
            {hug && (
              <div className="hearts">
                <span>💕</span><span>💖</span><span>💕</span>
              </div>
            )}
            {petal && (
              <div key={petal.key} className="petal" style={{ animationDuration: `${petal.ms}ms` }}>🌸</div>
            )}
            <GameStage
              role={role}
              playerExpr={playerExpr}
              partnerExpr={partnerExprNow}
              playerGesture={playerGesture}
              partnerGesture={partnerGesture}
              playerKey={playerKey}
              partnerKey={partnerKey}
              effect={anim ?? "none"}
              partnerSpeaking={speaking}
              partnerNear={near}
              partnerHug={hug}
            />
          </div>

          {view.rps ? (
            <div className="rps">
              <div className="bubble">
                <div className="who">{r.title}</div>
                <div className="line">
                  {rpsRes?.result === "win" && rpsRes.winLine ? rpsRes.winLine : rpsRes ? "" : r.pick}
                  {rpsRes && rpsRes.result !== "win" && (rpsRes.result === "draw" ? r.draw : r.lose)}
                </div>
              </div>
              <p className="small rule">{r.rule}</p>

              {rpsRes && (
                <p className="vs">
                  {r.you} {RPS_ICONS[myHand]}　vs　{RPS_ICONS[rpsRes.cpuHand]} {r.cpu}
                </p>
              )}

              {(!rpsRes || rpsRes.result === "draw") && (
                <div className="hands">
                  {[0, 1, 2].map((h) => (
                    <button key={h} className="hand" disabled={busy} onClick={() => playHand(h)}>
                      <span className="ico">{RPS_ICONS[h]}</span>
                      <span>{r.hands[h]}</span>
                    </button>
                  ))}
                </div>
              )}

              {rpsDone && rpsRes && (
                <div className="after">
                  <p className={`mood ${rpsRes.result === "win" ? "good" : "bad"}`}>{rpsRes.result === "win" ? r.win : r.lose}</p>
                  <p className="small">{rpsRes.result === "win" ? r.winNote : r.loseNote}</p>
                  <button className="btn" onClick={nextFromRps}>{r.next}</button>
                </div>
              )}
              {error && <p className="err">{error}</p>}
            </div>
          ) : view.duel ? (
            <DuelPanel
              key={view.partnerIndex}
              token={token ?? ""}
              lang={lang}
              sound={sound}
              onPetal={(ms) => setPetal(ms === null ? null : { ms, key: Date.now() })}
              onMood={setDuelMood}
              onHug={setHug}
              onNext={nextFromDuel}
            />
          ) : (
            <>
              <div className="bubble">
                <div className="who">{t.partnerWho(view.turn, view.maxTurns)}</div>
                <div className="line">{resp ? resp.reaction.text : view.partnerLine}</div>
                {resp && resp.outcome !== "continue" && resp.endLine && <div className="line end">{resp.endLine}</div>}
              </div>

              {!resp && (
                <div className="choices">
                  {view.choices.map((c) => (
                    <button key={c.id} className="choice" disabled={busy} onClick={() => choose(c.id)}>{c.text}</button>
                  ))}
                </div>
              )}

              {resp && (
                <div className="after">
                  <p className={`mood ${resp.bucket}`}>{resp.bucket === "good" ? t.moodGood : resp.bucket === "bad" ? t.moodBad : t.moodNormal}</p>
                  {resp.outcome === "cleared" && resp.breakdown && (
                    <div className="clear">
                      <h2>{t.clearTitle(resp.partnerType ?? "")}</h2>
                      <table><tbody>
                        <tr><td>{t.feeling}</td><td>{resp.breakdown.feeling}</td></tr>
                        <tr><td>{t.balance}</td><td>{resp.breakdown.balance}</td></tr>
                        <tr><td>{t.speed}</td><td>{resp.breakdown.speed}</td></tr>
                        <tr><td>{t.low}</td><td>{resp.breakdown.low}</td></tr>
                        <tr><td><b>{t.subtotal}</b></td><td><b>{resp.partnerPoints} {t.points}</b></td></tr>
                      </tbody></table>
                    </div>
                  )}
                  {(resp.outcome === "rejected" || resp.outcome === "friend") && <p className="partner-type">{t.partnerTypeWas(resp.partnerType ?? "")}</p>}
                  <button className="btn" onClick={next}>
                    {resp.outcome === "continue" ? t.next : resp.outcome === "cleared" ? t.nextPartner : t.seeResult}
                  </button>
                </div>
              )}
              {error && <p className="err">{error}</p>}
            </>
          )}
        </div>
      )}

      {stage === "end" && resp?.final && (
        <div className="card center">
          {langBar}
          <h1>{t.endTitle}</h1>
          <p className="big">{resp.outcome === "rejected" ? t.endRejected : t.endFriend}</p>
          <p>{t.clearedCount}　<b>{resp.final.cleared}</b></p>
          <p className="score">{resp.final.total.toLocaleString()} {t.points}</p>
          <button className="btn" onClick={() => setStage("role")}>{t.again}</button>
          <RankBoard lang={lang} />
        </div>
      )}

      <style jsx>{`
        .page { background: #14131f; color: #f2efe6; min-height: 100vh; padding: 20px 12px 60px;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Yu Gothic', 'Noto Sans JP', sans-serif; }
        .card { max-width: 480px; margin: 0 auto; }
        .center { text-align: center; padding-top: 20px; }
        .langbar { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-bottom: 20px; }
        .lang { padding: 6px 10px; border: 1px solid rgba(255,255,255,0.25); border-radius: 999px; background: transparent; color: #cfc9df; font-size: 13px; cursor: pointer; }
        .lang.on { background: #7c4dff; border-color: #7c4dff; color: #fff; font-weight: 700; }
        .lang.snd { border-style: dashed; }
        h1 { font-size: 24px; font-weight: 600; margin: 0 0 16px; }
        h2 { font-size: 18px; margin: 8px 0; }
        p { line-height: 1.7; color: #cfc9df; }
        .small { font-size: 12px; color: #a79fc0; }
        .big { font-size: 20px; color: #f2efe6; }
        .score { font-size: 40px; font-weight: 700; color: #ffd76a; margin: 8px 0 20px; }
        a { color: #cfc9df; }
        .btn { display: block; width: 100%; margin: 12px 0; padding: 14px; border: none; border-radius: 12px; font-size: 16px; font-weight: 700;
          background: #7c4dff; color: #fff; cursor: pointer; }
        .btn.alt { background: #3a6fd8; }
        .btn:disabled { opacity: 0.6; }
        .field { display: block; width: 100%; box-sizing: border-box; margin: 10px 0; padding: 12px; border: 1px solid rgba(255,255,255,0.25); border-radius: 10px; background: rgba(255,255,255,0.08); color: #f2efe6; font-size: 16px; }
        .field option { color: #231c40; background: #f1eefc; }
        .hud { display: flex; gap: 8px; justify-content: space-between; margin-bottom: 14px; }
        .chip { flex: 1; text-align: center; padding: 8px 6px; border-radius: 999px; background: rgba(255,255,255,0.09); font-weight: 700; font-size: 14px; }
        .chip.gold { background: rgba(201,162,39,0.22); color: #ffe08a; }
        .chip.sndbtn { flex: 0 0 44px; border: none; color: #f2efe6; cursor: pointer; }
        .bars { display: grid; gap: 22px; margin-top: 18px; }
        .hint { margin: 10px 0 0; }
        .stagebox { position: relative; margin: 14px 0 6px; border-radius: 16px; overflow: hidden;
          background: linear-gradient(#2a2058, #15102c 70%, #0d0a1c); }
        .rain { position: absolute; inset: 0; pointer-events: none; opacity: .5;
          background-image: repeating-linear-gradient(100deg, rgba(190,205,255,.35) 0 1px, transparent 1px 16px);
          background-size: 100% 200%; animation: rainfall .9s linear infinite; }
        @keyframes rainfall { from { background-position: 0 0; } to { background-position: -30px 100%; } }
        .hearts { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
        .hearts span { position: absolute; bottom: 30%; font-size: 28px; opacity: 0; animation: heartup 2.4s ease-out forwards; }
        .hearts span:nth-child(1) { left: 38%; animation-delay: 0s; }
        .hearts span:nth-child(2) { left: 45%; animation-delay: .35s; font-size: 34px; }
        .hearts span:nth-child(3) { left: 52%; animation-delay: .7s; }
        @keyframes heartup {
          0% { transform: translateY(0) scale(.6); opacity: 0; }
          20% { opacity: 1; }
          100% { transform: translateY(-120px) scale(1.1); opacity: 0; }
        }
        .petal { position: absolute; left: 50%; top: 4%; font-size: 34px; z-index: 2; pointer-events: none;
          transform: translateX(-50%); animation: petalfall 3s linear forwards; }
        @keyframes petalfall {
          from { top: 4%; transform: translateX(-50%) rotate(0deg); }
          to { top: 76%; transform: translateX(-50%) rotate(540deg); }
        }
        .bubble { margin-top: 10px; padding: 14px 16px; border-radius: 16px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.18); }
        .who { font-size: 12px; color: #f0abfc; margin-bottom: 4px; }
        .line { font-size: 18px; line-height: 1.6; color: #fff; min-height: 1.6em; }
        .line.end { margin-top: 8px; color: #ffd0d0; }
        .choices { display: grid; gap: 10px; margin-top: 14px; }
        .choice { padding: 14px; border: none; border-radius: 12px; background: #f1eefc; color: #231c40; font-size: 16px; font-weight: 700; text-align: left; cursor: pointer; }
        .choice:disabled { opacity: .6; }
        .after { margin-top: 12px; }
        .mood { font-weight: 700; font-size: 16px; margin: 6px 0; }
        .mood.good { color: #7ff0a6; } .mood.bad { color: #ff9a9a; } .mood.normal { color: #e8e0ff; }
        .clear { padding: 10px 14px; border-radius: 12px; background: rgba(201,162,39,0.14); border: 1px solid rgba(201,162,39,0.5); }
        table { width: 100%; border-collapse: collapse; font-size: 14px; }
        td { padding: 4px 0; color: #e8e0ff; } td:last-child { text-align: right; }
        .partner-type { font-size: 14px; }
        .err { color: #ff9a9a; font-size: 14px; }
        .rule { text-align: center; margin: 10px 0 0; }
        .vs { text-align: center; font-size: 20px; margin: 10px 0 0; color: #fff; }
        .hands { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 14px; }
        .hand { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 14px 4px; border: none; border-radius: 12px;
          background: #f1eefc; color: #231c40; font-size: 14px; font-weight: 700; cursor: pointer; }
        .hand .ico { font-size: 34px; line-height: 1.1; }
        .hand:disabled { opacity: .6; }
      `}</style>
      <style jsx global>{`body { margin: 0; }`}</style>
    </div>
  );
}

// ときめき・安心・警戒度のバー。mark があれば、目標の線を、表示する
function Bar(props: { label: string; v: number; mark?: number; color: string; shown?: number; danger?: boolean }) {
  const shown = props.shown ?? props.v;
  return (
    <div style={{ position: "relative" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
        <span>{props.label}</span>
        <span>{shown.toFixed(1)}</span>
      </div>
      <div style={{ position: "relative", height: 14, borderRadius: 7, background: "rgba(255,255,255,0.14)" }}>
        <div style={{ width: `${Math.max(2, Math.min(100, props.v))}%`, height: "100%", borderRadius: 7, background: props.danger ? "#ff5a5a" : props.color, transition: "width .5s" }} />
        {props.mark !== undefined && (
          <div style={{ position: "absolute", left: `${props.mark}%`, top: -4, width: 2, height: 22, background: "#ffe08a" }} />
        )}
      </div>
    </div>
  );
}

// ランク表の文字（5言語）
const RANK_TXT: Record<string, {
  title: string; week: string; all: string; weekNote: string; empty: string; loading: string; fail: string;
  pts: string; myRank: (n: number) => string;
}> = {
  ja: { title: "ランキング", week: "今週", all: "全期間", weekNote: "毎週月曜0時（日本時間）に切り替わります", empty: "まだ記録がありません", loading: "読み込み中…", fail: "ランキングを読み込めませんでした", pts: "点", myRank: (n) => `あなたの順位：${n}位` },
  en: { title: "Ranking", week: "This week", all: "All time", weekNote: "Resets every Monday 0:00 (Japan time)", empty: "No records yet", loading: "Loading…", fail: "Could not load the ranking", pts: "pts", myRank: (n) => `Your rank: #${n}` },
  zh: { title: "排行榜", week: "本周", all: "总榜", weekNote: "每周一0点（日本时间）重置", empty: "暂无记录", loading: "加载中…", fail: "无法加载排行榜", pts: "分", myRank: (n) => `你的排名：第${n}名` },
  id: { title: "Peringkat", week: "Minggu ini", all: "Sepanjang masa", weekNote: "Diatur ulang setiap Senin pukul 0:00 (waktu Jepang)", empty: "Belum ada catatan", loading: "Memuat…", fail: "Tidak dapat memuat peringkat", pts: "poin", myRank: (n) => `Peringkatmu: #${n}` },
  es: { title: "Ranking", week: "Esta semana", all: "Histórico", weekNote: "Se reinicia cada lunes a las 0:00 (hora de Japón)", empty: "Aún no hay registros", loading: "Cargando…", fail: "No se pudo cargar el ranking", pts: "pts", myRank: (n) => `Tu posición: n.º ${n}` },
};

type RankRow = { rank: number; nickname: string; country: string; score: number; cleared: number; me: boolean };
type RankSet = { top: RankRow[]; myRank: number | null };

// ランク表（今週と全期間の切り替え）。ログインの記録を付けて、サーバーから取る
function RankBoard(props: { lang: string }) {
  const rt = RANK_TXT[props.lang] || RANK_TXT.en;
  const [tab, setTab] = useState<"week" | "all">("week");
  const [data, setData] = useState<{ week: RankSet; all: RankSet } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const { data: s } = await supabase.auth.getSession();
        const tk = s.session?.access_token || "";
        const res = await fetch("/api/game/ranking", { headers: tk ? { Authorization: `Bearer ${tk}` } : {} });
        if (!res.ok) { setFailed(true); return; }
        setData(await res.json());
      } catch {
        setFailed(true);
      }
    };
    load();
  }, []);

  const tabStyle = (on: boolean) => ({
    flex: 1, padding: "8px 6px", border: "1px solid rgba(255,255,255,0.25)", borderRadius: 999,
    background: on ? "#7c4dff" : "transparent", color: on ? "#fff" : "#cfc9df", fontWeight: 700, fontSize: 14, cursor: "pointer",
  } as const);

  const set = data ? data[tab] : null;

  return (
    <div style={{ marginTop: 24, textAlign: "left" }}>
      <h2 style={{ textAlign: "center" }}>{rt.title}</h2>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <button style={tabStyle(tab === "week")} onClick={() => setTab("week")}>{rt.week}</button>
        <button style={tabStyle(tab === "all")} onClick={() => setTab("all")}>{rt.all}</button>
      </div>
      {tab === "week" && <p style={{ fontSize: 12, color: "#a79fc0", margin: "0 0 8px", textAlign: "center" }}>{rt.weekNote}</p>}
      {failed && <p style={{ color: "#ff9a9a", fontSize: 14, textAlign: "center" }}>{rt.fail}</p>}
      {!failed && !set && <p style={{ fontSize: 14, textAlign: "center" }}>{rt.loading}</p>}
      {set && set.top.length === 0 && <p style={{ fontSize: 14, textAlign: "center" }}>{rt.empty}</p>}
      {set && set.top.map((r) => (
        <div key={r.rank} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", marginBottom: 4, borderRadius: 10,
          background: r.me ? "rgba(124,77,255,0.35)" : "rgba(255,255,255,0.07)", color: "#fff", fontSize: 15 }}>
          <span style={{ width: 28, fontWeight: 700, color: r.rank <= 3 ? "#ffd76a" : "#fff" }}>{r.rank}</span>
          <span style={{ width: 30 }}>{r.country ? flagOf(r.country) : ""}</span>
          <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.nickname}</span>
          <span style={{ fontWeight: 700, color: "#ffd76a" }}>{r.score.toLocaleString()} {rt.pts}</span>
        </div>
      ))}
      {set && set.myRank !== null && !set.top.some((r) => r.me) && (
        <p style={{ textAlign: "center", fontWeight: 700, color: "#ffe08a" }}>{rt.myRank(set.myRank)}</p>
      )}
    </div>
  );
}