import { useEffect, useRef, useState } from 'react'
import { useApolloClient } from '@apollo/client'
import { AUTHORIZE_PAYPAL, PREPARE_CARD } from '../graphql/mutations'

export type Payment = { method: 'CARD' | 'PAYPAL', token: string }
type Card = { id: string, last4: string }
type Prepare = (id: string) => void

function CardForm({ card, prepare, clear }: { card?: Card, prepare: Prepare, clear: () => void }) {
  const [manual, setManual] = useState(!card)
  const [number, setNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [code, setCode] = useState('')
  const [touched, setTouched] = useState(false)
  const valid = number.replace(/ /g, '') === '4242424242424242' && expiry === '12/39' && code === '123'
  return <div className="space-y-3">
    {card && <button aria-pressed={!manual} onClick={() => { setManual(false); prepare(card.id) }}>
      Saved card •••• {card.last4}
    </button>}
    <button aria-pressed={manual} onClick={() => { clear(); setManual(true) }}>New card</button>
    {manual && <div className="grid gap-3" onChange={clear} onBlur={() => setTouched(true)}>
      <p>Test only. Use 4242 4242 4242 4242, expiry 12/39 and code 123.</p>
      <label>Card number<input autoComplete="off" value={number}
        onChange={e => setNumber(e.target.value)} /></label>
      <label>Expiry<input autoComplete="off" value={expiry}
        onChange={e => setExpiry(e.target.value)} /></label>
      <label>Security code<input type="password" autoComplete="off" value={code}
        onChange={e => setCode(e.target.value)} /></label>
      {touched && !valid && <p role="alert">Use the test number, expiry and code shown above.</p>}
      <button disabled={!valid} onClick={() => prepare('new-test')}>Use test card</button>
    </div>}
  </div>
}

function PayPalForm({ active, approve, cancel }: {
  active: boolean, approve: () => void, cancel: () => void
}) {
  return <div>
    <button onClick={approve}>{active ? 'Use active session' : 'Sign in to test PayPal'}</button>
    <button onClick={cancel}>Cancel authorization</button>
  </div>
}

export default function PaymentForm({ cards, active, onChange, initialMethod }: {
  initialMethod?: Payment['method'], cards: Card[], active: boolean, onChange: (value: Payment | null) => void
}) {
  const client = useApolloClient()
  const generation = useRef(0)
  const [method, setMethod] = useState<Payment['method'] | undefined>(initialMethod)
  const [error, setError] = useState(false)
  useEffect(() => () => { generation.current++ }, [])
  function clear() {
    generation.current++
    onChange(null)
    setError(false)
  }

  async function prepare(selected: Payment['method'], id?: string) {
    clear()
    const current = generation.current
    try {
      const card = selected === 'CARD'
      const { data, errors } = await client.mutate({
        mutation: card ? PREPARE_CARD : AUTHORIZE_PAYPAL,
        variables: card ? { testCardId: id } : { approved: true },
        fetchPolicy: 'no-cache'
      })
      const result = card ? data?.prepareCard : data?.authorizePayPal
      if (errors?.length || !result?.token || result.error) throw new Error()
      if (generation.current === current) onChange({ method: selected, token: result.token })
    } catch {
      if (generation.current === current) setError(true)
    }
  }

  return <fieldset className="space-y-4">
    <legend>Payment method</legend>
    <div className="choices">
    <label><input type="radio" name="payment" checked={method === 'CARD'} onChange={() => {
      clear()
      setMethod('CARD')
      if (cards[0]) void prepare('CARD', cards[0].id)
    }} /> Card</label>
    <label><input type="radio" name="payment" checked={method === 'PAYPAL'} onChange={() => {
      clear()
      setMethod('PAYPAL')
      if (active) void prepare('PAYPAL')
    }} /> PayPal</label>
    </div>
    {method === 'CARD' && <CardForm card={cards[0]} prepare={id => void prepare('CARD', id)} clear={clear} />}
    {method === 'PAYPAL' && <PayPalForm active={active} approve={() => void prepare('PAYPAL')}
      cancel={() => { clear(); setMethod(undefined) }} />}
    {error && <p role="alert">Could not prepare payment. Select the test method again.</p>}
  </fieldset>
}
