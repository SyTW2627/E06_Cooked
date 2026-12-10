import { test, expect, type APIRequestContext } from '@playwright/test';
import { BASE, cabeceras, crearUsuario, crearReceta, borrarReceta, iniciarSesion, type UsuarioE2E } from './usuarios-e2e';

function lunesActual(): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const dosCifras = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;
}

async function guardarMenu(api: APIRequestContext, usuario: UsuarioE2E, platos: object[]): Promise<void> {
  const respuesta = await api.put(`${BASE}/api/planificador/${lunesActual()}`, {
    headers: cabeceras(usuario),
    data: { num_personas: 2, platos },
  });
  expect(respuesta.ok(), await respuesta.text()).toBe(true);
}

async function ingrediente(api: APIRequestContext, usuario: UsuarioE2E, nombre: string) {
  const respuesta = await api.get(`${BASE}/api/ingredientes`, { params: { q: nombre }, headers: cabeceras(usuario) });
  const encontrados: { id: number; nombre: string }[] = await respuesta.json();
  const encontrado = encontrados.find((i) => i.nombre.toLowerCase() === nombre.toLowerCase());
  expect(encontrado, `El ingrediente "${nombre}" no está en el catálogo`).toBeTruthy();
  return encontrado!;
}

test.describe('Planificador', () => {
  test('añade una receta al menú desde el selector y la conserva al recargar', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const usuario = await crearUsuario(api, 'menu');
    const titulo = `E2E-PLAN Arroz ${Date.now()}`;
    const recetaId = await crearReceta(api, usuario, titulo);

    try {
      await iniciarSesion(page, usuario);
      await page.goto(`${BASE}/planificador`);

      await page.getByRole('button', { name: /Añadir comida/ }).first().click();
      const dialogo = page.getByRole('dialog', { name: 'Elegir receta' });
      await dialogo.getByLabel('Buscar recetas', { exact: true }).fill(titulo);
      await dialogo.getByRole('button', { name: 'Buscar', exact: true }).click();
      await dialogo.getByRole('button', { name: new RegExp(titulo) }).click();
      await expect(dialogo).toHaveCount(0);

      const guardado = page.waitForResponse((r) =>
        r.url().includes('/api/planificador/') && r.request().method() === 'PUT'
      );
      await page.getByRole('button', { name: /Guardar menú/ }).click();
      expect((await guardado).ok()).toBe(true);

      await page.reload();
      await expect(page.getByText(titulo, { exact: true })).toBeVisible();
      await expect(page.getByText('1 plato planificado')).toBeVisible();
    } finally {
      await guardarMenu(api, usuario, []);
      await borrarReceta(api, usuario, recetaId);
      await api.dispose();
    }
  });

  test('genera la lista de la compra descontando la despensa, marca y quita un artículo', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const usuario = await crearUsuario(api, 'lista');
    const recetaId = await crearReceta(api, usuario, `E2E-PLAN Lista ${Date.now()}`);
    const arroz = await ingrediente(api, usuario, 'Arroz');
    const sal = await ingrediente(api, usuario, 'Sal');

    try {
      await guardarMenu(api, usuario, [{ dia: 1, franja: 'comida', receta_id: recetaId }]);
      const despensa = await api.post(`${BASE}/api/despensa`, {
        headers: cabeceras(usuario),
        data: { ingredienteId: sal.id, cantidad: null, unidad: null },
      });
      expect(despensa.status()).toBe(201);

      await iniciarSesion(page, usuario);
      await page.goto(`${BASE}/planificador`);
      await expect(page.getByLabel('Usar mi despensa')).toBeChecked();
      await page.getByRole('button', { name: /Generar lista de la compra/ }).click();

      const comprado = page.getByRole('checkbox', { name: `Marcar ${arroz.nombre} como comprado` });
      await expect(comprado).toBeVisible();
      await expect(page.getByRole('listitem').filter({ has: comprado })).toContainText('200 g');
      await expect(page.getByRole('checkbox', { name: `Marcar ${sal.nombre} como comprado` })).toHaveCount(0);

      const marcado = page.waitForResponse((r) =>
        r.url().includes('/lista/') && r.request().method() === 'PATCH'
      );
      await comprado.check();
      expect((await marcado).ok()).toBe(true);
      await page.reload();
      await expect(comprado).toBeChecked();

      await page.getByRole('button', { name: `Quitar ${arroz.nombre}`, exact: true }).click();
      await expect(comprado).toHaveCount(0);
    } finally {
      await guardarMenu(api, usuario, []);
      await api.delete(`${BASE}/api/despensa/${sal.id}`, { headers: cabeceras(usuario) });
      await borrarReceta(api, usuario, recetaId);
      await api.dispose();
    }
  });

  test('Llena el planificador con recomendaciones', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const usuario = await crearUsuario(api, 'lista');
    const recetaId = await crearReceta(api, usuario, `E2E-PLAN Lista ${Date.now()}`);
    const sal = await ingrediente(api, usuario, 'Sal');

    try {
      await guardarMenu(api, usuario, [{ dia: 1, franja: 'comida', receta_id: recetaId }]);
      const despensa = await api.post(`${BASE}/api/despensa`, {
        headers: cabeceras(usuario),
        data: { ingredienteId: sal.id, cantidad: null, unidad: null },
      });
      expect(despensa.status()).toBe(201);

      await iniciarSesion(page, usuario);
      await page.goto(`${BASE}/planificador`);
      await expect(page.getByLabel('Usar mi despensa')).toBeChecked();
      await page.getByRole('button', { name: /Sugerir menú/ }).click();

      await expect(page.getByText('14 platos planificados')).toBeVisible();

    } finally {
      await guardarMenu(api, usuario, []);
      await api.delete(`${BASE}/api/despensa/${sal.id}`, { headers: cabeceras(usuario) });
      await borrarReceta(api, usuario, recetaId);
      await api.dispose();
    }
  });

  test('Llena el planificador con recomendaciones basadas en la despensa, y luego las limpia', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const usuario = await crearUsuario(api, 'lista');
    const recetaId = await crearReceta(api, usuario, `E2E-PLAN Lista ${Date.now()}`);
    const sal = await ingrediente(api, usuario, 'Sal');

    try {
      await guardarMenu(api, usuario, [{ dia: 1, franja: 'comida', receta_id: recetaId }]);
      const despensa = await api.post(`${BASE}/api/despensa`, {
        headers: cabeceras(usuario),
        data: { ingredienteId: sal.id, cantidad: null, unidad: null },
      });
      expect(despensa.status()).toBe(201);

      await iniciarSesion(page, usuario);
      await page.goto(`${BASE}/planificador`);
      await expect(page.getByLabel('Usar mi despensa')).toBeChecked();

      await page.locator('.interruptor').first().click();
      await page.getByRole('checkbox', { name: 'Priorizar mi despensa' }).check();
      await page.getByRole('button', { name: /Sugerir menú/ }).click();

      await expect(page.getByText('14 platos planificados')).toBeVisible();

      await page.getByRole('button', { name: 'Sugerir menú' }).click();
      page.once('dialog', dialog => {
        console.log(`Dialog message: ${dialog.message()}`);
        dialog.accept();
      });
      await page.getByRole('button', { name: /Limpiar planificador/ }).click();

      await expect(page.getByText('0 platos planificados')).toBeVisible();

    } finally {
      await guardarMenu(api, usuario, []);
      await api.delete(`${BASE}/api/despensa/${sal.id}`, { headers: cabeceras(usuario) });
      await borrarReceta(api, usuario, recetaId);
      await api.dispose();
    }
  });
});
