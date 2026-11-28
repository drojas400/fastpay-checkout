import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { productsApi } from './productsApi';
import type { Product } from './types';

export type LoadStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

export interface ProductsState {
  items: Product[];
  status: LoadStatus;
  errorCode?: string;
}

export const initialProductsState: ProductsState = { items: [], status: 'idle' };

export const fetchProducts = createAsyncThunk<Product[], void, { rejectValue: string; state: { products: ProductsState } }>(
  'products/fetch',
  async (_, { rejectWithValue }) => {
    const result = await productsApi.list();
    return result.ok ? result.data : rejectWithValue(result.error.code);
  },
  // Avoid duplicated requests (e.g. React StrictMode double effects).
  { condition: (_, { getState }) => getState().products.status !== 'loading' },
);

const productsSlice = createSlice({
  name: 'products',
  initialState: initialProductsState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state) => {
        state.status = 'loading';
        state.errorCode = undefined;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        state.status = 'failed';
        state.errorCode = action.payload ?? 'UNKNOWN_ERROR';
      });
  },
});

export default productsSlice.reducer;
