# Repair bulk generation and enlarge bottom navigation

## Implementation
- Replace the fragile recursive background dispatch with a request-safe, one-item bulk step that the admin console drives sequentially and resumes from persisted status.
- Make queue updates atomic enough to prevent background and browser workers from processing the same item, validate generated counts, and surface actionable failure details.
- Keep a lightweight single-chapter diagnostic and run a real bulk generation test through the authenticated admin flow, confirming cache rows are saved.
- Enlarge all four bottom-nav touch targets, icons, and labels, and distribute them evenly across the full bar width.

## Technical details
- Keep Gemini calls server-side and admin-gated; secrets never reach the browser.
- Persist every item result and status update before starting the next item.
- Verify via targeted checks plus the live admin UI and database cache counts.
