import { pool } from '../db.js';
import { recetasQueAprovechanDespensa } from '../services/disponibilidad.service.js';

// Comprueba que el texto sea una fecha real y caiga en Lunes.
export function validarFechaInicio(texto) {
    if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
        return false;
    }

    const fecha = new Date(`${texto}T00:00:00Z`);

    return (
        !Number.isNaN(fecha.getTime()) &&
        fecha.toISOString().slice(0,10) === texto &&
        fecha.getUTCDay() === 1
    );
}

export async function obtenerMenuSemana(usuarioId, fechaInicio) {
    const menuResultado = await pool.query(
        `SELECT id, fecha_inicio::text AS fecha_inicio, num_personas
        FROM public.menu
        WHERE usuario_id = $1 AND fecha_inicio = $2`,
        [usuarioId, fechaInicio]
    );

    const menu = menuResultado.rows[0];

    // Si esa semana aún no se ha guardado, devuelve un menú vacío
    if (!menu) {
        return { fecha_inicio: fechaInicio, num_personas: 1, platos: [] };
    }

    const platosResultado = await pool.query(
        `SELECT mp.dia,
                mp.franja,
                r.id AS receta_id,
                r.titulo,
                r.imagen_url,
                r.tiempo_preparacion_min
        FROM public.menu_plato mp
        JOIN public.recetas r ON r.id = mp.receta_id
        WHERE mp.menu_id = $1
        ORDER BY mp.dia, mp.franja`,
        [menu.id]
    );

    return {
        fecha_inicio: menu.fecha_inicio,
        num_personas: menu.num_personas,
        platos: platosResultado.rows.map((fila) => ({
        dia: fila.dia,
        franja: fila.franja,
        receta: {
            id: fila.receta_id,
            titulo: fila.titulo,
            imagen_url: fila.imagen_url,
            tiempo_preparacion_min: fila.tiempo_preparacion_min,
        },
        })),
    };
}

export async function guardarMenuSemana(
    usuarioId,
    fechaInicio,
    numPersonas,
    platos
) {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // Crear menú o actualizar si ya existe
        const menuResultado = await client.query(
            `INSERT INTO public.menu (
                usuario_id,
                fecha_inicio,
                num_personas
            )
            VALUES ($1, $2, $3)
            ON CONFLICT (usuario_id, fecha_inicio)
            DO UPDATE SET num_personas = EXCLUDED.num_personas
            RETURNING id`,
            [usuarioId, fechaInicio, numPersonas]
        );

        const menuId = menuResultado.rows[0].id;

        // Elimina los platos que tenga guardados
        await client.query(
            `DELETE FROM public.menu_plato
            WHERE menu_id = $1`,
            [menuId]
        );

        // Guarda nuevos platos
        for (const plato of platos) {
            await client.query(
                `INSERT INTO public.menu_plato (
                menu_id,
                receta_id,
                dia,
                franja
                )
                VALUES ($1, $2, $3, $4)`,
                [
                    menuId,
                    plato.receta_id,
                    plato.dia,
                    plato.franja
                ]
            );
        }

        await client.query(`COMMIT`);

        // Devolver el menú con el mismo formato que el GET
        return await obtenerMenuSemana(usuarioId, fechaInicio);
 
    } catch (error) {
        await client.query(`ROLLBACK`);
        throw error;
    } finally {
        client.release();
    }
}

export async function obtenerPropuestas(
    usuarioId,
    { limite, excluir, priorizarDespensa, personas }
) {
    const propuestas = [];
    const usados = new Set(excluir);

    // Recetas que aprovechan despensa de mejor a peor
    if (priorizarDespensa) {
        const aprovechan = await recetasQueAprovechanDespensa(usuarioId, { raciones: personas });

        for (const receta of aprovechan) {
            const id = Number(receta.id);
            if (usados.has(id)) continue;

            propuestas.push({
                id,
                titulo: receta.titulo,
                imagen_url: receta.imagen_url,
                tiempo_preparacion_min: receta.tiempo_preparacion_min,
                aprovecha_despensa: true,
            });
            usados.add(id);

            if (propuestas.length === limite) break;
        }
    }

    // Si faltan, completamos con recetas del catálogo al azar
    const faltan = limite - propuestas.length;

    if (faltan > 0) {
        const resultado = await pool.query(
            `SELECT id, titulo, imagen_url, tiempo_preparacion_min
            FROM public.recetas
            WHERE id <> ALL($1::bigint[])
            LIMIT $2`,
            [Array.from(usados), faltan]
        );

        for (const fila of resultado.rows) {
            propuestas.push({
                id: Number(fila.id),
                titulo: fila.titulo,
                imagen_url: fila.imagen_url,
                tiempo_preparacion_min: fila.tiempo_preparacion_min,
                aprovecha_despensa: false,
            });
        }
    }

    return propuestas;
    
}