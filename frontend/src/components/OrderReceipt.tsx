export interface Receipt {
  orderId: string
  items: { title: string, priceCents: number, amount: number }[]
  phone: string
  address: { firstName: string, lastName: string, line1: string, line2?: string,
    city: string, state: string, zip: string, country: string }
  payment: 'CARD' | 'PAYPAL'
  delivery: 'FREE' | 'EXPRESS'
  promo?: string
  quote: { subtotalCents: number, percent: number, discountCents: number, deliveryCents: number, totalCents: number }
}

const money = (cents: number) => '$' + (cents / 100).toFixed(2)

export default function OrderReceipt({ receipt }: { receipt: Receipt }) {
  const { address, quote, items, delivery, payment, promo, phone } = receipt
  return <section className="space-y-3">
    <h3 className="text-xl font-semibold">Order confirmed</h3>
    <ul>{items.map((item, index) => <li key={index}>
      {item.title} · {item.amount} × {money(item.priceCents)}
    </li>)}</ul>
    <p>{address.firstName} {address.lastName} · {phone}</p>
    <p>{address.line1} {address.line2}, {address.city}, {address.state} {address.zip}, {address.country}</p>
    <p>Paid by {payment === 'CARD' ? 'Card' : 'PayPal'}</p>
    <p>Subtotal {money(quote.subtotalCents)}</p>
    <p>Discount {promo} ({quote.percent}%) −{money(quote.discountCents)}</p>
    <p>{delivery === 'FREE' ? 'Free' : 'Express'} delivery {money(quote.deliveryCents)}</p>
    <p className="font-bold">Total {money(quote.totalCents)}</p>
  </section>
}
