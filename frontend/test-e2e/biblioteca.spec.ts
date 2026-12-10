import { test, expect } from '@playwright/test';
import { BASE, cabeceras, crearUsuario, crearReceta, borrarReceta, iniciarSesion } from './usuarios-e2e';

test.describe('Biblioteca de recetas guardadas', () => {
  test('cambia el estado de una receta guardada y la quita de la biblioteca', async ({ page, playwright }) => {
    const api = await playwright.request.newContext();
    const autor = await crearUsuario(api, 'autor');
    const lector = await crearUsuario(api, 'lector');
    const titulo = `E2E-BIB Arroz ${Date.now()}`;
    const recetaId = await crearReceta(api, autor, titulo);

    try {
      const guardada = await api.post(`${BASE}/api/recetas-guardadas/${recetaId}`, { headers: cabeceras(lector) });
      expect(guardada.ok(), await guardada.text()).toBe(true);

      await iniciarSesion(page, lector);
      await page.goto(`${BASE}/perfil`);
      const biblioteca = page.getByRole('region', { name: 'Mis recetas' });
      const tarjeta = biblioteca.getByRole('article').filter({ hasText: titulo });
      await expect(biblioteca.getByRole('button', { name: /^Pendientes/ })).toHaveAttribute('aria-pressed', 'true');
      await expect(tarjeta).toBeVisible();

      await tarjeta.getByLabel('Estado').selectOption('finalizada');
      await expect(tarjeta).toHaveCount(0);
      await biblioteca.getByRole('button', { name: /^Finalizadas/ }).click();
      await expect(tarjeta).toBeVisible();

      page.once('dialog', (dialogo) => dialogo.accept());
      await tarjeta.getByRole('button', { name: `Quitar ${titulo} de tu biblioteca` }).click();
      await expect(tarjeta).toHaveCount(0);

      const { recetas } = await (await api.get(`${BASE}/api/recetas-guardadas`, { headers: cabeceras(lector) })).json();
      expect(recetas).toEqual([]);
    } finally {
      await api.delete(`${BASE}/api/recetas-guardadas/${recetaId}`, { headers: cabeceras(lector) });
      await borrarReceta(api, autor, recetaId);
      await api.dispose();
    }
  });
});
