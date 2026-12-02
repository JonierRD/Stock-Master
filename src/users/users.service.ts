import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Role } from '../common/enums/role.enum';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { email } });
  }

  findById(id: number): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  findByRoles(roles: Role[]): Promise<User[]> {
    if (roles.length === 0) {
      return Promise.resolve([]);
    }
    return this.usersRepository.find({
      where: { rol: In(roles) },
    });
  }

  async create(data: {
    nombre: string;
    email: string;
    password: string;
    rol: Role;
  }): Promise<User> {
    const usuario = this.usersRepository.create(data);
    return this.usersRepository.save(usuario);
  }
}
