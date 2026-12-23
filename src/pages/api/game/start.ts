import type { NextApiRequest, NextApiResponse } from 'next';
import { newRun, viewOf } from '@/lib/game/engine';
import { isLang } from '@/lib/game/text';
import { createRun } from '@/lib/game/store';
import { getPaidPlayer } from '@/lib/gameAuth';
// ゲームを始める。女性役（W）か男性役（M）と、言語を選ぶ。
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
    const auth = await getPaidPlayer(req);
  if (!auth.ok) {
    return res.status(auth.code === 'unauthorized' ? 401 : 403).json({ error: auth.code });
  }
  try {
    const role = req.body?.role;
    if (role !== 'W' && role !== 'M') return res.status(400).json({ error: 'role が不正です' });
    const lang = isLang(req.body?.lang) ? req.body.lang : 'ja';
    const state = newRun(role, Math.random);
    const token = await createRun(state);
    return res.status(200).json({ token, view: viewOf(state, lang) });
  } catch (e) {
    console.error('game/start エラー:', e);
    return res.status(500).json({ error: 'ゲームを始められませんでした' });
  }
}
 