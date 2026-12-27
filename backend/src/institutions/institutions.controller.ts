import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { CurrentUser, id, success, validate } from '../common/input';
import {
  accountInput,
  AccountInput,
  institutionInput,
  newInstitution,
} from './accounts';
import { InstitutionsService } from './institutions.service';

@Controller('institutions')
@UseGuards(JwtAuthGuard)
export class InstitutionsController {
  constructor(private readonly institutions: InstitutionsService) {}
  @Get()
  async list(@CurrentUser() owner: number) {
    return success(await this.institutions.list(owner));
  }
  @Post()
  async create(
    @CurrentUser() owner: number,
    @Body(validate(newInstitution))
    input: { name: string; account?: AccountInput },
  ) {
    return success(await this.institutions.create(owner, input), 201);
  }
  @Patch(':id')
  async rename(
    @CurrentUser() owner: number,
    @Param('id', id) key: number,
    @Body(validate(institutionInput)) input: { name: string },
  ) {
    return success(await this.institutions.rename(owner, key, input.name));
  }
  @Delete(':id')
  async remove(@CurrentUser() owner: number, @Param('id', id) key: number) {
    return success(await this.institutions.remove(owner, key));
  }
  @Post(':id/accounts')
  async addAccount(
    @CurrentUser() owner: number,
    @Param('id', id) key: number,
    @Body(validate(accountInput)) input: AccountInput,
  ) {
    return success(await this.institutions.addAccount(owner, key, input), 201);
  }
  @Patch('accounts/:id')
  async editAccount(
    @CurrentUser() owner: number,
    @Param('id', id) key: number,
    @Body(validate(accountInput)) input: AccountInput,
  ) {
    return success(await this.institutions.editAccount(owner, key, input));
  }
  @Delete('accounts/:id')
  async removeAccount(
    @CurrentUser() owner: number,
    @Param('id', id) key: number,
  ) {
    return success(await this.institutions.removeAccount(owner, key));
  }
}
