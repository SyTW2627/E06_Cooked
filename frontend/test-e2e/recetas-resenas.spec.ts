import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { cabeceras, crearUsuario, crearReceta, borrarReceta } from './usuarios-e2e';

const BASE = 'http://localhost:4200';
const AUTOR = { correo: 'prueba@gmail.com', contrasena: 'pruebaregistro' };
const REVISOR = { correo: 'test@example.com', contrasena: '12345' };

const PREFIJO = 'E2E-113';
const TITULO = `${PREFIJO} Arroz con sal ${Date.now()}`;
const TITULO_EDITADO = `${TITULO} (editada)`;
const INGREDIENTES = ['Arroz', 'Sal'];

let recetaId: number | null = null;


async function tokenDe(api: APIRequestContext, usuario: typeof AUTOR): Promise<string> {
  const respuesta = await api.post(`${BASE}/api/auth/login`, { data: usuario });
  expect(respuesta.ok()).toBe(true);
  return (await respuesta.json()).token;
}

async function comprobarIngredientes(api: APIRequestContext, token: string): Promise<void> {
  for (const nombre of INGREDIENTES) {
    const respuesta = await api.get(`${BASE}/api/ingredientes`, {
      params: { q: nombre },
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(respuesta.ok()).toBe(true);
    const encontrados: { nombre: string }[] = await respuesta.json();
    const existe = encontrados.some((i) => i.nombre.toLowerCase() === nombre.toLowerCase());
    expect(existe, `El ingrediente "${nombre}" no está en el catálogo`).toBe(true);
  }
}

async function borrarRecetasDePrueba(api: APIRequestContext, token: string): Promise<void> {
  const cabeceras = { Authorization: `Bearer ${token}` };

  const yo = await api.get(`${BASE}/api/usuario/me`, { headers: cabeceras });
  expect(yo.ok()).toBe(true);
  const { usuario } = await yo.json();

  const lista = await api.get(`${BASE}/api/recetas`, {
    params: { q: PREFIJO, autor_id: usuario.id, limite: 50 },
  });
  expect(lista.ok()).toBe(true);
  const { items } = await lista.json();

  const ids = new Set<number>(
    items.filter((r: { titulo: string }) => r.titulo.startsWith(PREFIJO)).map((r: { id: number }) => r.id)
  );
  if (recetaId !== null) ids.add(recetaId);

  for (const id of ids) {
    const borrado = await api.delete(`${BASE}/api/recetas/${id}`, { headers: cabeceras });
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

const ingredientesFicha = (page: Page) => page.locator('.receta__ingredientes');


test.describe('Recetas y reseñas', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async ({ playwright }) => {
    const api = await playwright.request.newContext();
    const token = await tokenDe(api, AUTOR);
    await comprobarIngredientes(api, token);
    await borrarRecetasDePrueba(api, token);
    await api.dispose();
  });

  test.afterAll(async ({ playwright }) => {
    const api = await playwright.request.newContext();
    await borrarRecetasDePrueba(api, await tokenDe(api, AUTOR));
    await api.dispose();
  });

  test('el autor crea una receta con ingredientes del catálogo y la ve en la ficha', async ({ page }) => {
    await iniciarSesion(page, AUTOR);
    await page.goto(`${BASE}/recetas/nueva`, { waitUntil: 'domcontentloaded' });

    await page.getByLabel('Título', { exact: true }).fill(TITULO);
    await page.getByLabel('Raciones', { exact: true }).fill('2');
    await page.getByLabel('Tiempo total, en minutos', { exact: true }).fill('20');

    await page.getByLabel('Nombre del ingrediente 1', { exact: true }).fill(INGREDIENTES[0]);
    await page.getByLabel('Cantidad del ingrediente 1', { exact: true }).fill('200');
    await page.getByLabel('Unidad del ingrediente 1', { exact: true }).selectOption('g');

    await page.getByRole('button', { name: '+ Añadir ingrediente' }).click();
    await page.getByLabel('Nombre del ingrediente 2', { exact: true }).fill(INGREDIENTES[1]);
    await page.getByLabel('Cantidad del ingrediente 2', { exact: true }).fill('5');
    await page.getByLabel('Unidad del ingrediente 2', { exact: true }).selectOption('g');

    await page.getByLabel('Paso 1', { exact: true }).fill('Cocer el arroz con agua y sal.');

    // Se espera el POST antes de pulsar para no perder la respuesta.
    const creacionPendiente = page.waitForResponse((respuesta) =>
      new URL(respuesta.url()).pathname === '/api/recetas' &&
      respuesta.request().method() === 'POST'
    );
    await page.getByRole('button', { name: 'Publicar receta' }).click();
    const creacion = await creacionPendiente;
    expect(
      creacion.status(),
      `POST /api/recetas respondió ${creacion.status()}: ${await creacion.text()}`
    ).toBe(201);

    await expect(page).toHaveURL(/\/recetas\/\d+$/);
    recetaId = Number(new URL(page.url()).pathname.split('/').pop());

    await expect(page.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
    await expect(ingredientesFicha(page)).toContainText(/arroz/i);
    await expect(ingredientesFicha(page)).toContainText(/sal/i);
  });

  test('el autor edita el título y las raciones', async ({ page }) => {
    expect(recetaId, 'La receta no se creó en el test anterior').not.toBeNull();
    await iniciarSesion(page, AUTOR);
    await page.goto(`${BASE}/recetas/${recetaId}`, { waitUntil: 'domcontentloaded' });

    await page.getByRole('link', { name: 'Editar receta' }).click();
    const titulo = page.getByLabel('Título', { exact: true });
    await expect(titulo).toHaveValue(TITULO); 

    await titulo.fill(TITULO_EDITADO);
    await page.getByLabel('Raciones', { exact: true }).fill('4');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(page).toHaveURL(`${BASE}/recetas/${recetaId}`);
    await expect(page.getByRole('heading', { level: 1, name: TITULO_EDITADO })).toBeVisible();
    await expect(page.getByText('4 raciones', { exact: true })).toBeVisible();
  });

  test('otro usuario escribe una reseña y cambia la valoración media', async ({ page }) => {
    expect(recetaId, 'La receta no se creó en el test anterior').not.toBeNull();
    await iniciarSesion(page, REVISOR);
    await page.goto(`${BASE}/recetas/${recetaId}`, { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { level: 1, name: TITULO_EDITADO })).toBeVisible();
    await expect(page.getByText(/\(\d+ reseñas\)/)).toHaveCount(0);

    await page.getByRole('group', { name: 'Puntuación' })
      .getByRole('button', { name: '4 de 5 estrellas' })
      .click();
    await page.getByLabel('Comentario', { exact: true }).fill('Reseña de prueba E2E.');
    await page.getByRole('button', { name: 'Publicar reseña' }).click();

    await expect(page.getByText('4.0 (1 reseñas)')).toBeVisible();
  });

  test('otro usuario guarda la receta y la ve en su biblioteca', async ({ page }) => {
    expect(recetaId, 'La receta no se creó en el test anterior').not.toBeNull();
    await iniciarSesion(page, REVISOR);
    await page.goto(`${BASE}/recetas/${recetaId}`, { waitUntil: 'domcontentloaded' });

    const guardar = page.getByRole('button', { name: /Guardar receta/ });
    await expect(guardar).toBeEnabled();
    await guardar.click();

    const guardada = page.getByRole('button', { name: /En tu biblioteca/ });
    await expect(guardada).toBeVisible();
    await expect(guardada).toBeDisabled();
    await expect(page.getByRole('status').filter({ hasText: 'Receta añadida a tus pendientes.' })).toBeVisible();

    await page.getByRole('link', { name: 'Ver mi biblioteca' }).click();
    await expect(page).toHaveURL(`${BASE}/perfil`);

    const biblioteca = page.getByRole('region', { name: 'Mis recetas' });
    await expect(biblioteca.getByRole('link', { name: TITULO_EDITADO, exact: true })).toBeVisible();
  });
});

test.describe('Ficha de receta', () => {
  test('muestra ingredientes y pasos y recalcula las cantidades al cambiar las raciones', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const autor = await crearUsuario(api, 'ficha');
    const titulo = `E2E-FICHA Arroz ${Date.now()}`;
    const recetaId = await crearReceta(api, autor, titulo);

    try {
      await page.goto(`${BASE}/recetas/${recetaId}`);
      await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();

      const pasos = page.locator('.receta__pasos > li');
      await expect(pasos).toHaveCount(2);
      await expect(pasos.nth(0)).toContainText('Lavar el arroz.');
      await expect(pasos.nth(1)).toContainText('Cocer el arroz con sal.');

      const arroz = ingredientesFicha(page).getByRole('listitem').filter({ hasText: /arroz/i });
      const sal = ingredientesFicha(page).getByRole('listitem').filter({ hasText: /sal/i });
      const raciones = page.locator('.receta__raciones');
      await expect(raciones).toContainText('2 raciones');
      await expect(arroz).toContainText('200 g');

      await page.getByRole('button', { name: 'Más raciones' }).click();
      await expect(raciones).toContainText('3 raciones');
      await expect(arroz).toContainText('300 g');
      await expect(sal).toContainText('7,5 g');

      await page.getByRole('button', { name: 'Menos raciones' }).click();
      await page.getByRole('button', { name: 'Menos raciones' }).click();
      await expect(raciones).toContainText('1 ración');
      await expect(arroz).toContainText('100 g');
    } finally {
      await borrarReceta(api, autor, recetaId);
      await api.dispose();
    }
  });
});

test.describe('Formulario de receta y reseñas propias', () => {
  test('no publica una receta sin título y muestra el error', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const autor = await crearUsuario(api, 'form');
    await api.dispose();

    let envios = 0;
    page.on('request', (r) => {
      if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/recetas') envios++;
    });

    await iniciarSesion(page, autor);
    await page.goto(`${BASE}/recetas/nueva`);
    await page.getByRole('button', { name: 'Publicar receta' }).click();

    await expect(page.getByRole('alert').filter({ hasText: /título/ })).toBeVisible();
    await expect(page).toHaveURL(`${BASE}/recetas/nueva`);
    expect(envios).toBe(0);
  });

  test('solo el autor ve Editar receta y no puede reseñar su propia receta', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const autor = await crearUsuario(api, 'autor');
    const otro = await crearUsuario(api, 'otro');
    const recetaId = await crearReceta(api, autor, `E2E-RES Autor ${Date.now()}`);

    try {
      await iniciarSesion(page, autor);
      await page.goto(`${BASE}/recetas/${recetaId}`);
      await expect(page.getByRole('link', { name: 'Editar receta' })).toBeVisible();
      await expect(page.getByText('No puedes reseñar tu propia receta.')).toBeVisible();
      await expect(page.getByRole('group', { name: 'Puntuación' })).toHaveCount(0);

      await page.evaluate(() => localStorage.clear());
      await iniciarSesion(page, otro);
      await page.goto(`${BASE}/recetas/${recetaId}`);
      await expect(page.getByRole('group', { name: 'Puntuación' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Editar receta' })).toHaveCount(0);
    } finally {
      await borrarReceta(api, autor, recetaId);
      await api.dispose();
    }
  });

  test('edita la puntuación de su reseña y después la borra', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const autor = await crearUsuario(api, 'autor');
    const revisor = await crearUsuario(api, 'revisor');
    const recetaId = await crearReceta(api, autor, `E2E-RES Editar ${Date.now()}`);

    try {
      const resena = await api.post(`${BASE}/api/recetas/${recetaId}/resenas`, {
        headers: cabeceras(revisor),
        data: { puntuacion: 4, comentario: 'Reseña E2E' },
      });
      expect(resena.ok()).toBe(true);

      await iniciarSesion(page, revisor);
      await page.goto(`${BASE}/recetas/${recetaId}`);
      await expect(page.getByText('4.0 (1 reseñas)')).toBeVisible();

      await page.getByRole('button', { name: 'Editar reseña' }).click();
      await page.getByRole('group', { name: 'Puntuación' }).getByRole('button', { name: '2 de 5 estrellas' }).click();
      await page.getByRole('button', { name: 'Guardar cambios' }).click();
      await expect(page.getByText('2.0 (1 reseñas)')).toBeVisible();

      page.once('dialog', (dialogo) => dialogo.accept());
      await page.getByRole('button', { name: 'Borrar reseña' }).click();
      await expect(page.getByRole('button', { name: 'Publicar reseña' })).toBeVisible();
      await expect(page.getByText(/\(\d+ reseñas\)/)).toHaveCount(0);
    } finally {
      await borrarReceta(api, autor, recetaId);
      await api.dispose();
    }
  });

  test('no publica una reseña sin puntuación', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const autor = await crearUsuario(api, 'autor');
    const revisor = await crearUsuario(api, 'revisor');
    const recetaId = await crearReceta(api, autor, `E2E-RES Sin nota ${Date.now()}`);

    try {
      await iniciarSesion(page, revisor);
      await page.goto(`${BASE}/recetas/${recetaId}`);
      await page.getByLabel('Comentario', { exact: true }).fill('Sin estrellas');
      await page.getByRole('button', { name: 'Publicar reseña' }).click();

      await expect(page.getByRole('alert').filter({ hasText: /puntuación/ })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Editar reseña' })).toHaveCount(0);
    } finally {
      await borrarReceta(api, autor, recetaId);
      await api.dispose();
    }
  });
});
