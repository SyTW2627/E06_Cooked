INSERT INTO public.usuarios (
    correo,
    contrasena_hash,
    nombre_usuario,
    nombre_visible
) VALUES (
    'prueba@gmail.com',
    '$argon2id$v=19$m=65536,p=4,t=3$2N4VHtQ9Le8rw0hjMrBKXg$/a9dLwo5Lmlem2Sv4BVjUe4or3E8mlbfYmxq6yKN6Fc',
    'prueba',
    'TestR'
);

INSERT INTO public.usuarios (
    correo,
    contrasena_hash,
    nombre_usuario,
    nombre_visible
) VALUES (
    'test@example.com',
    '$argon2id$v=19$m=65536,p=4,t=3$2/aFHEH5Rg7pcRHWFyFDkQ$y4vNJhjyCEdc7gJHQyyS5p8MSxxuVq4twfrinoSI+X8',
    'test',
    'Test'
);

INSERT INTO public.recetas (
    autor_id,
    titulo,
    descripcion,
    imagen_url,
    raciones,
    tiempo_preparacion_min,
    dificultad,
    valoracion_media,
    num_resenas,
    creado_en,
    actualizado_en
) VALUES
    (1, 'Salmón al horno', 'Lomos de salmón al horno con limón.', NULL, 2, 25, 'media', 0.00, 0, now(), now()),
    (1, 'Arroz cremoso con setas', 'Un plato cremoso y reconfortante para cualquier día de la semana.', NULL, 2, 30, 'facil', 0.00, 0, now(), now()),
    (2, 'Tortilla de espinacas', 'Tortilla española jugosa con espinacas y cebolla.', NULL, 2, 15, 'facil', 0.00, 0, now(), now()),
    (1, 'Pasta al pesto', 'Pasta con salsa de albahaca, piñones y parmesano.', NULL, 2, 25, 'facil', 0.00, 0, now(), now()),
    (1, 'Gazpacho andaluz', 'Sopa fría de tomate, pimiento y pepino. Refrescante y muy ligera.', NULL, 4, 35, 'facil', 0.00, 0, now(), now()),
    (1, 'Pasta al pesto', 'Pasta con salsa de albahaca, piñones y parmesano.', NULL, 4, 35, 'facil', 0.00, 0, now(), now());
    (2, 'Ensalada de espinacas, fresas y queso fresco', 'Contraste dulce y salado con espinacas tiernas, fresas y piñones tostados.', NULL, 4, 35, 'facil', 0.00, 0, now(), now());
    (1, 'Gambas al ajillo', 'Tapa clásica en cazuela de barro: gambas, ajo y buen aceite.', NULL, 4, 35, 'facil', 0.00, 0, now(), now());
    (1, 'Tortilla de espinacas casera', 'Tortilla jugosa con espinacas y cebolla', NULL, 4, 35, 'facil', 0.00, 0, now(), now());
    (1, 'Lentejas estofadas con chorizo', 'Plato de cuchara de toda la vida, con verduras, papas y chorizo.', NULL, 4, 35, 'facil', 0.00, 0, now(), now());
    (1, 'Pollo al curry con leche de coco', 'Curry suave y cremoso servido con arroz blanco.', NULL, 4, 35, 'facil', 0.00, 0, now(), now());
    (1, 'Tortilla de papas con cebolla', 'Tortilla jugosa por dentro, con papas confitadas y cebolla.', NULL, 4, 35, 'facil', 0.00, 0, now(), now());
    (1, 'Bizcocho de yogur', 'El bizcocho más fácil: se mide todo con el vaso del yogur.', NULL, 4, 35, 'facil', 0.00, 0, now(), now());
    (1, 'Salmón con verduras en papillote', 'Salmón al horno envuelto con calabacín y zanahoria: se hace solo y no mancha.', NULL, 4, 35, 'facil', 0.00, 0, now(), now());

INSERT INTO public.ingredientes (nombre, kcal_100g, proteinas_100g, hidratos_100g, azucares_100g, grasas_100g, gramos_por_unidad)
SELECT 'Arroz', NULL, NULL, NULL, NULL, NULL, NULL
WHERE NOT EXISTS (SELECT 1 FROM public.ingredientes WHERE lower(nombre) = 'arroz');

INSERT INTO public.ingredientes (nombre, kcal_100g, proteinas_100g, hidratos_100g, azucares_100g, grasas_100g, gramos_por_unidad)
SELECT 'Sal', NULL, NULL, NULL, NULL, NULL, NULL
WHERE NOT EXISTS (SELECT 1 FROM public.ingredientes WHERE lower(nombre) = 'sal');


INSERT INTO public.categorias (nombre)
VALUES
    ('Rápidas'),
    ('Comida reconfortante'),
    ('Ligeras'),
    ('Pasta'),
    ('Arroces'),
    ('Sopas y cremas'),
    ('Carnes'),
    ('Pescados'),
    ('Ensaladas'),
    ('Postres'),
    ('Desayunos'),
    ('Aperitivos y tapas'),
    ('Cenas'),
    ('Guisos y potajes'),
    ('Verduras'),
    ('Legumbres'),
    ('Mojos y salsas'),
    ('Panes y masas'),
    ('Vegetarianas'),
    ('Veganas'),
    ('Cocina canaria')
ON CONFLICT DO NOTHING;
