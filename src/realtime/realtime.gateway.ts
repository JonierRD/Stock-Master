import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { WsRateLimiterService } from '../rate-limit/ws-rate-limiter.service';

@WebSocketGateway({
  namespace: 'realtime',
  cors: {
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
      : true,
    credentials: true,
  },
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly wsRateLimiter: WsRateLimiterService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const tokenFromHeader = client.handshake.headers.authorization?.replace(
      /^Bearer\s+/i,
      '',
    );
    const token =
      client.handshake.auth?.token ||
      tokenFromHeader ||
      client.handshake.query?.token;

    if (typeof token !== 'string' || !token) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get<string>('JWT_SECRET'),
      });
      client.data.user = payload;
      this.wsRateLimiter.attach(client);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(): void {}

  emitProductChanged(action: 'created' | 'updated' | 'deleted', product: unknown) {
    this.server.emit('product.changed', { action, product });
  }

  emitInventoryUpdated(product: unknown) {
    this.server.emit('inventory.updated', { product });
  }

  emitMovementCreated(movement: unknown) {
    this.server.emit('movement.created', { movement });
  }
}
