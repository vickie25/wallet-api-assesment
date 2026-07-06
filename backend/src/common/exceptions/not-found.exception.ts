import { HttpStatus } from '@nestjs/common';
import { BusinessException } from './business.exception';

export class ResourceNotFoundException extends BusinessException {
  constructor(resource: string, identifier: string) {
    super('NOT_FOUND', `${resource} ${identifier} was not found`, HttpStatus.NOT_FOUND);
  }
}
