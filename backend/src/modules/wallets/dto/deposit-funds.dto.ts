import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class DepositFundsDto {
  @IsInt()
  @Min(1)
  @Type(() => Number)
  amountMinorUnits: number;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  memo?: string;
}
