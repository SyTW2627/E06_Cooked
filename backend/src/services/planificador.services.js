import { pool } from '../db.js';
import { recetasQueAprovechanDespensa, cargarDespensa, cargarRecetas } from '../services/disponibilidad.service.js';
import { obtenerRecomendaciones } from './recomendaciones.service.js';
import { sumar, cantidadQueFalta } from './unidades.service.js';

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
                mp.completado,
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
        completado: fila.completado,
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

        // Platos ya completados: se conservan si el hueco sigue con la misma receta
        const completadosResultado = await client.query(
            `SELECT dia, franja, receta_id
             FROM public.menu_plato
             WHERE menu_id = $1 AND completado`,
            [menuId]
        );
        const completados = new Set(
            completadosResultado.rows.map(
                (fila) => `${fila.dia}-${fila.franja}-${Number(fila.receta_id)}`
            )
        );

        // Elimina los platos que tenga guardados
        await client.query(
            `DELETE FROM public.menu_plato
            WHERE menu_id = $1`,
            [menuId]
        );

        if (platos.length === 0) {
            await client.query(
                `DELETE FROM public.lista_compra WHERE menu_id = $1`,
                [menuId]
            );
        }

        // Guarda nuevos platos
        for (const plato of platos) {
            const sigueCompletado = plato.completado === true && completados.has(`${plato.dia}-${plato.franja}-${plato.receta_id}`);

            await client.query(
                `INSERT INTO public.menu_plato (
                    menu_id,
                    receta_id,
                    dia,
                    franja,
                    completado
                )
                VALUES ($1, $2, $3, $4, $5)`,
                [
                    menuId,
                    plato.receta_id,
                    plato.dia,
                    plato.franja,
                    sigueCompletado
                ]
            );
        }

        await client.query(`COMMIT`);
 
    } catch (error) {
        await client.query(`ROLLBACK`);
        throw error;
    } finally {
        client.release();
    }

    // Devolver el menú con el mismo formato que el GET
    return await obtenerMenuSemana(usuarioId, fechaInicio);
}

export async function obtenerPropuestas(
    usuarioId,
    { limite, excluir, priorizarDespensa, personas }
) {
    const usados = new Set(excluir);

    // Con la despensa activada: solo recetas que aprovechan lo que hay en ella
    // Sin ella: recomendaciones según los gustos del usuario
    const candidatas = priorizarDespensa
        ? await recetasQueAprovechanDespensa(usuarioId, { raciones: personas })
        : await obtenerRecomendaciones(usuarioId, {
            filtros: {},
            limite: Math.min(50, limite + excluir.length),
        });

    const propuestas = [];

    for (const receta of candidatas) {
        // El recomendador devuelve recetaId; la despensa devuelve id
        const id = Number(receta.id ?? receta.recetaId);
        if (!Number.isInteger(id) || usados.has(id)) continue;

        propuestas.push({
            id,
            titulo: receta.titulo,
            imagen_url: receta.imagen_url,
            tiempo_preparacion_min: receta.tiempo_preparacion_min,
            aprovecha_despensa: priorizarDespensa,
        });
        usados.add(id);

        if (propuestas.length === limite) break;
    }

  return propuestas;
}

const aDosDecimales = (numero) => Math.round(numero * 100) / 100;

// Calcula la lista de la compra de un menú ya guardado (sin escribir nada)
async function calcularListaCompra(usuarioId, fechaInicio, usarDespensa) {
    const menuResultado = await pool.query(
        `SELECT id, num_personas
         FROM public.menu
         WHERE usuario_id = $1 AND fecha_inicio = $2`,
        [usuarioId, fechaInicio]
    );

    const menu = menuResultado.rows[0];
    if (!menu) return null;

    const platos = await pool.query(
        `SELECT receta_id FROM public.menu_plato
         WHERE menu_id = $1 AND NOT completado`,
        [menu.id]
    );

    if (platos.rows.length === 0) return { menuId: menu.id, items: [] };

    const idsRecetas = [...new Set(platos.rows.map((fila) => Number(fila.receta_id)))];
    const recetas = await cargarRecetas(idsRecetas);
    const recetaPorId = new Map(recetas.map((receta) => [receta.id, receta]));

    // 1. Sumar los ingredientes de todos los platos.
    //    Una receta repetida en la semana cuenta cada vez que aparece.
    const porIngrediente = new Map();

    for (const fila of platos.rows) {
        const receta = recetaPorId.get(Number(fila.receta_id));
        if (!receta) continue;

        // Ajuste a las personas del menú: 2 personas con una receta de 4 raciones = la mitad
        const factor = receta.raciones > 0 ? menu.num_personas / receta.raciones : 1;

        for (const ing of receta.ingredientes) {
            let entrada = porIngrediente.get(ing.ingredienteId);
            if (!entrada) {
                entrada = { nombre: ing.nombre, lineas: [], sinCantidad: false };
                porIngrediente.set(ing.ingredienteId, entrada);
            }

            if (ing.cantidad === null) {
                entrada.sinCantidad = true;
                continue;
            }

            const necesario = { cantidad: ing.cantidad * factor, unidad: ing.unidad };

            // Se suma a una línea con unidad compatible (g con kg...).
            // Si no la hay (g con unidades), queda como línea aparte.
            let sumada = false;
            for (let i = 0; i < entrada.lineas.length; i++) {
                const total = sumar(entrada.lineas[i], necesario);
                if (total !== null) {
                    entrada.lineas[i] = total;
                    sumada = true;
                    break;
                }
            }
            if (!sumada) entrada.lineas.push(necesario);
        }
    }

    // 2. Descontar la despensa una sola vez, sobre el total de cada ingrediente
    const despensa = usarDespensa ? await cargarDespensa(usuarioId) : new Map();
    const items = [];

    for (const [ingredienteId, entrada] of porIngrediente) {
        const enDespensa = usarDespensa ? despensa.get(ingredienteId) : undefined;

        for (const linea of entrada.lineas) {
            const falta = cantidadQueFalta(linea, enDespensa);
            if (falta === null || !(falta.cantidad > 0)) continue; // la despensa lo cubre

            items.push({
                ingredienteId,
                nombre: entrada.nombre,
                cantidad: aDosDecimales(falta.cantidad),
                unidad: falta.unidad,
            });
        }

        // Ingredientes sin cantidad conocida: una sola línea, y solo si no hay otras
        // y la despensa no lo tiene
        if (
            entrada.lineas.length === 0 &&
            entrada.sinCantidad &&
            enDespensa === undefined
        ) {
            items.push({ ingredienteId, nombre: entrada.nombre, cantidad: null, unidad: null });
        }
    }

    return { menuId: menu.id, items };
}

