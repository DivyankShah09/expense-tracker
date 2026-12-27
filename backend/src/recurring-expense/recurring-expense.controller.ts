import {
  Controller,
  Post,
  Body,
  Get,
  Delete,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import {
  CurrentUser,
  validate,
  success,
  id,
  recurring,
  Schedule,
} from '../common/input';
import { RecurringExpenseService } from './recurring-expense.service';

@Controller('recurring-expenses')
@UseGuards(JwtAuthGuard)
export class RecurringExpenseController {
  constructor(private readonly service: RecurringExpenseService) {}
  @Post()
  async create(
    @CurrentUser() owner: number,
    @Body(validate(recurring)) input: Schedule,
  ) {
    return success(await this.service.create(owner, input), 201);
  }
  @Get()
  async list(@CurrentUser() owner: number) {
    return success(await this.service.list(owner));
  }
  @Patch(':id')
  async setActive(
    @CurrentUser() owner: number,
    @Param('id', id) key: number,
    @Body(validate(z.object({ active: z.boolean() }).strict()))
    body: { active: boolean },
  ) {
    return success(await this.service.setActive(owner, key, body.active));
  }
  @Delete(':id')
  async remove(@CurrentUser() owner: number, @Param('id', id) key: number) {
    return success(await this.service.remove(owner, key));
  }
}
