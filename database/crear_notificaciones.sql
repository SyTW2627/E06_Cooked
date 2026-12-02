CREATE TABLE IF NOT EXISTS public.notificaciones_vistas (
    usuario_id BIGINT NOT NULL,
    vistas_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_notificaciones_vistas
        PRIMARY KEY (usuario_id),

    CONSTRAINT fk_notificaciones_vistas_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES public.usuarios (id)
        ON DELETE CASCADE
);
