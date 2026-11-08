BEGIN;

-- Solicitudes de amistad y amistades aceptadas.
CREATE TABLE public.amistades (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    solicitante_id BIGINT NOT NULL
        REFERENCES public.usuarios(id) ON DELETE CASCADE,

    destinatario_id BIGINT NOT NULL
        REFERENCES public.usuarios(id) ON DELETE CASCADE,

    estado VARCHAR(10) NOT NULL DEFAULT 'pendiente',
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    aceptado_en TIMESTAMPTZ,

    CONSTRAINT ck_amistades_usuarios_distintos
        CHECK (solicitante_id <> destinatario_id),

    CONSTRAINT ck_amistades_estado
        CHECK (estado IN ('pendiente', 'aceptada')),

    CONSTRAINT ck_amistades_fecha_aceptacion
        CHECK (
            (estado = 'pendiente' AND aceptado_en IS NULL)
            OR
            (estado = 'aceptada' AND aceptado_en IS NOT NULL)
        )
);

-- Una única relación entre dos usuarios, en cualquier dirección.
CREATE UNIQUE INDEX uq_amistades_pareja
ON public.amistades (
    (LEAST(solicitante_id, destinatario_id)),
    (GREATEST(solicitante_id, destinatario_id))
);

CREATE INDEX ix_amistades_solicitante
ON public.amistades (solicitante_id, estado);

CREATE INDEX ix_amistades_destinatario
ON public.amistades (destinatario_id, estado);


-- Recetas enviadas de un usuario a otro.
CREATE TABLE public.recetas_compartidas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    emisor_id BIGINT NOT NULL
        REFERENCES public.usuarios(id) ON DELETE CASCADE,

    receptor_id BIGINT NOT NULL
        REFERENCES public.usuarios(id) ON DELETE CASCADE,

    receta_id BIGINT NOT NULL
        REFERENCES public.recetas(id) ON DELETE CASCADE,

    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    leido_en TIMESTAMPTZ,

    CONSTRAINT ck_recetas_compartidas_usuarios_distintos
        CHECK (emisor_id <> receptor_id)
);

CREATE INDEX ix_recetas_compartidas_receptor
ON public.recetas_compartidas (
    receptor_id, creado_en DESC, id DESC
);

COMMIT;