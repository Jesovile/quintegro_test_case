// @vitest-environment jsdom
import React from 'react'
import { ApolloLink, Observable } from '@apollo/client'
import { MockedProvider, MockLink } from '@apollo/client/testing'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import OrderList from '../src/components/OrderList'
import { GET_ORDERS, GET_ORDER_SUM, CHECKOUT_QUOTE, CHECKOUT_PROFILE, DELIVERY_OPTIONS } from '../src/graphql/queries'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

async function open(amount = 2, failure = '', active = false) {
  const calls: string[] = []
  const product = { id: 'p', title: 'Lamp', description: '', image: '' }
  const orders = [1, amount, 3].map((count, index) => ({
    orderId: String(index), status: index === 2 ? 'finished' : 'created',
    receipt: null, pendingAttemptId: null, products: [{ product, amount: count, price: 50 }], promo: null
  }))
  const products = [{ id: 'p', amount, price: 50 }]
  const sums = orders.map(({ orderId, products: rows }) => ({
    request: { query: GET_ORDER_SUM, variables: {
      orderId, products: [{ id: 'p', amount: rows[0].amount, price: 50 }]
    } },
    result: { data: { orderSum: rows[0].amount * 50 } }
  }))
  const address = { firstName: 'Alex', lastName: 'Example', line1: '123 Example St', line2: null, city: 'Boston', state: 'MA', zip: '02108', country: 'US' }
  const phone = '+14155550123'
  const checkoutProfile = { addresses: [address], phones: [phone], states: ['MA'], cards: [{ id: 'recent-1', last4: '4242' }], paypalSessionActive: active }
  const profile = { request: { query: CHECKOUT_PROFILE }, result: { data: { checkoutProfile } } }
  const options = [{ method: 'FREE', priceCents: 0 }, { method: 'EXPRESS', priceCents: 750 }]
  const rates = { request: { query: DELIVERY_OPTIONS, variables: { address } },
    result: { data: { deliveryOptions: { options, error: null, fields: null } } } }
  function response(promo: string | null, percent: number, delay = 0, error: string | null = null) {
    const input = { orderId: '1', products, address, phone, delivery: 'EXPRESS', ...(promo ? { promo } : {}) }
    const quote = error ? null : {
      subtotalCents: 10000, deliveryCents: 750, percent,
      discountCents: percent * 100, totalCents: 10750 - percent * 100
    }
    return { request: { query: CHECKOUT_QUOTE, variables: { input } },
      result: { data: { checkoutQuote: { quote, error, fields: null, checkId: error ? null : String(percent) } } }, delay }
  }
  const mocks = new MockLink([
    { request: { query: GET_ORDERS }, result: { data: { orders } } },
    profile, profile, rates, rates, ...sums, ...sums, response(null, 0), response('BAD', 0, 0, 'UNKNOWN_PROMO'),
    response(null, 0), response('SAVE10', 10, 100), response('SAVE20', 20), response('SAVE20', 20)
  ], false)
  const log = new ApolloLink((operation, forward) => {
    const name = operation.operationName
    calls.push(name)
    const reply = (data: unknown) => new Observable(observer => {
      observer.next({ data })
      observer.complete()
    })
    if (name === 'PrepareCard' || name === 'AuthorizePayPal') {
      return reply({ [name === 'PrepareCard' ? 'prepareCard' : 'authorizePayPal']: { token: 'test', error: null } })
    }
    const receipt = {
      orderId: '1', address, phone, payment: active ? 'PAYPAL' : 'CARD', delivery: 'EXPRESS', promo: null,
      items: [{ title: 'Lamp', amount: 2, priceCents: 5000 }],
      quote: { subtotalCents: 10000, percent: 0, discountCents: 0, deliveryCents: 750, totalCents: 10750 }
    }
    if (failure === 'price' && calls.includes('Checkout')) {
      receipt.quote.deliveryCents = 1250
      receipt.quote.totalCents = 11250
      if (name === 'CheckoutQuote') return reply({ checkoutQuote: {
        quote: receipt.quote, checkId: 'revised', fields: null, error: null
      } })
    }
    if (name === 'Checkout') {
      if (failure && calls.filter(x => x === name).length === 1) {
        if (failure === 'price') return reply({ checkout: { error: 'PRICE_CHANGED', fields: null, receipt: null } })
        if (failure === 'decline') return reply({ checkout: { error: 'PAYMENT_FAILED', fields: null, receipt: null } })
        return new Observable(observer => observer.error(new Error('Response lost')))
      }
      return reply({ checkout: { receipt, error: null, fields: null } })
    }
    if (name === 'GetOrder') return reply({ order: { ...orders[1],
      receipt: failure === 'after' ? receipt : null, pendingAttemptId: failure === 'pending' ? 'A' : null } })
    if (name === 'ReconcileCheckout') return reply({ reconcileCheckout: { receipt, error: null, fields: null } })
    return forward(operation)
  })
  render(<MockedProvider addTypename={false} link={log.concat(mocks)}><OrderList /></MockedProvider>)
  const buttons = await screen.findAllByRole('button', { name: 'Checkout' })
  expect(buttons).toHaveLength(2)
  fireEvent.click(buttons[1])
  return calls
}

