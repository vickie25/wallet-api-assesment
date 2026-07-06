import { ValidationError, ValidationPipe } from '@nestjs/common';
import { BusinessException } from '../exceptions/business.exception';

function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): Array<{ field: string; constraints: string[] }> {
  return errors.flatMap((error) => {
    const field = parentPath ? `${parentPath}.${error.property}` : error.property;
    const constraints = error.constraints ? Object.values(error.constraints) : [];
    const current = constraints.length > 0 ? [{ field, constraints }] : [];
    const children = error.children?.length
      ? flattenValidationErrors(error.children, field)
      : [];

    return [...current, ...children];
  });
}

export const createGlobalValidationPipe = (): ValidationPipe =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors: ValidationError[]) =>
      new BusinessException(
        'VALIDATION_ERROR',
        'Request validation failed',
        400,
        flattenValidationErrors(errors),
      ),
  });
