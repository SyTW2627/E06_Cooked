import { pool } from '../db.js';   


// GET
export async function obtenerReceta(id) {
  //receta y datos autor
  const receta = await pool.query(
    `SELECT r.id, r.titulo, r.descripcion, r.imagen_url, r.raciones,
            r.tiempo_preparacion_min, r.dificultad,
            r.valoracion_media::float8 AS valoracion_media,
            r.num_resenas, r.creado_en,
            u.id AS autor_id, u.nombre_visible, u.avatar_url
       FROM recetas r
       LEFT JOIN usuarios u ON u.id = r.autor_id
      WHERE r.id = $1`,
    [id]
  );
  if (receta.rows.length === 0) return null;

  //ingredientes
  const ingredientes = await pool.query(
    `SELECT i.id, i.nombre, ri.cantidad::float8 AS cantidad, ri.unidad
       FROM receta_ingredientes ri
       JOIN ingredientes i ON i.id = ri.ingrediente_id
      WHERE ri.receta_id = $1
      ORDER BY i.nombre`,
    [id]
  );

  //pasos
  const pasos = await pool.query(
    `SELECT numero, instruccion
       FROM pasos_receta
      WHERE receta_id = $1
      ORDER BY numero`,
    [id]
  );

  //categorias
   const categorias = await pool.query(
    `SELECT c.id, c.nombre
       FROM receta_categorias rc
       JOIN categorias c ON c.id = rc.categoria_id
      WHERE rc.receta_id = $1
      ORDER BY c.id`,
    [id]
  );

  const { autor_id, nombre_visible, avatar_url, ...datosReceta } = receta.rows[0];
  return {
    ...datosReceta,
    autor: { id: autor_id, nombre_visible, avatar_url },
    ingredientes: ingredientes.rows,
    pasos: pasos.rows,
    categorias: categorias.rows,
  };
}

//module.exports = { obtenerReceta };

// GET catalogo
export async function listarRecetas({ q, categorias, tiempoMax, pagina, limite }) {
  const condiciones = [];
  const valores = [];

  if (q) {
    const texto = q.replace(/[\\%_]/g, '\\$&');
    valores.push(`%${texto}%`);
    condiciones.push(`r.titulo ILIKE $${valores.length}`);
  }
  if (tiempoMax !== null) {
    valores.push(tiempoMax);
    condiciones.push(`r.tiempo_preparacion_min <= $${valores.length}`);
  }
  for (const idCategoria of categorias) {
  valores.push(idCategoria);
  condiciones.push(
    `r.id IN (SELECT receta_id FROM receta_categorias WHERE categoria_id = $${valores.length})`
  );
}

  const where = condiciones.length > 0 ? 'WHERE ' + condiciones.join(' AND ') : '';

  const conteo = await pool.query(`SELECT COUNT(*) AS total FROM recetas r ${where}`, valores);

  const offset = (pagina - 1) * limite;
  const lista = await pool.query(
    `SELECT r.id, r.titulo, r.imagen_url, r.tiempo_preparacion_min, r.dificultad,
            r.valoracion_media::float8 AS valoracion_media, r.num_resenas
       FROM recetas r
       ${where}
      ORDER BY r.valoracion_media DESC, r.num_resenas DESC, r.id
      LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}`,
    [...valores, limite, offset]
  );

  return { items: lista.rows, total: conteo.rows[0].total, pagina, limite };
}

//POST
export async function crearReceta(autorId, datos) {
  const {rows} = await pool.query(
    `INSERT INTO recetas (autor_id, titulo, descripcion, raciones, tiempo_preparacion_min, dificultad)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
     [autorId, datos.titulo, datos.descripcion, datos.raciones, datos.tiempo_preparacion_min, datos.dificultad]
  );
  const recetaId = rows[0].id;

  //pasos
  for (let i = 0; i < datos.pasos.length; i++) {
    await pool.query(
      `INSERT INTO pasos_receta (receta_id, numero, instruccion)
      VALUES ($1, $2, $3)`,
      [recetaId, i+1, datos.pasos[i]]        
    );
  }

  return recetaId;
}