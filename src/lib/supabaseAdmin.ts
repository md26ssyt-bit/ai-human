import { createClient } from '@supabase/supabase-js';

// サーバー側専用（API の中だけで使う）。ブラウザ側のコードからは読み込まないこと。
export function supabaseAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
}