import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { HealthStatus } from '@ma3afer/shared';
import type { Response } from 'express';
import { Public } from '../auth/decorators';
import { HealthResponseDto } from './health-response.dto';
import { HealthService } from './health.service';

const HTTP_STATUS_BY_HEALTH: Record<HealthStatus, HttpStatus> = {
  ok: HttpStatus.OK,
  degraded: HttpStatus.SERVICE_UNAVAILABLE,
};

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({
    operationId: 'getHealth',
    summary: 'Check API and PostgreSQL database health',
  })
  @ApiOkResponse({ type: HealthResponseDto })
  @ApiServiceUnavailableResponse({ type: HealthResponseDto })
  async getHealth(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthResponseDto> {
    const result = await this.healthService.check();
    res.status(HTTP_STATUS_BY_HEALTH[result.status]);
    return result;
  }
}
