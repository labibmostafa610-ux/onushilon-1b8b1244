// Lovable Cloud client — used ONLY for fetching MCQ data (mcq_questions, chapters)
// and accessing public mcq-images storage. Reads as the anonymous role; the
// Lovable Cloud RLS policies allow public read on approved MCQs and chapters.
//
// All authentication and user-specific data (profiles, exam_results, routines,
// user_progress, user_roles) lives on the personal Supabase project — use the
// default `supabase` client from `./client` for that.
import { createClient } from '@supabase/supabase-js';

const LOVABLE_CLOUD_URL = 'https://fhduonumnoghmvpqggzh.supabase.co';
const LOVABLE_CLOUD_PUBLISHABLE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoZHVvbnVtbm9naG12cHFnZ3poIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3OTA1NjYsImV4cCI6MjA5MjM2NjU2Nn0.4MANAdpIWJ4K54Vd5eY_-piED-UxuXEMVhxdtERJ9Aw';

function createLovableCloudClient() {
  return createClient(LOVABLE_CLOUD_URL, LOVABLE_CLOUD_PUBLISHABLE_KEY, {
    auth: {
      // No session persistence — this client is read-only for public MCQ data.
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

let _supabaseLovable: ReturnType<typeof createLovableCloudClient> | undefined;

export const supabaseLovable = new Proxy({} as ReturnType<typeof createLovableCloudClient>, {
  get(_, prop, receiver) {
    if (!_supabaseLovable) _supabaseLovable = createLovableCloudClient();
    return Reflect.get(_supabaseLovable, prop, receiver);
  },
});
