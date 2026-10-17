import { IsString, Matches } from 'class-validator';

export class ActivateSessionDto {
  @IsString({ message: 'O PIN deve ser um texto.' })
  @Matches(/^\d{6}$/, {
    message: 'O PIN deve conter exatamente 6 dígitos.',
  })
  pin: string;
}