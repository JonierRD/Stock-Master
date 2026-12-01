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
