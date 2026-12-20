import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const WINDOW_MS = 3 * 60 * 1000;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  const { data: u, error: uErr } = await supabase.auth.getUser(token);
  if (uErr || !u?.user?.email) return res.status(401).json({ error: 'Unauthorized' });

  const { data: cust } = await supabase
    .from('customers')
    .select('id, billing_exempt')
    .eq('email', u.user.email)
    .limit(2);
  if (!cust || cust.length !== 1) return res.status(200).json({ counted: false });
  const c = cust[0];
  if (c.billing_exempt) return res.status(200).json({ counted: false });

  const { data: log } = await supabase
    .from('greeting_log')
    .select('last_at')
    .eq('customer_id', c.id)
    .maybeSingle();
  if (log?.last_at && Date.now() - new Date(log.last_at).getTime() < WINDOW_MS) {
    return res.status(200).json({ counted: false });
  }

  await supabase
    .from('greeting_log')
    .upsert({ customer_id: c.id, last_at: new Date().toISOString() });
  await supabase.rpc('increment_usage', { p_customer_id: c.id });
  return res.status(200).json({ counted: true });
}