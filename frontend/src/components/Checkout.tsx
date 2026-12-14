import './checkout.css'
import PaymentForm, { Payment } from './PaymentForm'
import PaymentStatus, { Submission } from './PaymentStatus'
import type { Receipt } from './OrderReceipt'
import { useEffect, useRef, useState } from 'react'
import { useApolloClient } from '@apollo/client'
import { CHECKOUT_QUOTE, CHECKOUT_PROFILE, DELIVERY_OPTIONS } from '../graphql/queries'

export interface Draft {
  orderId: string
  products: { id: string, title: string, price: number, amount: number }[]
}

const blank = { firstName: '', lastName: '', line1: '', line2: '', city: '', state: '', zip: '', country: 'US' }
type Address = typeof blank
type Profile = { cards: { id: string, last4: string }[], paypalSessionActive: boolean, phones: string[], addresses: Address[], states: string[] }
const labels = { firstName: 'First name', lastName: 'Last name', line1: 'Address line 1',
  line2: 'Address line 2', city: 'City', state: 'State', zip: 'ZIP Code' }
type Delivery = 'FREE' | 'EXPRESS'
interface Quote {
  subtotalCents: number
  discountCents: number
  percent: number
  deliveryCents: number
  totalCents: number
}

const money = (cents: number) => '$' + (cents / 100).toFixed(2)

