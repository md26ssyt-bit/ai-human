import type { NextApiRequest, NextApiResponse } from 'next';
import { getPaidPlayer } from '@/lib/gameAuth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { checkNickname } from '@/lib/nicknameFilter';

// 国コードは、大文字2文字（JP、US など）
const COUNTRY_RE = /^[A-Z]{2}$/;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const auth = await getPaidPlayer(req);
    if (!auth.ok) {
      return res.status(auth.code === 'unauthorized' ? 401 : 403).json({ error: auth.code });
    }
    const email = auth.player.email;
    const admin = supabaseAdmin();

    // 取得：自分のニックネームと国（なければ null）
    if (req.method === 'GET') {
      const { data, error } = await admin
        .from('game_profiles')
        .select('nickname, country')
        .eq('email', email)
        .maybeSingle();
      if (error) return res.status(500).json({ error: 'failed' });
      return res.status(200).json({ profile: data || null });
    }

    // 登録・変更
    if (req.method === 'POST') {
      const nickname = String((req.body || {}).nickname || '').trim();
      const country = String((req.body || {}).country || '').trim().toUpperCase();
      if (nickname.length < 2 || nickname.length > 16) {
        return res.status(400).json({ error: 'invalid_nickname' });
      }
      if (!COUNTRY_RE.test(country)) {
        if (checkNickname(nickname)) {
        return res.status(400).json({ error: 'nickname_banned' });
      }
        return res.status(400).json({ error: 'invalid_country' });
      }
      const { error } = await admin.from('game_profiles').upsert(
        { email, nickname, country, updated_at: new Date().toISOString() },
        { onConflict: 'email' }
      );
      if (error) {
        // 重複したニックネーム（一意制限）は 23505
        if (error.code === '23505') return res.status(409).json({ error: 'nickname_taken' });
        return res.status(500).json({ error: 'failed' });
      }
      return res.status(200).json({ success: true });
    }

    return res.status(405).end();
  } catch (e) {
    console.error('game/profile エラー:', e);
    return res.status(500).json({ error: 'failed' });
  }
}