
import { test, expect } from '@playwright/test';

test('Inicia sesión', async ({ page }) => {
  await page.goto('http://localhost:4200/login');

  await page.getByLabel('Correo electrónico', { exact: true })
    .fill('prueba@gmail.com');

  await page.getByLabel('Contraseña', { exact: true })
    .fill('pruebaregistro');

  await page.getByRole('button', { name: 'Mostrar', exact: true }).click();
  await page.getByRole('button', { name: 'Ocultar', exact: true }).click();

  await page.getByRole('button', {
    name: 'Iniciar sesión',
    exact: true,
  }).click();

  await expect(page).toHaveURL('http://localhost:4200/');
});

test('Inicia sesión con credenciales incorrectas', async ({ page }) => {
  await page.goto('http://localhost:4200/login');
  await page.getByRole('textbox', { name: 'Correo electrónico' }).click();
  await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('correo@');
  await page.getByRole('textbox', { name: 'Correo electrónico' }).press('Enter');
  await page.getByRole('textbox', { name: 'Contraseña' }).click();
  await page.getByRole('textbox', { name: 'Contraseña' }).fill('nalpassword');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByText('Introduce un correo válido.').click();
  await page.getByRole('textbox', { name: 'Correo electrónico' }).click();
  await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('correo@gmail.com');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByText('Correo o contraseña').click();
});

test('Desde login se puede ir a recuperar contraseña', async ({ page }) => {
  await page.goto('http://localhost:4200/login');

  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();

  await expect(page).toHaveURL('http://localhost:4200/recuperar-password');
});

test('El botón de Google abre el popup de Google', async ({ page }) => {
  test.skip(!!process.env['CI'], 'Depende de Google; se prueba solo en local');
  
  await page.goto('http://localhost:4200/login');

  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Continuar con Google. Se abre' }).click();
  const popup = await popupPromise;

  await expect(popup).toHaveURL(/accounts\.google\.com/);
});

test('Desde login se puede ir a registro', async ({ page }) => {
  await page.goto('http://localhost:4200/login');

  await page.getByRole('link', { name: 'Regístrate aquí' }).click();

  await expect(page).toHaveURL('http://localhost:4200/registro');
});