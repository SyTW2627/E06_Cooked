import { test, expect } from '@playwright/test';

test('El usuario se registra correctamente', async ({ page }) => {
  await page.goto('http://localhost:4200/login');
  await page.getByRole('link', { name: 'Regístrate aquí' }).click();
  await page.getByRole('textbox', { name: 'Nombre visible' }).click();
  await page.getByRole('textbox', { name: 'Nombre visible' }).fill('Test');
  await page.getByRole('textbox', { name: 'Nombre de usuario' }).click();
  await page.getByRole('textbox', { name: 'Nombre de usuario' }).fill('Test123');
  await page.getByRole('textbox', { name: 'Correo electrónico' }).click();
  await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('test123@gmail.com');
  await page.getByRole('textbox', { name: 'Contraseña', exact: true }).click();
  await page.getByRole('textbox', { name: 'Contraseña', exact: true }).fill('test123');
  await page.getByRole('textbox', { name: 'Repite la contraseña' }).click();
  await page.getByRole('textbox', { name: 'Repite la contraseña' }).fill('test123');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await page.goto('http://localhost:4200/registro/preferencias');
});

test('El usuario no se registra correctamente', async ({ page }) => {
  await page.goto('http://localhost:4200/registro');
  await page.getByRole('textbox', { name: 'Nombre visible' }).click();
  await page.getByRole('textbox', { name: 'Nombre visible' }).fill('Nombre');
  await page.getByRole('textbox', { name: 'Nombre de usuario' }).click();
  await page.getByRole('textbox', { name: 'Nombre de usuario' }).fill('correomal');
  await page.getByRole('textbox', { name: 'Nombre de usuario' }).press('Enter');
  await page.getByRole('textbox', { name: 'Correo electrónico' }).click();
  await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('correomal');
  await page.getByRole('textbox', { name: 'Correo electrónico' }).press('Enter');
  await page.getByRole('textbox', { name: 'Contraseña', exact: true }).click();
  await page.getByText('Introduce un correo válido.').click();
  await page.getByRole('textbox', { name: 'Contraseña', exact: true }).click();
  await page.getByRole('textbox', { name: 'Contraseña', exact: true }).fill('contraseñamuylarga123123123');
  await page.getByText('La contraseña debe tener entre 5 y 18 caracteres.').click();
  await page.getByRole('textbox', { name: 'Repite la contraseña' }).click();
  await page.getByRole('textbox', { name: 'Repite la contraseña' }).click();
  await page.getByRole('textbox', { name: 'Repite la contraseña' }).fill('repitemal');
  await page.getByRole('textbox', { name: 'Repite la contraseña' }).press('Enter');
  await page.getByText('Las contraseñas no coinciden.').click();
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
});

test('Desde registro se puede ir al formulario de preferencias', async ({ page }) => {
  await page.goto('http://localhost:4200/registro');

  await page.getByRole('link', { name: 'Inicia sesión' }).click();

  await expect(page).toHaveURL('http://localhost:4200/login');
});