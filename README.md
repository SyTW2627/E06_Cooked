# **E06_Cooked**
## Plataforma web de recetas y planificación alimentaria
- Joel Francisco Escobar Socas
- Ismael Acosta Febles
- Gonzalo Barroso González
---

## Desarrollo local

Cooked utiliza el stack PEAN:

- **PostgreSQL:** base de datos relacional.
- **Express:** API del servidor.
- **Angular:** interfaz web.
- **Node.js:** entorno de ejecución del backend.


### Estructura del repositorio

| Directorio | Contenido |
|------------|-----------|
| `frontend/` | Aplicación Angular. |
| `backend/` | API Express y configuración de conexión a PostgreSQL. |
| `database/` | Espacio reservado para los futuros scripts del modelo de datos. |

Cada integrante utiliza su propia base de datos local. El código se comparte mediante GitHub; los datos de PostgreSQL permanecen en cada equipo.

### 1. Preparar las herramientas

Si todavía no están instaladas:

```bash
sudo apt update
sudo apt install -y git curl ca-certificates postgresql postgresql-contrib
```

Para instalar nvm, si aún no está disponible:

```bash
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.8/install.sh | bash
source ~/.bashrc
```

La versión de Node.js del proyecto está definida en el archivo `.nvmrc`.

### 2. Obtener el proyecto

Es necesario tener acceso al repositorio de GitHub.

```bash
git clone https://github.com/SyTW2627/E06_Cooked.git
cd E06_Cooked
```

Mientras la inicialización esté pendiente de integrarse en `main`, seleccionar su rama:

```bash
git switch feature/SCRUM-65-inicializacion
```

Después de integrar el pull request, los nuevos integrantes podrán utilizar directamente `main`.

### 3. Instalar Node.js y las dependencias

Desde la raíz del repositorio:

```bash
nvm install
nvm use
```

Instalar las dependencias de cada aplicación:

```bash
cd frontend
npm ci
cd ../backend
npm ci
cd ..
```

`npm ci` instala las dependencias definidas en los archivos `package-lock.json`.

### 4. Preparar PostgreSQL

Iniciar el servicio:

```bash
sudo service postgresql start
```

Los siguientes pasos de creación se realizan una sola vez por equipo. Si el usuario y la base de datos ya existen, se reutilizan.

Abrir la consola de administración:

```bash
sudo -u postgres psql
```

Crear el usuario de conexión y la base de datos:

```sql
CREATE ROLE cooked_app WITH LOGIN;
CREATE DATABASE cooked_dev OWNER cooked_app;
```

Asignar una contraseña al usuario:

```text
\password cooked_app
```

La consola pedirá introducirla dos veces. Cada integrante puede elegir su propia contraseña.

Salir de la consola:

```text
\q
```

Comprobar la conexión:

```bash
psql -h 127.0.0.1 -p 5432 -U cooked_app -d cooked_dev -c "SELECT current_database(), current_user;"
```

El resultado debe indicar la base de datos `cooked_dev` y el usuario `cooked_app`.

En esta fase, la base de datos todavía no contiene las tablas de la aplicación. El modelo y sus relaciones se definirán con el equipo.

### 5. Configurar el backend

Desde la raíz del repositorio, crear el archivo de configuración local si todavía no existe:

```bash
cp backend/.env.example backend/.env
```

Abrir `backend/.env` y completar la contraseña elegida anteriormente:

```dotenv
PORT=3000
PGHOST=127.0.0.1
PGPORT=5432
PGDATABASE=cooked_dev
PGUSER=cooked_app
PGPASSWORD="cambia_esta_contrasena"
```

El archivo `.env` contiene la configuración particular de cada integrante y está excluido de Git. El archivo `.env.example` sirve como plantilla compartida.

### 6. Arrancar la aplicación

Mantener PostgreSQL iniciado y abrir dos terminales, ambas situadas inicialmente en la raíz del repositorio.

**Terminal 1: backend**

```bash
nvm use
cd backend
npm run dev
```

La API estará disponible en:

http://localhost:3000/cook

El modo de desarrollo reinicia el servidor cuando cambia su código. Si se modifica `.env`, detenerlo y volver a arrancarlo.

**Terminal 2: frontend**

```bash
nvm use
cd frontend
npm start
```

La interfaz estará disponible en:

http://localhost:4200

Para detener cualquiera de los procesos, pulsar `Ctrl+C` en su terminal.

### 7. Comprobar el funcionamiento

Al abrir el frontend debe aparecer la pantalla inicial de Angular.

Al abrir `http://localhost:3000/cook`, la respuesta esperada es:

```json
{
  "status": "ok",
  "message": "API de Cooked conectada a PostgreSQL",
  "database": "cooked_dev",
  "dbUser": "cooked_app"
}
```

Esta respuesta comprueba que Express puede consultar PostgreSQL.

La conexión entre Angular y la API se implementará en las siguientes tareas.

### Problemas frecuentes

- **Node o npm no aparecen:** ejecutar `source ~/.bashrc` y después `nvm use` dentro del repositorio.
- **PostgreSQL no responde:** comprobar el servicio con `sudo service postgresql status` e iniciarlo si está detenido.
- **Falla la autenticación:** comprobar que la contraseña de `backend/.env` corresponde al usuario `cooked_app`.
- **No encuentra `.env`:** comprobar que se creó dentro de `backend/`.
- **Aparece `Cannot GET /`:** utilizar la ruta completa `http://localhost:3000/cook`.
- **npm no encuentra el proyecto o el script:** ejecutar los comandos dentro de `frontend/` o `backend/`, según corresponda.
