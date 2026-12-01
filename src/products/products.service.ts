import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Product } from './product.entity';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    private readonly categoriesService: CategoriesService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async create(dto: CreateProductDto): Promise<Product> {
    const producto = this.productsRepository.create({
      nombre: dto.nombre,
      descripcion: dto.descripcion,
      precio: dto.precio,
      stock: 0,
    });

    if (dto.categoriaId) {
      producto.categoria = await this.categoriesService.findOne(dto.categoriaId);
    }

    const saved = await this.productsRepository.save(producto);
    this.realtimeGateway.emitProductChanged('created', saved);
    return saved;
  }

  findAll(): Promise<Product[]> {
    return this.productsRepository.find();
  }

  async findOne(id: number): Promise<Product> {
    const producto = await this.productsRepository.findOne({ where: { id } });

    if (!producto) {
      throw new NotFoundException('Producto no encontrado');
    }

    return producto;
  }

  async update(id: number, dto: UpdateProductDto): Promise<Product> {
    const producto = await this.findOne(id);

    producto.nombre = dto.nombre ?? producto.nombre;
    producto.descripcion = dto.descripcion ?? producto.descripcion;
    producto.precio = dto.precio ?? producto.precio;

    if (dto.categoriaId) {
      producto.categoria = await this.categoriesService.findOne(dto.categoriaId);
    }

    const saved = await this.productsRepository.save(producto);
    this.realtimeGateway.emitProductChanged('updated', saved);
    return saved;
  }

  async remove(id: number): Promise<{ message: string }> {
    const producto = await this.findOne(id);
    await this.productsRepository.remove(producto);
    this.realtimeGateway.emitProductChanged('deleted', producto);
    return { message: 'Producto eliminado correctamente' };
  }
}
