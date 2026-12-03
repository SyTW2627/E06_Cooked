import { test, expect } from '@playwright/test';


const API = '/api/usuario/me/recomendaciones';

test.describe('Filtros nutricionales en Recomiéndame', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:4200/login');

    await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('prueba@gmail.com');
    await page.getByRole('textbox', { name: 'Contraseña' }).fill('pruebaregistro');
    await page.getByRole('textbox', { name: 'Contraseña' }).press('Enter');

    await expect(page.getByRole('link', { name: 'Recomiéndame' })).toBeVisible();
    await page.getByRole('link', { name: 'Recomiéndame' }).click();

    await expect(page).toHaveURL(/recomiendame/);
    await expect(page.getByRole('heading', { name: 'Tenemos estas recetas para ti' })).toBeVisible();
  });

  test('Alta en proteína y ≤ 300 kcal se envían al back y muestran resultados o el estado vacío', async ({ page }) => {
    const resultado = page
      .getByText('No hemos encontrado recetas con este filtro. Prueba con otro.')
      .or(page.locator('article.tarjeta').first());

    const peticionProteina = page.waitForRequest((r) => r.url().includes(API));
    const proteina = page.getByRole('button', { name: 'Alta en proteína (≥ 20 g)' });
    await proteina.click();

    const urlProteina = new URL((await peticionProteina).url());
    expect(urlProteina.searchParams.get('proteinas_min')).toBe('20');
    await expect(proteina).toHaveAttribute('aria-pressed', 'true');
    await expect(resultado).toBeVisible();

    const peticionKcal = page.waitForRequest((r) => r.url().includes(API));
    const kcal = page.getByRole('button', { name: '≤ 300 kcal' });
    await kcal.click();

    const urlKcal = new URL((await peticionKcal).url());
    expect(urlKcal.searchParams.get('kcal_max')).toBe('300');
    expect(urlKcal.searchParams.get('proteinas_min')).toBe('20');
    await expect(kcal).toHaveAttribute('aria-pressed', 'true');
    await expect(resultado).toBeVisible();
  });
});
