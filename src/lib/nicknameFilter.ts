// ニックネームの確認。問題があれば理由の文字、なければ null を返す。
// 完全なリストは作れないので、公開後に気づいた語を、下のリストへ足していく。

// 大文字小文字・全角半角をそろえ、カタカナをひらがなにする
function normalize(s: string): string {
  let t = s.normalize('NFKC').toLowerCase();
  t = t.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  return t;
}

// 数字や記号での置き換え（4→a など）を戻す
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };
function deleet(s: string): string {
  return s.replace(/[013457@$!]/g, (c) => LEET[c]);
}

// 空白と区切りの記号を取る（「f u c k」「f.u.c.k」対策）
function compact(s: string): string {
  return s.replace(/[\s\-_.・,、。*+~'"`^|\\\/()\[\]{}<>:;=?#%&]/g, '');
}

// 文字の中に含まれていたら弾く語（誤判定が少ない、長めの語）
const BANNED_SUBSTR = [
  // 英語
  'fuck', 'nigger', 'faggot', 'rapist', 'hitler', 'porn',
  // 日本語（ひらがなで書く。カタカナは自動でひらがなにそろう）
  'ちんこ', 'ちんぽ', 'まんこ', 'れいぷ', 'せっくす', '強姦', '死ね', '殺す', 'ころす', '人殺し', '自殺',
  // 運営を装う語
  'admin', 'adikio', 'moderator', 'official', '運営', '管理者', '管理人', '公式', '事務局',
];

// 単語として単独で出たときだけ弾く語（短くて、ほかの名前の一部になりやすい語）
const BANNED_TOKEN = [
  'ass', 'sex', 'cum', 'dick', 'cock', 'pussy', 'slut', 'whore', 'cunt', 'rape', 'nazi', 'kkk', 'shit', 'bitch', 'fag',
];

export type NicknameProblem = 'personal' | 'banned' | null;

export function checkNickname(nickname: string): NicknameProblem {
  const base = nickname.normalize('NFKC').toLowerCase();

  // メールアドレス・URL・電話番号のような形（個人情報の防止）
  if (base.includes('@') || /https?:|www\.|\.(com|net|org|jp|co)\b/.test(base) || /\d{7,}/.test(base)) {
    return 'personal';
  }

  const norm = normalize(nickname);
  const variants = [norm, deleet(norm)];

  for (const v of variants) {
    const c = compact(v);
    if (BANNED_SUBSTR.some((w) => c.includes(w))) return 'banned';
    const tokens = v.split(/[^a-z]+/).filter(Boolean);
    if (tokens.some((tk) => BANNED_TOKEN.includes(tk))) return 'banned';
  }
  return null;
}