import type { NextApiRequest } from 'next';
import { supabaseAdmin } from './supabaseAdmin';

// 有料会員とみなす Stripe の状態（購入 API と同じ3つ）
const PAID_STATUSES = ['active', 'trialing', 'past_due'];

export type GamePlayer = { email: string };

// ログインのトークンから本当のメールを取り出し、有料会員なら返す。
// 失敗・未ログイン・有料でない場合は、理由つきで返す。
export async function getPaidPlayer(
  req: NextApiRequest
): Promise<{ ok: true; player: GamePlayer } | { ok: false; code: 'unauthorized' | 'not_paid' }> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return { ok: false, code: 'unauthorized' };

  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user?.email) return { ok: false, code: 'unauthorized' };

  // メールは小文字にそろえて照合する（決済側の保存と同じ基準）
  const email = String(data.user.email).trim().toLowerCase();

  const { data: sub } = await admin
    .from('fortune_subscriptions')
    .select('status')
    .eq('email', email)
    .maybeSingle();

  if (!sub || !PAID_STATUSES.includes(String(sub.status))) {
    return { ok: false, code: 'not_paid' };
  }
  return { ok: true, player: { email } };
}