BEGIN;

ALTER TABLE public.usuarios
    ADD COLUMN IF NOT EXISTS avatar_datos BYTEA;

ALTER TABLE public.recetas
    ADD COLUMN IF NOT EXISTS imagen_datos BYTEA;

COMMIT;