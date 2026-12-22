import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).send('Method Not Allowed');

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user?.email) return res.status(401).json({ error: 'Unauthorized' });

  const loginEmail = String(data.user.email).trim();

  const { data: statusRows } = await supabase
    .from('customers')
    .select('id')
    .eq('status_email', loginEmail)
    .limit(1);
  if (statusRows && statusRows.length > 0) return res.status(200).json({ role: 'status' });

  const { data: kioskRows } = await supabase
    .from('customers')
    .select('id')
    .eq('email', loginEmail)
    .limit(1);
  if (kioskRows && kioskRows.length > 0) return res.status(200).json({ role: 'kiosk' });

  // 管理者（ADMIN_EMAILS）は、会社の行が無くても通す
  const admins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (admins.includes(loginEmail.toLowerCase())) return res.status(200).json({ role: 'admin' });

  return res.status(200).json({ role: 'none' });
}