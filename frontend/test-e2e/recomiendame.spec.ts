
import { test, expect } from '@playwright/test';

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
