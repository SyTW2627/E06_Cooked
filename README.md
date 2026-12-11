# Cooked

[![CI](https://github.com/SyTW2627/E06_Cooked/actions/workflows/ci.yml/badge.svg?event=deployment)](https://github.com/SyTW2627/E06_Cooked/actions/workflows/ci.yml)
[![Coverage Status](https://coveralls.io/repos/github/SyTW2627/E06_Cooked/badge.svg?branch=main)](https://coveralls.io/github/SyTW2627/E06_Cooked?branch=main)
[![Quality gate status](https://sonarcloud.io/api/project_badges/measure?project=SyTW2627_E06_Cooked&metric=alert_status&token=792b33ea91b99ddb2cdbb01fac095ece49a809c6)](https://sonarcloud.io/summary/new_code?id=SyTW2627_E06_Cooked)
[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=SyTW2627_E06_Cooked&metric=security_rating&token=792b33ea91b99ddb2cdbb01fac095ece49a809c6)](https://sonarcloud.io/summary/new_code?id=SyTW2627_E06_Cooked)

**Plataforma web de recetas y planificación alimentaria.**

*¿Y tú, estás cooked?*

Proyecto de Sistemas y Tecnología Web del Grado en Ingeniería Informática de la Universidad de La Laguna.

## Equipo

- Joel Francisco Escobar Socas.
- Ismael Acosta Febles.
- Gonzalo Barroso González.

## Funcionalidades

- Registro, inicio de sesión, perfiles y recuperación de contraseña.
- Creación, edición y búsqueda de recetas con imágenes e información nutricional.
- Biblioteca personal, reseñas y funciones sociales.
- Gestión de despensa y consulta de recetas que aprovechan sus ingredientes.
- Recomendaciones personalizadas según preferencias y valoraciones.
- Cocina guiada con ajuste de raciones, imágenes, temporizadores y guardado del progreso.
- Pausa, reanudación, finalización y abandono de preparaciones.
- Historial de preparaciones y eliminación de registros.

## Tecnologías y estructura

Stack **PEAN**: PostgreSQL, Express, Angular y Node.js.

| Directorio | Contenido |
|------------|-----------|
| `frontend/` | Aplicación Angular y pruebas. |
| `backend/` | API Express y pruebas. |
| `database/` | Esquema, datos iniciales y actualizaciones SQL. |
| `docs/` | Informes y documentación. |

Se utilizan **Vitest**, **Playwright** y **GitHub Actions** para las pruebas e integración continua.

## Instalación local

Se necesita Git, PostgreSQL y la versión de Node.js indicada en `.nvmrc`.

```bash
git clone https://github.com/SyTW2627/E06_Cooked.git
cd E06_Cooked

# Si utilizas nvm:
nvm install
nvm use

cd backend
npm ci
cd ../frontend
npm ci
cd ..
```

### Base de datos

Crear un usuario y una base de datos en PostgreSQL. Para una base de datos nueva y vacía, cargar el esquema y los datos iniciales:

```bash
psql -v ON_ERROR_STOP=1 -h localhost -U cooked_app -d cooked_dev -f database/schema.sql
psql -v ON_ERROR_STOP=1 -h localhost -U cooked_app -d cooked_dev -f database/seed.sql
```

En bases de datos existentes, aplicar únicamente las actualizaciones SQL pendientes.

### Configuración

Crear el archivo de configuración:

```bash
cp backend/.env.example backend/.env
```

Completar los datos de conexión a PostgreSQL y `JWT_SECRET`. Configurar también las credenciales de Google, correo, DeepL y USDA para utilizar las funciones correspondientes.

El archivo `.env` contiene credenciales locales y no debe subirse al repositorio.

### Arranque

Con PostgreSQL iniciado, abrir dos terminales.

**Backend:**

```bash
cd backend
npm run dev
```

**Frontend:**

```bash
cd frontend
npm start
```

- Aplicación: http://localhost:4200
- Comprobación de conexión con PostgreSQL: http://localhost:3000/cook

## Pruebas y compilación

**Pruebas del backend**, desde `backend/`:

```bash
npm test
```

**Pruebas y compilación del frontend**, desde `frontend/`:

```bash
npm test -- --no-watch
npm run build
```

**Pruebas de extremo a extremo**, desde `frontend/`:

```bash
npx playwright install chromium
npx playwright test --project=chromium
```

Playwright requiere el backend en ejecución y una base de datos de pruebas preparada. La configuración puede iniciar el frontend automáticamente.

## Notas de la versión

- Las preparaciones conservan una copia de la receta al iniciarse. Los cambios posteriores de la receta se reflejan en nuevas preparaciones.
- Abandonar una preparación la conserva en el historial; eliminarla del historial la borra definitivamente.
- Las pruebas automatizadas específicas de finalización, abandono y eliminación de preparaciones están pendientes.
- El frontend compila correctamente, con una advertencia por superar el presupuesto de tamaño del paquete inicial.

## Documentación y desarrollo

Los informes están disponibles en `docs/iteracion1/`, `docs/iteracion2/` y `docs/iteracion3/`.

El trabajo se organiza con Scrum y Jira, utilizando ramas por tarea y pull requests hacia `main`.