it('open selects only the second order and cancel preserves its quantity', async () => {
  const calls = await open()
  expect(screen.getByText('Checkout #1')).toBeTruthy()
  expect(screen.getByText(/Lamp × 2/)).toBeTruthy()
  fireEvent.click(screen.getByText('Cancel'))
  fireEvent.click(screen.getAllByText('Checkout')[1])
  expect(screen.getByText(/Lamp × 2/)).toBeTruthy()
  expect(calls.every(name => ['GetOrders', 'GetOrderSum', 'CheckoutProfile', 'DeliveryOptions'].includes(name))).toBe(true)
})

it('open rejects a fractional amount before quoting', async () => {
  const calls = await open(1.5)
  expect(screen.getByRole('alert').textContent).toContain('whole number')
  expect(calls).not.toContain('CheckoutQuote')
  expect(calls.filter(x => x === 'GetOrderSum')).toHaveLength(2)
})

it('quote shows the undiscounted total and ignores a late discount', async () => {
  await open()
  fireEvent.click(await screen.findByLabelText(/Express/))
  await screen.findByText('Total $107.50')
  function apply(value: string) {
    fireEvent.change(screen.getByLabelText('Promo code'), { target: { value } })
    expect(screen.queryByText(/^Total /)).toBeNull()
    fireEvent.click(screen.getByText('Apply'))
  }
  apply('BAD')
  await screen.findByText('Unknown promo code')
  await screen.findByText('Total $107.50')
  expect((screen.getByText('Continue to payment') as HTMLButtonElement).disabled).toBe(true)
  apply('SAVE10')
  apply('SAVE20')
  await screen.findByText('Total $87.50')
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 130)) })
  expect(screen.getByText('Total $87.50')).toBeTruthy()
  expect(screen.queryByText('Unknown promo code')).toBeNull()
  fireEvent.click(screen.getByText('Continue to payment'))
  await screen.findByText('Payment')
})

async function paymentStep(failure = '', active = false) {
  vi.stubGlobal('crypto', { randomUUID: vi.fn(() => 'A') })
  const calls = await open(2, failure, active)
  fireEvent.click(await screen.findByLabelText(/Express/))
  await screen.findByText('Total $107.50')
  fireEvent.click(screen.getByText('Continue to payment'))
  await screen.findByText('Payment')
  return calls
}

