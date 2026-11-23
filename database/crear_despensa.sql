BEGIN;

CREATE TABLE public.despensa (
    usuario_id BIGINT NOT NULL,
    ingrediente_id BIGINT NOT NULL,
    cantidad NUMERIC(10,2) NULL,
    unidad VARCHAR(20) NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_despensa
        PRIMARY KEY (usuario_id, ingrediente_id),

    CONSTRAINT fk_despensa_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES public.usuarios (id)
        ON DELETE CASCADE,

    CONSTRAINT fk_despensa_ingrediente
        FOREIGN KEY (ingrediente_id)
        REFERENCES public.ingredientes (id)
        ON DELETE RESTRICT,

    CONSTRAINT ck_despensa_cantidad
        CHECK (cantidad > 0),

    CONSTRAINT ck_despensa_cantidad_unidad
        CHECK ((cantidad IS NULL) = (unidad IS NULL))
);

CREATE INDEX idx_despensa_ingrediente
    ON public.despensa (ingrediente_id);

CREATE TRIGGER trg_despensa_actualizado_en
    BEFORE UPDATE ON public.despensa
    FOR EACH ROW
    EXECUTE FUNCTION public.asignar_actualizado_en();

COMMIT;
