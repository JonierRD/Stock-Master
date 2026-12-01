import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { MovementType } from '../common/enums/movement-type.enum';
import { Product } from '../products/product.entity';
import { User } from '../users/user.entity';
import { STOCK_EVENTS, StockChangedEvent } from '../websocket/events';
import { CreateMovementDto } from './dto/create-movement.dto';
import { Movement } from './movement.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Injectable()
export class MovementsService {
  private readonly logger = new Logger(MovementsService.name);

  constructor(
    @InjectRepository(Movement)
    private readonly movementsRepository: Repository<Movement>,
    private readonly dataSource: DataSource,
    private readonly realtimeGateway: RealtimeGateway,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(
    dto: CreateMovementDto,
    usuario: User,
    tipo: MovementType,
  ): Promise<Movement> {
    const movimiento = await this.dataSource.transaction(async (manager) => {
      const producto = await manager.findOne(Product, {
        where: { id: dto.productoId },
      });

      if (!producto) {
        throw new NotFoundException('Producto no encontrado');
      }

      if (tipo === MovementType.SALIDA) {
        if (producto.stock < dto.cantidad) {
          throw new BadRequestException(
            `Stock insuficiente. Disponible: ${producto.stock}`,
          );
        }
        producto.stock = producto.stock - dto.cantidad;
      } else {
        producto.stock = producto.stock + dto.cantidad;
      }

      if (producto.stock < 0) {
        throw new BadRequestException('El stock no puede ser negativo');
      }

      await manager.save(producto);

      const movimiento = manager.create(Movement, {
        tipo,
        cantidad: dto.cantidad,
        producto,
        usuario,
      });

      return manager.save(movimiento);
    });

    this.realtimeGateway.emitMovementCreated(movimiento);
    this.realtimeGateway.emitInventoryUpdated(movimiento.producto);
    this.notificarCambioStock({
      productoId: movimiento.producto.id,
      nombre: movimiento.producto.nombre,
      stock: movimiento.producto.stock,
    });
    return movimiento;
  }

  findAll(): Promise<Movement[]> {
    return this.movementsRepository.find();
  }

  findByProducto(productoId: number): Promise<Movement[]> {
    return this.movementsRepository.find({
      where: { producto: { id: productoId } },
    });
  }

  private notificarCambioStock(evento: StockChangedEvent): void {
    try {
      this.eventEmitter.emit(STOCK_EVENTS.CHANGED, evento);
    } catch (error) {
      const detalle =
        error instanceof Error ? error.stack ?? error.message : String(error);
      this.logger.error('No se pudo emitir el evento de cambio de stock', detalle);
    }
  }
}
