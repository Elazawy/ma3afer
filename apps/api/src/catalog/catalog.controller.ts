import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators';
import { AcademicCatalogResponseDto } from './catalog.dto';
import { CatalogService } from './catalog.service';

@ApiTags('catalog')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Public()
  @Get('grades')
  @ApiOperation({
    operationId: 'getAcademicCatalog',
    summary:
      'List seeded Egyptian General Secondary & Baccalaureate Grades and Tracks',
  })
  @ApiOkResponse({ type: AcademicCatalogResponseDto })
  getAcademicCatalog(): Promise<AcademicCatalogResponseDto> {
    return this.catalogService.getAcademicCatalog();
  }
}
