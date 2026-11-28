import { request } from '../../shared/api/httpClient';
import type { Product } from './types';

export const productsApi = {
  list: () => request<Product[]>('/products'),
};
