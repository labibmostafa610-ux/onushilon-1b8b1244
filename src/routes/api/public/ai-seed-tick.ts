import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/ai-seed-tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Server-to-server only: the shared token never leaves the backend.
        const token = request.headers.get("x-seed-token");
        const expected = process.env.PERSONAL_SUPABASE_SERVICE_ROLE_KEY;
        if (!expected || !token || token !== expected) {
          return new Response("Unauthorized", { status: 401 });
        }

        let body: { runId?: string; origin?: string };
        try {
          body = (await request.json()) as { runId?: string; origin?: string };
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        if (!body.runId) return new Response("Missing runId", { status: 400 });

        const origin = new URL(request.url).origin;
        const { runSeedingTick } = await import("@/lib/aiSeeding.server");
        try {
          await runSeedingTick(body.runId, body.origin ?? origin);
        } catch (err) {
          console.error("[seed] tick crashed", err);
        }
        return new Response(JSON.stringify({ ok: true }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
