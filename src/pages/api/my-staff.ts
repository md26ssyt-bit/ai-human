import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const STATUSES = ['in', 'away', 'meeting'];
const MAX_STAFF = 20;
const EMAIL_RE = /^[^\s@,:]+@[^\s@,:]+\.[^\s@,:]+$/;

async function getCustomerId(req: NextApiRequest): Promise<string | null> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user?.email) return null;

   const loginEmail = String(data.user.email).trim();
  const { data: rows } = await supabase
    .from('customers')
    .select('id')
    .or(`email.eq.${loginEmail},status_email.eq.${loginEmail}`)
    .limit(2);
  if (!rows || rows.length !== 1) return null;
  return rows[0].id || null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const customerId = await getCustomerId(req);
  if (!customerId) return res.status(401).json({ error: 'Unauthorized' });

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('staff')
      .select('id, name, email, status, status_note')
      .eq('customer_id', customerId)
      .order('name');
    if (error) return res.status(500).json({ error: 'failed' });
    return res.status(200).json({ data });
  }

  if (req.method === 'POST') {
    const name = String((req.body || {}).name || '').trim().slice(0, 50);
    const email = String((req.body || {}).email || '').trim().slice(0, 200);
    if (!name || /[,:]/.test(name)) {
      return res.status(400).json({ error: 'invalid name' });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'invalid email' });
    }
    const { count } = await supabase
      .from('staff')
      .select('id', { count: 'exact', head: true })
      .eq('customer_id', customerId);
    if ((count || 0) >= MAX_STAFF) {
      return res.status(400).json({ error: 'limit reached' });
    }
    const { error } = await supabase.from('staff').insert({
      customer_id: customerId,
      name,
      email,
      status: 'in',
      created_at: new Date().toISOString(),
    });
    if (error) return res.status(500).json({ error: 'failed' });
    return res.status(200).json({ success: true });
  }

  if (req.method === 'PUT') {
    const { id, status, status_note } = req.body || {};
    if (!id || !STATUSES.includes(status)) {
      return res.status(400).json({ error: 'invalid request' });
    }
    const note = String(status_note || '').slice(0, 100);
    const { data, error } = await supabase
      .from('staff')
      .update({ status, status_note: note, status_updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('customer_id', customerId)
      .select('id');
    if (error) return res.status(500).json({ error: 'failed' });
    if (!data || data.length === 0) return res.status(404).json({ error: 'not found' });
    return res.status(200).json({ success: true });
  }

  if (req.method === 'DELETE') {
    const { id } = req.body || {};
    if (!id) return res.status(400).json({ error: 'invalid request' });
    const { data, error } = await supabase
      .from('staff')
      .delete()
      .eq('id', id)
      .eq('customer_id', customerId)
      .select('id');
    if (error) return res.status(500).json({ error: 'failed' });
    if (!data || data.length === 0) return res.status(404).json({ error: 'not found' });
    return res.status(200).json({ success: true });
  }

  return res.status(405).send('Method Not Allowed');
}