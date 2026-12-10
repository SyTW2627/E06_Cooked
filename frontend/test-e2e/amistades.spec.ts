import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { BASE, cabeceras, crearUsuario, iniciarSesion, type UsuarioE2E } from './usuarios-e2e';

async function limpiarRelaciones(api: APIRequestContext, usuario: UsuarioE2E): Promise<void> {
  const { amigos } = await (await api.get(`${BASE}/api/social/amigos`, { headers: cabeceras(usuario) })).json();
  for (const amigo of amigos) {
    await api.delete(`${BASE}/api/social/amigos/${amigo.amistad_id}`, { headers: cabeceras(usuario) });
  }
  const { recibidas, enviadas } = await (await api.get(`${BASE}/api/social/solicitudes`, { headers: cabeceras(usuario) })).json();
  for (const solicitud of [...recibidas, ...enviadas]) {
    await api.delete(`${BASE}/api/social/solicitudes/${solicitud.id}`, { headers: cabeceras(usuario) });
  }
}

async function cambiarDeUsuario(page: Page, usuario: UsuarioE2E): Promise<void> {
  await page.evaluate(() => localStorage.clear());
  await iniciarSesion(page, usuario);
  await page.goto(`${BASE}/perfil`);
}

const comunidad = (page: Page) => page.getByRole('region', { name: 'Mi comunidad' });
const persona = (page: Page, usuario: UsuarioE2E) =>
  comunidad(page).getByRole('listitem').filter({ hasText: usuario.nombre_visible });

test.describe('Amistades', () => {
  test('un usuario envía una solicitud y el otro la acepta', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const ana = await crearUsuario(api, 'ana');
    const beto = await crearUsuario(api, 'beto');

    try {
      await iniciarSesion(page, ana);
      await page.goto(`${BASE}/perfil`);
      await comunidad(page).getByRole('button', { name: '+ Añadir amigos' }).click();
      await comunidad(page).getByLabel('Nombre o nombre de usuario').fill(beto.nombre_usuario);
      await comunidad(page).getByRole('button', { name: 'Buscar', exact: true }).click();
      await persona(page, beto).getByRole('button', { name: 'Añadir amigo' }).click();
      await comunidad(page).getByRole('button', { name: /^Solicitudes · 0/ }).click();
      await expect(persona(page, beto).getByRole('button', { name: 'Cancelar solicitud' })).toBeVisible();

      await cambiarDeUsuario(page, beto);
      await comunidad(page).getByRole('button', { name: /^Solicitudes · 1/ }).click();
      await persona(page, ana).getByRole('button', { name: 'Aceptar' }).click();

      await comunidad(page).getByRole('button', { name: /^Amigos · 1/ }).click();
      await expect(comunidad(page).getByRole('button', { name: `Eliminar amistad con ${ana.nombre_visible}` })).toBeVisible();

      const { amigos } = await (await api.get(`${BASE}/api/social/amigos`, { headers: cabeceras(ana) })).json();
      expect(amigos.map((a: { nombre_usuario: string }) => a.nombre_usuario)).toEqual([beto.nombre_usuario]);
    } finally {
      await limpiarRelaciones(api, ana);
      await api.dispose();
    }
  });

  test('el destinatario rechaza la solicitud y desaparece para los dos', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const ana = await crearUsuario(api, 'ana');
    const beto = await crearUsuario(api, 'beto');

    try {
      const envio = await api.post(`${BASE}/api/social/solicitudes`, {
        headers: cabeceras(ana),
        data: { destinatario_id: beto.id },
      });
      expect(envio.status(), await envio.text()).toBe(201);

      await iniciarSesion(page, beto);
      await page.goto(`${BASE}/perfil`);
      await comunidad(page).getByRole('button', { name: /^Solicitudes · 1/ }).click();
      await persona(page, ana).getByRole('button', { name: 'Rechazar' }).click();
      await expect(comunidad(page).getByRole('button', { name: /^Solicitudes · 0/ })).toBeVisible();

      const { enviadas } = await (await api.get(`${BASE}/api/social/solicitudes`, { headers: cabeceras(ana) })).json();
      expect(enviadas).toEqual([]);
    } finally {
      await limpiarRelaciones(api, ana);
      await api.dispose();
    }
  });
});
