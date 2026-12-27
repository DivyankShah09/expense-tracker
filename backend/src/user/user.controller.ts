import {
  Controller,
  Get,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { CurrentUser, success } from '../common/input';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { UserService } from './user.service';
@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UserService) {}
  @Get('me')
  async me(@CurrentUser() owner: number) {
    const user = await this.users.findOne(owner);
    if (!user) throw new UnauthorizedException();
    const { id, name, email, age, gender } = user;
    return success({ id, name, email, age, gender });
  }
}
