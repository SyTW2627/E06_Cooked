BEGIN;

-- Tiempo propuesto por el autor para cada paso.
-- NULL significa que el paso no necesita temporizador.
ALTER TABLE public.pasos_receta
    ADD COLUMN temporizador_segundos integer NULL,
    ADD CONSTRAINT ck_pasos_receta_temporizador
        CHECK (temporizador_segundos > 0);


-- Cada fila representa una ocasión en la que alguien cocina una receta.
CREATE TABLE public.preparaciones (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    usuario_id bigint NOT NULL
        REFERENCES public.usuarios(id) ON DELETE CASCADE,

    receta_id bigint NULL
        REFERENCES public.recetas(id) ON DELETE SET NULL,

    titulo varchar(200) NOT NULL,

    raciones_originales smallint NOT NULL,
    raciones smallint NOT NULL,

    estado varchar(20) NOT NULL DEFAULT 'en_curso',
    paso_actual smallint NOT NULL DEFAULT 1,

    creado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finalizado_en timestamptz NULL,
    abandonado_en timestamptz NULL,

    CONSTRAINT ck_preparaciones_titulo
        CHECK (length(trim(titulo)) > 0),

    CONSTRAINT ck_preparaciones_raciones_originales
        CHECK (raciones_originales > 0),

    CONSTRAINT ck_preparaciones_raciones
        CHECK (raciones BETWEEN 1 AND 100),

    CONSTRAINT ck_preparaciones_paso_actual
        CHECK (paso_actual > 0),

    CONSTRAINT ck_preparaciones_estado
        CHECK (estado IN (
            'en_curso', 'pausada', 'finalizada', 'abandonada'
        )),

    CONSTRAINT ck_preparaciones_cierre
        CHECK (
            (
                estado IN ('en_curso', 'pausada')
                AND finalizado_en IS NULL
                AND abandonado_en IS NULL
            )
            OR (
                estado = 'finalizada'
                AND finalizado_en IS NOT NULL
                AND abandonado_en IS NULL
            )
            OR (
                estado = 'abandonada'
                AND abandonado_en IS NOT NULL
                AND finalizado_en IS NULL
            )
        ),

    CONSTRAINT ck_preparaciones_fechas
        CHECK (
            (finalizado_en IS NULL OR finalizado_en >= creado_en)
            AND
            (abandonado_en IS NULL OR abandonado_en >= creado_en)
        )
);

-- Una preparación pendiente por usuario y receta.
-- No impide conservar todas las ocasiones anteriores en el historial.
CREATE UNIQUE INDEX uq_preparaciones_pendiente
    ON public.preparaciones (usuario_id, receta_id)
    WHERE receta_id IS NOT NULL
      AND estado IN ('en_curso', 'pausada');

CREATE INDEX idx_preparaciones_usuario_estado
    ON public.preparaciones (usuario_id, estado, actualizado_en DESC);

CREATE INDEX idx_preparaciones_receta
    ON public.preparaciones (receta_id);

CREATE TRIGGER trg_preparaciones_actualizado_en
    BEFORE UPDATE ON public.preparaciones
    FOR EACH ROW
    EXECUTE FUNCTION public.asignar_actualizado_en();


-- Copia de los ingredientes cuando comienza la preparación.
-- Conservamos la cantidad original para recalcular las raciones.
CREATE TABLE public.preparacion_ingredientes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    preparacion_id bigint NOT NULL
        REFERENCES public.preparaciones(id) ON DELETE CASCADE,

    nombre text NOT NULL,
    cantidad_original numeric(10, 2) NULL,
    unidad varchar(20) NULL,

    CONSTRAINT ck_preparacion_ingredientes_nombre
        CHECK (length(trim(nombre)) > 0),

    CONSTRAINT ck_preparacion_ingredientes_cantidad
        CHECK (cantidad_original > 0),

    CONSTRAINT ck_preparacion_ingredientes_cantidad_unidad
        CHECK ((cantidad_original IS NULL) = (unidad IS NULL))
);

CREATE INDEX idx_preparacion_ingredientes_preparacion
    ON public.preparacion_ingredientes (preparacion_id);


-- Copia de las instrucciones y del tiempo de cada paso.
CREATE TABLE public.preparacion_pasos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    preparacion_id bigint NOT NULL
        REFERENCES public.preparaciones(id) ON DELETE CASCADE,

    numero smallint NOT NULL,
    instruccion text NOT NULL,
    temporizador_segundos integer NULL,
    completado_en timestamptz NULL,

    CONSTRAINT uq_preparacion_pasos_numero
        UNIQUE (preparacion_id, numero),

    CONSTRAINT ck_preparacion_pasos_numero
        CHECK (numero > 0),

    CONSTRAINT ck_preparacion_pasos_instruccion
        CHECK (length(trim(instruccion)) > 0),

    CONSTRAINT ck_preparacion_pasos_temporizador
        CHECK (temporizador_segundos > 0)
);

-- El paso actual debe pertenecer a esa misma preparación.
-- Se comprueba al confirmar la transacción, permitiendo crear
-- primero la preparación y después sus pasos.
ALTER TABLE public.preparaciones
    ADD CONSTRAINT fk_preparaciones_paso_actual
    FOREIGN KEY (id, paso_actual)
    REFERENCES public.preparacion_pasos (preparacion_id, numero)
    DEFERRABLE INITIALLY DEFERRED;


-- Estado del temporizador de cada paso.
-- Un paso puede tener como máximo un temporizador.
CREATE TABLE public.preparacion_temporizadores (
    paso_id bigint PRIMARY KEY
        REFERENCES public.preparacion_pasos(id) ON DELETE CASCADE,

    duracion_segundos integer NOT NULL,
    restantes_segundos integer NOT NULL,
    estado varchar(20) NOT NULL DEFAULT 'listo',
    termina_en timestamptz NULL,
    actualizado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_preparacion_temporizadores_duracion
        CHECK (duracion_segundos > 0),

    CONSTRAINT ck_preparacion_temporizadores_restantes
        CHECK (
            restantes_segundos >= 0
            AND restantes_segundos <= duracion_segundos
        ),

    CONSTRAINT ck_preparacion_temporizadores_estado
        CHECK (estado IN (
            'listo', 'en_marcha', 'pausado', 'finalizado'
        )),

    CONSTRAINT ck_preparacion_temporizadores_fecha
        CHECK (
            (estado = 'en_marcha' AND termina_en IS NOT NULL)
            OR
            (estado <> 'en_marcha' AND termina_en IS NULL)
        ),

    CONSTRAINT ck_preparacion_temporizadores_progreso
        CHECK (
            (estado = 'listo' AND restantes_segundos = duracion_segundos)
            OR
            (estado IN ('en_marcha', 'pausado') AND restantes_segundos > 0)
            OR
            (estado = 'finalizado' AND restantes_segundos = 0)
        )
);

CREATE TRIGGER trg_preparacion_temporizadores_actualizado_en
    BEFORE UPDATE ON public.preparacion_temporizadores
    FOR EACH ROW
    EXECUTE FUNCTION public.asignar_actualizado_en();

COMMIT;