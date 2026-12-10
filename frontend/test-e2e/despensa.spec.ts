import { test, expect, type APIRequestContext, type Page } from '@playwright/test';

const BASE = 'http://localhost:4200';
const USUARIO = { correo: 'test@example.com', contrasena: '12345' };
const PREFIJO = 'E2E-DESP';

type Usuario = typeof USUARIO;
type Ingrediente = { id: number; nombre: string };
type EnDespensa = { ingredienteId: number; cantidad: number | null; unidad: string | null };

const cabeceras = (token: string) => ({ Authorization: `Bearer ${token}` });

async function tokenDe(api: APIRequestContext, usuario: Usuario): Promise<string> {
  const respuesta = await api.post(`${BASE}/api/auth/login`, { data: usuario });
  expect(respuesta.ok()).toBe(true);
  return (await respuesta.json()).token;
}

async function ingrediente(api: APIRequestContext, token: string, nombre: string): Promise<Ingrediente> {
  const respuesta = await api.get(`${BASE}/api/ingredientes`, { params: { q: nombre }, headers: cabeceras(token) });
  const encontrados: Ingrediente[] = await respuesta.json();
  const encontrado = encontrados.find((i) => i.nombre.toLowerCase() === nombre.toLowerCase());
  expect(encontrado, `El ingrediente "${nombre}" no está en el catálogo`).toBeTruthy();
  return encontrado!;
}

async function vaciar(api: APIRequestContext, token: string, ids: number[]): Promise<EnDespensa[]> {
  const { items } = await (await api.get(`${BASE}/api/despensa`, { headers: cabeceras(token) })).json();
  for (const id of ids) {
    const borrado = await api.delete(`${BASE}/api/despensa/${id}`, { headers: cabeceras(token) });
    expect([204, 404]).toContain(borrado.status());
  }
  return items.filter((i: EnDespensa) => ids.includes(i.ingredienteId));
}

async function poner(api: APIRequestContext, token: string, items: EnDespensa[]): Promise<void> {
  for (const { ingredienteId, cantidad, unidad } of items) {
    const respuesta = await api.post(`${BASE}/api/despensa`, {
      headers: cabeceras(token),
      data: { ingredienteId, cantidad, unidad },
    });
    expect(respuesta.status(), await respuesta.text()).toBe(201);
  }
}

async function iniciarSesion(page: Page, usuario: Usuario): Promise<void> {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Correo electrónico', { exact: true }).fill(usuario.correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(usuario.contrasena);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(`${BASE}/`);
}

test.describe('Despensa', () => {
  test('añade un ingrediente del catálogo, edita su cantidad y lo quita', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const token = await tokenDe(api, USUARIO);
    const arroz = await ingrediente(api, token, 'Arroz');
    const previos = await vaciar(api, token, [arroz.id]);

    try {
      await iniciarSesion(page, USUARIO);
      await page.goto(`${BASE}/despensa`);

      await page.getByRole('button', { name: '+ Añadir ingrediente' }).click();
      await page.getByLabel('Buscar en el catálogo', { exact: true }).fill(arroz.nombre);
      await page.getByRole('button', { name: `${arroz.nombre} +`, exact: true }).click();
      await page.getByLabel('Cantidad', { exact: true }).fill('500');
      await page.getByLabel('Unidad', { exact: true }).selectOption('g');
      await page.getByRole('button', { name: 'Añadir', exact: true }).click();

      const tarjeta = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: `Quitar ${arroz.nombre}` }) });
      await expect(tarjeta).toContainText('500 g');

      await page.getByRole('button', { name: `Editar ${arroz.nombre}` }).click();
      await page.getByLabel('Cantidad', { exact: true }).fill('1');
      await page.getByLabel('Unidad', { exact: true }).selectOption('kg');
      await page.getByRole('button', { name: 'Guardar', exact: true }).click();
      await expect(tarjeta).toContainText('1 kg');

      await page.getByRole('button', { name: `Quitar ${arroz.nombre}` }).click();
      await expect(page.getByRole('button', { name: `Quitar ${arroz.nombre}` })).toHaveCount(0);
    } finally {
      await vaciar(api, token, [arroz.id]);
      await poner(api, token, previos);
      await api.dispose();
    }
  });

  test('la ficha indica lo que falta según la despensa y luego que tienes todo', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const token = await tokenDe(api, USUARIO);
    const arroz = await ingrediente(api, token, 'Arroz');
    const sal = await ingrediente(api, token, 'Sal');

    const creacion = await api.post(`${BASE}/api/recetas`, {
      headers: cabeceras(token),
      data: {
        titulo: `${PREFIJO} Arroz con sal ${Date.now()}`,
        raciones: 2,
        tiempo_preparacion_min: 20,
        dificultad: 'facil',
        pasos: ['Cocer el arroz con sal.'],
        ingredientes: [
          { nombre: arroz.nombre, cantidad: 200, unidad: 'g' },
          { nombre: sal.nombre, cantidad: 5, unidad: 'g' },
        ],
      },
    });
    expect(creacion.status(), await creacion.text()).toBe(201);
    const recetaId = (await creacion.json()).id;
    const previos = await vaciar(api, token, [arroz.id, sal.id]);

    try {
      await poner(api, token, [
        { ingredienteId: arroz.id, cantidad: 100, unidad: 'g' },
        { ingredienteId: sal.id, cantidad: null, unidad: null },
      ]);
      await iniciarSesion(page, USUARIO);
      await page.goto(`${BASE}/recetas/${recetaId}`);

      const resumen = page.locator('.receta__faltan');
      await expect(resumen).toHaveText(`Te faltan 100 g de ${arroz.nombre}`);
      await expect(page.getByRole('button', { name: 'Añadir lo que falta a la compra' })).toBeEnabled();
      await expect(page.locator('.receta__ingredientes li').filter({ hasText: sal.nombre })).toContainText('En tu despensa');

      const parche = await api.patch(`${BASE}/api/despensa/${arroz.id}`, {
        headers: cabeceras(token),
        data: { cantidad: 500, unidad: 'g' },
      });
      expect(parche.ok()).toBe(true);
      await page.reload();
      await expect(resumen).toHaveText('Tienes todo');
      await expect(page.getByRole('button', { name: 'Añadir lo que falta a la compra' })).toHaveCount(0);
    } finally {
      await vaciar(api, token, [arroz.id, sal.id]);
      await poner(api, token, previos);
      const borrado = await api.delete(`${BASE}/api/recetas/${recetaId}`, { headers: cabeceras(token) });
      expect([204, 404]).toContain(borrado.status());
      await api.dispose();
    }
  });
});
