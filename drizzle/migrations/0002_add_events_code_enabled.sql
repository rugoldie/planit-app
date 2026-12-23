ALTER TABLE public.events ADD COLUMN IF NOT EXISTS code_enabled boolean NOT NULL DEFAULT false;
UPDATE public.events SET code_enabled = true WHERE code IS NOT NULL;