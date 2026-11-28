import type { Delivery } from './types';

export type DeliveryErrors = Partial<Record<keyof Delivery, 'required' | 'invalid'>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Colombian mobile (3xx xxx xxxx) or landline (60x xxx xxxx): 10 digits. */
const PHONE = /^(3\d{9}|60\d{8})$/;

export const emptyDelivery: Delivery = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  region: '',
};

export function validateDelivery(delivery: Delivery): DeliveryErrors {
  const errors: DeliveryErrors = {};
  const value = (key: keyof Delivery) => delivery[key].trim();

  (Object.keys(emptyDelivery) as (keyof Delivery)[]).forEach((key) => {
    if (!value(key)) errors[key] = 'required';
  });

  if (!errors.fullName && value('fullName').length < 5) errors.fullName = 'invalid';
  if (!errors.email && !EMAIL.test(value('email'))) errors.email = 'invalid';
  if (!errors.phone && !PHONE.test(value('phone').replace(/[\s-]/g, ''))) errors.phone = 'invalid';
  if (!errors.address && value('address').length < 6) errors.address = 'invalid';
  return errors;
}
