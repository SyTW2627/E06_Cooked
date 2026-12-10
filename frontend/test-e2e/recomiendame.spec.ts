
import { test, expect } from '@playwright/test';
import { crearUsuario, crearReceta, borrarReceta, iniciarSesion } from './usuarios-e2e';

const BASE = 'http://localhost:4200';

test.describe('El usuario navega en Recomiéndame', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:4200/login');

    await page.getByRole('textbox', {
      name: 'Correo electrónico'
    }).fill('prueba@gmail.com');

    await page.getByRole('textbox', {
      name: 'Contraseña'
    }).fill('pruebaregistro');

    await page.getByRole('textbox', {
      name: 'Contraseña'
    }).press('Enter');

    await expect(
      page.getByRole('link', { name: 'Recomiéndame' })
    ).toBeVisible();

    await page.getByRole('link', {
      name: 'Recomiéndame'
    }).click();

    await expect(page).toHaveURL(/recomiendame/);

    await expect(
      page.getByRole('heading', {
        name: 'Tenemos estas recetas para ti'
      })
    ).toBeVisible();
  });

  test('Activa y desactiva los filtros rápidos', async ({ page }) => {

    const filtros = [
      'Algo rápido (menos de 30 min)',
      'Recetas ligeras',
      'Recetas fáciles',
      'Recetas de dificultad media',
      'Recetas difíciles',
      'Recetas mejor valoradas'
    ];

    for (const nombre of filtros) {
      const filtro = page.getByRole('button', {
        name: nombre
      });

      // Activar filtro
      await filtro.click();

      await expect(filtro).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      // Desactivar filtro
      await filtro.click();

      await expect(filtro).toHaveAttribute(
        'aria-pressed',
        'false'
      );
    }
  });

  test('Busca recetas por su nombre', async ({ page }) => {

    const buscador = page.getByRole('searchbox', {
      name: 'Buscar recetas'
    });

    await buscador.fill('arroz');
    await buscador.press('Enter');

    await expect(buscador).toHaveValue('arroz');
    await expect(page).toHaveURL(/recetas/);
  });
});

test.describe('Preferencias en Recomiéndame', () => {
  test('una categoría favorita guardada en preferencias aparece como fila', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const autor = await crearUsuario(api, 'autor');
    const usuario = await crearUsuario(api, 'fav');
    const categorias: { id: number; nombre: string }[] = await (await api.get(`${BASE}/api/categorias`)).json();
    const canaria = categorias.find((c) => c.nombre === 'Cocina canaria');
    expect(canaria, 'No existe la categoría "Cocina canaria"').toBeTruthy();
    const titulo = `E2E-REC Canaria ${Date.now()}`;
    const recetaId = await crearReceta(api, autor, titulo, { categorias: [canaria!.id] });

    try {
      await iniciarSesion(page, usuario);
      await page.goto(`${BASE}/preferencias`);
      await page.getByRole('button', { name: canaria!.nombre, exact: true }).click();
      const guardado = page.waitForResponse((r) =>
        r.url().endsWith('/api/usuario/me/preferencias') && r.request().method() === 'PUT'
      );
      await page.getByRole('button', { name: 'Guardar preferencias' }).click();
      expect((await guardado).ok()).toBe(true);

      await page.goto(`${BASE}/recomiendame`);
      const fila = page.getByRole('region', { name: new RegExp(canaria!.nombre) });
      await expect(fila.getByRole('heading', { level: 2 })).toBeVisible();
      await expect(fila.getByRole('heading', { level: 3, name: titulo })).toBeVisible();
    } finally {
      await borrarReceta(api, autor, recetaId);
      await api.dispose();
    }
  });

  test('guarda un ingrediente excluido, lo conserva al recargar y permite quitarlo', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const usuario = await crearUsuario(api, 'pref');
    await api.dispose();

    const guardar = async () => {
      const guardado = page.waitForResponse((r) =>
        r.url().endsWith('/api/usuario/me/preferencias') && r.request().method() === 'PUT'
      );
      await page.getByRole('button', { name: 'Guardar preferencias' }).click();
      expect((await guardado).ok()).toBe(true);
    };
    const chip = page.getByRole('button', { name: 'Eliminar Arroz', exact: true });

    await iniciarSesion(page, usuario);
    await page.goto(`${BASE}/preferencias`);
    await page.getByLabel('Búsqueda de ingredientes').fill('Arroz');
    await page.getByRole('button', { name: 'Arroz +', exact: true }).click();
    await expect(chip).toBeVisible();
    await guardar();

    await page.reload();
    await expect(chip).toBeVisible();

    await chip.click();
    await guardar();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Guardar preferencias' })).toBeVisible();
    await expect(chip).toHaveCount(0);
  });
});
