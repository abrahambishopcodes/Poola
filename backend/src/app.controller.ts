import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';
import { Public } from './common/decorators/auth.decorators.js';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiSuccessResponse } from './common/openapi/api-docs.js';

@Controller()
@Public()
@ApiTags('Health')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Check that the API is responding' })
  @ApiSuccessResponse('API readiness response.')
  getHello(): string {
    return this.appService.getHello();
  }
}
