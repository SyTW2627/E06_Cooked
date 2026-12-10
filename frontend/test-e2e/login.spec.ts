
import { test, expect } from '@playwright/test';
import { BASE, crearUsuario } from './usuarios-e2e';

test('Inicia sesión', async ({ page }) => {
  await page.goto('http://localhost:4200/login');

  await page.getByLabel('Correo electrónico', { exact: true })
    .fill('test@example.com');

  await page.getByLabel('Contraseña', { exact: true })
    .fill('12345');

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

  await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('correo@');
  await page.getByRole('textbox', { name: 'Correo electrónico' }).press('Enter');
  await page.getByRole('textbox', { name: 'Contraseña' }).fill('nalpassword');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();

  await expect(page.getByText('Introduce un correo válido.')).toBeVisible();

  await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('correo@gmail.com');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();

  await expect(page.getByText('Correo o contraseña')).toBeVisible();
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

test('Sin sesión, las rutas protegidas redirigen al login', async ({ page }) => {
  for (const ruta of ['/despensa', '/planificador', '/recomiendame', '/recetas/nueva', '/preferencias']) {
    await page.goto(`${BASE}${ruta}`);
    await expect(page).toHaveURL(`${BASE}/login?returnUrl=${encodeURIComponent(ruta)}`);
  }
});

test('Tras iniciar sesión vuelve a la ruta protegida que se pidió', async ({ page, playwright }) => {
  const api = await playwright.request.newContext();
  const usuario = await crearUsuario(api, 'login');
  await api.dispose();

  await page.goto(`${BASE}/planificador`);
  await expect(page).toHaveURL(/\/login\?returnUrl=/);
  await page.getByLabel('Correo electrónico', { exact: true }).fill(usuario.correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(usuario.contrasena);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();

  await expect(page).toHaveURL(`${BASE}/planificador`);
  await expect(page.getByRole('heading', { name: 'Menú semanal' })).toBeVisible();
});
