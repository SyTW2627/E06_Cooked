import { test, expect, type Page } from '@playwright/test';

const BASE = 'http://localhost:4200';
const USUARIO = { correo: 'test@example.com', contrasena: '12345' };
const TITULO = 'Salmón al horno';

async function abrirFicha(page: Page): Promise<void> {
  const respuesta = await page.request.get(`${BASE}/api/recetas`, { params: { q: TITULO, limite: 10 } });
  expect(respuesta.ok()).toBe(true);
  const { items } = await respuesta.json();
  const receta = items.find((r: { titulo: string }) => r.titulo === TITULO);
  expect(receta, `No existe la receta "${TITULO}"`).toBeTruthy();

  await page.goto(`${BASE}/recetas/${receta.id}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: TITULO })).toBeVisible();
}

test.describe('Afinidad en la ficha de receta', () => {
  test('un invitado no ve el indicador', async ({ page }) => {
    await abrirFicha(page);

    await expect(page.locator('.afinidad')).toHaveCount(0);
  });

  test('un usuario con sesión ve el bloque de afinidad', async ({ page }) => {
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Correo electrónico', { exact: true }).fill(USUARIO.correo);
    await page.getByLabel('Contraseña', { exact: true }).fill(USUARIO.contrasena);
    await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
    await expect(page).toHaveURL(`${BASE}/`);

    await abrirFicha(page);

    const bloque = page.locator('.afinidad');
    await expect(bloque).toBeVisible();
    await expect(bloque).toContainText(/de afinidad|Valora algunas recetas para ver tu afinidad|La valoraste con/);
    await expect(bloque).not.toContainText(/usuarios|gente/);
  });
});
