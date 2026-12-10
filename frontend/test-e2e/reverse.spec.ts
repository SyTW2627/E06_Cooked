import { test, expect } from '@playwright/test';

import {
  crearUsuario,
  iniciarSesion,
  crearReceta,
  borrarReceta,
  cabeceras,
  BASE,
} from './usuarios-e2e';

const API = '/api/reverse/recomendaciones';

test.describe('Cooked Reverse', () => {

  test.beforeEach(async ({ page, request }) => {
    const usuario = await crearUsuario(request, 'reverse');

    await iniciarSesion(page, usuario);
    await page.goto('/reverse');

    await expect(
      page.getByRole('heading', {
        name: 'Cooked Reverse',
        exact: true,
      })
    ).toBeVisible();
  });

  test('configura los objetivos nutricionales y obtiene recomendaciones ordenadas', async ({ page }) => {

    const calorias = page.getByRole('slider', {
      name: 'Calorías',
      exact: true,
    });

    const proteinas = page.getByRole('slider', {
      name: 'Proteínas',
      exact: true,
    });


    await calorias.fill('600');
    await proteinas.fill('50');

    await expect(calorias).toHaveValue('600');
    await expect(proteinas).toHaveValue('50');


    const respuestaPendiente = page.waitForResponse(
      respuesta =>
        respuesta.url().includes(API) &&
        respuesta.request().method() === 'POST'
    );

    await page.getByRole('button', {
      name: 'Buscar recetas compatibles',
    }).click();

    const respuesta = await respuestaPendiente;


    const datos = respuesta.request().postDataJSON();

    expect(datos.objetivos.kcal_racion).toBe(600);
    expect(datos.objetivos.proteinas_racion).toBe(50);
    expect(datos.limite).toBe(3);


    expect(respuesta.ok()).toBe(true);

    const resultado = await respuesta.json();
    const recomendaciones = resultado.recomendaciones;

    expect(Array.isArray(recomendaciones)).toBe(true);
    expect(recomendaciones.length).toBeLessThanOrEqual(3);

    const tarjetas = page.locator('article.reverse-card');

    if (recomendaciones.length === 0) {

      await expect(
        page.getByRole('heading', {
          name: 'No encontramos recetas compatibles',
        })
      ).toBeVisible();

    } else {

      await expect(tarjetas).toHaveCount(recomendaciones.length);


      for (let i = 0; i < recomendaciones.length; i++) {

        const receta = recomendaciones[i];
        const tarjeta = tarjetas.nth(i);

        await expect(tarjeta.getByRole('heading'))
          .toHaveText(receta.titulo);

        await expect(tarjeta.locator('.compatibilidad-badge'))
          .toContainText(`${receta.compatibilidad} %`);

        expect(receta.compatibilidad).toBeGreaterThanOrEqual(0);
        expect(receta.compatibilidad).toBeLessThanOrEqual(100);

        if (i > 0) {
          expect(recomendaciones[i - 1].compatibilidad)
            .toBeGreaterThanOrEqual(receta.compatibilidad);
        }
      }
    }
  });

  test('activa y desactiva nutrientes, aplica filtros y restablece los objetivos', async ({ page }) => {

    const calorias = page.getByRole('checkbox', {
      name: 'Calorías',
      exact: true,
    });

    const sliderCalorias = page.getByRole('slider', {
      name: 'Calorías',
      exact: true,
    });


    await calorias.uncheck();

    await expect(calorias).not.toBeChecked();
    await expect(sliderCalorias).toBeDisabled();


    await page.getByText('Filtros adicionales', {
      exact: true,
    }).click();

    const tiempo = page.getByLabel('Tiempo máximo (min)', {
      exact: true,
    });

    await tiempo.fill('30');
    await expect(tiempo).toHaveValue('30');


    const respuestaPendiente = page.waitForResponse(
      respuesta =>
        respuesta.url().includes(API) &&
        respuesta.request().method() === 'POST'
    );

    await page.getByRole('button', {
      name: 'Buscar recetas compatibles',
    }).click();

    const respuesta = await respuestaPendiente;
    const datos = respuesta.request().postDataJSON();

    expect(respuesta.ok()).toBe(true);


    expect(datos.objetivos).not.toHaveProperty('kcal_racion');


    expect(datos.filtros.tiempoMax).toBe(30);

    const resultado = await respuesta.json();


    for (const receta of resultado.recomendaciones) {
      expect(receta.tiempo_preparacion_min).not.toBeNull();
      expect(receta.tiempo_preparacion_min)
        .toBeLessThanOrEqual(30);
    }

    await page.getByRole('button', {
      name: 'Restablecer',
      exact: true,
    }).click();

    await expect(calorias).toBeChecked();
    await expect(sliderCalorias).toBeEnabled();
    await expect(sliderCalorias).toHaveValue('500');
    await expect(tiempo).toHaveValue('');


    const nutrientes = page.locator(
      '.nutrientes-grid input[type="checkbox"]'
    );

    for (const nutriente of await nutrientes.all()) {
      await nutriente.uncheck();
    }

    await expect(page.locator('.objetivos-activos'))
      .toContainText('0 de 5 objetivos activos');


    await expect(
      page.getByRole('button', {
        name: 'Buscar recetas compatibles',
      })
    ).toBeDisabled();


    await page.getByRole('button', {
      name: 'Restablecer',
      exact: true,
    }).click();

    await expect(
      page.getByRole('button', {
        name: 'Buscar recetas compatibles',
      })
    ).toBeEnabled();
  });

    test('consulta el perfil nutricional y modifica el periodo y el nutriente', async ({ page }) => {

    const dashboard = page.locator('app-nutrition-dashboard');


    await expect(
      dashboard.getByRole('heading', {
        name: 'Tu perfil nutricional',
        exact: true,
      })
    ).toBeVisible();

    const radar = dashboard.locator('app-nutrition-radar');
    const evolucion = dashboard.locator('app-nutrition-evolution');


    await expect(radar.locator('canvas')).toBeVisible();
    await expect(evolucion.locator('canvas')).toBeVisible();

    await expect(
      radar.getByRole('heading', {
        name: 'Perfil nutricional',
        exact: true,
      })
    ).toBeVisible();

    await expect(
      evolucion.getByRole('heading', {
        name: 'Evolución nutricional',
        exact: true,
      })
    ).toBeVisible();


    await expect(radar.locator('.radar-aviso'))
      .toContainText('Finaliza preparaciones con información nutricional');

    await expect(evolucion.locator('.evolution-aviso'))
      .toContainText('No hay preparaciones con información nutricional');


    const ultimosDias = dashboard.getByRole('button', {
      name: 'Últimos 7 días',
      exact: true,
    });

    const historial = dashboard.getByRole('button', {
      name: 'Todo el historial',
      exact: true,
    });

    await expect(ultimosDias)
      .toHaveAttribute('aria-pressed', 'true');

    await expect(historial)
      .toHaveAttribute('aria-pressed', 'false');

    await expect(evolucion.locator('.evolution-nota'))
      .toContainText('diariamente');

    await historial.click();

    await expect(historial)
      .toHaveAttribute('aria-pressed', 'true');

    await expect(ultimosDias)
      .toHaveAttribute('aria-pressed', 'false');

    await expect(evolucion.locator('.evolution-nota'))
      .toContainText('mensualmente');

    const selector = evolucion.getByRole('combobox', {
      name: 'Seleccionar nutriente',
    });

    const nutrientes = [
      'kcal_racion',
      'proteinas_racion',
      'hidratos_racion',
      'grasas_racion',
      'azucares_racion',
    ];

    await expect(selector.locator('option')).toHaveCount(5);

    for (const nutriente of nutrientes) {
      await selector.selectOption(nutriente);
      await expect(selector).toHaveValue(nutriente);
      await expect(evolucion.locator('canvas')).toBeVisible();
    }


    await ultimosDias.click();

    await expect(ultimosDias)
      .toHaveAttribute('aria-pressed', 'true');

    await expect(historial)
      .toHaveAttribute('aria-pressed', 'false');

    await expect(evolucion.locator('.evolution-nota'))
      .toContainText('diariamente');


    await expect(
      dashboard.locator('.dashboard-error')
    ).toHaveCount(0);

  });

    test('analiza preparaciones finalizadas y muestra estadísticas nutricionales reales', async ({ page, request }) => {

    const autor = await crearUsuario(request, 'reverseautor');
    const usuario = await crearUsuario(request, 'reversehistorial');

    let recetaId: number | undefined;
    let preparacionId: number | undefined;

    try {

      recetaId = await crearReceta(
        request,
        autor,
        `Receta Reverse E2E ${Date.now()}`
      );


      const inicio = await request.post(
        `${BASE}/api/preparaciones`,
        {
          headers: cabeceras(usuario),
          data: {
            receta_id: recetaId,
            raciones: 2,
          },
        }
      );

      expect(inicio.ok(), await inicio.text()).toBe(true);

      const { preparacion } = await inicio.json();

      preparacionId = preparacion.id;

      expect(preparacion.estado).toBe('en_curso');
      expect(preparacion.pasos.length).toBeGreaterThan(0);


      for (const paso of preparacion.pasos) {

        const respuesta = await request.patch(
          `${BASE}/api/preparaciones/${preparacionId}/pasos/${paso.numero}/completar`,
          {
            headers: cabeceras(usuario),
            data: {},
          }
        );

        expect(respuesta.ok(), await respuesta.text())
          .toBe(true);
      }


      const finalizacion = await request.patch(
        `${BASE}/api/preparaciones/${preparacionId}/finalizar`,
        {
          headers: cabeceras(usuario),
          data: {},
        }
      );

      expect(finalizacion.ok(), await finalizacion.text())
        .toBe(true);

      const finalizada = await finalizacion.json();

      expect(finalizada.preparacion.estado)
        .toBe('finalizada');


      await iniciarSesion(page, usuario);


      const estadisticasPendientes = page.waitForResponse(
        respuesta =>
          respuesta.url().includes('/api/reverse/estadisticas') &&
          respuesta.request().method() === 'GET' &&
          new URL(respuesta.url()).searchParams.get('periodo') === '7'
      );

      await page.goto('/reverse');

      const respuesta = await estadisticasPendientes;

      expect(respuesta.ok()).toBe(true);

      const { estadisticas } = await respuesta.json();


      expect(estadisticas.periodo).toBe('7');
      expect(estadisticas.preparaciones_totales).toBe(1);
      
      if (estadisticas.preparaciones_analizadas === 0) {
        expect(estadisticas.evolucion).toHaveLength(0);
      
        await expect(page.locator('.dashboard-aviso')).toBeVisible();
      
        await expect(page.locator('.radar-aviso')).toBeVisible();
      
        await expect(page.locator('.evolution-aviso')).toBeVisible();
      
        return;
      }
      
      expect(estadisticas.preparaciones_analizadas).toBe(1);

      const nutrientes = [
        'kcal_racion',
        'proteinas_racion',
        'hidratos_racion',
        'grasas_racion',
        'azucares_racion',
      ];


      for (const nutriente of nutrientes) {

        const valor = estadisticas.medias[nutriente];

        expect(typeof valor).toBe('number');
        expect(Number.isFinite(valor)).toBe(true);
        expect(valor).toBeGreaterThanOrEqual(0);
      }

      expect(estadisticas.medias.kcal_racion)
        .toBeGreaterThan(0);


      expect(estadisticas.evolucion).toHaveLength(1);

      const evolucion = estadisticas.evolucion[0];

      expect(evolucion.preparaciones).toBe(1);


      for (const nutriente of nutrientes) {

        expect(evolucion[nutriente])
          .toBe(estadisticas.medias[nutriente]);
      }


      const dashboard = page.locator(
        'app-nutrition-dashboard'
      );

      await expect(
        page.locator('.reverse-contador strong')
      ).toHaveText('1');

      await expect(
        dashboard.locator('app-nutrition-radar canvas')
      ).toBeVisible();

      await expect(
        dashboard.locator('app-nutrition-evolution canvas')
      ).toBeVisible();

      await expect(
        dashboard.locator('.radar-aviso')
      ).toHaveCount(0);

      await expect(
        dashboard.locator('.evolution-aviso')
      ).toHaveCount(0);

      await expect(
        dashboard.locator('.dashboard-resumen')
      ).toBeVisible();

      await expect(
        dashboard.locator('.resumen-item')
      ).toHaveCount(5);

      const historialPendiente = page.waitForResponse(
        respuesta =>
          respuesta.url().includes('/api/reverse/estadisticas') &&
          new URL(respuesta.url()).searchParams.get('periodo') === 'all'
      );

      await dashboard.getByRole('button', {
        name: 'Todo el historial',
        exact: true,
      }).click();

      const historial = await historialPendiente;

      expect(historial.ok()).toBe(true);

      const datosHistorial = (await historial.json()).estadisticas;

      expect(datosHistorial.periodo).toBe('all');
      expect(datosHistorial.preparaciones_totales).toBe(1);
      expect(datosHistorial.preparaciones_analizadas).toBe(1);

      expect(datosHistorial.medias)
        .toEqual(estadisticas.medias);

      await expect(
        dashboard.locator('.evolution-nota')
      ).toContainText('mensualmente');

      await expect(
        dashboard.locator('.dashboard-error')
      ).toHaveCount(0);

    } finally {

      try {

        if (preparacionId !== undefined) {

          const url = `${BASE}/api/preparaciones/${preparacionId}`;
          const headers = cabeceras(usuario);

          const consulta = await request.get(url, { headers });

          if (consulta.ok()) {

            const { preparacion } = await consulta.json();

            if (
              preparacion.estado === 'en_curso' ||
              preparacion.estado === 'pausada'
            ) {
              const abandono = await request.patch(
                `${url}/abandonar`,
                { headers, data: {} }
              );

              expect(abandono.ok()).toBe(true);
            }

            const eliminacion = await request.delete(
              url,
              { headers }
            );

            expect(eliminacion.ok()).toBe(true);
          }
        }

      } finally {

        if (recetaId !== undefined) {
          await borrarReceta(request, autor, recetaId);
        }

      }
    }

  });
});
