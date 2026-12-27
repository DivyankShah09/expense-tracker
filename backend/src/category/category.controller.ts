import {
  Controller,
  Get,
  Param,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { validate } from '../common/input';
import { z } from 'zod';
import { CategoryService } from './category.service';
@UseGuards(JwtAuthGuard)
@Controller('category')
export class CategoryController {
  constructor(private readonly categories: CategoryService) {}
  @Get(':name')
  async findByName(
    @Param('name', validate(z.string().regex(/^[a-z_]{1,60}$/))) name: string,
  ) {
    const category = await this.categories.findByName(name);
    if (!category) throw new NotFoundException();
    return category;
  }
}
