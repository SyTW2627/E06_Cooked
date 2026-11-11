BEGIN;

CREATE TABLE public.recetas_guardadas (
    usuario_id BIGINT NOT NULL,
    receta_id BIGINT NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'pendiente',
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_recetas_guardadas
        PRIMARY KEY (usuario_id, receta_id),

    CONSTRAINT fk_recetas_guardadas_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES public.usuarios (id)
        ON DELETE CASCADE,

    CONSTRAINT fk_recetas_guardadas_receta
        FOREIGN KEY (receta_id)
        REFERENCES public.recetas (id)
        ON DELETE CASCADE,

    CONSTRAINT ck_recetas_guardadas_estado
        CHECK (
            estado IN (
                'pendiente',
                'en_preparacion',
                'finalizada'
            )
        )
);

CREATE INDEX idx_recetas_guardadas_usuario_estado
    ON public.recetas_guardadas (usuario_id, estado);

COMMIT;