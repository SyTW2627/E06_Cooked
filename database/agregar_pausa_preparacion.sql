BEGIN;

ALTER TABLE public.preparacion_temporizadores
    ADD COLUMN pausado_por_preparacion boolean NOT NULL DEFAULT false;

ALTER TABLE public.preparacion_temporizadores
    ADD CONSTRAINT ck_temporizador_pausa_preparacion
    CHECK (
        NOT pausado_por_preparacion
        OR estado = 'pausado'
    );

COMMENT ON COLUMN
    public.preparacion_temporizadores.pausado_por_preparacion
IS
    'Indica que la cuenta se detuvo al pausar la preparación y debe reanudarse al continuarla.';

COMMIT;