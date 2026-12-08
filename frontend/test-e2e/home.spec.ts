import { test, expect } from '@playwright/test';

test.describe('Navegación de un usuario con sesión iniciada', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:4200/');

    await page.goto('http://localhost:4200/login');
    await page.getByRole('textbox', { name: 'Correo electrónico' }).click();
    await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('test@example.com');
    await page.getByRole('textbox', { name: 'Correo electrónico' }).press('Tab');
    await page.getByRole('textbox', { name: 'Contraseña' }).fill('12345');
    await page.getByRole('textbox', { name: 'Contraseña' }).press('Enter');
  });

  test('el navbar lleva a Recetas', async ({ page }) => {
    await page.getByRole('link', { name: 'Recetas' }).click();
    await expect(page).toHaveURL(/recetas/);
  });

  test('el navbar lleva a Mi despensa', async ({ page }) => {
    await page.getByRole('link', { name: 'Mi despensa' }).click();
    await expect(page).toHaveURL(/despensa/);
  });

  test('el navbar lleva al Planificador', async ({ page }) => {
    await page.getByRole('link', { name: 'Planificador' }).click();
    await expect(page).toHaveURL(/planificador/);
  });

  test('el navbar lleva a la recomiéndame', async ({ page }) => {
    await page.getByRole('link', { name: 'Recomiéndame' }).click();
    await expect(page).toHaveURL(/recomiendame/);
  });

  test('el navbar lleva a la cocina guiada', async ({ page }) => {
    await page.getByRole('link', { name: 'Cocina guiada' }).click();
    await expect(page).toHaveURL(/cocina-guiada/);
  });

  test('el menú de usuario lleva a Mi perfil', async ({ page }) => {
    await page.getByRole('button', { name: 'Opciones de usuario' }).click();
    await page.getByRole('link', { name: 'Mi perfil' }).click();
    await expect(page).toHaveURL(/perfil/);
  });

  test('el menú de usuario lleva a cerrar sesión', async ({ page }) => {
    await page.getByRole('button', { name: 'Opciones de usuario' }).click();
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/login/);
  });

  test('un usuario con sesión iniciada ve el saludo al usuario', async ({ page }) => {
    await expect(page.getByText('Hola, Prueba E2E 1795166451264.')).toBeVisible();
  });
});

test.describe('Navegación de un usuario invitado', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:4200/');
  });

  test('el navbar lleva a Recetas', async ({ page }) => {
    await page.getByRole('link', { name: 'Recetas' }).click();
    await expect(page).toHaveURL(/recetas/);
  });

  test('el navbar lleva a Mi despensa', async ({ page }) => {
    await page.getByRole('link', { name: 'Mi despensa' }).click();
    await expect(page).toHaveURL(/despensa/);
  });

  test('el navbar lleva al Planificador', async ({ page }) => {
    await page.getByRole('link', { name: 'Planificador' }).click();
    await expect(page).toHaveURL(/planificador/);
  });

  test('el navbar lleva a la cocina guiada', async ({ page }) => {
    await page.getByRole('link', { name: 'Cocina guiada' }).click();
    await expect(page).toHaveURL(/cocina-guiada/);
  });

  test('el menú de usuario lleva a Iniciar sesión', async ({ page }) => {
    await page.getByRole('button', { name: 'Opciones de usuario' }).click();
    await page.getByRole('link', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/login/);
  });

  test('el menú de usuario lleva a Crear cuenta', async ({ page }) => {
    await page.getByRole('button', { name: 'Opciones de usuario' }).click();
    await page.getByRole('link', { name: 'Crear cuenta' }).click();
    await expect(page).toHaveURL(/registro/);
  });

  test('un invitado ve el saludo de invitado', async ({ page }) => {
    await expect(page.getByText('Hola, Invitado.')).toBeVisible();
  });
});