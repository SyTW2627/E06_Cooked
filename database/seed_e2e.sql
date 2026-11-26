-- Ingredientes para los tests E2E de recetas y reseñas (SCRUM-113).
-- Solo se carga en la base de datos de la CI (cooked_test), después de seed.sql.
-- Sin ellos no se puede crear una receta en la CI: un ingrediente que no está en la
-- tabla se consulta en DeepL y USDA, y allí las claves son falsas.
-- Los nutrientes quedan a NULL (calcularNutricion ya ignora los null).
-- Si el ingrediente ya existe (sin distinguir mayúsculas), no se inserta otra vez.

INSERT INTO public.ingredientes (nombre, kcal_100g, proteinas_100g, hidratos_100g, azucares_100g, grasas_100g, gramos_por_unidad)
SELECT 'Arroz', NULL, NULL, NULL, NULL, NULL, NULL
WHERE NOT EXISTS (SELECT 1 FROM public.ingredientes WHERE lower(nombre) = 'arroz');

INSERT INTO public.ingredientes (nombre, kcal_100g, proteinas_100g, hidratos_100g, azucares_100g, grasas_100g, gramos_por_unidad)
SELECT 'Sal', NULL, NULL, NULL, NULL, NULL, NULL
WHERE NOT EXISTS (SELECT 1 FROM public.ingredientes WHERE lower(nombre) = 'sal');
