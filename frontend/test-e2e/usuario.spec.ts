import { test, expect, type Page } from '@playwright/test';
import { Buffer } from 'node:buffer';

// Constantes de la cuenta de pruebas. No se deben cambiar para no romper los tests.
const BASE = 'http://localhost:4200';
const CORREO = 'test@example.com';
const CLAVE = '12345';

// Funciones auxiliares para localizar elementos de la página.
const boton = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

const campo = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true });

const correoPerfil = (page: Page) =>
  page.getByRole('region', { name: 'Información personal' })
    .getByText(CORREO, { exact: true });

const mensaje = (page: Page, texto: string) =>
  page.getByRole('status').filter({ hasText: texto });


// Funciones auxiliares para realizar acciones frecuentes en los tests.
async function iniciarSesion(page: Page, clave = CLAVE) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await campo(page, 'Correo electrónico').fill(CORREO);
  await campo(page, 'Contraseña').fill(clave);
  await boton(page, 'Iniciar sesión').click();
  await expect(page).toHaveURL(`${BASE}/`);
}

async function abrirPerfil(page: Page) {
  await page.goto(`${BASE}/perfil`, { waitUntil: 'domcontentloaded' });
  await expect(correoPerfil(page)).toBeVisible();
}

async function rellenarContrasenas(
  page: Page,
  actual: string,
  nueva: string,
  confirmacion = nueva
) {
  await campo(page, 'Contraseña actual').fill(actual);
  await campo(page, 'Nueva contraseña').fill(nueva);
  await campo(page, 'Repite la nueva contraseña').fill(confirmacion);
}

function esperarCambioContrasena(page: Page) {
  return page.waitForResponse(respuesta =>
    new URL(respuesta.url()).pathname === '/api/usuario/me/contrasena' &&
    respuesta.request().method() === 'PATCH'
  );
}


// Tests de la página de perfil de usuario.

