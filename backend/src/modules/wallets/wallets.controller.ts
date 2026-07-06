import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { DepositFundsDto } from './dto/deposit-funds.dto';
import { WalletsService } from './wallets.service';

@Controller('wallets')
export class WalletsController {
  constructor(private readonly walletsService: WalletsService) {}

  @Get(':id/balance')
  getBalance(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.walletsService.getBalance(id);
  }

  @Post(':id/deposits')
  deposit(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() depositFundsDto: DepositFundsDto,
  ) {
    return this.walletsService.deposit(id, depositFundsDto);
  }
}
