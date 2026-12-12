import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function getAdminEmail(req: NextApiRequest): Promise<{ status: number; email?: string }> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return { status: 401 };

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user?.email) return { status: 401 };

  const email = data.user.email.trim().toLowerCase();
  const admins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (!admins.includes(email)) return { status: 403 };
  return { status: 200, email };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const auth = await getAdminEmail(req);
  if (auth.status !== 200) {
    return res.status(auth.status).json({ error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' });
  }

  if (req.method === 'POST') {
    const { customer_id, name, email, phone } = req.body;
    const { error } = await supabase.from('staff').insert({
      customer_id,
      name,
      email,
      phone,
      created_at: new Date().toISOString(),
    });
    if (error) return res.status(500).json({ error });
    return res.status(200).json({ success: true });
  }

  if (req.method === 'GET') {
    const { customer_id } = req.query;
    const { data, error } = await supabase
      .from('staff')
      .select('*')
      .eq('customer_id', customer_id);
    if (error) return res.status(500).json({ error });
    return res.status(200).json({ data });
  }

  if (req.method === 'DELETE') {
    const { id } = req.body;
    const { error } = await supabase.from('staff').delete().eq('id', id);
    if (error) return res.status(500).json({ error });
    return res.status(200).json({ success: true });
  }

  return res.status(405).send('Method Not Allowed');
}