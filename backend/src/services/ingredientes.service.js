import { pool } from '../db.js'

async function traducirIngles(nombre) {
  const respuesta = await fetch(process.env.DEEPL_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `DeepL-Auth-Key ${process.env.DEEPL_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text: [nombre], source_lang: 'ES', target_lang: 'EN' }),
    signal: AbortSignal.timeout(5000), // 5 segundos
  });

  if (!respuesta.ok) throw new Error(`DeepL respondió ${respuesta.status}: ${await respuesta.text()}`);

  const datos = await respuesta.json();
  return datos.translations[0].text;
}

export async function get_caloriasIngredientes(nombre) {
  const ingles = await traducirIngles(nombre);

  const respuesta = await fetch(
    `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${process.env.USDA_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: ingles, dataType: ['Foundation', 'SR Legacy'], pageSize: 200 }),
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!respuesta.ok) throw new Error(`USDA respondió ${respuesta.status}: ${await respuesta.text()}`);
  const { foods } = await respuesta.json();

  // Normalizar: minúsculas, sin signos, en singular y sin importar el orden de las palabras
  const singular = (p) => (p.length > 3 && p.endsWith('s') && !p.endsWith('ss') ? p.slice(0, -1) : p);
  const palabrasDe = (texto) =>
    [...new Set(texto.toLowerCase().split(/[^a-z]+/).filter(Boolean).map(singular))];
  const clave = (texto) => palabrasDe(texto).sort().join(' ');
  const claveBuscada = clave(ingles);
  if (!claveBuscada) return null;

  // USDA escribe los nombres de lo general a lo específico: "Milk, whole, 3.25% milkfat".
  // Nivel 3: el primer trozo es exactamente lo buscado.
  // Nivel 2: está en el segundo trozo ("Spices, basil, dried") o en los dos primeros juntos ("Oil, olive").
  const nivel = (descripcion) => {
    const trozos = descripcion.split(',').map((t) => t.trim());
    if (clave(trozos[0]) === claveBuscada) return 3;
    if (trozos.length > 1 && clave(trozos.slice(0, 2).join(' ')) === claveBuscada) return 2;
    if (trozos.length > 1 && clave(trozos[1]) === claveBuscada) return 2;
    return 0;
  };

  const mejor = Math.max(0, ...foods.map((f) => nivel(f.description)));
  if (mejor < 2) return null; // el ingrediente no existe

    const coincidentes = foods.filter((f) => nivel(f.description) === mejor);

  const kcalDe = (f) => {
    const energia =
      f.foodNutrients.find((n) => n.nutrientId === 1008) ??
      f.foodNutrients.find((n) => n.nutrientName?.startsWith('Energy') && n.unitName === 'KCAL');
    return energia?.value ?? null;
  };

    // Busca un nutriente de un alimento por su nombre en USDA (con una expresión regular)
  const valor = (f, patron) => {
    const n = f.foodNutrients.find((x) => patron.test(x.nutrientName ?? ''));
    return typeof n?.value === 'number' ? n.value : null;
  };

  // Se elige el alimento "mediano" en calorías y se usan TODOS sus valores,
  // para que kcal, proteínas, hidratos y grasas sean coherentes entre sí
  const conKcal = coincidentes
    .map((f) => ({ f, kcal: kcalDe(f) }))
    .filter((x) => typeof x.kcal === 'number')
    .sort((a, b) => a.kcal - b.kcal);

  if (conKcal.length === 0) {
    return { ingles, nutrientes: null, basado_en: 0, ejemplo: coincidentes[0].description };
  }

  const mediano = conKcal[Math.floor(conKcal.length / 2)].f;

  return {
    ingles,
    nutrientes: {
      kcal_100g: kcalDe(mediano),
      proteinas_100g: valor(mediano, /^protein/i),
      hidratos_100g: valor(mediano, /^carbohydrate/i),
      azucares_100g: valor(mediano, /^(total sugars|sugars, total)/i),
      grasas_100g: valor(mediano, /^total lipid/i),
    },
    basado_en: conKcal.length,
    ejemplo: mediano.description,
  };
} // Si falla algún servicio lanza un error. Si el ingrediente no existe devuelve null.


// Comprueba con las APIs los ingredientes que todavía no están en el catálogo.
// Devuelve un Map (nombre en minúsculas → valores nutricionales).
// Se llama ANTES de abrir la transacción.
// Lanza INGREDIENTE_NO_EXISTE si USDA no lo reconoce, o SERVICIO_NO_DISPONIBLE si falla una API.
export async function calcularIngredientesNuevos(ingredientes) {
  const nuevos = new Map();

  for (const ing of ingredientes) {
    const nombre = ing.nombre.trim();
    if (nuevos.has(nombre.toLowerCase())) continue; // repetido en la misma receta

    const existente = await pool.query(
      `SELECT 1 FROM ingredientes WHERE lower(nombre) = lower($1)`,
      [nombre]
    );
    if (existente.rows.length > 0) continue; // ya está en el catálogo: no se consulta nada

    console.log('Consultando APIs para el ingrediente:', nombre);

    let datos;
    try {
      datos = await get_caloriasIngredientes(nombre);
    } catch (error) {
      console.error('Fallo al consultar las APIs:', error.message);
      const e = new Error('Servicio de ingredientes no disponible');
      e.codigo = 'SERVICIO_NO_DISPONIBLE';
      throw e;
    }

    if (datos === null) {
      const e = new Error('Ingrediente inexistente');
      e.codigo = 'INGREDIENTE_NO_EXISTE';
      e.ingrediente = nombre;
      throw e;
    }

    nuevos.set(nombre.toLowerCase(), datos.nutrientes ?? {});
  }

  return nuevos;
}