import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Socket } from 'socket.io';
import { getRateLimitConfig } from './rate-limit.config';

@Injectable()
export class WsRateLimiterService {
  private readonly logger = new Logger(WsRateLimiterService.name);

  constructor(private readonly configService: ConfigService) {}

  attach(client: Socket): void {
    const state = {
      count: 0,
      resetAt: 0,
      blocked: false,
    };

    client.use((_packet, next) => {
      if (state.blocked) {
        return next(new Error('Límite de mensajes WebSocket excedido'));
      }

      const { wsMax, wsTtlMs } = getRateLimitConfig(this.configService);
      const now = Date.now();

      if (now >= state.resetAt) {
        state.count = 0;
        state.resetAt = now + wsTtlMs;
      }

      state.count += 1;

      if (state.count > wsMax) {
        state.blocked = true;
        const userId = client.data?.user?.sub ?? 'anonimo';
        this.logger.warn(
          `WS 429 Rate limit exceeded | socket=${client.id} | user=${userId} | limit=${wsMax}/${wsTtlMs}ms`,
        );

        client.emit('error', {
          statusCode: 429,
          message:
            'Límite de mensajes WebSocket excedido. Conexión cerrada temporalmente.',
        });

        const timer = setTimeout(() => client.disconnect(true), 50);
        if (typeof timer.unref === 'function') {
          timer.unref();
        }

        return next(new Error('Límite de mensajes WebSocket excedido'));
      }

      return next();
    });
  }
}
