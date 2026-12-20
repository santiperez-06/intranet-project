# Intranet (prototipo)

Intranet para una sola empresa: proyectos, empleados, roles por proyecto y tareas en un tablero Kanban.

## Requisitos
Node 22.12+, pnpm 10 y Docker (o un PostgreSQL propio).

## Instalación
```bash
docker compose up -d
cp apps/api/.env.example apps/api/.env
```
En `apps/api/.env`, completa `BETTER_AUTH_SECRET` y `ADMIN_PASSWORD`. Para generar el secreto:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
Después:
```bash
pnpm install
pnpm db:migrate
pnpm db:generate
pnpm db:seed
pnpm dev
```
Web: http://localhost:5173 · API: http://localhost:3000/api/health

Entra con `ADMIN_EMAIL` y `ADMIN_PASSWORD`. Desde ahí se crean proyectos, roles y empleados.

## Pruebas
```bash
pnpm test
pnpm typecheck
```
Las pruebas usan la base `intranet_test`, que se crea y migra sola en el mismo servidor. No tocan la base de desarrollo.

## Permisos
- No hay registro público. Solo el admin crea cuentas.
- El admin gestiona proyectos, empleados y roles, y ve y modifica todas las tareas.
- Cada empleado pertenece a varios proyectos, con un rol distinto en cada uno.
- Un rol combina cuatro permisos: crear, modificar, eliminar y asignar tareas. Valen solo en el proyecto donde se otorgan.
- Un empleado sin rol en un proyecto ve y mueve solo las tareas que tiene asignadas allí.
- Quien puede modificar, eliminar o asignar en un proyecto ve todas sus tareas.
- Mover una tarea requiere tenerla asignada o poder modificar en su proyecto.
- Una tarea fuera del alcance de un usuario responde 404, igual que una inexistente.

## Decisiones
- Prisma 7.10.0 fijado: la 8 sigue como versión candidata.
- PostgreSQL con Docker Compose para no instalarlo a mano.
- `packages/shared` exporta TypeScript directamente, sin paso de compilación.
- El orden de cada columna es compartido entre todas las tareas.
- Los usuarios se desactivan, no se borran. Desactivar cierra sus sesiones.
- Un proyecto con tareas no se puede eliminar.
- Los permisos se leen de la base de datos en cada petición, así que los cambios de rol aplican al instante.
- Fuera de alcance: varias empresas, notificaciones, tiempo real, archivos adjuntos y despliegue.
