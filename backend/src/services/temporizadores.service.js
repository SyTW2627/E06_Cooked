import { pool } from '../db.js';

const MAX_SEGUNDOS = 2147483647;

function errorOperacion(status, mensaje) {
  return Object.assign(new Error(mensaje), { status });
}

export function obtenerTemporizador(usuarioId, preparacionId, pasoId) {
  return operarTemporizador(
    usuarioId,
    preparacionId,
    pasoId,
    'consultar'
  );
}

export function iniciarTemporizador(usuarioId, preparacionId, pasoId) {
  return operarTemporizador(
    usuarioId,
    preparacionId,
    pasoId,
    'iniciar'
  );
}

export function pausarTemporizador(usuarioId, preparacionId, pasoId) {
  return operarTemporizador(
    usuarioId,
    preparacionId,
    pasoId,
    'pausar'
  );
}

export function ampliarTemporizador(
  usuarioId,
  preparacionId,
  pasoId,
  minutos
) {
  if (
    !Number.isInteger(minutos) ||
    minutos < 1 ||
    minutos > 1440
  ) {
    throw errorOperacion(
      400,
      'Los minutos adicionales deben ser un entero entre 1 y 1440.'
    );
  }

  return operarTemporizador(
    usuarioId,
    preparacionId,
    pasoId,
    'ampliar',
    minutos * 60
  );
}

function segundosRestantes(temporizador, ahora) {
  if (temporizador.estado !== 'en_marcha') {
    return temporizador.restantes_segundos;
  }

  return Math.min(
    temporizador.duracion_segundos,
    Math.max(
      0,
      Math.ceil(
        (new Date(temporizador.termina_en).getTime() - ahora.getTime())
          / 1000
      )
    )
  );
}

async function guardarTemporizador(client, temporizador) {
  const resultado = await client.query(
    `UPDATE public.preparacion_temporizadores
     SET duracion_segundos = $2,
         restantes_segundos = $3,
         estado = $4,
         termina_en = $5
     WHERE paso_id = $1
     RETURNING
       paso_id,
       duracion_segundos,
       restantes_segundos,
       estado,
       termina_en,
       actualizado_en`,
    [
      temporizador.paso_id,
      temporizador.duracion_segundos,
      temporizador.restantes_segundos,
      temporizador.estado,
      temporizador.termina_en,
    ]
  );

  return resultado.rows[0];
}

async function operarTemporizador(
  usuarioId,
  preparacionId,
  pasoId,
  accion,
  segundosAdicionales = 0
) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Mismo orden de bloqueo que al completar un paso:
    // preparación, paso y temporizador.
    const resultadoPreparacion = await client.query(
      `SELECT estado, paso_actual
       FROM public.preparaciones
       WHERE id = $1 AND usuario_id = $2
       FOR UPDATE`,
      [preparacionId, usuarioId]
    );

    const preparacion = resultadoPreparacion.rows[0];

    if (!preparacion) {
      throw errorOperacion(404, 'Preparación no encontrada.');
    }

    const resultadoPaso = await client.query(
      `SELECT id, numero, temporizador_segundos, completado_en
       FROM public.preparacion_pasos
       WHERE id = $1 AND preparacion_id = $2
       FOR UPDATE`,
      [pasoId, preparacionId]
    );

    const paso = resultadoPaso.rows[0];

    if (!paso) {
      throw errorOperacion(404, 'Paso no encontrado.');
    }

    if (accion !== 'consultar') {
      if (preparacion.estado !== 'en_curso') {
        throw errorOperacion(
          409,
          'La preparación debe estar en curso para usar el temporizador.'
        );
      }

      if (
        paso.numero !== preparacion.paso_actual ||
        paso.completado_en !== null
      ) {
        throw errorOperacion(
          409,
          'Solo puedes modificar el temporizador del paso actual pendiente.'
        );
      }
    }

    const resultadoTemporizador = await client.query(
      `SELECT
         paso_id,
         duracion_segundos,
         restantes_segundos,
         estado,
         termina_en,
         actualizado_en
       FROM public.preparacion_temporizadores
       WHERE paso_id = $1
       FOR UPDATE`,
      [pasoId]
    );

    let temporizador = resultadoTemporizador.rows[0];

    const resultadoHora = await client.query(
      'SELECT clock_timestamp() AS ahora'
    );

    const ahora = new Date(resultadoHora.rows[0].ahora);

    if (!temporizador) {
      if (
        accion === 'consultar' &&
        paso.temporizador_segundos === null
      ) {
        await client.query('COMMIT');

        return {
          temporizador: null,
          servidor_ahora: ahora.toISOString(),
        };
      }

      throw errorOperacion(
        409,
        paso.temporizador_segundos === null
          ? 'Este paso no tiene temporizador.'
          : 'No se encontró el temporizador de este paso.'
      );
    }

    let restantes = segundosRestantes(temporizador, ahora);

    // Reconoce el vencimiento aunque el usuario hubiera cerrado la pantalla.
    if (
      temporizador.estado === 'en_marcha' &&
      restantes === 0
    ) {
      temporizador = await guardarTemporizador(client, {
        ...temporizador,
        estado: 'finalizado',
        restantes_segundos: 0,
        termina_en: null,
      });
    }

    if (accion === 'iniciar') {
      if (temporizador.estado === 'finalizado') {
        throw errorOperacion(
          409,
          'El temporizador ha terminado. Añade minutos si necesitas más tiempo.'
        );
      }

      // Repetir la petición no reinicia una cuenta que ya está funcionando.
      if (temporizador.estado !== 'en_marcha') {
        temporizador = await guardarTemporizador(client, {
          ...temporizador,
          estado: 'en_marcha',
          termina_en: new Date(
            ahora.getTime() + restantes * 1000
          ),
        });
      }
    } else if (accion === 'pausar') {
      if (temporizador.estado === 'listo') {
        throw errorOperacion(
          409,
          'Primero debes iniciar el temporizador.'
        );
      }

      if (temporizador.estado === 'en_marcha') {
        temporizador = await guardarTemporizador(client, {
          ...temporizador,
          estado: 'pausado',
          restantes_segundos: restantes,
          termina_en: null,
        });
      }

      // Si ya estaba pausado o ha terminado, devuelve su estado actual.
    } else if (accion === 'ampliar') {
      const nuevaDuracion =
        temporizador.duracion_segundos + segundosAdicionales;

      if (nuevaDuracion > MAX_SEGUNDOS) {
        throw errorOperacion(
          400,
          'La duración del temporizador supera el máximo permitido.'
        );
      }

      const nuevosRestantes = restantes + segundosAdicionales;
      const enMarcha = temporizador.estado === 'en_marcha';
      let estado;

      if (temporizador.estado === 'finalizado') {
        estado = 'pausado';
      } else {
        estado = temporizador.estado;
      }

      temporizador = await guardarTemporizador(client, {
        ...temporizador,
        duracion_segundos: nuevaDuracion,
        restantes_segundos: nuevosRestantes,

        // Si había terminado, queda pausado con el tiempo añadido.
        // El usuario decide cuándo volver a iniciarlo.
        estado,

        // Amplía la fecha existente sin perder fracciones de segundo.
        termina_en: enMarcha
          ? new Date(
              new Date(temporizador.termina_en).getTime()
                + segundosAdicionales * 1000
            )
          : null,
      });
    }

    restantes = segundosRestantes(temporizador, ahora);

    await client.query('COMMIT');

    return {
      temporizador: {
        ...temporizador,
        restantes_segundos: restantes,
      },
      servidor_ahora: ahora.toISOString(),
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}