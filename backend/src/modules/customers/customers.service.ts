import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ResourceNotFoundException } from '../../common/exceptions/not-found.exception';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { CustomerEntity } from './entities/customer.entity';
import { WalletEntity } from '../wallets/entities/wallet.entity';

@Injectable()
export class CustomersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(CustomerEntity)
    private readonly customerRepository: Repository<CustomerEntity>,
    @InjectRepository(WalletEntity)
    private readonly walletRepository: Repository<WalletEntity>,
  ) {}

  async create(createCustomerDto: CreateCustomerDto) {
    return this.dataSource.transaction(async (manager) => {
      const customerRepo = manager.getRepository(CustomerEntity);
      const walletRepo = manager.getRepository(WalletEntity);

      const customer = customerRepo.create({
        name: createCustomerDto.name,
        email: createCustomerDto.email ?? null,
      });
      const savedCustomer = await customerRepo.save(customer);

      const wallet = walletRepo.create({
        customer: savedCustomer,
        balanceMinorUnits: 0,
      });
      const savedWallet = await walletRepo.save(wallet);

      return this.toCustomerView(savedCustomer, savedWallet);
    });
  }

  async findOneById(id: string) {
    const customer = await this.customerRepository.findOneBy({ id });
    if (!customer) {
      throw new ResourceNotFoundException('Customer', id);
    }

    const wallet = await this.walletRepository.findOne({
      where: { customer: { id } },
      relations: { customer: true },
    });

    if (!wallet) {
      throw new ResourceNotFoundException('Wallet', id);
    }

    return this.toCustomerView(customer, wallet);
  }

  private toCustomerView(customer: CustomerEntity, wallet: WalletEntity) {
    return {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
      wallet: {
        id: wallet.id,
        balanceMinorUnits: wallet.balanceMinorUnits,
        createdAt: wallet.createdAt,
        updatedAt: wallet.updatedAt,
      },
    };
  }
}
