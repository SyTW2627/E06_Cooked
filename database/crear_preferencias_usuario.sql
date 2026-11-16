BEGIN;

-- Una fila por usuario que haya configurado sus preferencias.
CREATE TABLE public.preferencias_usuario (
    usuario_id BIGINT PRIMARY KEY,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_preferencias_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES public.usuarios(id)
        ON DELETE CASCADE
);

-- Categorías indicadas voluntariamente: aumentan la afinidad,
-- pero no excluyen recetas de otras categorías.
CREATE TABLE public.preferencias_usuario_categorias (
    usuario_id BIGINT NOT NULL,
    categoria_id INTEGER NOT NULL,

    PRIMARY KEY (usuario_id, categoria_id),

    CONSTRAINT fk_preferencias_categoria_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES public.preferencias_usuario(usuario_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_preferencias_categoria
        FOREIGN KEY (categoria_id)
        REFERENCES public.categorias(id)
        ON DELETE CASCADE
);

-- Exclusiones explícitas: se aplican antes de ordenar recetas.
CREATE TABLE public.preferencias_usuario_ingredientes_excluidos (
    usuario_id BIGINT NOT NULL,
    ingrediente_id BIGINT NOT NULL,

    PRIMARY KEY (usuario_id, ingrediente_id),

    CONSTRAINT fk_preferencias_exclusion_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES public.preferencias_usuario(usuario_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_preferencias_exclusion_ingrediente
        FOREIGN KEY (ingrediente_id)
        REFERENCES public.ingredientes(id)
        ON DELETE RESTRICT
);

COMMIT;