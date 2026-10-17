import {
  PipeTransform,
  Injectable,
  BadRequestException,
} from '@nestjs/common';

@Injectable()
export class PinValidationPipe implements PipeTransform {
  transform(value: string): string {
    if (!/^\d{6}$/.test(value)) {
      throw new BadRequestException(
        'O PIN deve conter exatamente 6 dígitos.',
      );
    }

    return value;
  }
}