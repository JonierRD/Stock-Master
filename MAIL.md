# Alertas de stock bajo por correo - RF-04

Cuando un movimiento de inventario deja el stock de un producto igual o por debajo de `STOCK_MIN_THRESHOLD` (por defecto `10`), `MovementsService` emite el evento interno `stock.changed` y `LowStockMailListener` envia una alerta por correo mediante `MailService` (Nodemailer).

## Destinatarios

- Todos los usuarios registrados con rol `ADMIN` o `BODEGUERO`.
- Correos adicionales opcionales definidos en `MAIL_ALERT_TO` (separados por coma).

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

Ejecuta la verificacion automatizada (sin requerir servidor SMTP externo):

```bash
npm run test:mail
```
