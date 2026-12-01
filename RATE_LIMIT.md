# Rate Limit - Punto 3

## Configuracion general

El modulo `RateLimitModule` (`src/rate-limit/rate-limit.module.ts`) registra `AppThrottlerGuard` como guard global (`APP_GUARD`), ejecutandose antes que `JwtAuthGuard` y `RolesGuard`.

- **Limite global por defecto**: `100` peticiones cada `60` segundos por cliente (`IP` en rutas publicas, `user:<id>` en rutas autenticadas con JWT valido).
- **Inicio de sesion (`POST /auth/login`)**: `5` intentos por minuto por IP y bloqueo temporal de `900` segundos (15 minutos) tras excederlo.
- **Registro (`POST /auth/register`)**: `5` intentos cada `600` segundos (10 minutos) por IP.
- **Movimientos (`POST /movements/entrada`, `POST /movements/salida`)**: `30` peticiones por minuto por usuario autenticado.
- **WebSockets (`/realtime`)**: maximo `30` mensajes cada `10` segundos por socket; al excederlo emite `error` y desconecta el cliente.
- **Exclusiones**: `/api/docs`, `/health` y `/api/health` (o cualquier ruta marcada con `@SkipRateLimit()` / `@SkipThrottle()`).

## Variables de entorno (opcionales, con valores por defecto)

```env
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100
RATE_LIMIT_LOGIN_MAX=5
RATE_LIMIT_LOGIN_TTL=60
RATE_LIMIT_BLOCK_DURATION=900
RATE_LIMIT_REGISTER_MAX=5
RATE_LIMIT_REGISTER_TTL=600
RATE_LIMIT_MOVEMENTS_MAX=30
RATE_LIMIT_MOVEMENTS_TTL=60
RATE_LIMIT_WS_MAX=30
RATE_LIMIT_WS_TTL=10
```

## Respuestas y cabeceras

- Cabeceras informativas: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
- Al exceder el limite: codigo HTTP `429 Too Many Requests`, mensaje en espanol y cabecera `Retry-After`.
- Decoradores listos para futuras rutas: `@RateLimitForgotPassword()`, `@RateLimitResetPassword()` y `@SkipRateLimit()`.
