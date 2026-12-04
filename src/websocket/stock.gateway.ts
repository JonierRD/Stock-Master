import {
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Role } from '../common/enums/role.enum';
import { ProductsService } from '../products/products.service';
import { UsersService } from '../users/users.service';
import { ConsultarStockDto } from './dto/consultar-stock.dto';
import { STOCK_EVENTS, StockChangedEvent } from './events';

interface JwtDatos {
  sub: number;
}

interface DatosSesion {
  id: number;
  rol: Role;
}

@WebSocketGateway({ transports: ['websocket', 'polling'] })
export class StockGateway implements OnGatewayInit<Server> {
  @WebSocketServer() private readonly server: Server;

  private readonly validador = new ValidationPipe({
    whitelist: true,
    transform: true,
  });
  private readonly umbral: number;

  constructor(
    private readonly jwtService: JwtService,
    private readonly usuariosService: UsersService,
    private readonly productosService: ProductsService,
    private readonly configService: ConfigService,
  ) {
    const threshold = this.configService.get<string>('STOCK_MIN_THRESHOLD');
    this.umbral = threshold === undefined ? 10 : Number(threshold);
    if (!Number.isFinite(this.umbral) || this.umbral < 0) {
      throw new Error('STOCK_MIN_THRESHOLD debe ser un número no negativo');
    }
  }

  afterInit(server: Server): void {
    server.use((client: Socket, next) => {
      this.autenticar(client).then(
        () => next(),
        () => next(new Error('Token invalido o conexion no autorizada')),
      );
    });
  }

  private async autenticar(client: Socket): Promise<void> {
    const token = this.obtenerToken(client);
    if (!token) {
      throw new Error('Token ausente');
    }

    const payload = await this.jwtService.verifyAsync<JwtDatos>(token);
    const usuario = await this.usuariosService.findById(payload.sub);
    if (!usuario) {
      throw new Error('Usuario inexistente');
    }

    const sesion: DatosSesion = { id: usuario.id, rol: usuario.rol };
    client.data.usuario = sesion;

    await client.join(`rol:${usuario.rol}`);
  }

  // RF-02: Responde con el stock solo al cliente autenticado que lo consulto.
  @SubscribeMessage(STOCK_EVENTS.CONSULTAR)
  async consultarStock(
    @MessageBody() cuerpo: unknown,
    @ConnectedSocket() client: Socket,
  ) {
    if (!client.data?.usuario) {
      return this.responderError(client, 'Usuario no autenticado');
    }

    let dto: ConsultarStockDto;
    try {
      dto = (await this.validador.transform(cuerpo, {
        type: 'body',
        metatype: ConsultarStockDto,
      })) as ConsultarStockDto;
    } catch (error) {
      if (error instanceof BadRequestException) {
        return this.responderError(client, 'Identificador de producto invalido');
      }
      throw error;
    }

    try {
      const producto = await this.productosService.findOne(dto.productoId);
      const respuesta = {
        ok: true,
        productoId: producto.id,
        nombre: producto.nombre,
        stock: producto.stock,
      };
      client.emit(STOCK_EVENTS.RESPUESTA, respuesta);
      return respuesta;
    } catch (error) {
      if (error instanceof NotFoundException) {
        return this.responderError(client, 'Producto no encontrado');
      }
      throw error;
    }
  }

  // RF-02: Alerta solo a ADMIN y BODEGUERO cuando el stock llega al umbral.
  @OnEvent(STOCK_EVENTS.CHANGED)
  alCambiarStock(evento: StockChangedEvent): void {
    if (!this.server) {
      throw new Error('El gateway WebSocket no está inicializado');
    }

    if (evento.stock <= this.umbral) {
      this.server.to(['rol:ADMIN', 'rol:BODEGUERO']).emit(STOCK_EVENTS.BAJO, {
        productoId: evento.productoId,
        nombre: evento.nombre,
        stock: evento.stock,
        umbral: this.umbral,
      });
    }
  }
//Este método evita repetir el mismo código cada vez que ocurre un error.
  private responderError(client: Socket, mensaje: string) {
    const respuesta = { ok: false, mensaje };
    client.emit(STOCK_EVENTS.RESPUESTA, respuesta);
    return respuesta;
  }

  private obtenerToken(client: Socket): string | null {
    const candidato =
      client.handshake.auth?.token ?? client.handshake.query?.token;

    if (typeof candidato === 'string' && candidato.length > 0) {
      return candidato;
    }

    const autorizacion = client.handshake.headers.authorization;
    return autorizacion?.startsWith('Bearer ')
      ? autorizacion.slice(7)
      : null;
  }
}
