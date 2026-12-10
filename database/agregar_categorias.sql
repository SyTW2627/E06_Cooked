-- Inserta las categorías por nombre, sin ids: se puede ejecutar varias veces.
-- ON CONFLICT DO NOTHING se apoya en el índice único uq_categorias_nombre (lower(nombre)).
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
