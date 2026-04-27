// Custom auth middleware that validates JWTs against the **personal** Supabase
// project (not Lovable Cloud). Use this for server functions that need to
// authenticate the current admin user — `requireSupabaseAuth` from
// `./auth-middleware` validates tokens against Lovable Cloud and will reject
// personal-Supabase tokens with 401.
//
// The middleware exposes:
//   - `personalSupabase`: a Supabase client bound to the user's token (used to
//     read user_roles via RLS, e.g. to check admin status).
//   - `userId`: the authenticated user's id from the JWT claims.
//   - `claims`: the full JWT claims.
import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";

const PERSONAL_SUPABASE_URL = "https://mnsehcbusmbhpxvpwoqd.supabase.co";
const PERSONAL_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1uc2VoY2J1c21iaHB4dnB3b3FkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3MDc5MTIsImV4cCI6MjA5MjI4MzkxMn0.CNLd2Wqiqx6HrJAd4hovvIj-IyLiuw56sts84FiNueg";

export const requirePersonalSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const request = getRequest();
    if (!request?.headers) {
      throw new Response("Unauthorized: No request headers available", { status: 401 });
    }

    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new Response("Unauthorized: Missing Bearer token", { status: 401 });
    }
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) {
      throw new Response("Unauthorized: No token provided", { status: 401 });
    }

    const personalSupabase = createClient(
      PERSONAL_SUPABASE_URL,
      PERSONAL_SUPABASE_ANON_KEY,
      {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: {
          storage: undefined,
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    // Verify token against the personal Supabase project.
    const { data, error } = await personalSupabase.auth.getClaims(token);
    if (error || !data?.claims?.sub) {
      throw new Response("Unauthorized: Invalid token", { status: 401 });
    }

    return next({
      context: {
        personalSupabase,
        userId: data.claims.sub,
        claims: data.claims,
      },
    });
  },
);
