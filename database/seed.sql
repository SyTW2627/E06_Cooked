INSERT INTO public.usuarios (
    correo,
    contrasena_hash,
    nombre_usuario,
    nombre_visible
) VALUES (
    'prueba@gmail.com',
    '$argon2id$v=19$m=65536,p=4,t=3$2N4VHtQ9Le8rw0hjMrBKXg$/a9dLwo5Lmlem2Sv4BVjUe4or3E8mlbfYmxq6yKN6Fc',
    'prueba',
    'Prueba'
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