import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports the API status with a timestamp', () => {
    const result = new HealthController().check();
    expect(result.status).toBe('ok');
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
  });
});
