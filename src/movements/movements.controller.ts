import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../common/enums/role.enum';
import { MovementType } from '../common/enums/movement-type.enum';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RateLimitMovement } from '../rate-limit/decorators/rate-limit.decorators';
import { User } from '../users/user.entity';
import { CreateMovementDto } from './dto/create-movement.dto';
import { MovementsService } from './movements.service';

@ApiTags('Movimientos de inventario')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('movements')
export class MovementsController {
  constructor(private readonly movementsService: MovementsService) {}

  @Post('entrada')
  @RateLimitMovement()
  @Roles(Role.BODEGUERO)
  @ApiOperation({ summary: 'Registrar entrada de productos (BODEGUERO)' })
  entrada(@Body() dto: CreateMovementDto, @GetUser() usuario: User) {
    return this.movementsService.create(dto, usuario, MovementType.ENTRADA);
  }

  @Post('salida')
  @RateLimitMovement()
  @Roles(Role.BODEGUERO)
  @ApiOperation({ summary: 'Registrar salida de productos (BODEGUERO)' })
  salida(@Body() dto: CreateMovementDto, @GetUser() usuario: User) {
    return this.movementsService.create(dto, usuario, MovementType.SALIDA);
  }

  @Get()
  @ApiOperation({ summary: 'Listar movimientos (todos los autenticados)' })
  findAll() {
    return this.movementsService.findAll();
  }

  @Get('producto/:productoId')
  @ApiOperation({ summary: 'Consultar movimientos por producto' })
  findByProducto(@Param('productoId', ParseIntPipe) productoId: number) {
    return this.movementsService.findByProducto(productoId);
  }
}
