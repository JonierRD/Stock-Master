# StockMaster

API REST de inventarios construida con NestJS, TypeORM y MySQL. Prefijo global: `/api`. Swagger: `/api/docs`.

## Autenticación

- `POST /api/auth/register`
- `POST /api/auth/login` → `{ access_token, usuario }`
- Roles: `ADMIN`, `BODEGUERO`, `CONSULTOR`.

## WebSockets (RF-02)

> Parte de Jonier Rendon.

El gateway Socket.IO vive en el mismo servidor HTTP. La conexión exige un JWT válido en el handshake:

```js
const socket = io('http://localhost:3000', {
  auth: { token: accessToken },
});
```

También se acepta `Authorization: Bearer <token>` o `?token=`. Sin token válido, el servidor emite `error` y desconecta. Cada cliente entra a la sala `rol:<ROL>`.

Para probarlo sin escribir código: `npm run test:ws -- <TOKEN> <ID_PRODUCTO>`. Deja ese programa abierto y ejecuta un movimiento desde Swagger (`http://localhost:3000/api/docs`).

| Evento | Dirección | Destinatarios | Payload |
|---|---|---|---|
| `stock:consultar` | cliente → servidor | servidor | `{ productoId }` |
| `stock:respuesta` | servidor → cliente | solo quien consultó | `{ ok, productoId?, nombre?, stock?, mensaje? }` |
| `stock:bajo` | servidor → cliente | `ADMIN` y `BODEGUERO` | `{ productoId, nombre, stock, umbral }` |
| `error` | servidor → cliente | socket afectado | `{ mensaje }` |

`stock:consultar` devuelve la respuesta por evento y también como *acknowledgement* de Socket.IO. **Ningún evento WebSocket modifica el inventario**: los cambios se hacen solo con `POST /api/movements/entrada` y `POST /api/movements/salida`. Los eventos se publican después del commit de la transacción.

## Rate limit (RNF-01)

> Parte de Jonier Rendon.

| Ruta | Límite |
|---|---|
| Global (por IP y endpoint) | 100 peticiones / 60 s |
| `POST /api/auth/login` | 5 intentos / 60 s por IP |

Al excederlo se responde `429` (Too Many Requests).

## Variables de entorno

Copiar `.env.example` a `.env`. Las principales son `DB_*`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `RATE_LIMIT_*` y `STOCK_MIN_THRESHOLD`.

## Ejecución

```bash
npm install
npm run start:dev
```
