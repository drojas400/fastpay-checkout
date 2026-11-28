import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { LoadStatus } from '../products/productsSlice';
import { checkoutApi } from './checkoutApi';
import { emptyDelivery } from './deliveryValidation';
import type { CheckoutConfig, CheckoutStep, Delivery, TokenizedCard } from './types';

/** Acceptance tokens expire after 1 hour: refresh well before that. */
export const CONFIG_MAX_AGE_MS = 45 * 60 * 1000;

export interface CheckoutState {
  // ---- persisted (survives a refresh) ----
  step: CheckoutStep;
  productId: string | null;
  quantity: number;
  delivery: Delivery;
  // ---- memory only (never persisted) ----
  card: TokenizedCard | null;
  config: CheckoutConfig | null;
  configStatus: LoadStatus;
  configFetchedAt: number | null;
  configErrorCode?: string;
}

export const initialCheckoutState: CheckoutState = {
  step: 'product',
  productId: null,
  quantity: 1,
  delivery: emptyDelivery,
  card: null,
  config: null,
  configStatus: 'idle',
  configFetchedAt: null,
};

export const isConfigFresh = (state: CheckoutState, now = Date.now()) =>
  state.config !== null && state.configFetchedAt !== null && now - state.configFetchedAt < CONFIG_MAX_AGE_MS;

export const fetchCheckoutConfig = createAsyncThunk<
  { config: CheckoutConfig; fetchedAt: number },
  { force?: boolean } | undefined,
  { rejectValue: string; state: { checkout: CheckoutState } }
>(
  'checkout/fetchConfig',
  async (_, { rejectWithValue }) => {
    const result = await checkoutApi.getConfig();
    return result.ok ? { config: result.data, fetchedAt: Date.now() } : rejectWithValue(result.error.code);
  },
  {
    condition: (arg, { getState }) => {
      const { checkout } = getState();
      if (checkout.configStatus === 'loading') return false;
      return Boolean(arg?.force) || !isConfigFresh(checkout);
    },
  },
);

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState: initialCheckoutState,
  reducers: {
    checkoutStarted(state, action: PayloadAction<string>) {
      state.step = 'details';
      state.productId = action.payload;
      state.quantity = 1;
      state.card = null;
    },
    quantityChanged(state, action: PayloadAction<number>) {
      state.quantity = Math.max(1, Math.floor(action.payload));
    },
    deliveryChanged(state, action: PayloadAction<Delivery>) {
      state.delivery = action.payload;
    },
    cardTokenized(state, action: PayloadAction<TokenizedCard>) {
      state.card = action.payload;
      state.step = 'summary';
    },
    backToDetails(state) {
      state.step = 'details';
      state.card = null; // a new card entry is required (token is single use)
    },
    checkoutClosed(state) {
      state.step = 'product';
      state.productId = null;
      state.quantity = 1;
      state.card = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCheckoutConfig.pending, (state) => {
        state.configStatus = 'loading';
        state.configErrorCode = undefined;
      })
      .addCase(fetchCheckoutConfig.fulfilled, (state, action) => {
        state.configStatus = 'succeeded';
        state.config = action.payload.config;
        state.configFetchedAt = action.payload.fetchedAt;
      })
      .addCase(fetchCheckoutConfig.rejected, (state, action) => {
        state.configStatus = 'failed';
        state.configErrorCode = action.payload ?? 'UNKNOWN_ERROR';
      });
  },
});

export const { checkoutStarted, quantityChanged, deliveryChanged, cardTokenized, backToDetails, checkoutClosed } =
  checkoutSlice.actions;
export default checkoutSlice.reducer;
