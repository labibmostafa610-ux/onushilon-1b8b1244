import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/public/tmp-seed-test')({
  server: {
    handlers: {
      GET: async () => {
        const { runSingleTestItem } = await import('@/lib/aiSeeding.server')
        try {
          const result = await runSingleTestItem(undefined, 3)
          return new Response(JSON.stringify({ ok: true, result }), {
            headers: { 'Content-Type': 'application/json' },
          })
        } catch (err) {
          return new Response(
            JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
            { status: 500, headers: { 'Content-Type': 'application/json' } },
          )
        }
      },
    },
  },
})
