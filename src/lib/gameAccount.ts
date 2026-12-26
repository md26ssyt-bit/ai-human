import { createClient } from '@supabase/supabase-js';
import { supabaseAdmin } from './supabaseAdmin';

// 決済が済んだメールに、ゲーム用のアカウントを作り、パスワード設定のメールを送る。
// 受付用・状態用のメールと同じ場合や、すでにアカウントがある場合は、何もしない。
export async function ensureGameAccount(rawEmail: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !email.includes('@')) return;
  const admin = supabaseAdmin();

  // 受付用・状態用のメールには、ゲーム用のアカウントを作らない（受付の安全のため）
  const { data: k1 } = await admin.from('customers').select('id').ilike('email', email).limit(1);
  const { data: k2 } = await admin.from('customers').select('id').ilike('status_email', email).limit(1);
  if ((k1 && k1.length > 0) || (k2 && k2.length > 0)) {
    console.log('ensureGameAccount: 受付用のメールのため、作成しません');
    return;
  }

  // アカウントを作る（確認済み）。すでにあれば、エラーになるので、ここで終わる
  const { error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) {
    console.log('ensureGameAccount: 作成しません（すでにある、または失敗）', error.message);
    return;
  }

  // パスワード設定のメールを送る
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.adikio.com';
  const { error: mailErr } = await anon.auth.resetPasswordForEmail(email, { redirectTo: `${base}/set-password` });
  if (mailErr) console.error('ensureGameAccount: メール送信エラー', mailErr.message);
}