import { registerAs } from '@nestjs/config';

export const appConfig = registerAs('app', () => ({
  port: Number(process.env.PORT ?? 3000),
  databaseFile: process.env.DATABASE_FILE ?? 'wallet.sqlite',
  nodeEnv: process.env.NODE_ENV ?? 'development',
}));
