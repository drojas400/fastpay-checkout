import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { LoadStatus } from '../products/productsSlice';
import { checkoutApi } from './checkoutApi';
import { emptyDelivery } from './deliveryValidation';
import type { CheckoutConfig, CheckoutStep, Delivery, TokenizedCard, Transaction } from './types';

/** Acceptance tokens expire after 1 hour: refresh well before that. */
export const CONFIG_MAX_AGE_MS = 45 * 60 * 1000;

interface AcceptedContracts {
  termsUrl: string;
  personalDataUrl: string;
}

export interface CheckoutState {
  // ---- persisted (survives a refresh) ----
  step: CheckoutStep;
  productId: string | null;
  quantity: number;
  delivery: Delivery;
  /** Not sensitive: lets the result screen recover after a refresh. */
  transactionId: string | null;
  /**
   * Idempotency key of the payment in flight. Saved BEFORE the request is
   * sent, so a reload mid-payment can find the transaction instead of
   * letting the customer pay twice.
   */
  paymentKey: string | null;
  // ---- memory only (never persisted) ----
  card: TokenizedCard | null;
  acceptedContracts: AcceptedContracts | null;
  config: CheckoutConfig | null;
  configStatus: LoadStatus;
  configFetchedAt: number | null;
  configErrorCode?: string;
  paying: boolean;
  payErrorCode?: string;
  transaction: Transaction | null;
}

export const initialCheckoutState: CheckoutState = {
  step: 'product',
  productId: null,
  quantity: 1,
  delivery: emptyDelivery,
  transactionId: null,
  paymentKey: null,
  card: null,
  acceptedContracts: null,
  config: null,
  configStatus: 'idle',
  configFetchedAt: null,
  paying: false,
  transaction: null,
};

export const isConfigFresh = (state: CheckoutState, now = Date.now()) =>
  state.config !== null && state.configFetchedAt !== null && now - state.configFetchedAt < CONFIG_MAX_AGE_MS;

type ThunkConfig = { rejectValue: string; state: { checkout: CheckoutState } };

export const fetchCheckoutConfig = createAsyncThunk<
  { config: CheckoutConfig; fetchedAt: number },
  { force?: boolean } | undefined,
  ThunkConfig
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

/** Errors after which the request may still have reached the server: retry with the same key. */
const UNCERTAIN_ERRORS = ['NETWORK_ERROR', 'UNKNOWN_ERROR'];

/**
 * Pays the order. Acceptance tokens are single use, so fresh ones are always
 * requested right before paying; if the contracts changed since the customer
 * accepted them, the customer must accept them again.
 */
export const payTransaction = createAsyncThunk<Transaction, void, ThunkConfig>(
  'checkout/pay',
  async (_, { dispatch, getState, rejectWithValue }) => {
    const { checkout } = getState();
    const { card, productId, acceptedContracts } = checkout;
    if (!card || !productId || !acceptedContracts) return rejectWithValue('CARD_INVALID');

    // Persist the key at the very first moment of the attempt.
    const paymentKey = checkout.paymentKey ?? globalThis.crypto.randomUUID();
    dispatch(checkoutSlice.actions.paymentKeyAssigned(paymentKey));

    const fresh = await checkoutApi.getConfig();
    if (!fresh.ok) return rejectWithValue(fresh.error.code);
    const { endUserPolicy, personalDataAuthorization } = fresh.data.acceptance;
    if (endUserPolicy.url !== acceptedContracts.termsUrl || personalDataAuthorization.url !== acceptedContracts.personalDataUrl) {
      return rejectWithValue('CONTRACTS_CHANGED');
    }

    const { delivery, quantity } = checkout;
    const result = await checkoutApi.createTransaction({
      productId,
      quantity,
      customer: { fullName: delivery.fullName, email: delivery.email, phone: delivery.phone },
      delivery: { address: delivery.address, city: delivery.city, region: delivery.region },
      payment: {
        cardToken: card.token,
        installments: 1,
        acceptanceToken: endUserPolicy.token,
        personalDataToken: personalDataAuthorization.token,
      },
    }, paymentKey);
    return result.ok ? result.data : rejectWithValue(result.error.code);
  },
  { condition: (_, { getState }) => !getState().checkout.paying },
);

