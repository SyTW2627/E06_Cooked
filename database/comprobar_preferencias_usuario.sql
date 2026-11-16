BEGIN;

DO $$
DECLARE
    v_usuario BIGINT;
    v_categoria INTEGER;
    v_ingrediente BIGINT;
BEGIN
    SELECT id INTO v_usuario
    FROM public.usuarios
    ORDER BY id
    LIMIT 1;

    SELECT id INTO v_categoria
    FROM public.categorias
    ORDER BY id
    LIMIT 1;

    SELECT id INTO v_ingrediente
    FROM public.ingredientes
    ORDER BY id
    LIMIT 1;

    IF v_usuario IS NULL
       OR v_categoria IS NULL
       OR v_ingrediente IS NULL THEN
        RAISE EXCEPTION
            'Se necesita al menos un usuario, categoría e ingrediente.';
    END IF;

    -- Preparar una configuración temporal limpia.
    -- El ROLLBACK recuperará cualquier configuración anterior.
    DELETE FROM public.preferencias_usuario
    WHERE usuario_id = v_usuario;

    INSERT INTO public.preferencias_usuario (usuario_id)
    VALUES (v_usuario);

    INSERT INTO public.preferencias_usuario_categorias
        (usuario_id, categoria_id)
    VALUES (v_usuario, v_categoria);

    INSERT INTO public.preferencias_usuario_ingredientes_excluidos
        (usuario_id, ingrediente_id)
    VALUES (v_usuario, v_ingrediente);

    RAISE NOTICE 'OK: configuración, categoría y exclusión válidas.';

    BEGIN
        INSERT INTO public.preferencias_usuario (usuario_id)
        VALUES (v_usuario);

        RAISE EXCEPTION 'FALLO: configuración duplicada aceptada.';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: configuración duplicada rechazada.';
    END;

    BEGIN
        INSERT INTO public.preferencias_usuario_categorias
            (usuario_id, categoria_id)
        VALUES (v_usuario, v_categoria);

        RAISE EXCEPTION 'FALLO: categoría duplicada aceptada.';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: categoría duplicada rechazada.';
    END;

    BEGIN
        INSERT INTO public.preferencias_usuario_ingredientes_excluidos
            (usuario_id, ingrediente_id)
        VALUES (v_usuario, v_ingrediente);

        RAISE EXCEPTION 'FALLO: exclusión duplicada aceptada.';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'OK: exclusión duplicada rechazada.';
    END;

    -- Buscar identificadores realmente inexistentes.
    SELECT candidato INTO v_categoria
    FROM generate_series(-1000, -1) AS candidatos(candidato)
    WHERE NOT EXISTS (
        SELECT 1 FROM public.categorias
        WHERE id = candidato
    )
    LIMIT 1;

    SELECT candidato INTO v_ingrediente
    FROM generate_series(-1000, -1) AS candidatos(candidato)
    WHERE NOT EXISTS (
        SELECT 1 FROM public.ingredientes
        WHERE id = candidato
    )
    LIMIT 1;

    IF v_categoria IS NULL OR v_ingrediente IS NULL THEN
        RAISE EXCEPTION 'No se encontraron IDs libres para la prueba.';
    END IF;

    BEGIN
        INSERT INTO public.preferencias_usuario_categorias
            (usuario_id, categoria_id)
        VALUES (v_usuario, v_categoria);

        RAISE EXCEPTION 'FALLO: categoría inexistente aceptada.';
    EXCEPTION WHEN foreign_key_violation THEN
        RAISE NOTICE 'OK: categoría inexistente rechazada.';
    END;

    BEGIN
        INSERT INTO public.preferencias_usuario_ingredientes_excluidos
            (usuario_id, ingrediente_id)
        VALUES (v_usuario, v_ingrediente);

        RAISE EXCEPTION 'FALLO: ingrediente inexistente aceptado.';
    EXCEPTION WHEN foreign_key_violation THEN
        RAISE NOTICE 'OK: ingrediente inexistente rechazado.';
    END;

    DELETE FROM public.preferencias_usuario
    WHERE usuario_id = v_usuario;

    IF EXISTS (
        SELECT 1
        FROM public.preferencias_usuario_categorias
        WHERE usuario_id = v_usuario
    ) OR EXISTS (
        SELECT 1
        FROM public.preferencias_usuario_ingredientes_excluidos
        WHERE usuario_id = v_usuario
    ) THEN
        RAISE EXCEPTION 'FALLO: relaciones sin eliminar en cascada.';
    END IF;

    RAISE NOTICE 'OK: relaciones eliminadas en cascada.';
END;
$$;

ROLLBACK;