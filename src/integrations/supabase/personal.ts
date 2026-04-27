// Personal Supabase client — PRIMARY auth + user data store.
// Stores: profiles, exam_results, user_roles, routines, user_progress.
// Authentication (login/signup/Google OAuth) ALSO lives here.
//
// All other code in this app should import `supabase` from THIS file
// (not from `./client`, which is reserved for the auto-generated
// Lovable Cloud client used only for MCQ/chapters reads).
import { createClient } from '@supabase/supabase-js';

const PERSONAL_SUPABASE_URL = 'https://mnsehcbusmbhpxvpwoqd.supabase.co';
const PERSONAL_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1uc2VoY2J1c21iaHB4dnB3b3FkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3MDc5MTIsImV4cCI6MjA5MjI4MzkxMn0.CNLd2Wqiqx6HrJAd4hovvIj-IyLiuw56sts84FiNueg';

function createPersonalSupabaseClient() {
  return createClient(PERSONAL_SUPABASE_URL, PERSONAL_SUPABASE_ANON_KEY, {
    auth: {
      storage: typeof window !== 'undefined' ? localStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
      // Use a unique storage key so it does not collide with the default
      // (Lovable Cloud) client that may also be initialised in some bundles.
      storageKey: 'sb-personal-auth-token',
    },
  });
}

let _supabase: ReturnType<typeof createPersonalSupabaseClient> | undefined;

export const supabase = new Proxy({} as ReturnType<typeof createPersonalSupabaseClient>, {
  get(_, prop, receiver) {
    if (!_supabase) _supabase = createPersonalSupabaseClient();
    return Reflect.get(_supabase, prop, receiver);
  },
});
