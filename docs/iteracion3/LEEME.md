# Informe del Sprint 3 de Cooked

Periodo: 13–20 de noviembre de 2026. Corresponde al SPRINT 4 de Jira.

## Generar el PDF

Desde esta carpeta, con Quarto instalado:

```bash
quarto render informe.qmd --to typst
```

El resultado es `informe.pdf`. No se incluye un PDF del sprint anterior para evitar confusiones.

## Archivos

- `informe.qmd`: configuración de Quarto.
- `_contenido.md`: texto del informe.
- `datos.typ`: fechas, equipo y datos de portada.
- `estilo.typ` y `portada.typ`: plantilla conservada y actualizada a Sprint 3.
- `fuentes/`: fuentes y licencia incluidas en la plantilla original.
- `imagenes/`: logotipos, burndown anterior y evidencias del sprint actual.

## Pendiente antes de entregar

El documento es un borrador desarrollado a partir del informe anterior y las capturas de Jira. Buscar «pendiente» en `_contenido.md`.

1. Confirmar los detalles del algoritmo: similitud, combinación, desempates y alternativa sin historial, usando el código del cierre del sprint.
2. Añadir capturas de preferencias, Recomiéndame, Inicio y edición de recetas de esa iteración.
3. Adjuntar las salidas de Vitest y Playwright de esa iteración, con sus comandos y commit. Los 478 tests de backend y los 108 tests de temporizadores de conversaciones posteriores no corresponden a este sprint.
4. Confirmar las incidencias y la retrospectiva con el equipo.
5. Compilar y revisar visualmente el PDF: paginación, tablas y legibilidad de capturas.
6. Retirar los avisos de borrador únicamente cuando los puntos anteriores estén resueltos.

No se ha ejecutado Quarto en el entorno donde se preparó este paquete, porque no está instalado. Se han comprobado las rutas de recursos y los totales de tareas.
