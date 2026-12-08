import { test, expect } from '@playwright/test';

test('El usuario puede recuperar su contraseña', async ({ page }) => {
  await page.goto('http://localhost:4200/login');

  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();

  await expect(
    page.getByRole('textbox', { name: 'Correo electrónico' })
  ).toBeVisible();

  await page.getByRole('textbox', { name: 'Correo electrónico' })
    .fill('test@example.com');

  await page.getByRole('textbox', { name: 'Correo electrónico' }).press('Enter');

  await page.getByRole('link', { name: '← Volver a iniciar sesión' }).click();

  await expect(
    page.getByRole('button', { name: 'Iniciar sesión' })
  ).toBeVisible();
});