test('protege el perfil cuando no hay sesión', async ({ page }) => {
  await page.goto(`${BASE}/perfil`, { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(`${BASE}/login?returnUrl=%2Fperfil`);
});

test('consulta el perfil, conserva la sesión al recargar y permite salir', async ({ page }) => {
  await iniciarSesion(page);
  await abrirPerfil(page);

  await expect(
    page.getByRole('heading', { name: 'Mi perfil', exact: true })
  ).toBeVisible();
  await expect(boton(page, 'Editar perfil')).toBeEnabled();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(`${BASE}/perfil`);
  await expect(correoPerfil(page)).toBeVisible();

  await boton(page, 'Opciones de usuario').click();
  await boton(page, 'Cerrar sesión').click();
  await expect(page).toHaveURL(`${BASE}/login`);

  await page.goto(`${BASE}/perfil`, { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(`${BASE}/login?returnUrl=%2Fperfil`);
  await expect(boton(page, 'Iniciar sesión')).toBeVisible();
});

test('descarta la edición al cancelar y conserva los cambios al guardar', async ({ page }) => {
  await iniciarSesion(page);
  await abrirPerfil(page);
  await boton(page, 'Editar perfil').click();

  const nombre = campo(page, 'Nombre visible');
  const usuario = campo(page, 'Nombre de usuario');
  const original = await nombre.inputValue();
  const usuarioOriginal = await usuario.inputValue();
  const nuevo = `Prueba E2E ${Date.now()}`;
  const guardado = mensaje(page, 'Perfil actualizado correctamente.');

  await nombre.fill('Cambio descartado');
  await usuario.fill('cambio_descartado');
  await boton(page, 'Cancelar').click();
  await expect(nombre).not.toBeVisible();

  await boton(page, 'Editar perfil').click();
  await expect(nombre).toHaveValue(original);
  await expect(usuario).toHaveValue(usuarioOriginal);

  try {
    await nombre.fill(nuevo);
    await boton(page, 'Guardar cambios').click();
    await expect(guardado).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('region', { name: 'Presentación del usuario' })
        .getByRole('heading', { name: nuevo, exact: true })
    ).toBeVisible();

    await boton(page, 'Editar perfil').click();
    await expect(nombre).toHaveValue(nuevo);
  } finally {
    // Recuperamos el nombre original incluso si falla la comprobación.
    await abrirPerfil(page);
    await boton(page, 'Editar perfil').click();
    await nombre.fill(original);
    await boton(page, 'Guardar cambios').click();
    await expect(guardado).toBeVisible();
  }
});

test('valida el nombre visible y el nombre de usuario', async ({ page }) => {
  await iniciarSesion(page);
  await abrirPerfil(page);
  await boton(page, 'Editar perfil').click();

  const nombre = campo(page, 'Nombre visible');
  const usuario = campo(page, 'Nombre de usuario');
  const original = await nombre.inputValue();

  await nombre.fill('');
  await boton(page, 'Guardar cambios').click();
  await expect(page.getByText(
    'Introduce un nombre de entre 1 y 100 caracteres.',
    { exact: true }
  )).toBeVisible();
  await expect(nombre).toBeVisible();
  await expect(nombre).toHaveValue('');

  // Corregimos el nombre antes de comprobar el siguiente campo.
  await nombre.fill(original);
  await usuario.fill('usuario con espacios');
  await boton(page, 'Guardar cambios').click();

  await expect(page.getByText(
    'Usa entre 3 y 50 caracteres: letras sin tildes, números, puntos, guiones o guiones bajos.',
    { exact: true }
  )).toBeVisible();
  await expect(usuario).toHaveValue('usuario con espacios');

  await boton(page, 'Cancelar').click();
  await expect(usuario).not.toBeVisible();
});

test('rechaza contraseñas diferentes y una contraseña actual incorrecta', async ({ page }) => {
  await iniciarSesion(page);
  await abrirPerfil(page);
  await boton(page, 'Cambiar contraseña').click();

  await rellenarContrasenas(page, CLAVE, 'NuevaClave123', 'OtraClave456');
  await boton(page, 'Guardar contraseña').click();
  await expect(page.getByRole('alert').filter({
    hasText: 'Las contraseñas nuevas no coinciden.',
  })).toBeVisible();
  await expect(page).toHaveURL(`${BASE}/perfil`);
  await expect(campo(page, 'Nueva contraseña')).toBeVisible();

  await boton(page, 'Cancelar').click();
  await expect(boton(page, 'Cambiar contraseña')).toBeVisible();
  await boton(page, 'Cambiar contraseña').click();

  await rellenarContrasenas(page, 'ClaveIncorrecta123', 'NuevaClave123');
  const pendiente = esperarCambioContrasena(page);
  await boton(page, 'Guardar contraseña').click();
  const respuesta = await pendiente;

  expect(respuesta.ok()).toBe(false);
  const datos = await respuesta.json();
  expect(typeof datos.error).toBe('string');
  expect(datos.error.length).toBeGreaterThan(0);
  await expect(
    page.getByRole('alert').filter({ hasText: datos.error })
  ).toBeVisible();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(`${BASE}/perfil`);
  await expect(correoPerfil(page)).toBeVisible();
});

test('cambia la contraseña y permite entrar con la nueva', async ({ page, request }) => {
  const nueva = 'NuevaClaveE2E123';
  let cambiada = false;

  await iniciarSesion(page);
  await abrirPerfil(page);
  await boton(page, 'Cambiar contraseña').click();
  await rellenarContrasenas(page, CLAVE, nueva);

  try {
    const pendiente = esperarCambioContrasena(page);
    await boton(page, 'Guardar contraseña').click();
    const respuesta = await pendiente;
    cambiada = respuesta.ok();
    expect(respuesta.ok()).toBe(true);

    await expect(page).toHaveURL(
      `${BASE}/login?motivo=contrasena-actualizada`
    );
    await iniciarSesion(page, nueva);
    await abrirPerfil(page);
  } finally {
    if (cambiada) {
      // La limpieza por API restaura la contraseña de la cuenta de pruebas.
      const login = await request.post(`${BASE}/api/auth/login`, {
        data: { correo: CORREO, contrasena: nueva },
      });
      expect(login.ok()).toBe(true);
      const { token } = await login.json();

      const restauracion = await request.patch(
        `${BASE}/api/usuario/me/contrasena`,
        {
          headers: { Authorization: `Bearer ${token}` },
          data: { contrasena_actual: nueva, contrasena_nueva: CLAVE },
        }
      );
      expect(restauracion.ok()).toBe(true);
    }
  }
});

test('rechaza un avatar grande y conserva un avatar válido al recargar', async ({ page }) => {
  await iniciarSesion(page);
  await abrirPerfil(page);

  const selector = page.locator('input[type="file"]');
  await expect(boton(page, 'Cambiar foto')).toBeEnabled();

  await selector.setInputFiles({
    name: 'avatar-grande.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
  });
  await expect(page.getByRole('alert').filter({
    hasText: 'La imagen no puede superar los 2 MB.',
  })).toBeVisible();
  await expect(boton(page, 'Cambiar foto')).toBeEnabled();
  await expect(page).toHaveURL(`${BASE}/perfil`);

  const imagen = await page.screenshot({
    type: 'png',
    clip: { x: 0, y: 0, width: 128, height: 128 },
  });
  const pendiente = page.waitForResponse(respuesta =>
    new URL(respuesta.url()).pathname === '/api/usuario/me/avatar' &&
    respuesta.request().method() === 'POST'
  );
  await selector.setInputFiles({
    name: 'avatar-prueba.png',
    mimeType: 'image/png',
    buffer: imagen,
  });

  const respuesta = await pendiente;
  expect(respuesta.ok()).toBe(true);
  const { usuario } = await respuesta.json();
  expect(usuario.avatar_url).toEqual(expect.any(String));
  expect(usuario.avatar_url.length).toBeGreaterThan(0);
  await expect(
    mensaje(page, 'Foto actualizada correctamente.')
  ).toBeVisible();

  await page.reload({ waitUntil: 'domcontentloaded' });
  const avatar = page.getByRole('img', {
    name: 'Imagen de perfil', exact: true,
  });
  await expect(avatar).toHaveAttribute('src', usuario.avatar_url);
  await expect.poll(() =>
    avatar.evaluate((img: HTMLImageElement) =>
      img.complete && img.naturalWidth > 0
    )
  ).toBe(true);
});

test('abre las recetas filtradas por el usuario del perfil', async ({ page }) => {
  await iniciarSesion(page);

  const perfilPendiente = page.waitForResponse(respuesta =>
    new URL(respuesta.url()).pathname === '/api/usuario/me' &&
    respuesta.request().method() === 'GET'
  );
  await abrirPerfil(page);
  const perfil = await perfilPendiente;
  expect(perfil.ok()).toBe(true);
  const { usuario } = await perfil.json();

  const recetasPendientes = page.waitForResponse(respuesta => {
    const url = new URL(respuesta.url());
    return url.pathname === '/api/recetas' &&
      url.searchParams.get('autor_id') === String(usuario.id) &&
      respuesta.request().method() === 'GET';
  });

  await page.getByRole('link', {
    name: 'Ver mis recetas publicadas', exact: true,
  }).click();
  await expect(page).toHaveURL(url =>
    url.pathname === '/recetas' &&
    url.searchParams.get('autor_id') === String(usuario.id)
  );
  expect((await recetasPendientes).ok()).toBe(true);
});