// Calcula la lista, la guarda (sustituye a la anterior) y la devuelve
export async function generarListaCompra(usuarioId, fechaInicio, usarDespensa) {
    const calculo = await calcularListaCompra(usuarioId, fechaInicio, usarDespensa);
    if (calculo === null) return null;

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        await client.query(
            `DELETE FROM public.lista_compra WHERE menu_id = $1`,
            [calculo.menuId]
        );

        for (const item of calculo.items) {
            await client.query(
                `INSERT INTO public.lista_compra (menu_id, ingrediente_id, cantidad, unidad)
                 VALUES ($1, $2, $3, $4)`,
                [calculo.menuId, item.ingredienteId, item.cantidad, item.unidad]
            );
        }

        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }

    return obtenerListaCompra(usuarioId, fechaInicio);
}

export async function obtenerListaCompra(usuarioId, fechaInicio) {
    const resultado = await pool.query(
        `SELECT lc.id, lc.ingrediente_id, i.nombre, lc.cantidad, lc.unidad, lc.comprado
         FROM public.lista_compra lc
         JOIN public.menu m ON m.id = lc.menu_id
         JOIN public.ingredientes i ON i.id = lc.ingrediente_id
         WHERE m.usuario_id = $1 AND m.fecha_inicio = $2
         ORDER BY lc.comprado, i.nombre`,
        [usuarioId, fechaInicio]
    );

    return {
        fecha_inicio: fechaInicio,
        items: resultado.rows.map((fila) => ({
            id: fila.id,
            ingrediente_id: Number(fila.ingrediente_id),
            nombre: fila.nombre,
            cantidad: fila.cantidad === null ? null : Number(fila.cantidad),
            unidad: fila.unidad,
            comprado: fila.comprado,
        })),
    };
}

// Marca como comprado y/o cambia la cantidad de una línea de la lista
export async function actualizarItemLista(
    usuarioId,
    fechaInicio,
    itemId,
    { comprado, cantidad }
) {
    const resultado = await pool.query(
        `UPDATE public.lista_compra lc
         SET comprado = COALESCE($1::boolean, lc.comprado),
             cantidad = COALESCE($2::numeric, lc.cantidad)
         FROM public.menu m
         WHERE lc.id = $3
           AND m.id = lc.menu_id
           AND m.usuario_id = $4
           AND m.fecha_inicio = $5
         RETURNING lc.id`,
        [comprado ?? null, cantidad ?? null, itemId, usuarioId, fechaInicio]
    );

    if (resultado.rowCount === 0) return null;

    return obtenerListaCompra(usuarioId, fechaInicio);
}

// Quita una línea de la lista
export async function eliminarItemLista(usuarioId, fechaInicio, itemId) {
    const resultado = await pool.query(
        `DELETE FROM public.lista_compra lc
         USING public.menu m
         WHERE lc.id = $1
           AND m.id = lc.menu_id
           AND m.usuario_id = $2
           AND m.fecha_inicio = $3`,
        [itemId, usuarioId, fechaInicio]
    );

    if (resultado.rowCount === 0) return null;

    return obtenerListaCompra(usuarioId, fechaInicio);
}

