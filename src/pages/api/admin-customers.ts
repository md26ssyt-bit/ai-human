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

  if (req.method === 'POST') {
    const b = req.body || {};
    const email = String(b.email || '').trim();
    const password = String(b.password || '');
    if (!email || !password) return res.status(400).json({ error: 'email and password required' });

    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createErr || !created?.user) {
      return res.status(400).json({ error: createErr?.message || 'createUser failed' });
    }

    const { error: insErr } = await supabase.from('customers').insert({
      email,
      company_name: b.company_name,
      prompt: b.prompt,
      vrm_url: b.vrm_url,
      notify_email: b.notify_email,
      greeting: b.greeting,
      voice_name: b.voice_name,
      sheet_id: b.sheet_id,
      created_at: new Date().toISOString(),
    });
    if (insErr) {
      await supabase.auth.admin.deleteUser(created.user.id);
      return res.status(500).json({ error: insErr.message });
    }
    return res.status(200).json({ success: true });
  }

  if (req.method === 'PUT') {
    const b = req.body || {};
    if (!b.id) return res.status(400).json({ error: 'id required' });
    const { error } = await supabase
      .from('customers')
      .update({
        company_name: b.company_name,
        prompt: b.prompt,
        vrm_url: b.vrm_url,
        notify_email: b.notify_email,
        greeting: b.greeting,
        voice_name: b.voice_name,
        sheet_id: b.sheet_id,
      })
      .eq('id', b.id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ success: true });
  }

    if (req.method === 'PATCH') {
    const b = req.body || {};
    const id = b.id;
    const statusEmail = String(b.status_email || '').trim();
    const statusPassword = String(b.status_password || '');
    if (!id || !statusEmail || !statusPassword) {
      return res.status(400).json({ error: 'id, status_email, status_password required' });
    }
    if (statusPassword.length < 8) {
      return res.status(400).json({ error: 'password too short' });
    }

    const { data: dup } = await supabase
      .from('customers')
      .select('id')
      .or(`email.eq.${statusEmail},status_email.eq.${statusEmail}`)
      .limit(1);
    if (dup && dup.length > 0) {
      return res.status(400).json({ error: 'email already used' });
    }

    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email: statusEmail,
      password: statusPassword,
      email_confirm: true,
    });
    if (createErr || !created?.user) {
      return res.status(400).json({ error: createErr?.message || 'createUser failed' });
    }

    const { error: updErr } = await supabase
      .from('customers')
      .update({ status_email: statusEmail })
      .eq('id', id);
    if (updErr) {
      await supabase.auth.admin.deleteUser(created.user.id);
      return res.status(500).json({ error: updErr.message });
    }
    return res.status(200).json({ success: true });
  }

  if (req.method === 'DELETE') {
    const { id } = req.body || {};
    if (!id) return res.status(400).json({ error: 'id required' });
    const { error } = await supabase.from('customers').delete().eq('id', id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ success: true });
  }

  return res.status(405).send('Method Not Allowed');
}