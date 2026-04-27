import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/personal";

/**
 * Gate that requires:
 *  1. an authenticated user (else -> "/")
 *  2. a completed profile in the `profiles` table (else -> "/setup-profile")
 *
 * Shows a spinner while either auth or the profile check is in flight.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [profileChecked, setProfileChecked] = useState(false);
  const [profileComplete, setProfileComplete] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/", replace: true });
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, institution, standard, study_group, phone_number")
        .eq("id", user.id)
        .maybeSingle();

      if (cancelled) return;

      // If the profiles table is missing the expected columns (schema not yet
      // migrated), surface a clear console message and treat the profile as
      // incomplete so the user lands on /setup-profile rather than seeing a
      // blank protected page.
      if (error) {
        console.error("[RequireAuth] profile lookup failed:", error.message);
      }

      const complete =
        !error &&
        !!data &&
        !!data.full_name &&
        !!data.institution &&
        !!data.standard &&
        !!data.study_group &&
        !!data.phone_number;

      setProfileComplete(complete);
      setProfileChecked(true);

      if (!complete) {
        navigate({ to: "/setup-profile", replace: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, loading, navigate]);

  if (loading || !user || !profileChecked || !profileComplete) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand border-t-transparent" />
      </div>
    );
  }

  return <>{children}</>;
}
