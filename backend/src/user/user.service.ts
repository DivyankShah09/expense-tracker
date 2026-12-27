import { hashNewPassword } from '../auth/password-policy';
import { Injectable } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { EntityManager, Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { InjectRepository } from '@nestjs/typeorm';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly entityManager: EntityManager,
  ) {}

  async create(createUserDto: CreateUserDto) {
    const { name, email, age, gender, password } = createUserDto;
    const user = new User({
      name,
      email,
      age,
      gender,
      password: await hashNewPassword(password),
    });
    await this.entityManager.save(user);
  }

  async findOne(id: number) {
    return this.userRepository.findOneBy({ id });
  }

  async findForLogin(email: string) {
    if (typeof email !== 'string' || !email) return null;
    return this.userRepository.findOne({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        password: true,
        sessionVersion: true,
      },
    });
  }
}
