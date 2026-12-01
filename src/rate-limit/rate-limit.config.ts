import { ConfigService } from '@nestjs/config';

export interface RateLimitConfig {
  globalMax: number;
  globalTtlMs: number;
  loginMax: number;
  loginTtlMs: number;
  loginBlockDurationMs: number;
  registerMax: number;
  registerTtlMs: number;
  movementsMax: number;
  movementsTtlMs: number;
  forgotPasswordIpMax: number;
  forgotPasswordEmailMax: number;
  forgotPasswordTtlMs: number;
  resetPasswordMax: number;
  resetPasswordTtlMs: number;
  wsMax: number;
  wsTtlMs: number;
}

function parsePositiveInt(value: string | number | undefined, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : fallback;
}

export function getRateLimitConfig(configService?: ConfigService): RateLimitConfig {
  const read = (key: string): string | undefined =>
    configService ? configService.get<string>(key) : process.env[key];

  return {
    globalMax: parsePositiveInt(read('RATE_LIMIT_MAX'), 100),
    globalTtlMs: parsePositiveInt(read('RATE_LIMIT_TTL'), 60) * 1000,
    loginMax: parsePositiveInt(read('RATE_LIMIT_LOGIN_MAX'), 5),
    loginTtlMs: parsePositiveInt(read('RATE_LIMIT_LOGIN_TTL'), 60) * 1000,
    loginBlockDurationMs: parsePositiveInt(read('RATE_LIMIT_BLOCK_DURATION'), 900) * 1000,
    registerMax: parsePositiveInt(read('RATE_LIMIT_REGISTER_MAX'), 5),
    registerTtlMs: parsePositiveInt(read('RATE_LIMIT_REGISTER_TTL'), 600) * 1000,
    movementsMax: parsePositiveInt(read('RATE_LIMIT_MOVEMENTS_MAX'), 30),
    movementsTtlMs: parsePositiveInt(read('RATE_LIMIT_MOVEMENTS_TTL'), 60) * 1000,
    forgotPasswordIpMax: parsePositiveInt(read('RATE_LIMIT_FORGOT_IP_MAX'), 5),
    forgotPasswordEmailMax: parsePositiveInt(read('RATE_LIMIT_FORGOT_EMAIL_MAX'), 3),
    forgotPasswordTtlMs: parsePositiveInt(read('RATE_LIMIT_FORGOT_TTL'), 3600) * 1000,
    resetPasswordMax: parsePositiveInt(read('RATE_LIMIT_RESET_MAX'), 5),
    resetPasswordTtlMs: parsePositiveInt(read('RATE_LIMIT_RESET_TTL'), 900) * 1000,
    wsMax: parsePositiveInt(read('RATE_LIMIT_WS_MAX'), 30),
    wsTtlMs: parsePositiveInt(read('RATE_LIMIT_WS_TTL'), 10) * 1000,
  };
}
