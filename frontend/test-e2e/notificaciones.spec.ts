import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { crearUsuario, crearReceta as crearRecetaDe, borrarReceta, cabeceras as cabecerasDe } from './usuarios-e2e';

const BASE = 'http://localhost:4200';
const AUTOR = { correo: 'prueba@gmail.com', contrasena: 'pruebaregistro' };
const REVISOR = { correo: 'test@example.com', contrasena: '12345' };

const PREFIJO = 'E2E-134';
const TITULO = `${PREFIJO} Arroz con sal ${Date.now()}`;
const INGREDIENTES = ['Arroz', 'Sal'];

let tokenAutor = '';
let tokenRevisor = '';
let nombreRevisor = '';
let recetaId: number | null = null;

const cabeceras = (token: string) => ({ Authorization: `Bearer ${token}` });

async function tokenDe(api: APIRequestContext, usuario: typeof AUTOR): Promise<string> {
  const respuesta = await api.post(`${BASE}/api/auth/login`, { data: usuario });
  expect(respuesta.ok()).toBe(true);
  return (await respuesta.json()).token;
}

async function yo(api: APIRequestContext, token: string) {
  const respuesta = await api.get(`${BASE}/api/usuario/me`, { headers: cabeceras(token) });
  expect(respuesta.ok()).toBe(true);
  return (await respuesta.json()).usuario as { id: number; nombre_visible: string };
}

async function comprobarIngredientes(api: APIRequestContext, token: string): Promise<void> {
  for (const nombre of INGREDIENTES) {
    const respuesta = await api.get(`${BASE}/api/ingredientes`, {
      params: { q: nombre },
      headers: cabeceras(token),
    });
    expect(respuesta.ok()).toBe(true);
    const encontrados: { nombre: string }[] = await respuesta.json();
    const existe = encontrados.some((i) => i.nombre.toLowerCase() === nombre.toLowerCase());
    expect(existe, `El ingrediente "${nombre}" no está en el catálogo`).toBe(true);
  }
}


async function borrarRecetasTemporales(api: APIRequestContext, token: string, autorId: number): Promise<void> {
  const lista = await api.get(`${BASE}/api/recetas`, {
    params: { q: PREFIJO, autor_id: autorId, limite: 50 },
  });
  expect(lista.ok()).toBe(true);
  const { items } = await lista.json();

  const ids = new Set<number>(
    items
      .filter((r: { titulo: string }) => r.titulo.startsWith(PREFIJO))
      .map((r: { id: number }) => r.id)
  );
  if (recetaId !== null) ids.add(recetaId);

  for (const id of ids) {
    const borrado = await api.delete(`${BASE}/api/recetas/${id}`, { headers: cabeceras(token) });
    expect([204, 404]).toContain(borrado.status());
  }
}

async function iniciarSesion(page: Page, usuario: typeof AUTOR): Promise<void> {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Correo electrónico', { exact: true }).fill(usuario.correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(usuario.contrasena);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(`${BASE}/`);
}

