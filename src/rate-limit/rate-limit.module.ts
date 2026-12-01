import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './guards/app-throttler.guard';
import { getRateLimitConfig } from './rate-limit.config';
import { WsRateLimiterService } from './ws-rate-limiter.service';

@Global()
@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
      }),
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const config = getRateLimitConfig(configService);
        return {
          throttlers: [
            {
              name: 'default',
              ttl: config.globalTtlMs,
              limit: config.globalMax,
            },
          ],
        };
      },
    }),
  ],
  providers: [
    WsRateLimiterService,
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
  ],
  exports: [ThrottlerModule, WsRateLimiterService],
})
export class RateLimitModule {}
