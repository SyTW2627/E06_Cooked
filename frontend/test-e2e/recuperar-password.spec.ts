import { test, expect } from '@playwright/test';

test('El usuario puede recuperar su contraseña', async ({ page }) => {
  await page.goto('http://localhost:4200/login');
  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
  await page.getByRole('textbox', { name: 'Correo electrónico' }).click();
  await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('prueba@gmail.com');
  await page.getByRole('textbox', { name: 'Correo electrónico' }).press('Enter');
  await page.getByRole('link', { name: '← Volver a iniciar sesión' }).click();
});