test.describe('Notificaciones', () => {
  test.beforeAll(async ({ playwright }) => {
    const api = await playwright.request.newContext();
    tokenAutor = await tokenDe(api, AUTOR);
    tokenRevisor = await tokenDe(api, REVISOR);
    const autor = await yo(api, tokenAutor);
    nombreRevisor = (await yo(api, tokenRevisor)).nombre_visible;

    await comprobarIngredientes(api, tokenAutor);
    await borrarRecetasTemporales(api, tokenAutor, autor.id);

    const creacion = await api.post(`${BASE}/api/recetas`, {
      headers: cabeceras(tokenAutor),
      data: {
        titulo: TITULO,
        raciones: 2,
        tiempo_preparacion_min: 20,
        dificultad: 'facil',
        pasos: ['Cocer el arroz con sal.'],
        ingredientes: [
          { nombre: INGREDIENTES[0], cantidad: 200, unidad: 'g' },
          { nombre: INGREDIENTES[1], cantidad: 5, unidad: 'g' },
        ],
      },
    });
    expect(
      creacion.status(),
      `POST /api/recetas respondió ${creacion.status()}: ${await creacion.text()}`
    ).toBe(201);
    recetaId = (await creacion.json()).id;

    const resena = await api.post(`${BASE}/api/recetas/${recetaId}/resenas`, {
      headers: cabeceras(tokenRevisor),
      data: { puntuacion: 4, comentario: `Reseña de prueba ${PREFIJO}` },
    });
    expect(resena.ok(), `POST reseña respondió ${resena.status()}`).toBe(true);

    await api.dispose();
  });

  test.afterAll(async ({ playwright }) => {
    if (!tokenAutor) return;
    const api = await playwright.request.newContext();
    const autor = await yo(api, tokenAutor);
    await borrarRecetasTemporales(api, tokenAutor, autor.id);
    await api.dispose();
  });

  test('el autor ve la reseña nueva en la campana y al abrirla queda leída', async ({ page, request }) => {
    await iniciarSesion(page, AUTOR);

    const campana = page.getByRole('button', { name: /^Notificaciones/ });
    await expect(campana).toHaveAccessibleName(/sin leer/);

    await campana.click();
    const desplegable = page.locator('#desplegable-notificaciones');
    await expect(desplegable.getByText(`${nombreRevisor} ha reseñado «${TITULO}»`)).toBeVisible();
    await expect(campana).toHaveAccessibleName('Notificaciones');

    const noLeidas = await request.get(`${BASE}/api/notificaciones/no-leidas`, { headers: cabeceras(tokenAutor) });
    expect(await noLeidas.json()).toEqual({ total: 0 });
  });
});

test.describe('Recetas compartidas', () => {
  test('un amigo recibe en la campana la receta compartida y el aviso abre la ficha', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const ana = await crearUsuario(api, 'ana');
    const beto = await crearUsuario(api, 'beto');
    const titulo = `E2E-COMP Arroz ${Date.now()}`;
    const id = await crearRecetaDe(api, ana, titulo);

    try {
      const solicitud = await api.post(`${BASE}/api/social/solicitudes`, {
        headers: cabecerasDe(ana),
        data: { destinatario_id: beto.id },
      });
      expect(solicitud.status()).toBe(201);
      const aceptada = await api.patch(
        `${BASE}/api/social/solicitudes/${(await solicitud.json()).solicitud.id}/aceptar`,
        { headers: cabecerasDe(beto) }
      );
      expect(aceptada.ok()).toBe(true);

      await iniciarSesion(page, ana);
      await page.goto(`${BASE}/recetas/${id}`);
      await page.getByRole('button', { name: 'Compartir con un amigo' }).click();
      await page.getByLabel('Elige un amigo').selectOption({ label: `${beto.nombre_visible} (${beto.nombre_usuario})` });
      const envio = page.waitForResponse((r) =>
        r.url().endsWith('/api/social/recetas-compartidas') && r.request().method() === 'POST'
      );
      await page.getByRole('button', { name: 'Enviar receta' }).click();
      expect((await envio).status()).toBe(201);

      await page.evaluate(() => localStorage.clear());
      await iniciarSesion(page, beto);
      const campana = page.getByRole('button', { name: /^Notificaciones/ });
      await expect(campana).toHaveAccessibleName(/sin leer/);
      await campana.click();
      await page.locator('#desplegable-notificaciones')
        .getByRole('link', { name: `${ana.nombre_visible} te ha compartido «${titulo}»` })
        .click();
      await expect(page).toHaveURL(`${BASE}/recetas/${id}`);
      await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
    } finally {
      const { amigos } = await (await api.get(`${BASE}/api/social/amigos`, { headers: cabecerasDe(ana) })).json();
      for (const amigo of amigos) {
        await api.delete(`${BASE}/api/social/amigos/${amigo.amistad_id}`, { headers: cabecerasDe(ana) });
      }
      await borrarReceta(api, ana, id);
      await api.dispose();
    }
  });
});
