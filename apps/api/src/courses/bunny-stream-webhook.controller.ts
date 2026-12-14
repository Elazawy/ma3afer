import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
  type RawBodyRequest,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  LECTURE_VIDEO_ERROR_CODES,
  bunnyStreamWebhookPayloadSchema,
} from '@ma3afer/shared';
import type { Request, Response } from 'express';
import { Public } from '../auth/decorators';
import { readHeaderString } from '../auth/origin-check';
import {
  BUNNY_STREAM_CLIENT,
  type BunnyStreamClient,
} from '../bunny-stream/bunny-stream.client';
import { parseWithZod } from '../common/zod-validation';
import {
  BunnyStreamWebhookPayloadDto,
  BunnyStreamWebhookResponseDto,
} from './lecture-videos.dto';
import { TeacherLectureVideosService } from './teacher-lecture-videos.service';

@ApiTags('webhooks')
@Public()
@Controller('webhooks/bunny')
export class BunnyStreamWebhookController {
  constructor(
    private readonly lectureVideosService: TeacherLectureVideosService,
    @Inject(BUNNY_STREAM_CLIENT)
    private readonly bunnyStream: BunnyStreamClient,
  ) {}

  @Post('stream')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'handleBunnyStreamWebhook',
    summary:
      'Receive HMAC-signed Bunny Stream processing status webhook updates idempotently',
  })
  @ApiHeader({
    name: 'X-BunnyStream-Signature',
    required: true,
    description:
      'HMAC-SHA256 hex signature of the raw request body using the Bunny Stream webhook secret',
  })
  @ApiBody({ type: BunnyStreamWebhookPayloadDto })
  @ApiOkResponse({ type: BunnyStreamWebhookResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid Bunny Stream webhook payload',
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid Bunny Stream webhook signature',
  })
  handleBunnyStreamWebhook(
    @Body() body: unknown,
    @Req() req: RawBodyRequest<Request>,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BunnyStreamWebhookResponseDto> {
    res.setHeader('Cache-Control', 'private, no-store');

    const rawBody = req.rawBody;
    const signatureHeader = readHeaderString(req, 'x-bunnystream-signature');
    if (
      !rawBody ||
      !this.bunnyStream.verifyWebhookSignature({
        rawBody,
        signatureHeader,
      })
    ) {
      throw new UnauthorizedException({
        statusCode: 401,
        error: 'Unauthorized',
        code: LECTURE_VIDEO_ERROR_CODES.INVALID_BUNNY_WEBHOOK_SIGNATURE,
        message: 'Invalid Bunny Stream webhook signature.',
      });
    }

    const payload = parseWithZod(bunnyStreamWebhookPayloadSchema, body);
    return this.lectureVideosService.handleBunnyWebhook(payload);
  }
}
