import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
} from '@nestjs/throttler';

@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
  ) {
    super(options, storage, reflector);
  }

  // RNF-01: Limita solicitudes HTTP, sin contar eventos WebSocket.
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (context.getType<string>() !== 'http') {
      return true;
    }
    return super.shouldSkip(context);
  }

  protected async throwThrottlingException(): Promise<void> {
    throw new HttpException(
      'Demasiadas solicitudes. Intente nuevamente en unos segundos.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
