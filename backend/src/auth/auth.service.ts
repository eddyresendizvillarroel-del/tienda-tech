import { Injectable, ConflictException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UserEntity } from '../entities/user.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity)
    private usersRepo: Repository<UserEntity>,
    private jwtService: JwtService,
  ) {}

  async register(email: string, name: string, password: string) {
    const exists = await this.usersRepo.findOne({ where: { email } });
    if (exists) throw new ConflictException('El email ya está registrado');

    const hashed = await bcrypt.hash(password, 10);
    const user = this.usersRepo.create({ email, name, password: hashed });
    await this.usersRepo.save(user);

    return this.buildResponse(user);
  }

  async login(email: string, password: string) {
    const user = await this.usersRepo.findOne({ where: { email } });
    if (!user) throw new UnauthorizedException('Credenciales inválidas');

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw new UnauthorizedException('Credenciales inválidas');

    return this.buildResponse(user);
  }

  async getProfile(userId: number) {
    const user = await this.usersRepo.findOne({
      where: { id: userId },
      relations: ['orders'],
    });
    if (!user) throw new UnauthorizedException();
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      favorites: user.favorites,
      createdAt: user.createdAt,
      totalOrders: user.orders.length,
    };
  }

  async updateFavorites(userId: number, favorites: number[]) {
    await this.usersRepo.update(userId, { favorites });
    return { favorites };
  }

  async findById(id: number) {
    return this.usersRepo.findOne({ where: { id } });
  }

  private buildResponse(user: UserEntity) {
    const token = this.jwtService.sign({ sub: user.id, email: user.email });
    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        favorites: user.favorites,
      },
    };
  }
}
