-- Event codes become opt-in: the host decides, per event, whether a
-- shareable/joinable code exists at all. `code` itself stays NOT NULL and
-- is still generated at creation time exactly as before (it's the app's
-- internal routing identifier for /event/:code and /guest/:code - leaving
-- this unchanged avoids touching the ~50 existing navigation call sites
-- and keeps every already-shared link working). `code_enabled` is the new,
-- purely presentational/UX gate: whether the host is ever shown the code
-- or guest limit, and whether /join's manual code entry can find the event.
--
-- Defaults to false for new events (matches "remove automatic code
-- generation" - hosts opt in from the new Invite Friends screen), but
-- existing events are backfilled to true so events that already shared
-- their code keep working exactly as before.
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS code_enabled boolean NOT NULL DEFAULT false;
UPDATE public.events SET code_enabled = true WHERE code IS NOT NULL;
