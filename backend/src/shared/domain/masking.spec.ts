import { maskEmail, maskPhone } from './masking';

describe('masking', () => {
  it.each([
    ['dewin.rojas@example.com', 'd***s@example.com'],
    ['ab@example.com', 'a***@example.com'],
    ['not-an-email', '***'],
  ])('maskEmail(%p) -> %p', (email, masked) =>
    expect(maskEmail(email)).toBe(masked),
  );

  it('masks phones keeping the last 4 digits', () => {
    expect(maskPhone('3001234567')).toBe('******4567');
    expect(maskPhone('123')).toBe('****');
  });
});
