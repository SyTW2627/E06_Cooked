BEGIN;

-- Crea la tabla de menú, que representa un planificador de comidas para un usuario específico.
CREATE TABLE public.menu(
    id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
    fecha_inicio DATE NOT NULL,
    num_personas INT NOT NULL DEFAULT 1 CHECK (num_personas >= 1),
    UNIQUE (usuario_id, fecha_inicio)
);

-- Crea la tabla de menú_plato, que representa la relación entre un menú y los platos (recetas) que se servirán en días específicos y franjas horarias.
CREATE TABLE public.menu_plato(
    id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    menu_id INT NOT NULL REFERENCES public.menu(id) ON DELETE CASCADE,
    receta_id BIGINT NOT NULL REFERENCES public.recetas(id) ON DELETE CASCADE,
    dia SMALLINT NOT NULL CHECK (dia BETWEEN 1 AND 7),
    franja VARCHAR(10) NOT NULL CHECK (franja IN ('comida','cena')),
    UNIQUE (menu_id, dia, franja)
);

ALTER TABLE public.menu_plato
    ADD COLUMN completado BOOLEAN NOT NULL DEFAULT FALSE;
    
-- Crea la tabla de lista_compra, que representa los ingredientes necesarios para un menú específico, junto con la cantidad y unidad de medida.
CREATE TABLE public.lista_compra(
    id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    menu_id INT NOT NULL REFERENCES public.menu(id) ON DELETE CASCADE,
    ingrediente_id BIGINT NOT NULL REFERENCES public.ingredientes(id),
    cantidad NUMERIC(10,2) NOT NULL,
    unidad VARCHAR(20) NOT NULL,
    comprado BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (menu_id, ingrediente_id, unidad)
);

ALTER TABLE public.lista_compra
    ALTER COLUMN cantidad DROP NOT NULL,
    ALTER COLUMN unidad DROP NOT NULL,
    ADD CONSTRAINT ck_lista_compra_cantidad CHECK (cantidad > 0),
    ADD CONSTRAINT ck_lista_compra_cantidad_unidad CHECK ((cantidad IS NULL) = (unidad IS NULL));

COMMIT;