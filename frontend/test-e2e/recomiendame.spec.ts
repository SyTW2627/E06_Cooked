
import { test, expect } from '@playwright/test';
import { crearUsuario, iniciarSesion } from './usuarios-e2e';

const BASE = 'http://localhost:4200';
const USUARIO = { correo: 'test@example.com', contrasena: '12345' };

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
    const { token } = await (await api.post(`${BASE}/api/auth/login`, { data: USUARIO })).json();
    const cabeceras = { Authorization: `Bearer ${token}` };
    const categorias: { id: number; nombre: string }[] = await (await api.get(`${BASE}/api/categorias`)).json();
    const canaria = categorias.find((c) => c.nombre === 'Cocina canaria')!;
    const { preferencias } = await (await api.get(`${BASE}/api/usuario/me/preferencias`, { headers: cabeceras })).json();
    const guardar = (categorias_favoritas: number[]) =>
      api.put(`${BASE}/api/usuario/me/preferencias`, {
        headers: cabeceras,
        data: { categorias_favoritas, ingredientes_excluidos: preferencias.ingredientes_excluidos },
      });

    expect((await guardar(preferencias.categorias_favoritas.filter((id: number) => id !== canaria.id))).ok()).toBe(true);
    try {
      await page.goto(`${BASE}/login`);
      await page.getByLabel('Correo electrónico', { exact: true }).fill(USUARIO.correo);
      await page.getByLabel('Contraseña', { exact: true }).fill(USUARIO.contrasena);
      await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
      await expect(page).toHaveURL(`${BASE}/`);

      await page.goto(`${BASE}/preferencias`);
      await page.getByRole('button', { name: canaria.nombre, exact: true }).click();
      const guardado = page.waitForResponse((r) =>
        r.url().endsWith('/api/usuario/me/preferencias') && r.request().method() === 'PUT'
      );
      await page.getByRole('button', { name: 'Guardar preferencias' }).click();
      expect((await guardado).ok()).toBe(true);

      await page.goto(`${BASE}/recomiendame`);
      await expect(page.getByRole('heading', { level: 2, name: new RegExp(canaria.nombre) })).toBeVisible();
    } finally {
      expect((await guardar(preferencias.categorias_favoritas)).ok()).toBe(true);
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
