import OrderReceipt, { Receipt } from './OrderReceipt'
import PaymentStatus from './PaymentStatus'
import React, { useState } from 'react'
import { useApolloClient, useQuery } from '@apollo/client'
import { GET_ORDERS } from '../graphql/queries'
import Checkout, { Draft } from './Checkout'
import OrderListItem from './OrderListItem'
import OrderSum from './OrderSum'
import { Loader2 } from 'lucide-react'

interface Product {
  id: string
  title: string
  description: string
  image: string
}

interface OrderItem {
  product: Product
  amount: number
  price: number
}

interface Order {
  pendingAttemptId?: string | null
  receipt?: Receipt | null
  orderId: string
  status: 'created' | 'submited' | 'finished'
  products: OrderItem[]
}

const OrderList: React.FC = () => {
  const client = useApolloClient()
  const [orders, setOrders] = useState<Order[]>([])

  const { loading, error } = useQuery(GET_ORDERS, {
    onCompleted: (data) => {
      setOrders(data.orders || [])
    },
    onError: (error) => {
      console.error('GraphQL error:', error)
    }
  })

  const [draft, setDraft] = useState<Draft | null>(null)
  const [problem, setProblem] = useState('')

  const handleAmountChange = (productId: string, newAmount: number) => {
    setOrders(prevOrders => 
      prevOrders.map(order => ({
        ...order,
        products: order.products.map(item => 
          item.product.id === productId 
            ? { ...item, amount: newAmount }
            : item
        )
      }))
    )
  }

  const handleDelete = (productId: string) => {
    setOrders(prevOrders => 
      prevOrders.map(order => ({
        ...order,
        products: order.products.filter(item => item.product.id !== productId)
      })).filter(order => order.receipt || order.pendingAttemptId || order.products.length > 0)
    )
  }

  const onCheckout = (orderId: string) => {
    const order = orders.find(item => item.orderId === orderId && item.status === 'created')
    if (!order?.products.length) return setProblem('Order unavailable')
    const products = order.products.map(({ product, price, amount }) => ({
      id: product.id, title: product.title, price, amount
    }))
    if (products.some(({ amount }) => !Number.isInteger(amount))) return
    if (products.some(({ amount }) => amount < 1 || amount > 10)) {
      return setProblem('Enter a whole number from 1 to 10')
    }
    setProblem('')
    setDraft({ orderId, products })
  }

  function handleReceipt(receipt: Receipt) {
    const complete = (order: Order): Order => order.orderId === receipt.orderId
      ? { ...order, receipt, pendingAttemptId: null, status: 'submited', products: [] }
      : order
    setOrders(previous => previous.map(complete))
    setDraft(null)
    client.cache.updateQuery<{ orders: Order[] }>({ query: GET_ORDERS }, data =>
      data ? { ...data, orders: data.orders.map(complete) } : data)
    client.cache.evict({ id: 'ROOT_QUERY', fieldName: 'order', args: { orderId: receipt.orderId } })
  }

  function handleFailure(orderId: string) {
    setOrders(previous => previous.map(order => order.orderId === orderId
      ? { ...order, pendingAttemptId: null } : order))
    setProblem('Payment failed. Review the order before trying again.')
  }

  if (draft) return <Checkout onSuccess={handleReceipt} key={draft.orderId} draft={draft} onCancel={() => setDraft(null)} />

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-blue-600" />
          <p className="mt-4 text-gray-600">Loading orders...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md mb-6">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="ml-3">
            <p className="text-sm font-medium">
              {error.message}
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="bg-white rounded-lg border border-gray-200 p-8 shadow-sm">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <h2 className="mt-4 text-xl font-semibold text-gray-900">
            No orders found
          </h2>
          <p className="mt-2 text-gray-600">
            You don't have any orders yet.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-8 text-gray-900">
        Your Orders
      </h1>
      
      {problem && <p role="alert">{problem}</p>}
      {orders.map((order) => (
        <div key={order.orderId} className="mb-8 bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
          <h2 className="text-xl font-semibold mb-6 text-gray-900 border-b border-gray-200 pb-3">
            Order #{order.orderId} - {order.status}
          </h2>
          
          {order.receipt ? <OrderReceipt receipt={order.receipt} /> :
            order.pendingAttemptId ? <PaymentStatus
              key={order.pendingAttemptId}
              submission={{ orderId: order.orderId, attemptId: order.pendingAttemptId }}
              onSuccess={handleReceipt} onFailure={() => handleFailure(order.orderId)}
            /> : <>
          {order.products.map((item, index) => (
            <OrderListItem
              key={item.product.id}
              product={item.product}
              amount={item.amount}
              price={item.price}
              orderId={order.orderId}
              onAmountChange={handleAmountChange}
              onDelete={handleDelete}
              onCheckout={onCheckout}
              status={order.status}
              isLast={index === order.products.length -1}
            />
          ))}
          <OrderSum orderId={order.orderId} products={order.products} />
          </>}
        </div>
      ))}
    </div>
  )
}

export default OrderList
