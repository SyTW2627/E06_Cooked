-- Solo para la BD de la CI: sin ellos, crear una receta consultaría DeepL y USDA con claves falsas.

INSERT INTO public.ingredientes (nombre, kcal_100g, proteinas_100g, hidratos_100g, azucares_100g, grasas_100g, gramos_por_unidad)
SELECT 'Arroz', NULL, NULL, NULL, NULL, NULL, NULL
WHERE NOT EXISTS (SELECT 1 FROM public.ingredientes WHERE lower(nombre) = 'arroz');

INSERT INTO public.ingredientes (nombre, kcal_100g, proteinas_100g, hidratos_100g, azucares_100g, grasas_100g, gramos_por_unidad)
SELECT 'Sal', NULL, NULL, NULL, NULL, NULL, NULL
WHERE NOT EXISTS (SELECT 1 FROM public.ingredientes WHERE lower(nombre) = 'sal');
