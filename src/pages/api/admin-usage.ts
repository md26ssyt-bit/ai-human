import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function checkAdmin(req: NextApiRequest): Promise<number> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return 401;

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user?.email) return 401;

  const email = data.user.email.trim().toLowerCase();
  const admins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return admins.includes(email) ? 200 : 403;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const status = await checkAdmin(req);
  if (status !== 200) {
    return res.status(status).json({ error: status === 401 ? 'Unauthorized' : 'Forbidden' });
  }
  if (req.method !== 'GET') return res.status(405).send('Method Not Allowed');

  const customerId = String(req.query.customer_id || '');
  const ym = String(req.query.ym || '');
  if (!customerId || !/^\d{4}-\d{2}$/.test(ym)) {
    return res.status(400).json({ error: 'customer_id and ym(YYYY-MM) required' });
  }

  const { data, error } = await supabase
    .from('usage_counts')
    .select('cnt')
    .eq('customer_id', customerId)
    .eq('ym', ym)
    .maybeSingle();
  if (error) return res.status(500).json({ error: 'failed' });

  return res.status(200).json({ cnt: data?.cnt || 0 });
}