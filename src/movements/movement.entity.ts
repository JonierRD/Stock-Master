import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { MovementType } from '../common/enums/movement-type.enum';
import { Product } from '../products/product.entity';
import { User } from '../users/user.entity';

@Entity('movimientos')
export class Movement {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'enum', enum: MovementType })
  tipo: MovementType;

  @Column({ type: 'int' })
  cantidad: number;

  @CreateDateColumn()
  fecha: Date;

  @ManyToOne(() => Product, (producto) => producto.movimientos, {
    eager: true,
    onDelete: 'CASCADE',
  })
  producto: Product;

  @ManyToOne(() => User, { eager: true })
  usuario: User;
}
