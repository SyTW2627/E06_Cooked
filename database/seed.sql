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
    id,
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
    (1, 1, 'Salmón al horno', 'Lomos de salmón al horno con limón.', NULL, 2, 25, 'media', 0.00, 0, now(), now()),
    (2, 1, 'Arroz cremoso con setas', 'Un plato cremoso y reconfortante para cualquier día de la semana.', NULL, 2, 30, 'facil', 0.00, 0, now(), now()),
    (3, 2, 'Tortilla de espinacas', 'Tortilla española jugosa con espinacas y cebolla.', NULL, 2, 15, 'facil', 0.00, 0, now(), now()),
    (4, 1, 'Pasta al pesto', 'Pasta con salsa de albahaca, piñones y parmesano.', NULL, 2, 25, 'facil', 0.00, 0, now(), now()),
    (5, 1, 'Crema de calabaza', 'Crema suave de calabaza con un toque de nata.', NULL, 4, 35, 'facil', 0.00, 0, now(), now());
    
SELECT setval(pg_get_serial_sequence('public.recetas', 'id'), (SELECT max(id) FROM public.recetas));