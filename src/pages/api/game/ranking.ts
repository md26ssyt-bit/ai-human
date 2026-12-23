import type { NextApiRequest, NextApiResponse } from 'next';
import { getPaidPlayer } from '@/lib/gameAuth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

const TOP_N = 20;

// 今週の始まり：毎週月曜 0時（日本時間）。UTC の時刻にして返す
function weekStartIso(): string {
  const JST = 9 * 60 * 60 * 1000;
  const nowJ = new Date(Date.now() + JST);
  const sinceMonday = (nowJ.getUTCDay() + 6) % 7;
  const startJ = Date.UTC(nowJ.getUTCFullYear(), nowJ.getUTCMonth(), nowJ.getUTCDate() - sinceMonday);
  return new Date(startJ - JST).toISOString();
}

type Row = { email: string; score: number | string; cleared: number; achieved_at: string };

async function board(email: string, since: string | null) {
  const admin = supabaseAdmin();
  const { data: rows, error } = await admin.rpc('game_ranking', { p_since: since, p_limit: TOP_N });
  if (error) throw error;
  const list = (rows || []) as Row[];

  // ニックネームと国を結びつける（メールは、外へ出さない）
  const emails = list.map((r) => r.email);
  const profiles: Record<string, { nickname: string; country: string }> = {};
  if (emails.length > 0) {
    const { data: ps } = await admin.from('game_profiles').select('email, nickname, country').in('email', emails);
    (ps || []).forEach((p: { email: string; nickname: string; country: string }) => {
      profiles[p.email] = { nickname: p.nickname, country: p.country };
    });
  }

  const top = list.map((r, i) => ({
    rank: i + 1,
    nickname: profiles[r.email]?.nickname || '-',
    country: profiles[r.email]?.country || '',
    score: Math.round(Number(r.score)),
    cleared: r.cleared,
    me: r.email === email,
  }));

  const { data: mine } = await admin.rpc('game_my_rank', { p_email: email, p_since: since });
  const myRank = mine === null || mine === undefined ? null : Number(mine);
  return { top, myRank };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const auth = await getPaidPlayer(req);
    if (!auth.ok) {
      return res.status(auth.code === 'unauthorized' ? 401 : 403).json({ error: auth.code });
    }
    const email = auth.player.email;
    const [week, all] = await Promise.all([board(email, weekStartIso()), board(email, null)]);
    return res.status(200).json({ week, all });
  } catch (e) {
    console.error('game/ranking エラー:', e);
    return res.status(500).json({ error: 'failed' });
  }
}