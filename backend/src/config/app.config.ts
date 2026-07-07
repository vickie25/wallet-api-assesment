import { registerAs } from '@nestjs/config';

export const appConfig = registerAs('app', () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  databaseFile: process.env.DATABASE_FILE ?? 'wallet.sqlite',
  nodeEnv: process.env.NODE_ENV ?? 'development',
}));
