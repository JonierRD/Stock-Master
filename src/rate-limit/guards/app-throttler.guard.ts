import { ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerException,
  ThrottlerGuard,
  ThrottlerLimitDetail,
  ThrottlerModuleOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';
import { TRACK_BY_IP_KEY } from '../decorators/rate-limit.decorators';

const PUBLIC_UNTHROTTLED_PREFIXES = ['/api/docs', '/api/health', '/health'];

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected readonly logger = new Logger(AppThrottlerGuard.name);

  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    super(options, storageService, reflector);
  }

  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    const req = context.switchToHttp().getRequest<Record<string, any>>();
    const path: string = req.path || req.url || '';

    if (PUBLIC_UNTHROTTLED_PREFIXES.some((prefix) => path.startsWith(prefix))) {
      return true;
    }

    return super.shouldSkip(context);
  }

  protected async getTracker(
    req: Record<string, any>,
    context?: ExecutionContext,
  ): Promise<string> {
    const rawIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const ip = await super.getTracker({ ...req, ip: rawIp });

    if (context) {
      const forceIp = this.reflector.getAllAndOverride<boolean>(TRACK_BY_IP_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (forceIp) {
        return `ip:${ip}`;
      }
    }

    const userId = this.extractUserIdFromBearer(req);
    if (userId !== null) {
      return `user:${userId}`;
    }

    return `ip:${ip}`;
  }

  protected async throwThrottlingException(
    context: ExecutionContext,
    throttlerLimitDetail: ThrottlerLimitDetail,
  ): Promise<void> {
    const req = context.switchToHttp().getRequest<Record<string, any>>();
    const retryAfter =
      throttlerLimitDetail.timeToBlockExpire > 0
        ? throttlerLimitDetail.timeToBlockExpire
        : Math.max(1, Math.ceil(throttlerLimitDetail.ttl / 1000));

    this.logger.warn(
      `429 Too Many Requests | ruta=${req.method} ${req.originalUrl || req.url} | ip=${req.ip || 'unknown'} | cliente=${throttlerLimitDetail.tracker} | retryAfter=${retryAfter}s`,
    );

    throw new ThrottlerException(
      `Demasiadas solicitudes. Por favor, intenta nuevamente en ${retryAfter} segundos.`,
    );
  }

  private extractUserIdFromBearer(req: Record<string, any>): string | null {
    const authHeader: unknown = req.headers?.authorization;
    if (typeof authHeader !== 'string') {
      return null;
    }

    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return null;
    }

    const secret = this.configService.get<string>('JWT_SECRET');
    if (!secret) {
      return null;
    }

    try {
      const payload = this.jwtService.verify<{ sub?: number | string }>(
        match[1],
        { secret },
      );
      return payload?.sub != null ? String(payload.sub) : null;
    } catch {
      return null;
    }
  }
}
