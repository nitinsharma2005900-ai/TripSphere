import { fail } from '../config';
import { randomUUID as uuidv4 } from 'node:crypto';
import { db } from '../db/postgres';

export interface PaymentProcessResult {
  success: boolean;
  transactionId?: string;
  errorMessage?: string;
  status: 'SUCCEEDED' | 'FAILED';
}

export class PaymentAdapter {
  private static provider: string = process.env.PAYMENT_GATEWAY_PROVIDER || 'sandbox';

  static async processPayment(params: {
    amount: number;
    currency: string;
    idempotencyKey: string;
    cardNumber?: string;
    cardExpMonth?: string;
    cardExpYear?: string;
    cardCvc?: string;
    reservationReference?: string;
  }): Promise<PaymentProcessResult> {
    if (this.provider !== 'sandbox') fail(503, 'Only sandbox payments are configured.');
    if (!Number.isFinite(params.amount) || params.amount <= 0) fail(400, 'Invalid payment amount.');
    // 1. Check idempotency
    const existing = db.mem.payment_records.get(params.idempotencyKey);
    if (existing) {
      if (existing.amount !== params.amount || existing.currency !== params.currency) fail(409, 'Payment key was used for a different amount.');
      return {
        success: existing.status === 'SUCCEEDED',
        transactionId: existing.provider_transaction_id,
        status: existing.status,
        errorMessage: existing.error_message
      };
    }

    const cardNumber = (params.cardNumber || '4242424242424242').replace(/\s+/g, '');

    if (!['4242424242424242', '5555555555554444', '4000000000000002', '4000000000000003'].includes(cardNumber)) fail(400, 'Use a documented sandbox test card.');
    if (params.cardExpYear && params.cardExpMonth && new Date(Number(params.cardExpYear), Number(params.cardExpMonth), 1).getTime() <= Date.now()) fail(400, 'Card has expired.');
    // 2. Simulated payment edge cases
    if (cardNumber.endsWith('0002')) {
      const failedRecord = {
        id: uuidv4(),
        reservation_id: null,
        idempotency_key: params.idempotencyKey,
        amount: params.amount,
        currency: params.currency,
        provider: this.provider,
        provider_transaction_id: `txn_declined_${Date.now()}`,
        status: 'FAILED' as const,
        error_message: 'Your card was declined by the issuing bank.',
        payload: { failure_code: 'card_declined' },
        created_at: new Date().toISOString()
      };
      db.mem.payment_records.set(params.idempotencyKey, failedRecord);
      return {
        success: false,
        status: 'FAILED',
        errorMessage: 'Your card was declined by the issuing bank.'
      };
    }

    if (cardNumber.endsWith('0003')) {
      const failedRecord = {
        id: uuidv4(),
        reservation_id: null,
        idempotency_key: params.idempotencyKey,
        amount: params.amount,
        currency: params.currency,
        provider: this.provider,
        provider_transaction_id: `txn_insufficient_${Date.now()}`,
        status: 'FAILED' as const,
        error_message: 'Insufficient funds in the payment account.',
        payload: { failure_code: 'insufficient_funds' },
        created_at: new Date().toISOString()
      };
      db.mem.payment_records.set(params.idempotencyKey, failedRecord);
      return {
        success: false,
        status: 'FAILED',
        errorMessage: 'Insufficient funds in the payment account.'
      };
    }

    // 3. Success case
    const txId = `ch_sandbox_${uuidv4().replace(/-/g, '').slice(0, 18)}`;
    const record = {
      id: uuidv4(),
      reservation_id: null,
      idempotency_key: params.idempotencyKey,
      amount: params.amount,
      currency: params.currency,
      provider: this.provider,
      provider_transaction_id: txId,
      status: 'SUCCEEDED' as const,
      error_message: null,
      payload: {
        brand: 'Visa',
        last4: cardNumber.slice(-4),
        auth_code: 'AUTH_009841'
      },
      created_at: new Date().toISOString()
    };
    db.mem.payment_records.set(params.idempotencyKey, record);

    return {
      success: true,
      transactionId: txId,
      status: 'SUCCEEDED'
    };
  }

  static async processRefund(params: {
    transactionId: string;
    amount: number;
    reason: string;
  }): Promise<{ success: boolean; refundReference: string }> {
    const payment = Array.from(db.mem.payment_records.values()).find(p => p.provider_transaction_id === params.transactionId);
    if (!payment || payment.status === 'FAILED') fail(409, 'No settled payment exists for this refund.');
    const refunded = Number(payment.payload?.refunded_amount || 0);
    if (!Number.isFinite(params.amount) || params.amount <= 0 || +(refunded + params.amount).toFixed(2) > payment.amount) fail(400, 'Refund exceeds the remaining settled amount.');
    payment.payload = { ...payment.payload, refunded_amount: +(refunded + params.amount).toFixed(2) };
    if (payment.payload.refunded_amount === payment.amount) payment.status = 'REFUNDED';
    const refundRef = `re_sandbox_${uuidv4().replace(/-/g, '').slice(0, 16)}`;
    return {
      success: true,
      refundReference: refundRef
    };
  }
}