it('payment clears the token on edit, cancellation and method change', async () => {
  const calls = await paymentStep()
  const confirm = screen.getByText('Confirm') as HTMLButtonElement
  fireEvent.click(screen.getByLabelText('Card'))
  await waitFor(() => expect(confirm.disabled).toBe(false))
  fireEvent.click(screen.getByText('New card'))
  expect(confirm.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Card number'), { target: { value: '4242424242424242' } })
  fireEvent.change(screen.getByLabelText('Expiry'), { target: { value: '12/39' } })
  fireEvent.change(screen.getByLabelText('Security code'), { target: { value: '123' } })
  fireEvent.click(screen.getByText('Use test card'))
  await waitFor(() => expect(confirm.disabled).toBe(false))
  fireEvent.change(screen.getByLabelText('Security code'), { target: { value: '' } })
  expect(confirm.disabled).toBe(true)
  fireEvent.click(screen.getByLabelText('PayPal'))
  fireEvent.click(screen.getByText('Cancel authorization'))
  expect(calls).not.toContain('AuthorizePayPal')
  expect(calls).not.toContain('Checkout')
})

it.each(['', 'before', 'after', 'pending'])('confirm handles %s response loss for either method', async failure => {
  for (const active of [false, true]) {
    const calls = await paymentStep(failure, active)
    fireEvent.click(screen.getByLabelText(active ? 'PayPal' : 'Card'))
    const confirm = screen.getByText('Confirm') as HTMLButtonElement
    await waitFor(() => expect(confirm.disabled).toBe(false))
    fireEvent.click(confirm)
    fireEvent.click(confirm)
    await screen.findByText('Order confirmed', {}, { timeout: 4000 })
    expect(crypto.randomUUID).toHaveBeenCalledTimes(1)
    expect(calls.filter(x => x === 'Checkout')).toHaveLength(failure === 'before' ? 2 : 1)
    expect(calls.filter(x => x === 'ReconcileCheckout')).toHaveLength(failure === 'pending' ? 1 : 0)
    cleanup()
  }
}, 12000)

it('confirm preserves contacts after decline and allows a different method', async () => {
  const calls = await paymentStep('decline')
  fireEvent.click(screen.getByLabelText('Card'))
  const button = screen.getByText('Confirm') as HTMLButtonElement
  await waitFor(() => expect(button.disabled).toBe(false))
  fireEvent.click(button)
  await screen.findByText(/Payment failed/)
  expect(screen.getByText('New card')).toBeTruthy()
  expect((screen.getByText('Confirm') as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText(/123 Example St/)).toBeTruthy()
  fireEvent.click(screen.getByLabelText('PayPal'))
  fireEvent.click(screen.getByText('Sign in to test PayPal'))
  await waitFor(() => expect((screen.getByText('Confirm') as HTMLButtonElement).disabled).toBe(false))
  expect(calls.filter(x => x === 'Checkout')).toHaveLength(1)
})

it('quote refreshes when the phone changes and rejects malformed ZIP codes locally', async () => {
  const calls = await open()
  fireEvent.click(await screen.findByLabelText(/Express/))
  await screen.findByText('Total $107.50')
  fireEvent.click(screen.getByText('Change phone'))
  const phone = screen.getByLabelText('Phone')
  fireEvent.change(phone, { target: { value: '4155550123' } })
  await waitFor(() => expect(calls.filter(x => x === 'CheckoutQuote')).toHaveLength(2))
  fireEvent.click(screen.getByText('Change address'))
  const zip = screen.getByLabelText('ZIP Code')
  fireEvent.change(zip, { target: { value: '0210' } })
  fireEvent.blur(zip)
  expect(zip.getAttribute('aria-invalid')).toBe('true')
  expect(calls.filter(x => x === 'DeliveryOptions')).toHaveLength(1)
  expect(screen.queryByText('Total $107.50')).toBeNull()
})

it('F1 F2 shows selected contacts separately from search and keeps them on Back', async () => {
  const calls = await open()
  await screen.findByText('Order summary')
  await screen.findByText('Alex Example')
  expect(screen.getByText(/Boston, MA 02108 US/, { selector: 'p' })).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Saved addresses'), { target: { value: 'Other' } })
  expect(screen.getByText('Alex Example')).toBeTruthy()
  expect(screen.getByText('+14155550123', { selector: 'strong' })).toBeTruthy()
  fireEvent.click(await screen.findByLabelText(/Express/))
  await screen.findByText('Total $107.50')
  fireEvent.click(screen.getByText('Continue to payment'))
  fireEvent.click(await screen.findByText('Back'))
  expect((screen.getByLabelText(/Express/) as HTMLInputElement).checked).toBe(true)
  expect(screen.getByText('Total $107.50')).toBeTruthy()
  expect(calls).not.toContain('Checkout')
})

it('F3 synchronizes the option and total after price change before a second confirmation', async () => {
  const calls = await paymentStep('price')
  fireEvent.click(screen.getByLabelText('Card'))
  const confirm = screen.getByText('Confirm') as HTMLButtonElement
  await waitFor(() => expect(confirm.disabled).toBe(false))
  fireEvent.click(confirm)
  await screen.findByText('Total $112.50')
  expect((screen.getByRole('radio', { name: /Express.*12\.50/ }) as HTMLInputElement).checked).toBe(true)
  expect(calls.filter(x => x === 'Checkout')).toHaveLength(1)
  fireEvent.click(screen.getByText('Continue to payment'))
  fireEvent.click(await screen.findByText(/Saved card/))
  await waitFor(() => expect((screen.getByText('Confirm') as HTMLButtonElement).disabled).toBe(false))
  fireEvent.click(screen.getByText('Confirm'))
  await screen.findByText('Order confirmed')
  expect(calls.filter(x => x === 'Checkout')).toHaveLength(2)
})