/** After a reload mid-payment: was the payment received by the backend? */
export const recoverTransaction = createAsyncThunk<Transaction, string, ThunkConfig>(
  'checkout/recoverTransaction',
  async (key, { rejectWithValue }) => {
    const result = await checkoutApi.findTransactionByKey(key);
    return result.ok ? result.data : rejectWithValue(result.error.code);
  },
);

/** Reads the transaction; the backend synchronizes it with the gateway while PENDING. */
export const refreshTransaction = createAsyncThunk<Transaction, string, ThunkConfig>(
  'checkout/refreshTransaction',
  async (id, { rejectWithValue }) => {
    const result = await checkoutApi.getTransaction(id);
    return result.ok ? result.data : rejectWithValue(result.error.code);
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
      state.transactionId = null;
      state.transaction = null;
      state.paymentKey = null;
      state.payErrorCode = undefined;
    },
    paymentKeyAssigned(state, action: PayloadAction<string>) {
      state.paymentKey = action.payload;
    },
    /** The interrupted payment never reached the backend: ask for the card again. */
    paymentNotReceived(state) {
      state.step = state.productId ? 'details' : 'product';
      state.paymentKey = null;
      state.card = null;
      state.payErrorCode = 'PAYMENT_NOT_RECEIVED';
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
      state.payErrorCode = undefined;
      // The customer accepted the contracts shown at this moment.
      state.acceptedContracts = state.config
        ? {
            termsUrl: state.config.acceptance.endUserPolicy.url,
            personalDataUrl: state.config.acceptance.personalDataAuthorization.url,
          }
        : null;
    },
    backToDetails(state) {
      state.step = 'details';
      state.card = null; // a new card entry is required (token is single use)
      state.payErrorCode = undefined;
    },
    checkoutClosed(state) {
      state.step = 'product';
      state.productId = null;
      state.quantity = 1;
      state.card = null;
      state.acceptedContracts = null;
      state.payErrorCode = undefined;
    },
    /** Back to the catalog after the final status. Delivery data is kept for the next purchase. */
    checkoutFinished(state) {
      Object.assign(state, {
        ...initialCheckoutState,
        delivery: state.delivery,
        config: state.config,
        configStatus: state.configStatus,
        configFetchedAt: state.configFetchedAt,
      });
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
      })
      .addCase(payTransaction.pending, (state) => {
        state.paying = true;
        state.payErrorCode = undefined;
      })
      .addCase(payTransaction.fulfilled, (state, action) => {
        state.paying = false;
        state.transaction = action.payload;
        state.transactionId = action.payload.id;
        state.step = 'result';
        state.card = null; // the card token has been used
        state.paymentKey = null;
      })
      .addCase(payTransaction.rejected, (state, action) => {
        state.paying = false;
        state.payErrorCode = action.payload ?? 'UNKNOWN_ERROR';
        // A definitive answer from the API means the key was consumed; after a
        // network error the same key is reused so a retry can't charge twice.
        if (!UNCERTAIN_ERRORS.includes(state.payErrorCode)) state.paymentKey = null;
        if (action.payload === 'CONTRACTS_CHANGED') {
          state.step = 'details';
          state.card = null;
        }
      })
      .addCase(refreshTransaction.fulfilled, (state, action) => {
        state.transaction = action.payload;
      })
      .addCase(recoverTransaction.fulfilled, (state, action) => {
        state.transaction = action.payload;
        state.transactionId = action.payload.id;
        state.paymentKey = null;
        state.step = 'result';
      });
  },
});

export const {
  checkoutStarted,
  quantityChanged,
  deliveryChanged,
  cardTokenized,
  backToDetails,
  checkoutClosed,
  checkoutFinished,
  paymentNotReceived,
} = checkoutSlice.actions;
export default checkoutSlice.reducer;
