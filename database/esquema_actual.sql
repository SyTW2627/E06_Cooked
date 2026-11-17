-- public.categorias definition

-- Drop table

-- DROP TABLE public.categorias;

CREATE TABLE public.categorias (
	id int4 GENERATED ALWAYS AS IDENTITY( INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START 1 CACHE 1 NO CYCLE) NOT NULL,
	nombre varchar(100) NOT NULL,
	creado_en timestamptz DEFAULT now() NOT NULL,
	actualizado_en timestamptz DEFAULT now() NOT NULL,
	CONSTRAINT categorias_pkey PRIMARY KEY (id)
);
CREATE UNIQUE INDEX uq_categorias_nombre ON public.categorias USING btree (lower((nombre)::text));

-- Table Triggers

create trigger trg_categorias_actualizado_en before
update
    on
    public.categorias for each row execute function asignar_actualizado_en();


-- public.ingredientes definition

-- Drop table

-- DROP TABLE public.ingredientes;

CREATE TABLE public.ingredientes (
	id int8 GENERATED ALWAYS AS IDENTITY( INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START 1 CACHE 1 NO CYCLE) NOT NULL,
	nombre varchar(150) NOT NULL,
	creado_en timestamptz DEFAULT now() NOT NULL,
	actualizado_en timestamptz DEFAULT now() NOT NULL,
	kcal_100g numeric(7, 2) NULL,
	proteinas_100g numeric(7, 2) NULL,
	hidratos_100g numeric(7, 2) NULL,
	azucares_100g numeric(7, 2) NULL,
	grasas_100g numeric(7, 2) NULL,
	gramos_por_unidad numeric(7, 2) NULL,
	CONSTRAINT ingredientes_azucares_100g_check CHECK ((azucares_100g >= (0)::numeric)),
	CONSTRAINT ingredientes_gramos_por_unidad_check CHECK ((gramos_por_unidad > (0)::numeric)),
	CONSTRAINT ingredientes_grasas_100g_check CHECK ((grasas_100g >= (0)::numeric)),
	CONSTRAINT ingredientes_hidratos_100g_check CHECK ((hidratos_100g >= (0)::numeric)),
	CONSTRAINT ingredientes_kcal_100g_check CHECK ((kcal_100g >= (0)::numeric)),
	CONSTRAINT ingredientes_pkey PRIMARY KEY (id),
	CONSTRAINT ingredientes_proteinas_100g_check CHECK ((proteinas_100g >= (0)::numeric))
);
CREATE INDEX idx_ingredientes_nombre_trgm ON public.ingredientes USING gin (nombre gin_trgm_ops);
CREATE UNIQUE INDEX uq_ingredientes_nombre ON public.ingredientes USING btree (lower((nombre)::text));

-- Table Triggers

create trigger trg_ingredientes_actualizado_en before
update
    on
    public.ingredientes for each row execute function asignar_actualizado_en();


-- public.usuarios definition

-- Drop table

-- DROP TABLE public.usuarios;

CREATE TABLE public.usuarios (
	id int8 GENERATED ALWAYS AS IDENTITY( INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START 1 CACHE 1 NO CYCLE) NOT NULL,
	correo varchar(255) NOT NULL,
	contrasena_hash varchar(255) NULL,
	nombre_usuario varchar(50) NOT NULL,
	nombre_visible varchar(100) NOT NULL,
	avatar_url text NULL,
	creado_en timestamptz DEFAULT now() NOT NULL,
	actualizado_en timestamptz DEFAULT now() NOT NULL,
	version_sesion int4 DEFAULT 0 NOT NULL,
	avatar_datos bytea NULL,
	google_id varchar(255) NULL,
	CONSTRAINT ck_usuarios_correo CHECK ((POSITION(('@'::text) IN (correo)) > 1)),
	CONSTRAINT usuarios_pkey PRIMARY KEY (id)
);
CREATE UNIQUE INDEX uq_usuarios_correo ON public.usuarios USING btree (lower((correo)::text));
CREATE UNIQUE INDEX uq_usuarios_google_id ON public.usuarios USING btree (google_id);
CREATE UNIQUE INDEX uq_usuarios_nombre_usuario ON public.usuarios USING btree (lower((nombre_usuario)::text));

-- Table Triggers

create trigger trg_usuarios_actualizado_en before
update
    on
    public.usuarios for each row execute function asignar_actualizado_en();


-- public.amistades definition

-- Drop table

-- DROP TABLE public.amistades;

