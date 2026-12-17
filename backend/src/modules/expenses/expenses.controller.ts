import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/auth.decorators.js';
import type { AccessTokenClaims } from '../../modules/tokens/token.service.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { ExpensesService } from './expenses.service.js';
import {
  CreateExpenseSchema,
  type CreateExpenseRequest,
  UpdateExpenseSchema,
  type UpdateExpenseRequest,
  ExpenseIdParam,
  type ExpenseIdParams,
  ContactSchema,
  type ContactRequest,
  ContactListQuery,
  type ContactListQuery as ContactListQueryType,
} from './expenses.schemas.js';

@Controller('v1/expenses')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body(new ZodValidationPipe(CreateExpenseSchema))
    body: CreateExpenseRequest,
    @CurrentUser() user: AccessTokenClaims,
  ) {
    return this.expenses.createExpense(user.sub, body);
  }

  @Get(':id')
  async findOne(
    @Param(new ZodValidationPipe(ExpenseIdParam)) params: ExpenseIdParams,
    @CurrentUser() user: AccessTokenClaims,
  ) {
    return this.expenses.getExpense(params.id, user.sub);
  }

  @Patch(':id')
  async update(
    @Param(new ZodValidationPipe(ExpenseIdParam)) params: ExpenseIdParams,
    @Body(new ZodValidationPipe(UpdateExpenseSchema))
    body: UpdateExpenseRequest,
    @CurrentUser() user: AccessTokenClaims,
  ) {
    return this.expenses.updateExpense(params.id, user.sub, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param(new ZodValidationPipe(ExpenseIdParam)) params: ExpenseIdParams,
    @CurrentUser() user: AccessTokenClaims,
  ) {
    return this.expenses.deleteExpense(params.id, user.sub);
  }

  @Get(':id/history')
  async history(
    @Param(new ZodValidationPipe(ExpenseIdParam)) params: ExpenseIdParams,
    @CurrentUser() user: AccessTokenClaims,
  ) {
    return this.expenses.getExpenseHistory(params.id, user.sub);
  }
}

@Controller('v1/contacts')
export class ContactsController {
  constructor(private readonly expenses: ExpensesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createContact(
    @Body(new ZodValidationPipe(ContactSchema))
    body: ContactRequest,
    @CurrentUser() user: AccessTokenClaims,
  ) {
    return this.expenses.createContact(user.sub, body);
  }

  @Get()
  async listContacts(
    @Query(new ZodValidationPipe(ContactListQuery))
    query: ContactListQueryType,
    @CurrentUser() user: AccessTokenClaims,
  ) {
    const { limit, cursor } = query;
    const contacts = await this.expenses.listContacts(user.sub, limit, cursor);
    const hasMore = contacts.length > limit;
    return {
      contacts: hasMore ? contacts.slice(0, limit) : contacts,
      nextCursor: hasMore ? contacts[limit - 1]?.id : null,
      hasMore,
    };
  }
}
