# WebSockets - Punto 1

## Conexion

El servidor expone el namespace de Socket.IO `/realtime`.

```javascript
const socket = io('http://localhost:3000/realtime', {
  auth: { token: access_token },
});
```

Tambien se admite el token como header `Authorization: Bearer <access_token>` o como query parameter `token`.

## Eventos

- `product.changed`: `{ action: 'created' | 'updated' | 'deleted', product }`
- `movement.created`: `{ movement }`
- `inventory.updated`: `{ product }`

Las conexiones sin un JWT valido se desconectan.

## RF-02: consulta y alerta de stock

El gateway de stock usa el namespace raiz de Socket.IO y exige un JWT valido
en el handshake. Se acepta el token en `auth.token`, en la cabecera
`Authorization: Bearer <token>` o en el query parameter `token`.

| Evento | Direccion | Destinatarios | Datos |
|---|---|---|---|
| `stock:consultar` | cliente a servidor | servidor | `{ productoId }` |
| `stock:respuesta` | servidor a cliente | socket que consulto | stock o mensaje de error |
| `stock:bajo` | servidor a cliente | `ADMIN` y `BODEGUERO` | producto, stock y umbral |

El stock se consulta con `stock:consultar`; ningun evento WebSocket modifica
el inventario. Las alertas se emiten despues de confirmar el movimiento REST.
Configura `STOCK_MIN_THRESHOLD` para establecer el umbral (por defecto, `10`).

Para probar la consulta y escuchar alertas mientras registras movimientos en
Swagger, ejecuta:

```bash
npm run test:ws -- <TOKEN_JWT> <ID_PRODUCTO>
```
