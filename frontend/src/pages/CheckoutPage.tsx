import { useState, type FormEvent, type ReactNode, type FC } from 'react'
import { useParams, useHistory } from 'react-router-dom'
import { useQuery, useMutation } from '@apollo/client'
import { GET_ORDER } from '../graphql/queries'
import { CHECKOUT } from '../graphql/mutations'
import type { Order, ShippingAddress, PaymentMethod, CheckoutMutationResult, CheckoutVars, GetOrderResult, GetOrderVars } from '../graphql/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Loader2 } from 'lucide-react'

interface CheckoutParams {
  orderId: string
}

const emptyShipping: ShippingAddress = {
  fullName: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: ''
}

const emptyPayment: PaymentMethod = {
  cardNumber: '',
  cardholderName: '',
  expiryMonth: 0,
  expiryYear: 0,
  cvc: ''
}

const CheckoutPage: FC = () => {
  const { orderId } = useParams<CheckoutParams>()
  const history = useHistory()

  const [shipping, setShipping] = useState<ShippingAddress>(emptyShipping)
  const [payment, setPayment] = useState<PaymentMethod>(emptyPayment)
  const [formError, setFormError] = useState('')
  const [paymentError, setPaymentError] = useState('')

  const { loading, error, data } = useQuery<GetOrderResult, GetOrderVars>(GET_ORDER, {
    variables: { orderId },
    skip: !orderId,
    errorPolicy: 'all'
  })

  const [checkout, { loading: isSubmitting }] = useMutation<CheckoutMutationResult, CheckoutVars>(CHECKOUT, {
    refetchQueries: ['GetOrders'],
    onCompleted: (result) => {
      const { payment, order } = result.checkout
      if (payment.status === 'declined') {
        // Human-readable decline error; keep form intact for retry.
        setPaymentError(payment.message || 'Your payment was declined. Please try again.')
        return
      }
      // Success: navigate to the confirmation page.
      history.push(`/confirmation/${order.orderId}`)
    },
    onError: (err) => {
      // Network / GraphQL-level error (e.g. planned 500, auth failure, already processed).
      setFormError(err.message || 'Something went wrong while processing your payment. Please try again.')
    }
  })

  const updateShipping = (field: keyof ShippingAddress, value: string) => {
    setShipping((prev) => ({ ...prev, [field]: value }))
  }

  const updatePayment = (field: keyof PaymentMethod, value: string | number) => {
    setPayment((prev) => ({ ...prev, [field]: value }))
  }

  const validate = (): boolean => {
    setFormError('')
    setPaymentError('')

    if (!shipping.fullName || !shipping.addressLine1 || !shipping.city || !shipping.state || !shipping.postalCode || !shipping.country) {
      setFormError('Please fill in all required shipping fields.')
      return false
    }
    if (!payment.cardNumber || !payment.cardholderName || !payment.expiryMonth || !payment.expiryYear || !payment.cvc) {
      setFormError('Please fill in all required payment fields.')
      return false
    }
    return true
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    setPaymentError('')

    if (!validate()) {
      return
    }

    await checkout({
      variables: {
        orderId,
        shippingAddress: {
          fullName: shipping.fullName,
          addressLine1: shipping.addressLine1,
          addressLine2: shipping.addressLine2 || null,
          city: shipping.city,
          state: shipping.state,
          postalCode: shipping.postalCode,
          country: shipping.country
        },
        paymentMethod: {
          cardNumber: payment.cardNumber,
          cardholderName: payment.cardholderName,
          expiryMonth: payment.expiryMonth,
          expiryYear: payment.expiryYear,
          cvc: payment.cvc
        }
      }
    })
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-blue-600" />
          <p className="mt-4 text-gray-600">Loading your order...</p>
        </div>
      </div>
    )
  }

  if (error || !data?.order) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md">
        <p className="text-sm font-medium">
          {error?.message || 'Order not found or access denied.'}
        </p>
      </div>
    )
  }

  const order: Order = data.order

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold mb-6 text-gray-900">Checkout</h1>
      <p className="text-sm text-gray-600 mb-8">Order #{order.orderId}</p>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Shipping */}
        <Card>
          <CardHeader>
            <CardTitle>Shipping Address</CardTitle>
            <CardDescription>Where should we send your order?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="shipping-fullName" label="Full name" required>
                <Input id="shipping-fullName" value={shipping.fullName} onChange={(e) => updateShipping('fullName', e.target.value)} disabled={isSubmitting} />
              </Field>
              <Field id="shipping-addressLine1" label="Address line 1" required>
                <Input id="shipping-addressLine1" value={shipping.addressLine1} onChange={(e) => updateShipping('addressLine1', e.target.value)} disabled={isSubmitting} />
              </Field>
              <Field id="shipping-addressLine2" label="Address line 2">
                <Input id="shipping-addressLine2" value={shipping.addressLine2 ?? ''} onChange={(e) => updateShipping('addressLine2', e.target.value)} disabled={isSubmitting} />
              </Field>
              <Field id="shipping-city" label="City" required>
                <Input id="shipping-city" value={shipping.city} onChange={(e) => updateShipping('city', e.target.value)} disabled={isSubmitting} />
              </Field>
              <Field id="shipping-state" label="State" required>
                <Input id="shipping-state" value={shipping.state} onChange={(e) => updateShipping('state', e.target.value)} disabled={isSubmitting} />
              </Field>
              <Field id="shipping-postalCode" label="Postal code" required>
                <Input id="shipping-postalCode" value={shipping.postalCode} onChange={(e) => updateShipping('postalCode', e.target.value)} disabled={isSubmitting} />
              </Field>
              <Field id="shipping-country" label="Country" required>
                <Input id="shipping-country" value={shipping.country} onChange={(e) => updateShipping('country', e.target.value)} disabled={isSubmitting} />
              </Field>
            </div>
          </CardContent>
        </Card>

        {/* Payment */}
        <Card>
          <CardHeader>
            <CardTitle>Payment</CardTitle>
            <CardDescription>Enter your card details.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="payment-cardNumber" label="Card number" required>
                <Input id="payment-cardNumber" value={payment.cardNumber} onChange={(e) => updatePayment('cardNumber', e.target.value)} disabled={isSubmitting} placeholder="4242424242424242" />
              </Field>
              <Field id="payment-cardholderName" label="Cardholder name" required>
                <Input id="payment-cardholderName" value={payment.cardholderName} onChange={(e) => updatePayment('cardholderName', e.target.value)} disabled={isSubmitting} />
              </Field>
              <Field id="payment-expiryMonth" label="Expiry month" required>
                <Input id="payment-expiryMonth" type="number" value={payment.expiryMonth || ''} onChange={(e) => updatePayment('expiryMonth', Number(e.target.value))} disabled={isSubmitting} placeholder="12" />
              </Field>
              <Field id="payment-expiryYear" label="Expiry year" required>
                <Input id="payment-expiryYear" type="number" value={payment.expiryYear || ''} onChange={(e) => updatePayment('expiryYear', Number(e.target.value))} disabled={isSubmitting} placeholder="2030" />
              </Field>
              <Field id="payment-cvc" label="CVC" required>
                <Input id="payment-cvc" value={payment.cvc} onChange={(e) => updatePayment('cvc', e.target.value)} disabled={isSubmitting} placeholder="123" />
              </Field>
            </div>
          </CardContent>
        </Card>

        {/* Review + errors */}
        {order.totals && (
          <Card>
            <CardHeader>
              <CardTitle>Review</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Subtotal" value={`$${order.totals.subtotal.toFixed(2)}`} />
              <Row label="Discount" value={`-$${order.totals.discount.toFixed(2)}`} />
              <div className="border-t border-gray-200 pt-2 flex justify-between font-semibold text-gray-900">
                <span>Total</span>
                <span>${order.totals.total.toFixed(2)}</span>
              </div>
            </CardContent>
          </Card>
        )}

        {formError && (
          <div className="bg-red-50 border border-red-200 rounded-md p-3">
            <p className="text-sm text-red-600">{formError}</p>
          </div>
        )}

        {paymentError && (
          <div className="bg-red-50 border border-red-200 rounded-md p-3">
            <p className="text-sm text-red-600">{paymentError}</p>
          </div>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-medium">
          {isSubmitting ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Processing payment...
            </span>
          ) : (
            'Pay'
          )}
        </Button>
      </form>
    </div>
  )
}

const Field: FC<{ id: string; label: string; required?: boolean; children: ReactNode }> = ({ id, label, required, children }) => (
  <div className="space-y-1">
    <label htmlFor={id} className="text-sm font-medium text-gray-700">
      {label}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
    {children}
  </div>
)

const Row: FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex justify-between text-gray-700">
    <span>{label}</span>
    <span>{value}</span>
  </div>
)

export default CheckoutPage