export default function Checkout({ draft, onCancel, onSuccess }: { draft: Draft, onCancel: () => void, onSuccess: (receipt: Receipt) => void }) {
  const [instrument, setInstrument] = useState<Payment | null>(null)
  const [previousMethod, setPreviousMethod] = useState<Payment['method']>()
  const [submission, setSubmission] = useState<Submission>()
  const [notice, setNotice] = useState('')
  const locked = useRef(false)
  const client = useApolloClient()
  const version = useRef(0)
  const [delivery, setDelivery] = useState<Delivery>()
  const [promo, setPromo] = useState('')
  const [quote, setQuote] = useState<Quote>()
  const [reason, setReason] = useState('')
  const [retry, setRetry] = useState(false)
  const [pending, setPending] = useState(false)

  const [profile, setProfile] = useState<Profile>()
  const [address, setAddress] = useState(blank)
  const [phone, setPhone] = useState('')
  const [editAddress, setEditAddress] = useState(false)
  const [editPhone, setEditPhone] = useState(false)
  const [addressSearch, setAddressSearch] = useState('')
  const [phoneSearch, setPhoneSearch] = useState('')
  const [options, setOptions] = useState<{ method: Delivery, priceCents: number }[]>([])
  const [loadError, setLoadError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [checkId, setCheckId] = useState('')
  const [payment, setPayment] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const digits = phone.replace(/[ ()-]/g, '').replace(/^\+1/, '')
  const validPhone = /^\d{10}$/.test(digits)

  const complete = !!(address.firstName.trim() && address.lastName.trim() && address.line1.trim() &&
    address.city.trim() && address.state && /^\d{5}(-\d{4})?$/.test(address.zip.trim()))

  useEffect(() => {
    let current = true
    async function load() {
      setLoadError(false)
      if (!profile) {
        const result = await client.query({ query: CHECKOUT_PROFILE, fetchPolicy: 'no-cache' })
        if (!current) return
        if (result.errors?.length || !result.data?.checkoutProfile) throw new Error()
        const data = result.data.checkoutProfile
        setProfile(data)
        setEditAddress(!data.addresses.length)
        setEditPhone(!data.phones.length)
        setPhone(data.phones[0] ?? '')
        setAddress(data.addresses[0] ?? blank)
        return
      }
      if (!complete) return
      const input = Object.fromEntries(Object.keys(blank).map(k => [k, address[k as keyof Address]]))
      const result = await client.query({ query: DELIVERY_OPTIONS, variables: { address: input },
        fetchPolicy: 'no-cache', context: { queryDeduplication: false } })
      if (!current) return
      const rates = result.data?.deliveryOptions
      if (result.errors?.length || !rates) throw new Error()
      if (rates.fields?.length) {
        const messages: Record<string, string> = {}
        for (const field of rates.fields) messages[field.field.replace(/^address\./, '')] = field.message
        if (messages.phone) setEditPhone(true)
        if (Object.keys(messages).some(key => key !== 'phone')) setEditAddress(true)
        setErrors(messages)
        setTouched(prev => ({ ...prev, ...Object.fromEntries(Object.keys(messages).map(field => [field, true])) }))
      } else if (rates.error || !rates.options) throw new Error()
      else setOptions(rates.options)
    }
    void load().catch(() => { if (current) setLoadError(true) })
    return () => { current = false }
  }, [address, client, complete, profile, refresh])

  function changeAddress(next: Address) {
    invalidate()
    setAddressSearch('')
    setLoadError(false)
    setAddress({ ...next })
    setOptions([])
    setDelivery(undefined)
    setErrors({})
  }

  function changePhone(next: string) {
    invalidate()
    setPhoneSearch('')
    setPhone(next)
    const normalized = next.replace(/[ ()-]/g, '').replace(/^\+1/, '')
    if (delivery && /^\d{10}$/.test(normalized)) {
      void calculate(delivery, promo, false, undefined, normalized)
    }
  }

  function quoteInput(method: Delivery, value: string, number = digits) {
    const products = draft.products.map(({ id, price, amount }) => ({ id, price, amount }))
    const contact = Object.fromEntries(Object.keys(blank).map(k => [k, address[k as keyof Address]]))
    return { orderId: draft.orderId, products, address: contact, phone: '+1' + number,
      delivery: method, ...(value ? { promo: value } : {}) }
  }

  function confirm() {
    if (locked.current || !quote || !checkId || !instrument || !delivery || !payment) return
    locked.current = true
    setPreviousMethod(instrument.method)
    const attemptId = crypto.randomUUID()
    const input = { quote: quoteInput(delivery, promo.trim()), checkId, attemptId,
      expectedTotalCents: quote.totalCents, payment: instrument }
    setSubmission({ orderId: draft.orderId, attemptId, input })
  }

  function failed(error: string) {
    locked.current = false
    setSubmission(undefined)
    setInstrument(null)
    if (error === 'PAYMENT_FAILED' || error === 'INVALID_PAYMENT') {
      setNotice('Payment failed. Select a payment method.')
      return
    }
    setPayment(false)
    invalidate()
    if (!delivery) return
    if (error === 'EXPIRED_PROMO' || error === 'UNKNOWN_PROMO') {
      void calculate(delivery, '', false, error)
    } else {
      setNotice(error === 'PRICE_CHANGED' ? 'Price changed. Review your order.' : 'Order changed. Review your order.')
      void calculate(delivery, promo)
    }
  }

  function invalidate() {
    setCheckId('')
    version.current++
    setPending(false)
    setQuote(undefined)
    setRetry(false)
    setReason('')
  }

  async function calculate(method: Delivery, code: string, proceed = false, promoError?: string, number = digits) {
    if (!/^\d{10}$/.test(number)) return
    invalidate()
    const request = version.current
    setPending(true)
    async function fetchQuote(value: string) {
      const input = quoteInput(method, value, number)
      const { data, errors } = await client.query({
        query: CHECKOUT_QUOTE, variables: { input }, fetchPolicy: 'no-cache',
        context: { queryDeduplication: false }
      })
      if (errors?.length || !data?.checkoutQuote) throw new Error()
      return data.checkoutQuote
    }
    try {
      let result = promoError ? { error: promoError } : await fetchQuote(code.trim())
      if (request !== version.current) return
      const displayOnly = result.error === 'UNKNOWN_PROMO' || result.error === 'EXPIRED_PROMO'
      if (displayOnly) {
        setReason(result.error === 'UNKNOWN_PROMO' ? 'Unknown promo code' : 'Expired promo code')
        result = await fetchQuote('')
      }
      if (request !== version.current) return
      if (result.fields?.length) {
        const messages: Record<string, string> = {}
        for (const item of result.fields) messages[item.field.replace(/^address\./, '')] = item.message
        if (messages.phone) setEditPhone(true)
        if (Object.keys(messages).some(key => key !== 'phone')) setEditAddress(true)
        setErrors(messages)
        setTouched(prev => ({ ...prev, ...Object.fromEntries(Object.keys(messages).map(field => [field, true])) }))
        document.getElementById(Object.keys(messages)[0])?.focus()
        return
      }
      if (result.error === 'PRICE_CHANGED' || result.error === 'UNAVAILABLE') {
        setNotice('Order or price changed. Reload the order before continuing.')
        return
      }
      if (!result.quote || result.error) throw new Error()
      // Only the current request can update the displayed rate.
      setOptions(rows => rows.map(row => row.method === method
        ? { ...row, priceCents: result.quote.deliveryCents } : row))
      setQuote(result.quote)
      if (!displayOnly && result.checkId) {
        setCheckId(result.checkId)
        if (proceed && checkId === result.checkId && JSON.stringify(quote) === JSON.stringify(result.quote)) {
          setNotice('')
          setPayment(true)
        } else if (proceed) setReason('Order changed. Review the updated total.')
      }
    } catch {
      if (request === version.current) setRetry(true)
    } finally {
      if (request === version.current) setPending(false)
    }
  }

  if (submission) return <PaymentStatus submission={submission} onSuccess={onSuccess} onFailure={failed} />

  const savedAddress = profile?.addresses.some(item =>
    Object.keys(blank).every(k => item[k as keyof Address] === address[k as keyof Address]))
  const addressError = Object.keys(errors).some(key => key !== 'phone')
  const hint = payment ? (!instrument ? 'Choose a payment method and finish setting it up.' : '')
    : loadError || retry ? 'Retry to get the latest delivery price.'
    : !profile ? 'Wait for your contact details to load.'
    : !complete || addressError ? 'Complete the delivery address to see prices.'
    : !validPhone ? 'Enter a valid US phone number.'
    : !options.length ? 'Waiting for delivery prices.'
    : !delivery ? 'Select a delivery option to continue.'
    : pending ? 'Checking your total…'
    : reason && !checkId ? 'Correct or clear the promo code.'
    : !checkId ? 'Apply or clear your promo code before continuing.' : ''

  const contacts = profile && <div className="contact-grid">
    <div>
      <h3>Delivery address</h3>
      <p className="source">{savedAddress ? 'Saved address' : 'Manual address'}</p>
      <p><strong>{address.firstName} {address.lastName}</strong><br />
        {address.line1}{address.line2 && ', ' + address.line2}<br />
        {address.city}{address.city && ', '}{address.state} {address.zip} {address.country}</p>
      {!payment && <>
        <button aria-expanded={editAddress} onClick={() => setEditAddress(!editAddress)}>
          {editAddress ? 'Close address editor' : 'Change address'}
        </button>
        <button onClick={() => { setEditAddress(true); changeAddress(blank) }}>Add address</button>
        <label>Saved addresses<input type="search" list="addresses" placeholder="Search by street"
          value={addressSearch} onChange={e => {
            const text = e.target.value
            setAddressSearch(text)
            const item = profile.addresses.find(x => x.line1 === text)
            if (item) { changeAddress(item); setEditAddress(false) }
          }} /></label>
        <datalist id="addresses">{profile.addresses.map(x =>
          <option key={x.line1} value={x.line1}>{x.city}, {x.state} {x.zip}</option>)}</datalist>
      </>}
    </div>
    <div>
      <h3>Contact phone</h3>
      <p className="source">{profile.phones.includes(phone) ? 'Saved phone' : 'Manual phone'}</p>
      <p><strong>{validPhone ? '+1' + digits : phone || 'No phone entered'}</strong></p>
      {!payment && <>
        <button aria-expanded={editPhone} onClick={() => setEditPhone(!editPhone)}>
          {editPhone ? 'Close phone editor' : 'Change phone'}
        </button>
        <button onClick={() => { setEditPhone(true); changePhone('') }}>Add phone</button>
        <label>Saved numbers<input type="search" list="numbers" placeholder="Search by number"
          value={phoneSearch} onChange={e => {
            const text = e.target.value
            setPhoneSearch(text)
            if (profile.phones.includes(text)) { changePhone(text); setEditPhone(false) }
          }} /></label>
        <datalist id="numbers">{profile.phones.map(x => <option key={x}>{x}</option>)}</datalist>
      </>}
    </div>
  </div>

  return (
    <section className="checkout">
      <h1>Checkout #{draft.orderId}</h1>
      <ol className="steps" aria-label="Checkout progress">
        <li aria-current={!payment ? 'step' : undefined}>1. Delivery</li>
        <li aria-current={payment ? 'step' : undefined}>2. Payment</li>
      </ol>
      {notice && <p role="alert">{notice}</p>}
      <div className="checkout-layout">
        <div className="panel">
          {payment && profile ? <>
            <h2>Payment</h2>
            <PaymentForm initialMethod={previousMethod} cards={profile.cards}
              active={profile.paypalSessionActive} onChange={setInstrument} />
            <h2>Delivery details</h2>
            {contacts}
          </> : <>
            <h2>Contact details</h2>
            {!profile && !loadError && <p role="status">Loading saved contacts…</p>}
            {contacts}
            {profile && <>
              <div hidden={!editAddress}>
                <p>All fields are required except address line 2.</p>
                <div className="address-fields">
                  {(Object.keys(labels) as (keyof typeof labels)[]).map(key => {
                    const value = address[key] ?? ''
                    const local = key !== 'line2' && !value.trim() ? 'Required'
                      : key === 'zip' && !/^\d{5}(-\d{4})?$/.test(value.trim()) ? 'Enter five digits or ZIP+4.' : ''
                    const error = touched[key] && (local || errors[key])
                    const props = { id: key, value, required: key !== 'line2', 'aria-invalid': !!error,
                      'aria-describedby': error ? key + '-error' : undefined,
                      onBlur: () => setTouched(prev => ({ ...prev, [key]: true })),
                      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
                        changeAddress({ ...address, [key]: e.target.value }) }
                    return <div key={key}><label htmlFor={key}>{labels[key]}</label>
                      {key === 'state' ? <select {...props}><option value="">Choose state</option>
                        {profile.states.map(state => <option key={state}>{state}</option>)}</select> : <input {...props} />}
                      {error && <p id={key + '-error'} role="alert">{error}</p>}</div>
                  })}
                </div>
              </div>
              <div hidden={!editPhone}>
                <label>Phone<input id="phone" type="tel" required value={phone} aria-invalid={!!touched.phone && !validPhone}
                  onBlur={() => setTouched(prev => ({ ...prev, phone: true }))}
                  onChange={e => changePhone(e.target.value)} /></label>
                {touched.phone && !validPhone && <p role="alert">Enter a 10-digit US phone number.</p>}
              </div>
              <fieldset>
                <legend>Delivery options</legend>
                {!loadError && !options.length && <p role="status">{!complete || addressError
                  ? 'Check the address above to see delivery options.' : 'Loading delivery prices…'}</p>}
                <div className="choices">
                  {options.map(({ method, priceCents }) => (
                    <label key={method}>
                      <input type="radio" name="delivery" checked={delivery === method} onChange={() => {
                        setDelivery(method)
                        void calculate(method, promo)
                      }} /> {method === 'FREE' ? 'Free' : 'Express'} <strong>{money(priceCents)}</strong>
                    </label>
                  ))}
                </div>
              </fieldset>
            </>}
            {loadError && <p role="alert">{profile ? 'Could not load delivery prices.' : 'Could not load contacts.'}
              <button onClick={() => setRefresh(x => x + 1)}>Retry</button></p>}
          </>}
        </div>
        <aside className="panel summary">
          <h2>Order summary</h2>
          <ul>{draft.products.map(row => (
            <li key={row.id}>{row.title} × {row.amount} at ${row.price.toFixed(2)}</li>
          ))}</ul>
          {payment ? promo && <p>Promo code {promo}</p> : <div className="promo">
            <label>Promo code <input value={promo} onChange={event => {
              invalidate()
              setPromo(event.target.value)
              if (delivery && !event.target.value.trim()) void calculate(delivery, '')
            }} /></label>
            <button disabled={!delivery || !validPhone} onClick={() => delivery && calculate(delivery, promo)}>Apply</button>
            <button onClick={() => { setPromo(''); if (delivery) void calculate(delivery, ''); else invalidate() }}>Clear</button>
          </div>}
          {reason && <p role="alert">{reason}</p>}
          {pending && <p role="status">Calculating…</p>}
          {retry && <p role="alert">Could not calculate total. <button
            onClick={() => delivery && calculate(delivery, promo)}>Retry</button></p>}
          {quote && <div aria-live="polite" className="totals">
            <p>Subtotal {money(quote.subtotalCents)}</p>
            <p>Discount ({quote.percent}%) −{money(quote.discountCents)}</p>
            <p>Delivery · {delivery === 'FREE' ? 'Free' : 'Express'} {money(quote.deliveryCents)}</p>
            <p className="due">Total {money(quote.totalCents)}</p>
          </div>}
          <div className="actions">
            <p id="action-hint" role="status">{instrument && payment
              ? (instrument.method === 'CARD' ? 'Card ready' : 'PayPal ready') : hint}</p>
            {payment ? <button className="primary" aria-describedby="action-hint"
              disabled={!instrument || !checkId} onClick={confirm}>Confirm</button>
              : <button className="primary" aria-describedby="action-hint" disabled={!!hint}
                onClick={() => delivery && calculate(delivery, promo, true)}>Continue to payment</button>}
            {payment && <button onClick={() => {
              setPreviousMethod(undefined); setInstrument(null); setPayment(false); setNotice('')
            }}>Back</button>}
            <button className="cancel" onClick={() => { version.current++; onCancel() }}>Cancel</button>
          </div>
        </aside>
      </div>
    </section>
  )
}
