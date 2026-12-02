-- Valores por 100 g de parte comestible.
-- gramos_por_unidad se utiliza cuando la receta expresa la cantidad en "ud".

INSERT INTO public.ingredientes AS ingrediente (
    nombre,
    kcal_100g,
    proteinas_100g,
    hidratos_100g,
    azucares_100g,
    grasas_100g,
    gramos_por_unidad
)
VALUES
    -- Nombre            kcal   Proteínas  Hidratos  Azúcares  Grasas  g/ud
    ('Gofio',            376,     7.70,     74.00,     0.80,   3.60,  NULL),
    ('Papas',             77,     2.05,     17.49,     0.82,   0.09,   213),
    ('Piña de millo',     86,     3.27,     18.70,     6.26,   1.35,   102)
ON CONFLICT (lower(nombre)) DO UPDATE
SET
    kcal_100g         = EXCLUDED.kcal_100g,
    proteinas_100g    = EXCLUDED.proteinas_100g,
    hidratos_100g     = EXCLUDED.hidratos_100g,
    azucares_100g     = EXCLUDED.azucares_100g,
    grasas_100g       = EXCLUDED.grasas_100g,
    gramos_por_unidad = COALESCE(
        ingrediente.gramos_por_unidad,
        EXCLUDED.gramos_por_unidad
    )
RETURNING
    id, nombre, kcal_100g, proteinas_100g, hidratos_100g,
    azucares_100g, grasas_100g, gramos_por_unidad;