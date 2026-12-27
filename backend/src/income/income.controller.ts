import {
  Controller,
  Body,
  Get,
  Query,
  Patch,
  Delete,
  Post,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { IncomeService } from './income.service';
import {
  CurrentUser,
  validate,
  success,
  id,
  filters,
  Filters,
  income,
  Entry,
  nonEmpty,
} from '../common/input';
@Controller('incomes')
@UseGuards(JwtAuthGuard)
export class IncomeController {
  constructor(private readonly service: IncomeService) {}
  @Get()
  async list(
    @CurrentUser() owner: number,
    @Query(validate(filters)) f: Filters,
  ) {
    return success(await this.service.list(owner, f));
  }

  @Get(':id')
  async one(@CurrentUser() owner: number, @Param('id', id) key: number) {
    return success(await this.service.one(owner, key));
  }
  @Post()
  async create(
    @CurrentUser() owner: number,
    @Body(validate(income)) input: Entry,
  ) {
    return success(await this.service.create(owner, input), 201);
  }
  @Patch(':id')
  async update(
    @CurrentUser() owner: number,
    @Param('id', id) key: number,
    @Body(
      validate(income.partial().refine(nonEmpty, 'Provide at least one field')),
    )
    input: Partial<Entry>,
  ) {
    return success(await this.service.update(owner, key, input));
  }
  @Delete(':id')
  async remove(@CurrentUser() owner: number, @Param('id', id) key: number) {
    return success(await this.service.remove(owner, key));
  }
}
