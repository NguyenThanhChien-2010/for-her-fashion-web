import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { apiErrorPayload, ErrorCode } from '../../../../common/errors/api-error';

export function badRequest(message: string): BadRequestException {
  return new BadRequestException(apiErrorPayload(ErrorCode.VALIDATION_ERROR, message));
}

export function conflict(message: string): ConflictException {
  return new ConflictException(apiErrorPayload(ErrorCode.CONFLICT, message));
}

export function notFound(message: string): NotFoundException {
  return new NotFoundException(apiErrorPayload(ErrorCode.NOT_FOUND, message));
}

export function forbidden(message: string): ForbiddenException {
  return new ForbiddenException(apiErrorPayload(ErrorCode.FORBIDDEN, message));
}