CREATE TABLE public.amistades (
	id int8 GENERATED ALWAYS AS IDENTITY( INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START 1 CACHE 1 NO CYCLE) NOT NULL,
	solicitante_id int8 NOT NULL,
	destinatario_id int8 NOT NULL,
	estado varchar(10) DEFAULT 'pendiente'::character varying NOT NULL,
	creado_en timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
	aceptado_en timestamptz NULL,
	CONSTRAINT amistades_pkey PRIMARY KEY (id),
	CONSTRAINT ck_amistades_estado CHECK (((estado)::text = ANY ((ARRAY['pendiente'::character varying, 'aceptada'::character varying])::text[]))),
	CONSTRAINT ck_amistades_fecha_aceptacion CHECK (((((estado)::text = 'pendiente'::text) AND (aceptado_en IS NULL)) OR (((estado)::text = 'aceptada'::text) AND (aceptado_en IS NOT NULL)))),
	CONSTRAINT ck_amistades_usuarios_distintos CHECK ((solicitante_id <> destinatario_id)),
	CONSTRAINT amistades_destinatario_id_fkey FOREIGN KEY (destinatario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE,
	CONSTRAINT amistades_solicitante_id_fkey FOREIGN KEY (solicitante_id) REFERENCES public.usuarios(id) ON DELETE CASCADE
);
CREATE INDEX ix_amistades_destinatario ON public.amistades USING btree (destinatario_id, estado);
CREATE INDEX ix_amistades_solicitante ON public.amistades USING btree (solicitante_id, estado);
CREATE UNIQUE INDEX uq_amistades_pareja ON public.amistades USING btree (LEAST(solicitante_id, destinatario_id), GREATEST(solicitante_id, destinatario_id));


-- public.preferencias_usuario definition

-- Drop table

-- DROP TABLE public.preferencias_usuario;

CREATE TABLE public.preferencias_usuario (
	usuario_id int8 NOT NULL,
	creado_en timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
	actualizado_en timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT preferencias_usuario_pkey PRIMARY KEY (usuario_id),
	CONSTRAINT fk_preferencias_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE
);


-- public.preferencias_usuario_categorias definition

-- Drop table

-- DROP TABLE public.preferencias_usuario_categorias;

CREATE TABLE public.preferencias_usuario_categorias (
	usuario_id int8 NOT NULL,
	categoria_id int4 NOT NULL,
	CONSTRAINT preferencias_usuario_categorias_pkey PRIMARY KEY (usuario_id, categoria_id),
	CONSTRAINT fk_preferencias_categoria FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON DELETE CASCADE,
	CONSTRAINT fk_preferencias_categoria_usuario FOREIGN KEY (usuario_id) REFERENCES public.preferencias_usuario(usuario_id) ON DELETE CASCADE
);


-- public.preferencias_usuario_ingredientes_excluidos definition

-- Drop table

-- DROP TABLE public.preferencias_usuario_ingredientes_excluidos;

CREATE TABLE public.preferencias_usuario_ingredientes_excluidos (
	usuario_id int8 NOT NULL,
	ingrediente_id int8 NOT NULL,
	CONSTRAINT preferencias_usuario_ingredientes_excluidos_pkey PRIMARY KEY (usuario_id, ingrediente_id),
	CONSTRAINT fk_preferencias_exclusion_ingrediente FOREIGN KEY (ingrediente_id) REFERENCES public.ingredientes(id) ON DELETE RESTRICT,
	CONSTRAINT fk_preferencias_exclusion_usuario FOREIGN KEY (usuario_id) REFERENCES public.preferencias_usuario(usuario_id) ON DELETE CASCADE
);


-- public.recetas definition

-- Drop table

-- DROP TABLE public.recetas;

CREATE TABLE public.recetas (
	id int8 GENERATED ALWAYS AS IDENTITY( INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START 1 CACHE 1 NO CYCLE) NOT NULL,
	autor_id int8 NULL,
	titulo varchar(200) NOT NULL,
	descripcion text NULL,
	imagen_url text NULL,
	raciones int2 DEFAULT 2 NOT NULL,
	tiempo_preparacion_min int2 NOT NULL,
	dificultad public."dificultad_receta" DEFAULT 'facil'::dificultad_receta NOT NULL,
	valoracion_media numeric(3, 2) DEFAULT 0 NOT NULL,
	num_resenas int4 DEFAULT 0 NOT NULL,
	creado_en timestamptz DEFAULT now() NOT NULL,
	actualizado_en timestamptz DEFAULT now() NOT NULL,
	imagen_datos bytea NULL,
	CONSTRAINT recetas_num_resenas_check CHECK ((num_resenas >= 0)),
	CONSTRAINT recetas_pkey PRIMARY KEY (id),
	CONSTRAINT recetas_raciones_check CHECK ((raciones > 0)),
	CONSTRAINT recetas_tiempo_preparacion_min_check CHECK ((tiempo_preparacion_min >= 0)),
	CONSTRAINT recetas_valoracion_media_check CHECK (((valoracion_media >= (0)::numeric) AND (valoracion_media <= (5)::numeric))),
	CONSTRAINT recetas_autor_id_fkey FOREIGN KEY (autor_id) REFERENCES public.usuarios(id) ON DELETE SET NULL
);
CREATE INDEX idx_recetas_autor ON public.recetas USING btree (autor_id);
CREATE INDEX idx_recetas_tiempo ON public.recetas USING btree (tiempo_preparacion_min);
CREATE INDEX idx_recetas_titulo_trgm ON public.recetas USING gin (titulo gin_trgm_ops);
CREATE INDEX idx_recetas_valoracion ON public.recetas USING btree (valoracion_media DESC, num_resenas DESC);

-- Table Triggers

create trigger trg_recetas_actualizado_en before
update
    on
    public.recetas for each row
    when (((not (old.valoracion_media is distinct
from
    new.valoracion_media))
    and (not (old.num_resenas is distinct
from
    new.num_resenas)))) execute function asignar_actualizado_en();


-- public.recetas_compartidas definition

-- Drop table

-- DROP TABLE public.recetas_compartidas;

CREATE TABLE public.recetas_compartidas (
	id int8 GENERATED ALWAYS AS IDENTITY( INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START 1 CACHE 1 NO CYCLE) NOT NULL,
	emisor_id int8 NOT NULL,
	receptor_id int8 NOT NULL,
	receta_id int8 NOT NULL,
	creado_en timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
	leido_en timestamptz NULL,
	CONSTRAINT ck_recetas_compartidas_usuarios_distintos CHECK ((emisor_id <> receptor_id)),
	CONSTRAINT recetas_compartidas_pkey PRIMARY KEY (id),
	CONSTRAINT recetas_compartidas_emisor_id_fkey FOREIGN KEY (emisor_id) REFERENCES public.usuarios(id) ON DELETE CASCADE,
	CONSTRAINT recetas_compartidas_receptor_id_fkey FOREIGN KEY (receptor_id) REFERENCES public.usuarios(id) ON DELETE CASCADE,
	CONSTRAINT recetas_compartidas_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE
);
CREATE INDEX ix_recetas_compartidas_receptor ON public.recetas_compartidas USING btree (receptor_id, creado_en DESC, id DESC);


-- public.recetas_guardadas definition

-- Drop table

-- DROP TABLE public.recetas_guardadas;

CREATE TABLE public.recetas_guardadas (
	usuario_id int8 NOT NULL,
	receta_id int8 NOT NULL,
	estado varchar(20) DEFAULT 'pendiente'::character varying NOT NULL,
	creado_en timestamptz DEFAULT now() NOT NULL,
	actualizado_en timestamptz DEFAULT now() NOT NULL,
	CONSTRAINT ck_recetas_guardadas_estado CHECK (((estado)::text = ANY ((ARRAY['pendiente'::character varying, 'en_preparacion'::character varying, 'finalizada'::character varying])::text[]))),
	CONSTRAINT pk_recetas_guardadas PRIMARY KEY (usuario_id, receta_id),
	CONSTRAINT fk_recetas_guardadas_receta FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE,
	CONSTRAINT fk_recetas_guardadas_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE
);
CREATE INDEX idx_recetas_guardadas_usuario_estado ON public.recetas_guardadas USING btree (usuario_id, estado);


-- public.recetas_nutricion definition

-- Drop table

-- DROP TABLE public.recetas_nutricion;

CREATE TABLE public.recetas_nutricion (
	receta_id int8 NOT NULL,
	kcal_racion numeric(7, 1) NULL,
	proteinas_racion numeric(7, 1) NULL,
	hidratos_racion numeric(7, 1) NULL,
	azucares_racion numeric(7, 1) NULL,
	grasas_racion numeric(7, 1) NULL,
	CONSTRAINT recetas_nutricion_azucares_racion_check CHECK ((azucares_racion >= (0)::numeric)),
	CONSTRAINT recetas_nutricion_grasas_racion_check CHECK ((grasas_racion >= (0)::numeric)),
	CONSTRAINT recetas_nutricion_hidratos_racion_check CHECK ((hidratos_racion >= (0)::numeric)),
	CONSTRAINT recetas_nutricion_kcal_racion_check CHECK ((kcal_racion >= (0)::numeric)),
	CONSTRAINT recetas_nutricion_pkey PRIMARY KEY (receta_id),
	CONSTRAINT recetas_nutricion_proteinas_racion_check CHECK ((proteinas_racion >= (0)::numeric)),
	CONSTRAINT recetas_nutricion_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE
);
CREATE INDEX idx_recetas_nutricion_kcal ON public.recetas_nutricion USING btree (kcal_racion);


-- public.resenas definition

-- Drop table

-- DROP TABLE public.resenas;

CREATE TABLE public.resenas (
	id int8 GENERATED ALWAYS AS IDENTITY( INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START 1 CACHE 1 NO CYCLE) NOT NULL,
	usuario_id int8 NOT NULL,
	receta_id int8 NOT NULL,
	puntuacion int2 NOT NULL,
	comentario text NULL,
	creado_en timestamptz DEFAULT now() NOT NULL,
	actualizado_en timestamptz DEFAULT now() NOT NULL,
	CONSTRAINT resenas_pkey PRIMARY KEY (id),
	CONSTRAINT resenas_puntuacion_check CHECK (((puntuacion >= 1) AND (puntuacion <= 5))),
	CONSTRAINT uq_resenas_usuario_receta UNIQUE (usuario_id, receta_id),
	CONSTRAINT resenas_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE,
	CONSTRAINT resenas_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE
);
CREATE INDEX idx_resenas_receta_fecha ON public.resenas USING btree (receta_id, creado_en DESC);

-- Table Triggers

create trigger trg_resenas_actualizado_en before
update
    on
    public.resenas for each row execute function asignar_actualizado_en();
create trigger trg_resenas_actualizar_valoracion after
insert
    or
delete
    or
update
    on
    public.resenas for each row execute function actualizar_valoracion_receta();


-- public.tokens_recuperacion definition

-- Drop table

-- DROP TABLE public.tokens_recuperacion;

CREATE TABLE public.tokens_recuperacion (
	id int8 GENERATED ALWAYS AS IDENTITY( INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START 1 CACHE 1 NO CYCLE) NOT NULL,
	usuario_id int8 NOT NULL,
	token_hash bpchar(64) NOT NULL,
	expira_en timestamptz NOT NULL,
	usado_en timestamptz NULL,
	creado_en timestamptz DEFAULT now() NOT NULL,
	CONSTRAINT tokens_recuperacion_pkey PRIMARY KEY (id),
	CONSTRAINT tokens_recuperacion_token_hash_key UNIQUE (token_hash),
	CONSTRAINT tokens_recuperacion_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE
);
CREATE INDEX idx_tokens_recuperacion_usuario ON public.tokens_recuperacion USING btree (usuario_id);


-- public.pasos_receta definition

-- Drop table

-- DROP TABLE public.pasos_receta;

CREATE TABLE public.pasos_receta (
	id int8 GENERATED ALWAYS AS IDENTITY( INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START 1 CACHE 1 NO CYCLE) NOT NULL,
	receta_id int8 NOT NULL,
	numero int2 NOT NULL,
	instruccion text NOT NULL,
	CONSTRAINT pasos_receta_numero_check CHECK ((numero > 0)),
	CONSTRAINT pasos_receta_pkey PRIMARY KEY (id),
	CONSTRAINT uq_pasos_receta_numero UNIQUE (receta_id, numero),
	CONSTRAINT pasos_receta_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE
);


-- public.receta_categorias definition

-- Drop table

-- DROP TABLE public.receta_categorias;

CREATE TABLE public.receta_categorias (
	receta_id int8 NOT NULL,
	categoria_id int4 NOT NULL,
	CONSTRAINT receta_categorias_pkey PRIMARY KEY (receta_id, categoria_id),
	CONSTRAINT receta_categorias_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON DELETE CASCADE,
	CONSTRAINT receta_categorias_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE
);
CREATE INDEX idx_receta_categorias_categoria ON public.receta_categorias USING btree (categoria_id);


-- public.receta_ingredientes definition

-- Drop table

-- DROP TABLE public.receta_ingredientes;

CREATE TABLE public.receta_ingredientes (
	receta_id int8 NOT NULL,
	ingrediente_id int8 NOT NULL,
	cantidad numeric(10, 2) NULL,
	unidad varchar(20) NULL,
	CONSTRAINT ck_receta_ingredientes_cantidad_unidad CHECK (((cantidad IS NULL) = (unidad IS NULL))),
	CONSTRAINT receta_ingredientes_cantidad_check CHECK ((cantidad > (0)::numeric)),
	CONSTRAINT receta_ingredientes_pkey PRIMARY KEY (receta_id, ingrediente_id),
	CONSTRAINT receta_ingredientes_ingrediente_id_fkey FOREIGN KEY (ingrediente_id) REFERENCES public.ingredientes(id) ON DELETE RESTRICT,
	CONSTRAINT receta_ingredientes_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE
);
CREATE INDEX idx_receta_ingredientes_ingrediente ON public.receta_ingredientes USING btree (ingrediente_id);