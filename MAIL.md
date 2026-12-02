# Correos de inventario - RF-03 y RF-04

Al registrar una entrada o salida, `MovementsService` envia al usuario que hizo el movimiento un comprobante con el producto, tipo y cantidad del movimiento, stock resultante y fecha (RF-03). El correo se envia despues de guardar la transaccion y no impide registrar el movimiento si el SMTP no esta disponible.

Cuando un movimiento deja el stock igual o por debajo de `STOCK_MIN_THRESHOLD` (por defecto `10`), `LowStockMailListener` envia una alerta de stock bajo por correo (RF-04).

## Destinatarios

- RF-03: el correo asociado al usuario que registra el movimiento.
- RF-04: usuarios con rol `ADMIN` o `BODEGUERO`, ademas de los correos opcionales de `MAIL_ALERT_TO` (separados por coma).

## Variables de entorno

```env
STOCK_MIN_THRESHOLD=10
MAIL_HOST=smtp.ejemplo.com
MAIL_PORT=587
MAIL_SECURE=false
MAIL_USER=usuario_smtp
MAIL_PASSWORD=clave_smtp
MAIL_FROM=StockMaster <no-reply@stockmaster.local>
MAIL_ALERT_TO=
MAIL_MAX_RETRIES=3
```

Si `MAIL_HOST` no esta definido, la aplicacion inicia normalmente y omite el envio de correos registrando una advertencia en los logs, sin afectar los endpoints REST ni los WebSockets.

## Pruebas locales

Ejecuta las verificaciones automatizadas sin requerir servidor SMTP externo:

```bash
npm run test:movement-mail
npm run test:mail
```
