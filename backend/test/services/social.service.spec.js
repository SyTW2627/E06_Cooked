import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn());

vi.mock('../../src/db.js', () => ({
  pool: { query },
}));

import * as social from '../../src/services/social.service.js';

describe('Servicio social', () => {
  beforeEach(() => vi.resetAllMocks());

  async function comprobar(llamada, filas, esperado, parametros) {
    query.mockResolvedValueOnce({ rows: filas });

    await expect(llamada()).resolves.toEqual(esperado);
    expect(query).toHaveBeenLastCalledWith(expect.any(String), parametros);
  }

  it('consulta, crea y elimina amistades, solicitudes y recetas compartidas', async () => {
    const fila = { id: 1 };
    const recibida = { id: 2, direccion: 'recibida' };
    const enviada = { id: 3, direccion: 'enviada' };

    await comprobar(() => social.buscarUsuarios(7, 'ana'), [fila], [fila], [7, 'ana']);
    await comprobar(() => social.listarAmigos(7), [fila], [fila], [7]);
    await comprobar(() => social.enviarSolicitud(7, 8), [fila], fila, [7, 8]);
    await comprobar(() => social.listarSolicitudes(7), [recibida, enviada], { recibidas: [recibida], enviadas: [enviada] }, [7]);
    await comprobar(() => social.aceptarSolicitud(2, 7), [], undefined, [2, 7]);
    await comprobar(() => social.eliminarSolicitudPendiente(2, 7), [fila], fila, [2, 7]);
    await comprobar(() => social.eliminarAmistad(4, 7), [fila], fila, [4, 7]);
    await comprobar(() => social.compartirReceta(7, 8, 9), [fila], fila, [7, 8, 9]);
    await comprobar(() => social.eliminarRecetaCompartida(5, 7), [], undefined, [5, 7]);

    query.mockResolvedValueOnce({ rows: [{ total: '25' }] });
    await comprobar(() => social.listarRecetasCompartidas(7, 9), [fila],
      { recibidas: [fila], total: 25, pagina: 3, total_paginas: 3 }, [7, 10, 20]);

    query.mockResolvedValueOnce({ rows: [{ total: '0' }] });
    await comprobar(() => social.listarRecetasCompartidas(7), [],
      { recibidas: [], total: 0, pagina: 1, total_paginas: 1 }, [7, 10, 0]);
  });
});
