BEGIN;

ALTER TABLE public.pasos_receta
    DROP CONSTRAINT uq_pasos_receta_numero;

ALTER TABLE public.pasos_receta
    ADD CONSTRAINT uq_pasos_receta_numero
    UNIQUE (receta_id, numero)
    DEFERRABLE INITIALLY IMMEDIATE;

COMMIT;