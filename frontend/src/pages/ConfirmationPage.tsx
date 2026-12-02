
import { useParams, useHistory } from 'react-router-dom'
import { useQuery } from '@apollo/client'
import { GET_ORDER } from '../graphql/queries'
import type { Order, GetOrderResult, GetOrderVars } from '../graphql/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2, CheckCircle2 } from 'lucide-react'

interface ConfirmationParams {
  orderId: string
}

const ConfirmationPage = () => {
  const { orderId } = useParams<ConfirmationParams>()
  const history = useHistory()

  const { loading, error, data } = useQuery<GetOrderResult, GetOrderVars>(GET_ORDER, {
    variables: { orderId },
    skip: !orderId,
    errorPolicy: 'all'
  })

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-blue-600" />
          <p className="mt-4 text-gray-600">Loading confirmation...</p>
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
      <div className="text-center mb-8">
        <CheckCircle2 className="mx-auto h-16 w-16 text-green-500" />
        <h1 className="text-3xl font-bold mt-4 text-gray-900">Thank you for your order!</h1>
        <p className="text-gray-600 mt-2">Your payment was successful.</p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Order #{order.orderId}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">Items</h3>
            <ul className="divide-y divide-gray-100">
              {order.products.map((item) => (
                <li key={item.product.id} className="py-3 flex justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{item.product.title}</p>
                    <p className="text-sm text-gray-500">Qty: {item.amount}</p>
                  </div>
                  <span className="text-gray-700">${(item.price * item.amount).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>

          {order.totals && (
            <div className="border-t border-gray-200 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-gray-700">
                <span>Subtotal</span>
                <span>${order.totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-700">
                <span>Discount</span>
                <span>-${order.totals.discount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-semibold text-gray-900">
                <span>Total</span>
                <span>${order.totals.total.toFixed(2)}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {order.shippingAddress && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Shipping Address</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700">{order.shippingAddress.fullName}</p>
            <p className="text-gray-700">{order.shippingAddress.addressLine1}</p>
            {order.shippingAddress.addressLine2 && (
              <p className="text-gray-700">{order.shippingAddress.addressLine2}</p>
            )}
            <p className="text-gray-700">
              {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}
            </p>
            <p className="text-gray-700">{order.shippingAddress.country}</p>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-center">
        <Button onClick={() => history.push('/')} className="bg-blue-600 hover:bg-blue-700 text-white font-medium">
          Continue Shopping
        </Button>
      </div>
    </div>
  )
}

export default ConfirmationPage