// Descuenta de la despensa los ingredientes de los platos indicados.
// Los descuenta sobre el total, una sola vez, y devuelve cuántos ingredientes cambian.
async function descontarDeDespensa(client, usuarioId, platos, numPersonas) {
    if (platos.length === 0) return { actualizados: 0, agotados: 0 };

    const idsRecetas = [...new Set(platos.map((p) => Number(p.receta_id)))];
    const recetas = await cargarRecetas(idsRecetas);
    const recetaPorId = new Map(recetas.map((receta) => [receta.id, receta]));

    // FOR UPDATE bloquea esas filas hasta el final de la transacción
    const filas = await client.query(
        `SELECT ingrediente_id, cantidad, unidad
         FROM public.despensa
         WHERE usuario_id = $1
         FOR UPDATE`,
        [usuarioId]
    );

    const original = new Map(
        filas.rows.map((fila) => [
            Number(fila.ingrediente_id),
            {
                cantidad: fila.cantidad === null ? null : Number(fila.cantidad),
                unidad: fila.unidad,
            },
        ])
    );
    const actual = new Map([...original].map(([id, existencia]) => [id, { ...existencia }]));

    for (const plato of platos) {
        const receta = recetaPorId.get(Number(plato.receta_id));
        if (!receta) continue;

        // Ajuste a las personas del menú, igual que en la lista de la compra
        const factor = receta.raciones > 0 ? numPersonas / receta.raciones : 1;

        for (const ingrediente of receta.ingredientes) {
            const existencia = actual.get(ingrediente.ingredienteId);

            // Sin cantidad en la receta o en la despensa no se puede descontar
            if (!existencia || existencia.cantidad === null || ingrediente.cantidad === null) {
                continue;
            }

            // Lo necesario, expresado en la unidad de la despensa (null si no son compatibles)
            const usado = sumar(
                { cantidad: 0, unidad: existencia.unidad },
                { cantidad: ingrediente.cantidad * factor, unidad: ingrediente.unidad }
            );
            if (usado === null) continue;

            const restante = aDosDecimales(existencia.cantidad - usado.cantidad);

            if (restante <= 0) {
                actual.delete(ingrediente.ingredienteId); // se ha acabado
            } else {
                existencia.cantidad = restante;
            }
        }
    }

    let actualizados = 0;
    let agotados = 0;

    for (const [ingredienteId, antes] of original) {
        const despues = actual.get(ingredienteId);

        if (!despues) {
            await client.query(
                `DELETE FROM public.despensa
                 WHERE usuario_id = $1 AND ingrediente_id = $2`,
                [usuarioId, ingredienteId]
            );
            agotados++;
        } else if (despues.cantidad !== antes.cantidad) {
            await client.query(
                `UPDATE public.despensa
                 SET cantidad = $3
                 WHERE usuario_id = $1 AND ingrediente_id = $2`,
                [usuarioId, ingredienteId, despues.cantidad]
            );
            actualizados++;
        }
    }

    return { actualizados, agotados };
}

// Marca como completados un plato (hueco = { dia, franja }) o todos los de la semana (hueco = null)
// y descuenta sus ingredientes de la despensa, todo en una transacción.
async function completarPlatos(usuarioId, fechaInicio, hueco) {
    const client = await pool.connect();
    let resumen;

    try {
        await client.query('BEGIN');

        const menuResultado = await client.query(
            `SELECT id, num_personas
             FROM public.menu
             WHERE usuario_id = $1 AND fecha_inicio = $2`,
            [usuarioId, fechaInicio]
        );

        const menu = menuResultado.rows[0];
        if (!menu) {
            await client.query('ROLLBACK');
            return null;
        }

        const filtro = hueco ? 'AND dia = $2 AND franja = $3' : '';
        const parametros = hueco ? [menu.id, hueco.dia, hueco.franja] : [menu.id];

        // Solo se completan los que aún no lo estaban, así no se descuenta dos veces
        const completados = await client.query(
            `UPDATE public.menu_plato
             SET completado = TRUE
             WHERE menu_id = $1 ${filtro} AND NOT completado
             RETURNING receta_id`,
            parametros
        );

        if (hueco && completados.rows.length === 0) {
            const existe = await client.query(
                `SELECT 1 FROM public.menu_plato
                 WHERE menu_id = $1 AND dia = $2 AND franja = $3`,
                parametros
            );

            if (existe.rows.length === 0) {
                await client.query('ROLLBACK');
                return null; // ese hueco está vacío
            }
        }

        resumen = await descontarDeDespensa(
            client,
            usuarioId,
            completados.rows,
            menu.num_personas
        );

        const pendientes = await client.query(
            `SELECT 1
             FROM public.menu_plato
             WHERE menu_id = $1 AND NOT completado
             LIMIT 1`,
            [menu.id]
        );

        if (pendientes.rows.length === 0) {
            await client.query(
                `DELETE FROM public.lista_compra WHERE menu_id = $1`,
                [menu.id]
            );
        }

        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }

    return {
        menu: await obtenerMenuSemana(usuarioId, fechaInicio),
        despensa: resumen,
    };
}

export function completarPlato(usuarioId, fechaInicio, dia, franja) {
    return completarPlatos(usuarioId, fechaInicio, { dia, franja });
}

export function completarSemana(usuarioId, fechaInicio) {
    return completarPlatos(usuarioId, fechaInicio, null);
}