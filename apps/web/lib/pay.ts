'use client';

import { api } from './api';

/** Starts an eSewa or Khalti payment and leaves the page for the gateway. */
export async function startPayment(body: { purpose: 'order' | 'wallet_topup'; gateway: 'esewa' | 'khalti'; orderId?: number; amount?: number }) {
  const returnUrl = `${window.location.origin}/payment/return`;
  const r = await api('/payments/init', { body: { ...body, returnUrl } });
  sessionStorage.setItem('sa_pay', JSON.stringify({ purpose: body.purpose, orderId: body.orderId ?? null }));
  if (r.gateway === 'khalti') {
    window.location.href = r.paymentUrl;
    return;
  }
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = r.formUrl;
  for (const [k, v] of Object.entries(r.fields as Record<string, string>)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = k;
    input.value = String(v);
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
