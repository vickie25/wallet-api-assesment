import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class CreateTransferDto {
  @IsUUID()
  sourceWalletId: string;

  @IsUUID()
  destinationWalletId: string;

  @IsInt()
  @Min(1)
  @Type(() => Number)
  amountMinorUnits: number;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  memo?: string;
}
