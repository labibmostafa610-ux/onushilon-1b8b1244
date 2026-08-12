import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/public/tmp-seed-test')({
  server: {
    handlers: {
      GET: async () => {
        const { callGeminiJSON } = await import('@/lib/gemini.server')
        const raw = await callGeminiJSON({
          system: 'You output only raw JSON arrays.',
          prompt:
            'Produce EXACTLY 3 engineering-admission-standard physics MCQs in Bengali. Return ONLY a raw JSON array: [{"question": string, "options": [string,string,string,string], "correctAnswer": string, "explanation": string}]',
          maxOutputTokens: 4096,
          temperature: 0.35,
        })
        return new Response(
          JSON.stringify({ len: raw.length, head: raw.slice(0, 400), tail: raw.slice(-400) }),
          { headers: { 'Content-Type': 'application/json' } },
        )
      },
    },
  },
})
