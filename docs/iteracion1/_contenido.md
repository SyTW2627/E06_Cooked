# Base de datos

**Responsable:** [Nombre del integrante].

[Espacio reservado para el resumen del trabajo realizado en la base de datos.]

<!-- Añadir aquí las tablas y relaciones implementadas, los datos de ejemplo y las comprobaciones realizadas. -->



# Backend: API y registro de usuarios

**Responsable:** Joel Escobar.  
**Tarea de Jira:** SCRUM-8 — Registro de usuarios.

Se ha implementado el registro de usuarios en el backend de Cooked, desarrollado con Node.js y Express y conectado a la base de datos PostgreSQL compartida en el IaaS.

La ruta `POST /api/auth/register` recibe el correo, el nombre de usuario, el nombre visible y la contraseña. Antes de insertar los datos, comprueba los campos obligatorios, sus tipos y formatos y la longitud permitida. El correo y el nombre de usuario se normalizan a minúsculas.

La contraseña se transforma en un hash Argon2id y la inserción se realiza mediante una consulta SQL parametrizada. La respuesta devuelve los datos básicos del usuario creado, excluyendo la contraseña y su hash. También se gestionan los registros duplicados y los datos inválidos.

## Comprobaciones realizadas

Se han realizado peticiones manuales con Thunder Client y una consulta de los datos almacenados con DBeaver.

| Comprobación | Resultado observado |
|--------------|---------------------|
| Registro con datos válidos | `201 Created`. |
| Repetición del mismo correo y nombre de usuario | `409 Conflict`. |
| Campos obligatorios ausentes | `400 Bad Request`. |
| Correo con formato inválido | `400 Bad Request`. |
| Contraseña demasiado corta | `400 Bad Request`. |
| Consulta del usuario registrado en PostgreSQL | Usuario creado y prefijo `$argon2id$` confirmado en el hash almacenado. |

Durante la configuración se corrigió la dirección de conexión del backend para utilizar la base de datos del IaaS. Las credenciales se mantienen en `backend/.env`, archivo ignorado por Git.

El trabajo se desarrolla en la rama `feature/SCRUM-8-registro-usuarios`. Quedan pendientes la revisión e integración mediante pull request. El inicio de sesión y la gestión de JWT se abordarán en sus tareas correspondientes.


## Inicio de sesión — SCRUM-12

Se ha implementado `POST /api/auth/login` para comprobar el correo y la contraseña del usuario mediante PostgreSQL y `argon2.verify`. Se utiliza un hash de apoyo para reducir las diferencias de tiempo cuando el usuario no existe.

Las pruebas manuales con Thunder Client han confirmado:

- Credenciales correctas: `200 OK`.
- Contraseña incorrecta: `401 Unauthorized`.
- Correo inexistente: `401 Unauthorized`, con el mismo mensaje.
- Campos obligatorios ausentes: `400 Bad Request`.

La gestión de JWT queda pendiente de su tarea correspondiente.


## Autenticación mediante JWT — SCRUM-17

Se ha ampliado `POST /api/auth/login` para devolver un JWT firmado
con HS256 y una validez de 15 minutos. El cliente envía este token
en la cabecera `Authorization: Bearer`.

Se ha implementado un middleware que verifica la firma, la caducidad,
el emisor y el destinatario del token, y comprueba que el usuario
sigue existiendo en PostgreSQL. La clave de firma se obtiene de la
variable de entorno `JWT_SECRET`.

La ruta protegida `GET /api/usuario/me` devuelve el perfil del usuario
identificado por el token, excluyendo el hash de su contraseña.

### Comprobaciones realizadas

Se han realizado pruebas con Thunder Client y una comprobación
programática de la caducidad.

| Caso | Resultado |
|---|---|
| Token válido | 200 y datos del perfil |
| Sin token | 401 |
| Token mal formado | 401 |
| Firma modificada | 401 |
| Token caducado | 401 |

La integración con Angular y el cierre de sesión con invalidación
del token quedan pendientes de sus tareas correspondientes.

# Frontend

**Responsable:** [Nombre del integrante].

[Espacio reservado para el resumen del trabajo realizado en el frontend.]

<!-- Añadir aquí las pantallas y componentes implementados en Angular, su conexión con la API y las comprobaciones realizadas. -->

