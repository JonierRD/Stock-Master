import {
  Column,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Category } from '../categories/category.entity';
import { Movement } from '../movements/movement.entity';

@Entity('productos')
export class Product {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  precio: number;

  @Column({ type: 'int', default: 0 })
  stock: number;

  @ManyToOne(() => Category, (categoria) => categoria.productos, {
    eager: true,
    nullable: true,
    onDelete: 'SET NULL',
  })
  categoria: Category;

  @OneToMany(() => Movement, (movimiento) => movimiento.producto)
  movimientos: Movement[];
}
