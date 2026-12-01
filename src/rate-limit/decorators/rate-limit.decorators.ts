import { applyDecorators, SetMetadata } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { getRateLimitConfig } from '../rate-limit.config';

export const TRACK_BY_IP_KEY = 'rate_limit:track_by_ip';

/** Fuerza el seguimiento por direccion IP en rutas publicas sensibles. */
export const TrackByIp = () => SetMetadata(TRACK_BY_IP_KEY, true);

/** Excluye una ruta o controlador de la limitacion de peticiones. */
export const SkipRateLimit = () => SkipThrottle();

/** Limite estricto para inicio de sesion: 5 intentos/min por IP y bloqueo temporal. */
export const RateLimitLogin = () =>
  applyDecorators(
    TrackByIp(),
    Throttle({
      default: {
        limit: () => getRateLimitConfig().loginMax,
        ttl: () => getRateLimitConfig().loginTtlMs,
        blockDuration: () => getRateLimitConfig().loginBlockDurationMs,
      },
    }),
  );

/** Limite estricto para registro de usuarios: 5 intentos cada 10 min por IP. */
export const RateLimitRegister = () =>
  applyDecorators(
    TrackByIp(),
    Throttle({
      default: {
        limit: () => getRateLimitConfig().registerMax,
        ttl: () => getRateLimitConfig().registerTtlMs,
      },
    }),
  );

/** Limite para endpoints de movimientos de inventario: 30 peticiones/min por usuario. */
export const RateLimitMovement = () =>
  Throttle({
    default: {
      limit: () => getRateLimitConfig().movementsMax,
      ttl: () => getRateLimitConfig().movementsTtlMs,
    },
  });

/** Limite para solicitud de recuperacion de contrasena (cuando este disponible). */
export const RateLimitForgotPassword = () =>
  applyDecorators(
    TrackByIp(),
    Throttle({
      default: {
        limit: () => getRateLimitConfig().forgotPasswordIpMax,
        ttl: () => getRateLimitConfig().forgotPasswordTtlMs,
      },
    }),
  );

/** Limite para restablecimiento de contrasena (cuando este disponible). */
export const RateLimitResetPassword = () =>
  applyDecorators(
    TrackByIp(),
    Throttle({
      default: {
        limit: () => getRateLimitConfig().resetPasswordMax,
        ttl: () => getRateLimitConfig().resetPasswordTtlMs,
      },
    }),
  );
