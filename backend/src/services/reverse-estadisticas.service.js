import { pool } from '../db.js';

export async function obtenerEstadisticasReverse(
  usuarioId,
  periodo = '7'
) {
  const resultado = await pool.query(
    `
    WITH historial AS (
      SELECT
        p.id,
        p.finalizado_en,
        n.kcal_racion,
        n.proteinas_racion,
        n.hidratos_racion,
        n.grasas_racion,
        n.azucares_racion
      FROM public.preparaciones p
      LEFT JOIN public.recetas_nutricion n
        ON n.receta_id = p.receta_id
      WHERE p.usuario_id = $1
        AND p.estado = 'finalizada'
        AND p.finalizado_en IS NOT NULL
        AND (
          $2::text = 'all'
          OR p.finalizado_en >= CURRENT_DATE - INTERVAL '6 days'
        )
    ),

    analizadas AS (
      SELECT *
      FROM historial
      WHERE kcal_racion IS NOT NULL
        AND proteinas_racion IS NOT NULL
        AND hidratos_racion IS NOT NULL
        AND grasas_racion IS NOT NULL
        AND azucares_racion IS NOT NULL
    ),

    evolucion AS (
      SELECT
        TO_CHAR(
          DATE_TRUNC(
            CASE WHEN $2 = 'all' THEN 'month' ELSE 'day' END,
            finalizado_en
          ),
          'YYYY-MM-DD'
        ) AS fecha,

        COUNT(*)::integer AS preparaciones,

        ROUND(AVG(kcal_racion)::numeric, 2)::float8
          AS kcal_racion,

        ROUND(AVG(proteinas_racion)::numeric, 2)::float8
          AS proteinas_racion,

        ROUND(AVG(hidratos_racion)::numeric, 2)::float8
          AS hidratos_racion,

        ROUND(AVG(grasas_racion)::numeric, 2)::float8
          AS grasas_racion,

        ROUND(AVG(azucares_racion)::numeric, 2)::float8
          AS azucares_racion

      FROM analizadas
      GROUP BY 1
    )

    SELECT
      (SELECT COUNT(*)::integer FROM historial)
        AS preparaciones_totales,

      COUNT(*)::integer AS preparaciones_analizadas,

      JSON_BUILD_OBJECT(
        'kcal_racion',
          ROUND(AVG(kcal_racion)::numeric, 2)::float8,

        'proteinas_racion',
          ROUND(AVG(proteinas_racion)::numeric, 2)::float8,

        'hidratos_racion',
          ROUND(AVG(hidratos_racion)::numeric, 2)::float8,

        'grasas_racion',
          ROUND(AVG(grasas_racion)::numeric, 2)::float8,

        'azucares_racion',
          ROUND(AVG(azucares_racion)::numeric, 2)::float8
      ) AS medias,

      COALESCE(
        (
          SELECT JSON_AGG(e ORDER BY e.fecha)
          FROM evolucion e
        ),
        '[]'::json
      ) AS evolucion

    FROM analizadas
    `,
    [usuarioId, periodo]
  );

  return {
    periodo,
    ...resultado.rows[0],
  };
}