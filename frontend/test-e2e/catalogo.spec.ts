import { test, expect, type APIRequestContext } from '@playwright/test';
import { crearUsuario, crearReceta as crearRecetaDe, borrarReceta } from './usuarios-e2e';

const BASE = 'http://localhost:4200';
const USUARIO = { correo: 'test@example.com', contrasena: '12345' };
const PREFIJO = `E2E-CAT-${Date.now()}`;
const TITULO = `${PREFIJO} Arroz canario`;
const CATEGORIA = 'Cocina canaria';
const RELLENO = 8;

let token = '';
let categoriaId = 0;

const cabeceras = () => ({ Authorization: `Bearer ${token}` });

async function crearReceta(api: APIRequestContext, titulo: string, categorias: number[] = []) {
  const respuesta = await api.post(`${BASE}/api/recetas`, {
    headers: cabeceras(),
    data: {
      titulo,
      raciones: 2,
      tiempo_preparacion_min: 20,
      dificultad: 'facil',
      pasos: ['Cocer el arroz con sal.'],
      categorias,
      ingredientes: [
        { nombre: 'Arroz', cantidad: 200, unidad: 'g' },
        { nombre: 'Sal', cantidad: 5, unidad: 'g' },
      ],
    },
  });
  expect(respuesta.status(), await respuesta.text()).toBe(201);
}

async function borrarRecetasE2E(api: APIRequestContext) {
  const { usuario } = await (await api.get(`${BASE}/api/usuario/me`, { headers: cabeceras() })).json();
  const lista = await api.get(`${BASE}/api/recetas`, {
    params: { q: 'E2E-CAT-', autor_id: usuario.id, limite: 50 },
  });
  const { items } = await lista.json();
  for (const r of items.filter((r: { titulo: string }) => r.titulo.startsWith('E2E-CAT-'))) {
    const borrado = await api.delete(`${BASE}/api/recetas/${r.id}`, { headers: cabeceras() });
    expect([204, 404]).toContain(borrado.status());
  }
}

test.describe('Catálogo de recetas', () => {
  test.beforeAll(async ({ playwright }) => {
    const api = await playwright.request.newContext();
    const login = await api.post(`${BASE}/api/auth/login`, { data: USUARIO });
    expect(login.ok()).toBe(true);
    token = (await login.json()).token;

    const categorias: { id: number; nombre: string }[] = await (await api.get(`${BASE}/api/categorias`)).json();
    const categoria = categorias.find((c) => c.nombre === CATEGORIA);
    expect(categoria, `No existe la categoría "${CATEGORIA}"`).toBeTruthy();
    categoriaId = categoria!.id;

    await borrarRecetasE2E(api);
    await crearReceta(api, TITULO, [categoriaId]);
    for (let i = 1; i <= RELLENO; i++) await crearReceta(api, `${PREFIJO} Relleno ${i}`);
    await api.dispose();
  });

  test.afterAll(async ({ playwright }) => {
    if (!token) return;
    const api = await playwright.request.newContext();
    await borrarRecetasE2E(api);
    await api.dispose();
  });

  test('filtra por categoría, combina filtros y los quita', async ({ page }) => {
    await page.goto(`${BASE}/recetas?q=${encodeURIComponent(PREFIJO)}`);

    const chip = page.getByRole('button', { name: CATEGORIA, exact: true });
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(new RegExp(`categoria=${categoriaId}`));
    await expect(page.getByRole('link', { name: TITULO })).toBeVisible();
    await expect(page.getByRole('link', { name: /Relleno/ })).toHaveCount(0);

    await page.getByRole('button', { name: 'Postres', exact: true }).click();
    await expect(page.getByRole('link', { name: TITULO })).toHaveCount(0);

    await page.getByRole('button', { name: 'Quitar filtros', exact: true }).click();
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await expect(page).toHaveURL(`${BASE}/recetas`);
  });

  test('busca por título y abre la ficha desde la tarjeta', async ({ page }) => {
    await page.goto(`${BASE}/recetas`);

    const buscador = page.getByRole('searchbox', { name: 'Buscar recetas por nombre' });
    await buscador.fill(TITULO);
    await buscador.press('Enter');
    await expect(page).toHaveURL(/[?&]q=/);

    await page.getByRole('link', { name: TITULO }).click();
    await expect(page).toHaveURL(/\/recetas\/\d+$/);
    await expect(page.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
  });

  test('pagina los resultados de ocho en ocho', async ({ page }) => {
    await page.goto(`${BASE}/recetas?q=${encodeURIComponent(PREFIJO)}`);

    const paginador = page.getByRole('navigation', { name: 'Paginación' });
    await expect(paginador.getByRole('button', { name: '1', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('link', { name: new RegExp(PREFIJO) })).toHaveCount(8);

    await paginador.getByRole('button', { name: /Siguiente/ }).click();
    await expect(page).toHaveURL(/pagina=2/);
    await expect(paginador.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('link', { name: new RegExp(PREFIJO) })).toHaveCount(1);
  });
});

test.describe('Filtro de tiempo del catálogo', () => {
  test('filtra por tiempo máximo y lo quita', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const autor = await crearUsuario(api, 'tiempo');
    const prefijo = `E2E-TIEMPO-${Date.now()}`;
    const rapida = await crearRecetaDe(api, autor, `${prefijo} rápida`, { tiempo_preparacion_min: 10 });
    const lenta = await crearRecetaDe(api, autor, `${prefijo} lenta`, { tiempo_preparacion_min: 50 });

    try {
      await page.goto(`${BASE}/recetas?q=${encodeURIComponent(prefijo)}`);
      await expect(page.getByRole('link', { name: new RegExp(prefijo) })).toHaveCount(2);

      await page.getByLabel('Tiempo').selectOption('15');
      await expect(page).toHaveURL(/tiempo_max=15/);
      await expect(page.getByRole('link', { name: `${prefijo} rápida` })).toBeVisible();
      await expect(page.getByRole('link', { name: `${prefijo} lenta` })).toHaveCount(0);

      await page.getByRole('button', { name: 'Quitar el filtro de tiempo' }).click();
      await expect(page.getByRole('link', { name: new RegExp(prefijo) })).toHaveCount(2);
    } finally {
      await borrarReceta(api, autor, rapida);
      await borrarReceta(api, autor, lenta);
      await api.dispose();
    }
  });
});
