--
-- PostgreSQL database dump
--

-- Dumped from database version 15.19 (Debian 15.19-0+deb12u1)
-- Dumped by pg_dump version 15.3

-- Started on 2026-11-26 15:24:08

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 5 (class 2615 OID 2200)
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;
--
-- TOC entry 3722 (class 0 OID 0)
-- Dependencies: 5
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- TOC entry 912 (class 1247 OID 16472)
-- Name: dificultad_receta; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.dificultad_receta AS ENUM (
    'facil',
    'media',
    'dificil'
);


--
-- TOC entry 286 (class 1255 OID 16618)
-- Name: actualizar_valoracion_receta(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.actualizar_valoracion_receta() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_receta_id bigint;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_receta_id := OLD.receta_id;
    ELSE
        v_receta_id := NEW.receta_id;
    END IF;
 
    PERFORM 1 FROM recetas WHERE id = v_receta_id FOR UPDATE;
 
    UPDATE recetas r
       SET valoracion_media = s.media,
           num_resenas      = s.total
      FROM (
            SELECT COALESCE(ROUND(AVG(puntuacion)::numeric, 2), 0) AS media,
                   COUNT(*)                                        AS total
              FROM resenas
             WHERE receta_id = v_receta_id
           ) s
     WHERE r.id = v_receta_id;
 
    RETURN NULL;
END;
$$;


--
-- TOC entry 285 (class 1255 OID 16479)
-- Name: asignar_actualizado_en(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.asignar_actualizado_en() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.actualizado_en := now();
    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 230 (class 1259 OID 16627)
-- Name: amistades; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.amistades (
    id bigint NOT NULL,
    solicitante_id bigint NOT NULL,
    destinatario_id bigint NOT NULL,
    estado character varying(10) DEFAULT 'pendiente'::character varying NOT NULL,
    creado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    aceptado_en timestamp with time zone,
    CONSTRAINT ck_amistades_estado CHECK (((estado)::text = ANY ((ARRAY['pendiente'::character varying, 'aceptada'::character varying])::text[]))),
    CONSTRAINT ck_amistades_fecha_aceptacion CHECK (((((estado)::text = 'pendiente'::text) AND (aceptado_en IS NULL)) OR (((estado)::text = 'aceptada'::text) AND (aceptado_en IS NOT NULL)))),
    CONSTRAINT ck_amistades_usuarios_distintos CHECK ((solicitante_id <> destinatario_id))
);


--
-- TOC entry 229 (class 1259 OID 16626)
-- Name: amistades_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.amistades ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.amistades_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 218 (class 1259 OID 16494)
-- Name: categorias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categorias (
    id integer NOT NULL,
    nombre character varying(100) NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- TOC entry 217 (class 1259 OID 16493)
-- Name: categorias_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.categorias ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.categorias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 253 (class 1259 OID 16945)
-- Name: despensa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.despensa (
    usuario_id bigint NOT NULL,
    ingrediente_id bigint NOT NULL,
    cantidad numeric(10,2),
    unidad character varying(20),
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_despensa_cantidad CHECK ((cantidad > (0)::numeric)),
    CONSTRAINT ck_despensa_cantidad_unidad CHECK (((cantidad IS NULL) = (unidad IS NULL)))
);


--
-- TOC entry 220 (class 1259 OID 16503)
-- Name: ingredientes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ingredientes (
    id bigint NOT NULL,
    nombre character varying(150) NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    kcal_100g numeric(7,2),
    proteinas_100g numeric(7,2),
    hidratos_100g numeric(7,2),
    azucares_100g numeric(7,2),
    grasas_100g numeric(7,2),
    gramos_por_unidad numeric(7,2),
    CONSTRAINT ingredientes_azucares_100g_check CHECK ((azucares_100g >= (0)::numeric)),
    CONSTRAINT ingredientes_gramos_por_unidad_check CHECK ((gramos_por_unidad > (0)::numeric)),
    CONSTRAINT ingredientes_grasas_100g_check CHECK ((grasas_100g >= (0)::numeric)),
    CONSTRAINT ingredientes_hidratos_100g_check CHECK ((hidratos_100g >= (0)::numeric)),
    CONSTRAINT ingredientes_kcal_100g_check CHECK ((kcal_100g >= (0)::numeric)),
    CONSTRAINT ingredientes_proteinas_100g_check CHECK ((proteinas_100g >= (0)::numeric))
);


--
-- TOC entry 219 (class 1259 OID 16502)
-- Name: ingredientes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ingredientes ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.ingredientes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 252 (class 1259 OID 16926)
-- Name: lista_compra; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lista_compra (
    id integer NOT NULL,
    menu_id integer NOT NULL,
    ingrediente_id bigint NOT NULL,
    cantidad numeric(10,2) NOT NULL,
    unidad character varying(20) NOT NULL,
    comprado boolean DEFAULT false NOT NULL
);


--
-- TOC entry 251 (class 1259 OID 16925)
-- Name: lista_compra_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.lista_compra ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.lista_compra_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 248 (class 1259 OID 16891)
-- Name: menu; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.menu (
    id integer NOT NULL,
    usuario_id bigint NOT NULL,
    fecha_inicio date NOT NULL,
    num_personas integer DEFAULT 1 NOT NULL,
    CONSTRAINT menu_num_personas_check CHECK ((num_personas >= 1))
);


--
-- TOC entry 247 (class 1259 OID 16890)
-- Name: menu_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.menu ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.menu_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 250 (class 1259 OID 16906)
-- Name: menu_plato; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.menu_plato (
    id integer NOT NULL,
    menu_id integer NOT NULL,
    receta_id bigint NOT NULL,
    dia smallint NOT NULL,
    franja character varying(10) NOT NULL,
    CONSTRAINT menu_plato_dia_check CHECK (((dia >= 1) AND (dia <= 7))),
    CONSTRAINT menu_plato_franja_check CHECK (((franja)::text = ANY ((ARRAY['comida'::character varying, 'cena'::character varying])::text[])))
);


--
-- TOC entry 249 (class 1259 OID 16905)
-- Name: menu_plato_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.menu_plato ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.menu_plato_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 224 (class 1259 OID 16540)
-- Name: pasos_receta; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pasos_receta (
    id bigint NOT NULL,
    receta_id bigint NOT NULL,
    numero smallint NOT NULL,
    instruccion text NOT NULL,
    temporizador_segundos integer,
    imagen_datos bytea,
    CONSTRAINT ck_pasos_receta_temporizador CHECK ((temporizador_segundos > 0)),
    CONSTRAINT pasos_receta_numero_check CHECK ((numero > 0))
);


--
-- TOC entry 3723 (class 0 OID 0)
-- Dependencies: 224
-- Name: COLUMN pasos_receta.imagen_datos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.pasos_receta.imagen_datos IS 'Imagen opcional del paso, procesada y almacenada en formato WebP.';


--
-- TOC entry 223 (class 1259 OID 16539)
-- Name: pasos_receta_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.pasos_receta ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.pasos_receta_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 237 (class 1259 OID 16734)
-- Name: preferencias_usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preferencias_usuario (
    usuario_id bigint NOT NULL,
    creado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    actualizado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 238 (class 1259 OID 16746)
-- Name: preferencias_usuario_categorias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preferencias_usuario_categorias (
    usuario_id bigint NOT NULL,
    categoria_id integer NOT NULL
);


--
-- TOC entry 239 (class 1259 OID 16761)
-- Name: preferencias_usuario_ingredientes_excluidos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preferencias_usuario_ingredientes_excluidos (
    usuario_id bigint NOT NULL,
    ingrediente_id bigint NOT NULL
);


--
-- TOC entry 243 (class 1259 OID 16832)
-- Name: preparacion_ingredientes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preparacion_ingredientes (
    id bigint NOT NULL,
    preparacion_id bigint NOT NULL,
    nombre text NOT NULL,
    cantidad_original numeric(10,2),
    unidad character varying(20),
    CONSTRAINT ck_preparacion_ingredientes_cantidad CHECK ((cantidad_original > (0)::numeric)),
    CONSTRAINT ck_preparacion_ingredientes_cantidad_unidad CHECK (((cantidad_original IS NULL) = (unidad IS NULL))),
    CONSTRAINT ck_preparacion_ingredientes_nombre CHECK ((length(TRIM(BOTH FROM nombre)) > 0))
);


--
-- TOC entry 242 (class 1259 OID 16831)
-- Name: preparacion_ingredientes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.preparacion_ingredientes ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.preparacion_ingredientes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 245 (class 1259 OID 16849)
-- Name: preparacion_pasos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preparacion_pasos (
    id bigint NOT NULL,
    preparacion_id bigint NOT NULL,
    numero smallint NOT NULL,
    instruccion text NOT NULL,
    temporizador_segundos integer,
    completado_en timestamp with time zone,
    imagen_datos bytea,
    CONSTRAINT ck_preparacion_pasos_instruccion CHECK ((length(TRIM(BOTH FROM instruccion)) > 0)),
    CONSTRAINT ck_preparacion_pasos_numero CHECK ((numero > 0)),
    CONSTRAINT ck_preparacion_pasos_temporizador CHECK ((temporizador_segundos > 0))
);


--
-- TOC entry 3724 (class 0 OID 0)
-- Dependencies: 245
-- Name: COLUMN preparacion_pasos.imagen_datos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.preparacion_pasos.imagen_datos IS 'Copia de la imagen del paso al iniciar la preparación, en formato WebP.';


--
-- TOC entry 244 (class 1259 OID 16848)
-- Name: preparacion_pasos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.preparacion_pasos ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.preparacion_pasos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 246 (class 1259 OID 16871)
-- Name: preparacion_temporizadores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preparacion_temporizadores (
    paso_id bigint NOT NULL,
    duracion_segundos integer NOT NULL,
    restantes_segundos integer NOT NULL,
    estado character varying(20) DEFAULT 'listo'::character varying NOT NULL,
    termina_en timestamp with time zone,
    actualizado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    pausado_por_preparacion boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_preparacion_temporizadores_duracion CHECK ((duracion_segundos > 0)),
    CONSTRAINT ck_preparacion_temporizadores_estado CHECK (((estado)::text = ANY ((ARRAY['listo'::character varying, 'en_marcha'::character varying, 'pausado'::character varying, 'finalizado'::character varying])::text[]))),
    CONSTRAINT ck_preparacion_temporizadores_fecha CHECK (((((estado)::text = 'en_marcha'::text) AND (termina_en IS NOT NULL)) OR (((estado)::text <> 'en_marcha'::text) AND (termina_en IS NULL)))),
    CONSTRAINT ck_preparacion_temporizadores_progreso CHECK (((((estado)::text = 'listo'::text) AND (restantes_segundos = duracion_segundos)) OR (((estado)::text = ANY ((ARRAY['en_marcha'::character varying, 'pausado'::character varying])::text[])) AND (restantes_segundos > 0)) OR (((estado)::text = 'finalizado'::text) AND (restantes_segundos = 0)))),
    CONSTRAINT ck_preparacion_temporizadores_restantes CHECK (((restantes_segundos >= 0) AND (restantes_segundos <= duracion_segundos))),
    CONSTRAINT ck_temporizador_pausa_preparacion CHECK (((NOT pausado_por_preparacion) OR ((estado)::text = 'pausado'::text)))
);


--
-- TOC entry 3725 (class 0 OID 0)
-- Dependencies: 246
-- Name: COLUMN preparacion_temporizadores.pausado_por_preparacion; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.preparacion_temporizadores.pausado_por_preparacion IS 'Indica que la cuenta se detuvo al pausar la preparación y debe reanudarse al continuarla.';


--
-- TOC entry 241 (class 1259 OID 16801)
-- Name: preparaciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preparaciones (
    id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    receta_id bigint,
    titulo character varying(200) NOT NULL,
    raciones_originales smallint NOT NULL,
    raciones smallint NOT NULL,
    estado character varying(20) DEFAULT 'en_curso'::character varying NOT NULL,
    paso_actual smallint DEFAULT 1 NOT NULL,
    creado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    actualizado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    finalizado_en timestamp with time zone,
    abandonado_en timestamp with time zone,
    CONSTRAINT ck_preparaciones_cierre CHECK (((((estado)::text = ANY ((ARRAY['en_curso'::character varying, 'pausada'::character varying])::text[])) AND (finalizado_en IS NULL) AND (abandonado_en IS NULL)) OR (((estado)::text = 'finalizada'::text) AND (finalizado_en IS NOT NULL) AND (abandonado_en IS NULL)) OR (((estado)::text = 'abandonada'::text) AND (abandonado_en IS NOT NULL) AND (finalizado_en IS NULL)))),
    CONSTRAINT ck_preparaciones_estado CHECK (((estado)::text = ANY ((ARRAY['en_curso'::character varying, 'pausada'::character varying, 'finalizada'::character varying, 'abandonada'::character varying])::text[]))),
    CONSTRAINT ck_preparaciones_fechas CHECK ((((finalizado_en IS NULL) OR (finalizado_en >= creado_en)) AND ((abandonado_en IS NULL) OR (abandonado_en >= creado_en)))),
    CONSTRAINT ck_preparaciones_paso_actual CHECK ((paso_actual > 0)),
    CONSTRAINT ck_preparaciones_raciones CHECK (((raciones >= 1) AND (raciones <= 100))),
    CONSTRAINT ck_preparaciones_raciones_originales CHECK ((raciones_originales > 0)),
    CONSTRAINT ck_preparaciones_titulo CHECK ((length(TRIM(BOTH FROM titulo)) > 0))
);


--
-- TOC entry 240 (class 1259 OID 16800)
-- Name: preparaciones_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.preparaciones ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.preparaciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 227 (class 1259 OID 16579)
-- Name: receta_categorias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.receta_categorias (
    receta_id bigint NOT NULL,
    categoria_id integer NOT NULL
);


--
-- TOC entry 228 (class 1259 OID 16595)
-- Name: receta_ingredientes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.receta_ingredientes (
    receta_id bigint NOT NULL,
    ingrediente_id bigint NOT NULL,
    cantidad numeric(10,2),
    unidad character varying(20),
    CONSTRAINT ck_receta_ingredientes_cantidad_unidad CHECK (((cantidad IS NULL) = (unidad IS NULL))),
    CONSTRAINT receta_ingredientes_cantidad_check CHECK ((cantidad > (0)::numeric))
);


--
-- TOC entry 222 (class 1259 OID 16513)
-- Name: recetas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recetas (
    id bigint NOT NULL,
    autor_id bigint,
    titulo character varying(200) NOT NULL,
    descripcion text,
    imagen_url text,
    raciones smallint DEFAULT 2 NOT NULL,
    tiempo_preparacion_min smallint NOT NULL,
    dificultad public.dificultad_receta DEFAULT 'facil'::public.dificultad_receta NOT NULL,
    valoracion_media numeric(3,2) DEFAULT 0 NOT NULL,
    num_resenas integer DEFAULT 0 NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    imagen_datos bytea,
    CONSTRAINT recetas_num_resenas_check CHECK ((num_resenas >= 0)),
    CONSTRAINT recetas_raciones_check CHECK ((raciones > 0)),
    CONSTRAINT recetas_tiempo_preparacion_min_check CHECK ((tiempo_preparacion_min >= 0)),
    CONSTRAINT recetas_valoracion_media_check CHECK (((valoracion_media >= (0)::numeric) AND (valoracion_media <= (5)::numeric)))
);


--
-- TOC entry 232 (class 1259 OID 16651)
-- Name: recetas_compartidas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recetas_compartidas (
    id bigint NOT NULL,
    emisor_id bigint NOT NULL,
    receptor_id bigint NOT NULL,
    receta_id bigint NOT NULL,
    creado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    leido_en timestamp with time zone,
    CONSTRAINT ck_recetas_compartidas_usuarios_distintos CHECK ((emisor_id <> receptor_id))
);


--
-- TOC entry 231 (class 1259 OID 16650)
-- Name: recetas_compartidas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.recetas_compartidas ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.recetas_compartidas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 234 (class 1259 OID 16694)
-- Name: recetas_guardadas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recetas_guardadas (
    usuario_id bigint NOT NULL,
    receta_id bigint NOT NULL,
    estado character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_recetas_guardadas_estado CHECK (((estado)::text = ANY ((ARRAY['pendiente'::character varying, 'en_preparacion'::character varying, 'finalizada'::character varying])::text[])))
);


--
-- TOC entry 221 (class 1259 OID 16512)
-- Name: recetas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.recetas ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.recetas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 233 (class 1259 OID 16675)
-- Name: recetas_nutricion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recetas_nutricion (
    receta_id bigint NOT NULL,
    kcal_racion numeric(7,1),
    proteinas_racion numeric(7,1),
    hidratos_racion numeric(7,1),
    azucares_racion numeric(7,1),
    grasas_racion numeric(7,1),
    CONSTRAINT recetas_nutricion_azucares_racion_check CHECK ((azucares_racion >= (0)::numeric)),
    CONSTRAINT recetas_nutricion_grasas_racion_check CHECK ((grasas_racion >= (0)::numeric)),
    CONSTRAINT recetas_nutricion_hidratos_racion_check CHECK ((hidratos_racion >= (0)::numeric)),
    CONSTRAINT recetas_nutricion_kcal_racion_check CHECK ((kcal_racion >= (0)::numeric)),
    CONSTRAINT recetas_nutricion_proteinas_racion_check CHECK ((proteinas_racion >= (0)::numeric))
);


--
-- TOC entry 226 (class 1259 OID 16556)
-- Name: resenas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.resenas (
    id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    receta_id bigint NOT NULL,
    puntuacion smallint NOT NULL,
    comentario text,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT resenas_puntuacion_check CHECK (((puntuacion >= 1) AND (puntuacion <= 5)))
);


--
-- TOC entry 225 (class 1259 OID 16555)
-- Name: resenas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.resenas ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.resenas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 236 (class 1259 OID 16719)
-- Name: tokens_recuperacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tokens_recuperacion (
    id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    token_hash character(64) NOT NULL,
    expira_en timestamp with time zone NOT NULL,
    usado_en timestamp with time zone,
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- TOC entry 235 (class 1259 OID 16718)
-- Name: tokens_recuperacion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tokens_recuperacion ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.tokens_recuperacion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 216 (class 1259 OID 16481)
-- Name: usuarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuarios (
    id bigint NOT NULL,
    correo character varying(255) NOT NULL,
    contrasena_hash character varying(255),
    nombre_usuario character varying(50) NOT NULL,
    nombre_visible character varying(100) NOT NULL,
    avatar_url text,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    version_sesion integer DEFAULT 0 NOT NULL,
    avatar_datos bytea,
    google_id character varying(255),
    CONSTRAINT ck_usuarios_correo CHECK ((POSITION(('@'::text) IN (correo)) > 1))
);


--
-- TOC entry 215 (class 1259 OID 16480)
-- Name: usuarios_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.usuarios ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.usuarios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- TOC entry 3478 (class 2606 OID 16636)
-- Name: amistades amistades_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.amistades
    ADD CONSTRAINT amistades_pkey PRIMARY KEY (id);


--
-- TOC entry 3450 (class 2606 OID 16500)
-- Name: categorias categorias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_pkey PRIMARY KEY (id);


--
-- TOC entry 3454 (class 2606 OID 16509)
-- Name: ingredientes ingredientes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ingredientes
    ADD CONSTRAINT ingredientes_pkey PRIMARY KEY (id);


--
-- TOC entry 3525 (class 2606 OID 16933)
-- Name: lista_compra lista_compra_menu_id_ingrediente_id_unidad_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lista_compra
    ADD CONSTRAINT lista_compra_menu_id_ingrediente_id_unidad_key UNIQUE (menu_id, ingrediente_id, unidad);


--
-- TOC entry 3527 (class 2606 OID 16931)
-- Name: lista_compra lista_compra_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lista_compra
    ADD CONSTRAINT lista_compra_pkey PRIMARY KEY (id);


--
-- TOC entry 3517 (class 2606 OID 16897)
-- Name: menu menu_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu
    ADD CONSTRAINT menu_pkey PRIMARY KEY (id);


--
-- TOC entry 3521 (class 2606 OID 16914)
-- Name: menu_plato menu_plato_menu_id_dia_franja_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu_plato
    ADD CONSTRAINT menu_plato_menu_id_dia_franja_key UNIQUE (menu_id, dia, franja);


--
-- TOC entry 3523 (class 2606 OID 16912)
-- Name: menu_plato menu_plato_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu_plato
    ADD CONSTRAINT menu_plato_pkey PRIMARY KEY (id);


--
-- TOC entry 3519 (class 2606 OID 16899)
-- Name: menu menu_usuario_id_fecha_inicio_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu
    ADD CONSTRAINT menu_usuario_id_fecha_inicio_key UNIQUE (usuario_id, fecha_inicio);


--
-- TOC entry 3463 (class 2606 OID 16547)
-- Name: pasos_receta pasos_receta_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pasos_receta
    ADD CONSTRAINT pasos_receta_pkey PRIMARY KEY (id);


--
-- TOC entry 3530 (class 2606 OID 16953)
-- Name: despensa pk_despensa; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.despensa
    ADD CONSTRAINT pk_despensa PRIMARY KEY (usuario_id, ingrediente_id);


--
-- TOC entry 3490 (class 2606 OID 16702)
-- Name: recetas_guardadas pk_recetas_guardadas; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas_guardadas
    ADD CONSTRAINT pk_recetas_guardadas PRIMARY KEY (usuario_id, receta_id);


--
-- TOC entry 3499 (class 2606 OID 16750)
-- Name: preferencias_usuario_categorias preferencias_usuario_categorias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preferencias_usuario_categorias
    ADD CONSTRAINT preferencias_usuario_categorias_pkey PRIMARY KEY (usuario_id, categoria_id);


--
-- TOC entry 3501 (class 2606 OID 16765)
-- Name: preferencias_usuario_ingredientes_excluidos preferencias_usuario_ingredientes_excluidos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preferencias_usuario_ingredientes_excluidos
    ADD CONSTRAINT preferencias_usuario_ingredientes_excluidos_pkey PRIMARY KEY (usuario_id, ingrediente_id);


--
-- TOC entry 3497 (class 2606 OID 16740)
-- Name: preferencias_usuario preferencias_usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preferencias_usuario
    ADD CONSTRAINT preferencias_usuario_pkey PRIMARY KEY (usuario_id);


--
-- TOC entry 3509 (class 2606 OID 16841)
-- Name: preparacion_ingredientes preparacion_ingredientes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparacion_ingredientes
    ADD CONSTRAINT preparacion_ingredientes_pkey PRIMARY KEY (id);


--
-- TOC entry 3511 (class 2606 OID 16858)
-- Name: preparacion_pasos preparacion_pasos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparacion_pasos
    ADD CONSTRAINT preparacion_pasos_pkey PRIMARY KEY (id);


--
-- TOC entry 3515 (class 2606 OID 16882)
-- Name: preparacion_temporizadores preparacion_temporizadores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparacion_temporizadores
    ADD CONSTRAINT preparacion_temporizadores_pkey PRIMARY KEY (paso_id);


--
-- TOC entry 3505 (class 2606 OID 16816)
-- Name: preparaciones preparaciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparaciones
    ADD CONSTRAINT preparaciones_pkey PRIMARY KEY (id);


--
-- TOC entry 3473 (class 2606 OID 16583)
-- Name: receta_categorias receta_categorias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receta_categorias
    ADD CONSTRAINT receta_categorias_pkey PRIMARY KEY (receta_id, categoria_id);


--
-- TOC entry 3476 (class 2606 OID 16601)
-- Name: receta_ingredientes receta_ingredientes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receta_ingredientes
    ADD CONSTRAINT receta_ingredientes_pkey PRIMARY KEY (receta_id, ingrediente_id);


--
-- TOC entry 3484 (class 2606 OID 16657)
-- Name: recetas_compartidas recetas_compartidas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas_compartidas
    ADD CONSTRAINT recetas_compartidas_pkey PRIMARY KEY (id);


--
-- TOC entry 3487 (class 2606 OID 16684)
-- Name: recetas_nutricion recetas_nutricion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas_nutricion
    ADD CONSTRAINT recetas_nutricion_pkey PRIMARY KEY (receta_id);


--
-- TOC entry 3461 (class 2606 OID 16529)
-- Name: recetas recetas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas
    ADD CONSTRAINT recetas_pkey PRIMARY KEY (id);


--
-- TOC entry 3468 (class 2606 OID 16565)
-- Name: resenas resenas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resenas
    ADD CONSTRAINT resenas_pkey PRIMARY KEY (id);


--
-- TOC entry 3493 (class 2606 OID 16724)
-- Name: tokens_recuperacion tokens_recuperacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens_recuperacion
    ADD CONSTRAINT tokens_recuperacion_pkey PRIMARY KEY (id);


--
-- TOC entry 3495 (class 2606 OID 16726)
-- Name: tokens_recuperacion tokens_recuperacion_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens_recuperacion
    ADD CONSTRAINT tokens_recuperacion_token_hash_key UNIQUE (token_hash);


--
-- TOC entry 3465 (class 2606 OID 16968)
-- Name: pasos_receta uq_pasos_receta_numero; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pasos_receta
    ADD CONSTRAINT uq_pasos_receta_numero UNIQUE (receta_id, numero) DEFERRABLE;


--
-- TOC entry 3513 (class 2606 OID 16860)
-- Name: preparacion_pasos uq_preparacion_pasos_numero; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparacion_pasos
    ADD CONSTRAINT uq_preparacion_pasos_numero UNIQUE (preparacion_id, numero);


--
-- TOC entry 3470 (class 2606 OID 16567)
-- Name: resenas uq_resenas_usuario_receta; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resenas
    ADD CONSTRAINT uq_resenas_usuario_receta UNIQUE (usuario_id, receta_id);


--
-- TOC entry 3448 (class 2606 OID 16490)
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id);


--
-- TOC entry 3528 (class 1259 OID 16964)
-- Name: idx_despensa_ingrediente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_despensa_ingrediente ON public.despensa USING btree (ingrediente_id);


--
-- TOC entry 3452 (class 1259 OID 16511)
-- Name: idx_ingredientes_nombre_trgm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ingredientes_nombre_trgm ON public.ingredientes USING gin (nombre public.gin_trgm_ops);


--
-- TOC entry 3507 (class 1259 OID 16847)
-- Name: idx_preparacion_ingredientes_preparacion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_preparacion_ingredientes_preparacion ON public.preparacion_ingredientes USING btree (preparacion_id);


--
-- TOC entry 3502 (class 1259 OID 16829)
-- Name: idx_preparaciones_receta; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_preparaciones_receta ON public.preparaciones USING btree (receta_id);


--
-- TOC entry 3503 (class 1259 OID 16828)
-- Name: idx_preparaciones_usuario_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_preparaciones_usuario_estado ON public.preparaciones USING btree (usuario_id, estado, actualizado_en DESC);


--
-- TOC entry 3471 (class 1259 OID 16594)
-- Name: idx_receta_categorias_categoria; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receta_categorias_categoria ON public.receta_categorias USING btree (categoria_id);


--
-- TOC entry 3474 (class 1259 OID 16612)
-- Name: idx_receta_ingredientes_ingrediente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receta_ingredientes_ingrediente ON public.receta_ingredientes USING btree (ingrediente_id);


--
-- TOC entry 3456 (class 1259 OID 16535)
-- Name: idx_recetas_autor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recetas_autor ON public.recetas USING btree (autor_id);


--
-- TOC entry 3488 (class 1259 OID 16713)
-- Name: idx_recetas_guardadas_usuario_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recetas_guardadas_usuario_estado ON public.recetas_guardadas USING btree (usuario_id, estado);


--
-- TOC entry 3485 (class 1259 OID 16690)
-- Name: idx_recetas_nutricion_kcal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recetas_nutricion_kcal ON public.recetas_nutricion USING btree (kcal_racion);


--
-- TOC entry 3457 (class 1259 OID 16536)
-- Name: idx_recetas_tiempo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recetas_tiempo ON public.recetas USING btree (tiempo_preparacion_min);


--
-- TOC entry 3458 (class 1259 OID 16537)
-- Name: idx_recetas_titulo_trgm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recetas_titulo_trgm ON public.recetas USING gin (titulo public.gin_trgm_ops);


--
-- TOC entry 3459 (class 1259 OID 16538)
-- Name: idx_recetas_valoracion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_recetas_valoracion ON public.recetas USING btree (valoracion_media DESC, num_resenas DESC);


--
-- TOC entry 3466 (class 1259 OID 16578)
-- Name: idx_resenas_receta_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_resenas_receta_fecha ON public.resenas USING btree (receta_id, creado_en DESC);


--
-- TOC entry 3491 (class 1259 OID 16732)
-- Name: idx_tokens_recuperacion_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tokens_recuperacion_usuario ON public.tokens_recuperacion USING btree (usuario_id);


--
-- TOC entry 3479 (class 1259 OID 16649)
-- Name: ix_amistades_destinatario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_amistades_destinatario ON public.amistades USING btree (destinatario_id, estado);


--
-- TOC entry 3480 (class 1259 OID 16648)
-- Name: ix_amistades_solicitante; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_amistades_solicitante ON public.amistades USING btree (solicitante_id, estado);


--
-- TOC entry 3482 (class 1259 OID 16673)
-- Name: ix_recetas_compartidas_receptor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_recetas_compartidas_receptor ON public.recetas_compartidas USING btree (receptor_id, creado_en DESC, id DESC);


--
-- TOC entry 3481 (class 1259 OID 16647)
-- Name: uq_amistades_pareja; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_amistades_pareja ON public.amistades USING btree (LEAST(solicitante_id, destinatario_id), GREATEST(solicitante_id, destinatario_id));


--
-- TOC entry 3451 (class 1259 OID 16501)
-- Name: uq_categorias_nombre; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_categorias_nombre ON public.categorias USING btree (lower((nombre)::text));


--
-- TOC entry 3455 (class 1259 OID 16510)
-- Name: uq_ingredientes_nombre; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_ingredientes_nombre ON public.ingredientes USING btree (lower((nombre)::text));


--
-- TOC entry 3506 (class 1259 OID 16827)
-- Name: uq_preparaciones_pendiente; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_preparaciones_pendiente ON public.preparaciones USING btree (usuario_id, receta_id) WHERE ((receta_id IS NOT NULL) AND ((estado)::text = ANY ((ARRAY['en_curso'::character varying, 'pausada'::character varying])::text[])));


--
-- TOC entry 3444 (class 1259 OID 16491)
-- Name: uq_usuarios_correo; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_usuarios_correo ON public.usuarios USING btree (lower((correo)::text));


--
-- TOC entry 3445 (class 1259 OID 16717)
-- Name: uq_usuarios_google_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_usuarios_google_id ON public.usuarios USING btree (google_id);


--
-- TOC entry 3446 (class 1259 OID 16492)
-- Name: uq_usuarios_nombre_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_usuarios_nombre_usuario ON public.usuarios USING btree (lower((nombre_usuario)::text));


--
-- TOC entry 3567 (class 2620 OID 16614)
-- Name: categorias trg_categorias_actualizado_en; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_categorias_actualizado_en BEFORE UPDATE ON public.categorias FOR EACH ROW EXECUTE FUNCTION public.asignar_actualizado_en();


--
-- TOC entry 3574 (class 2620 OID 16965)
-- Name: despensa trg_despensa_actualizado_en; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_despensa_actualizado_en BEFORE UPDATE ON public.despensa FOR EACH ROW EXECUTE FUNCTION public.asignar_actualizado_en();


--
-- TOC entry 3568 (class 2620 OID 16615)
-- Name: ingredientes trg_ingredientes_actualizado_en; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_ingredientes_actualizado_en BEFORE UPDATE ON public.ingredientes FOR EACH ROW EXECUTE FUNCTION public.asignar_actualizado_en();


--
-- TOC entry 3573 (class 2620 OID 16888)
-- Name: preparacion_temporizadores trg_preparacion_temporizadores_actualizado_en; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_preparacion_temporizadores_actualizado_en BEFORE UPDATE ON public.preparacion_temporizadores FOR EACH ROW EXECUTE FUNCTION public.asignar_actualizado_en();


--
-- TOC entry 3572 (class 2620 OID 16830)
-- Name: preparaciones trg_preparaciones_actualizado_en; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_preparaciones_actualizado_en BEFORE UPDATE ON public.preparaciones FOR EACH ROW EXECUTE FUNCTION public.asignar_actualizado_en();


--
-- TOC entry 3569 (class 2620 OID 16617)
-- Name: recetas trg_recetas_actualizado_en; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_recetas_actualizado_en BEFORE UPDATE ON public.recetas FOR EACH ROW WHEN (((NOT (old.valoracion_media IS DISTINCT FROM new.valoracion_media)) AND (NOT (old.num_resenas IS DISTINCT FROM new.num_resenas)))) EXECUTE FUNCTION public.asignar_actualizado_en();


--
-- TOC entry 3570 (class 2620 OID 16616)
-- Name: resenas trg_resenas_actualizado_en; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_resenas_actualizado_en BEFORE UPDATE ON public.resenas FOR EACH ROW EXECUTE FUNCTION public.asignar_actualizado_en();


--
-- TOC entry 3571 (class 2620 OID 16619)
-- Name: resenas trg_resenas_actualizar_valoracion; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_resenas_actualizar_valoracion AFTER INSERT OR DELETE OR UPDATE ON public.resenas FOR EACH ROW EXECUTE FUNCTION public.actualizar_valoracion_receta();


--
-- TOC entry 3566 (class 2620 OID 16613)
-- Name: usuarios trg_usuarios_actualizado_en; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_usuarios_actualizado_en BEFORE UPDATE ON public.usuarios FOR EACH ROW EXECUTE FUNCTION public.asignar_actualizado_en();


--
-- TOC entry 3539 (class 2606 OID 16642)
-- Name: amistades amistades_destinatario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.amistades
    ADD CONSTRAINT amistades_destinatario_id_fkey FOREIGN KEY (destinatario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3540 (class 2606 OID 16637)
-- Name: amistades amistades_solicitante_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.amistades
    ADD CONSTRAINT amistades_solicitante_id_fkey FOREIGN KEY (solicitante_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3564 (class 2606 OID 16959)
-- Name: despensa fk_despensa_ingrediente; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.despensa
    ADD CONSTRAINT fk_despensa_ingrediente FOREIGN KEY (ingrediente_id) REFERENCES public.ingredientes(id) ON DELETE RESTRICT;


--
-- TOC entry 3565 (class 2606 OID 16954)
-- Name: despensa fk_despensa_usuario; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.despensa
    ADD CONSTRAINT fk_despensa_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3549 (class 2606 OID 16756)
-- Name: preferencias_usuario_categorias fk_preferencias_categoria; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preferencias_usuario_categorias
    ADD CONSTRAINT fk_preferencias_categoria FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON DELETE CASCADE;


--
-- TOC entry 3550 (class 2606 OID 16751)
-- Name: preferencias_usuario_categorias fk_preferencias_categoria_usuario; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preferencias_usuario_categorias
    ADD CONSTRAINT fk_preferencias_categoria_usuario FOREIGN KEY (usuario_id) REFERENCES public.preferencias_usuario(usuario_id) ON DELETE CASCADE;


--
-- TOC entry 3551 (class 2606 OID 16771)
-- Name: preferencias_usuario_ingredientes_excluidos fk_preferencias_exclusion_ingrediente; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preferencias_usuario_ingredientes_excluidos
    ADD CONSTRAINT fk_preferencias_exclusion_ingrediente FOREIGN KEY (ingrediente_id) REFERENCES public.ingredientes(id) ON DELETE RESTRICT;


--
-- TOC entry 3552 (class 2606 OID 16766)
-- Name: preferencias_usuario_ingredientes_excluidos fk_preferencias_exclusion_usuario; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preferencias_usuario_ingredientes_excluidos
    ADD CONSTRAINT fk_preferencias_exclusion_usuario FOREIGN KEY (usuario_id) REFERENCES public.preferencias_usuario(usuario_id) ON DELETE CASCADE;


--
-- TOC entry 3548 (class 2606 OID 16741)
-- Name: preferencias_usuario fk_preferencias_usuario; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preferencias_usuario
    ADD CONSTRAINT fk_preferencias_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3553 (class 2606 OID 16866)
-- Name: preparaciones fk_preparaciones_paso_actual; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparaciones
    ADD CONSTRAINT fk_preparaciones_paso_actual FOREIGN KEY (id, paso_actual) REFERENCES public.preparacion_pasos(preparacion_id, numero) DEFERRABLE INITIALLY DEFERRED;


--
-- TOC entry 3545 (class 2606 OID 16708)
-- Name: recetas_guardadas fk_recetas_guardadas_receta; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas_guardadas
    ADD CONSTRAINT fk_recetas_guardadas_receta FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE;


--
-- TOC entry 3546 (class 2606 OID 16703)
-- Name: recetas_guardadas fk_recetas_guardadas_usuario; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas_guardadas
    ADD CONSTRAINT fk_recetas_guardadas_usuario FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3562 (class 2606 OID 16939)
-- Name: lista_compra lista_compra_ingrediente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lista_compra
    ADD CONSTRAINT lista_compra_ingrediente_id_fkey FOREIGN KEY (ingrediente_id) REFERENCES public.ingredientes(id);


--
-- TOC entry 3563 (class 2606 OID 16934)
-- Name: lista_compra lista_compra_menu_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lista_compra
    ADD CONSTRAINT lista_compra_menu_id_fkey FOREIGN KEY (menu_id) REFERENCES public.menu(id) ON DELETE CASCADE;


--
-- TOC entry 3560 (class 2606 OID 16915)
-- Name: menu_plato menu_plato_menu_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu_plato
    ADD CONSTRAINT menu_plato_menu_id_fkey FOREIGN KEY (menu_id) REFERENCES public.menu(id) ON DELETE CASCADE;


--
-- TOC entry 3561 (class 2606 OID 16920)
-- Name: menu_plato menu_plato_receta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu_plato
    ADD CONSTRAINT menu_plato_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE;


--
-- TOC entry 3559 (class 2606 OID 16900)
-- Name: menu menu_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.menu
    ADD CONSTRAINT menu_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3532 (class 2606 OID 16550)
-- Name: pasos_receta pasos_receta_receta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pasos_receta
    ADD CONSTRAINT pasos_receta_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE;


--
-- TOC entry 3556 (class 2606 OID 16842)
-- Name: preparacion_ingredientes preparacion_ingredientes_preparacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparacion_ingredientes
    ADD CONSTRAINT preparacion_ingredientes_preparacion_id_fkey FOREIGN KEY (preparacion_id) REFERENCES public.preparaciones(id) ON DELETE CASCADE;


--
-- TOC entry 3557 (class 2606 OID 16861)
-- Name: preparacion_pasos preparacion_pasos_preparacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparacion_pasos
    ADD CONSTRAINT preparacion_pasos_preparacion_id_fkey FOREIGN KEY (preparacion_id) REFERENCES public.preparaciones(id) ON DELETE CASCADE;


--
-- TOC entry 3558 (class 2606 OID 16883)
-- Name: preparacion_temporizadores preparacion_temporizadores_paso_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparacion_temporizadores
    ADD CONSTRAINT preparacion_temporizadores_paso_id_fkey FOREIGN KEY (paso_id) REFERENCES public.preparacion_pasos(id) ON DELETE CASCADE;


--
-- TOC entry 3554 (class 2606 OID 16822)
-- Name: preparaciones preparaciones_receta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparaciones
    ADD CONSTRAINT preparaciones_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE SET NULL;


--
-- TOC entry 3555 (class 2606 OID 16817)
-- Name: preparaciones preparaciones_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preparaciones
    ADD CONSTRAINT preparaciones_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3535 (class 2606 OID 16589)
-- Name: receta_categorias receta_categorias_categoria_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receta_categorias
    ADD CONSTRAINT receta_categorias_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES public.categorias(id) ON DELETE CASCADE;


--
-- TOC entry 3536 (class 2606 OID 16584)
-- Name: receta_categorias receta_categorias_receta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receta_categorias
    ADD CONSTRAINT receta_categorias_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE;


--
-- TOC entry 3537 (class 2606 OID 16607)
-- Name: receta_ingredientes receta_ingredientes_ingrediente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receta_ingredientes
    ADD CONSTRAINT receta_ingredientes_ingrediente_id_fkey FOREIGN KEY (ingrediente_id) REFERENCES public.ingredientes(id) ON DELETE RESTRICT;


--
-- TOC entry 3538 (class 2606 OID 16602)
-- Name: receta_ingredientes receta_ingredientes_receta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receta_ingredientes
    ADD CONSTRAINT receta_ingredientes_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE;


--
-- TOC entry 3531 (class 2606 OID 16530)
-- Name: recetas recetas_autor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas
    ADD CONSTRAINT recetas_autor_id_fkey FOREIGN KEY (autor_id) REFERENCES public.usuarios(id) ON DELETE SET NULL;


--
-- TOC entry 3541 (class 2606 OID 16658)
-- Name: recetas_compartidas recetas_compartidas_emisor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas_compartidas
    ADD CONSTRAINT recetas_compartidas_emisor_id_fkey FOREIGN KEY (emisor_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3542 (class 2606 OID 16663)
-- Name: recetas_compartidas recetas_compartidas_receptor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas_compartidas
    ADD CONSTRAINT recetas_compartidas_receptor_id_fkey FOREIGN KEY (receptor_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3543 (class 2606 OID 16668)
-- Name: recetas_compartidas recetas_compartidas_receta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas_compartidas
    ADD CONSTRAINT recetas_compartidas_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE;


--
-- TOC entry 3544 (class 2606 OID 16685)
-- Name: recetas_nutricion recetas_nutricion_receta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recetas_nutricion
    ADD CONSTRAINT recetas_nutricion_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE;


--
-- TOC entry 3533 (class 2606 OID 16573)
-- Name: resenas resenas_receta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resenas
    ADD CONSTRAINT resenas_receta_id_fkey FOREIGN KEY (receta_id) REFERENCES public.recetas(id) ON DELETE CASCADE;


--
-- TOC entry 3534 (class 2606 OID 16568)
-- Name: resenas resenas_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resenas
    ADD CONSTRAINT resenas_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 3547 (class 2606 OID 16727)
-- Name: tokens_recuperacion tokens_recuperacion_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tokens_recuperacion
    ADD CONSTRAINT tokens_recuperacion_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;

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


-- Completed on 2026-11-26 15:24:17

--
-- PostgreSQL database dump complete
--

