import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ListWalletTransactionsQueryDto } from './dto/list-wallet-transactions.query.dto';
import { TransactionsService } from './transactions.service';

@Controller('wallets')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Get(':walletId/transactions')
  listWalletTransactions(
    @Param('walletId', new ParseUUIDPipe()) walletId: string,
    @Query() query: ListWalletTransactionsQueryDto,
  ) {
    return this.transactionsService.listWalletTransactions(walletId, query);
  }
}
