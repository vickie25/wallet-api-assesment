import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  it('returns health status', () => {
    const appController = new AppController(new AppService());
    expect(appController.getHealth()).toEqual({ status: 'ok' });
  });
});
