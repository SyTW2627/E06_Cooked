BEGIN;

-- Foto opcional del paso publicado por el autor.
ALTER TABLE public.pasos_receta
    ADD COLUMN imagen_datos bytea NULL;

-- Copia de la foto al iniciar una preparación.
-- Se conserva aunque cambie o se elimine la receta original.
ALTER TABLE public.preparacion_pasos
    ADD COLUMN imagen_datos bytea NULL;

COMMENT ON COLUMN public.pasos_receta.imagen_datos IS
    'Imagen opcional del paso, procesada y almacenada en formato WebP.';

COMMENT ON COLUMN public.preparacion_pasos.imagen_datos IS
    'Copia de la imagen del paso al iniciar la preparación, en formato WebP.';

COMMIT;