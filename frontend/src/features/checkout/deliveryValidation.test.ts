import { emptyDelivery, validateDelivery } from './deliveryValidation';

const valid = {
  fullName: 'Dewin Rojas',
  email: 'dewin@example.com',
  phone: '300 123 4567',
  address: 'Calle 123 # 45-67',
  city: 'Bogotá',
  region: 'Cundinamarca',
};

describe('validateDelivery', () => {
  it('accepts a complete delivery', () => {
    expect(validateDelivery(valid)).toEqual({});
    expect(validateDelivery({ ...valid, phone: '6011234567' })).toEqual({});
  });

  it('requires every field', () => {
    expect(validateDelivery(emptyDelivery)).toEqual({
      fullName: 'required',
      email: 'required',
      phone: 'required',
      address: 'required',
      city: 'required',
      region: 'required',
    });
  });

  it('rejects malformed values', () => {
    expect(
      validateDelivery({ ...valid, fullName: 'Ana', email: 'a@b', phone: '12345', address: 'Cl 1' }),
    ).toEqual({ fullName: 'invalid', email: 'invalid', phone: 'invalid', address: 'invalid' });
  });
});
