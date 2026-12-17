import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators/auth.decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AccessTokenClaims } from '../tokens/token.service.js';
import { AjoStaffService } from './ajo-staff.service.js';

const note = z.object({ note: z.string().trim().min(1).max(2000) });

@Controller('v1/staff/ajo')
export class AjoStaffController {
  constructor(private readonly staff: AjoStaffService) {}

  @Get('reports')
  reports(@CurrentUser() user: AccessTokenClaims) { return this.staff.reports(user.sub); }

  @Post('reports/:id/review')
  review(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(note)) body: z.infer<typeof note>) { return this.staff.review(user.sub, id, body.note); }

  @Post(':id/close')
  close(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(note)) body: z.infer<typeof note>) { return this.staff.close(user.sub, id, body.note); }

  @Post(':id/restrict-organizer')
  restrict(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(note)) body: z.infer<typeof note>) { return this.staff.restrict(user.sub, id, body.note); }

  @Post(':id/notes')
  addNote(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(note)) body: z.infer<typeof note>) { return this.staff.addNote(user.sub, id, body.note); }
}
