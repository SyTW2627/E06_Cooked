import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { randomInt } from 'node:crypto';
export const BASE = 'http://localhost:4200';

export type UsuarioE2E = {
  id: number;
  correo: string;
  contrasena: string;
  nombre_usuario: string;
  nombre_visible: string;
  token: string;
};

export const cabeceras = (usuario: UsuarioE2E) => ({ Authorization: `Bearer ${usuario.token}` });

export async function crearUsuario(api: APIRequestContext, alias: string): Promise<UsuarioE2E> {
  const marca = `${Date.now()}${randomInt(1000)}`;
  const datos = {
    correo: `e2e-${alias}-${marca}@example.com`,
    contrasena: 'ClaveE2E123',
    nombre_usuario: `e2e_${alias}_${marca}`,
    nombre_visible: `E2E ${alias} ${marca}`,
  };
  const registro = await api.post(`${BASE}/api/auth/register`, { data: datos });
  expect(registro.status(), await registro.text()).toBe(201);

  const login = await api.post(`${BASE}/api/auth/login`, {
    data: { correo: datos.correo, contrasena: datos.contrasena },
  });
  expect(login.ok()).toBe(true);
  const { token, usuario } = await login.json();
  return { ...datos, id: Number(usuario.id), token };
}

export async function crearReceta(
  api: APIRequestContext,
  autor: UsuarioE2E,
  titulo: string,
  cambios: Record<string, unknown> = {}
): Promise<number> {
  const respuesta = await api.post(`${BASE}/api/recetas`, {
    headers: cabeceras(autor),
    data: {
      titulo,
      raciones: 2,
      tiempo_preparacion_min: 20,
      dificultad: 'facil',
      pasos: ['Lavar el arroz.', 'Cocer el arroz con sal.'],
      ingredientes: [
        { nombre: 'Arroz', cantidad: 200, unidad: 'g' },
        { nombre: 'Sal', cantidad: 5, unidad: 'g' },
      ],
      ...cambios,
    },
  });
  expect(respuesta.status(), await respuesta.text()).toBe(201);
  return (await respuesta.json()).id;
}

export async function borrarReceta(api: APIRequestContext, autor: UsuarioE2E, id: number): Promise<void> {
  const respuesta = await api.delete(`${BASE}/api/recetas/${id}`, { headers: cabeceras(autor) });
  expect([204, 404]).toContain(respuesta.status());
}

export async function iniciarSesion(page: Page, usuario: UsuarioE2E): Promise<void> {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Correo electrónico', { exact: true }).fill(usuario.correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(usuario.contrasena);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(`${BASE}/`);
}
