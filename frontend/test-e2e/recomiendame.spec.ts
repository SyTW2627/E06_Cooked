import { test, expect } from '@playwright/test';

test.describe('El usuario navega en recomiéndame, filtrando de diferentes formas las recetas',() => {
  
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:4200/');

    await page.goto('http://localhost:4200/login');
    await page.getByRole('textbox', { name: 'Correo electrónico' }).click();
    await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('prueba@gmail.com');
    await page.getByRole('textbox', { name: 'Correo electrónico' }).press('Tab');
    await page.getByRole('textbox', { name: 'Contraseña' }).fill('pruebaregistro');
    await page.getByRole('textbox', { name: 'Contraseña' }).press('Enter');
    await page.getByRole('link', { name: 'Recomiéndame' }).click();
    await expect(page).toHaveURL(/recomiendame/);
  });

  test('Filtra por tipo de comida', async ({ page }) => {
    await page.getByRole('button', { name: 'Algo rápido (menos de 30 min)' }).click();
    await page.getByRole('button', { name: 'Algo rápido (menos de 30 min)' }).click();
    await page.getByRole('button', { name: 'Recetas ligeras' }).click();
    await page.getByRole('button', { name: 'Recetas ligeras' }).click();
    await page.getByRole('button', { name: 'Recetas fáciles' }).click();
    await page.getByRole('button', { name: 'Recetas fáciles' }).click();
    await page.getByRole('button', { name: 'Recetas de dificultad media' }).click();
    await page.getByRole('button', { name: 'Recetas de dificultad media' }).click();
    await page.getByRole('button', { name: 'Recetas difíciles' }).click();
    await page.getByRole('button', { name: 'Recetas difíciles' }).click();
    await page.getByRole('button', { name: 'Recetas mejor valoradas' }).click();
    await page.getByRole('button', { name: 'Recetas mejor valoradas' }).click();
    await page.getByRole('button', { name: 'Algo rápido (menos de 30 min)' }).click();
    await page.getByRole('searchbox', { name: 'Buscar recetas' }).click();
    await page.getByRole('searchbox', { name: 'Buscar recetas' }).fill('arroz');
    await page.getByRole('searchbox', { name: 'Buscar recetas' }).press('Enter');
    await page.goto('http://localhost:4200/recomiendame');
  });
});