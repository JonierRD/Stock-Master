import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class ConsultarStockDto {
  @ApiProperty({ example: 1, description: 'ID del producto a consultar' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productoId: number;
}
