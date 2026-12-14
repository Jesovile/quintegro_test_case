import { useCallback, useEffect, useRef, useState } from 'react'
import { useApolloClient } from '@apollo/client'
import { CHECKOUT, RECONCILE_CHECKOUT } from '../graphql/mutations'
import { GET_ORDER } from '../graphql/queries'
import type { Receipt } from './OrderReceipt'

export interface Submission {
  orderId: string
  attemptId: string
  input?: Record<string, unknown>
}

export default function PaymentStatus({ submission, onSuccess, onFailure }: {
  submission: Submission, onSuccess: (receipt: Receipt) => void, onFailure: (error: string) => void
}) {
  const client = useApolloClient()
  const { orderId, attemptId, input } = submission
  const mode = useRef(input ? 'submit' : 'reconcile')
  const current = useRef(attemptId)
  const running = useRef(false)
  const mounted = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const [busy, setBusy] = useState(false)
  const callbacks = useRef({ onSuccess, onFailure })
  callbacks.current = { onSuccess, onFailure }

  const check = useCallback(async function poll() {
    if (running.current || !mounted.current) return
    clearTimeout(timer.current)
    running.current = true
    setBusy(true)
    let retry = true
    try {
      if (mode.current === 'read') {
        const { data, errors } = await client.query({
          query: GET_ORDER, variables: { orderId }, fetchPolicy: 'no-cache',
          context: { queryDeduplication: false }
        })
        if (!mounted.current || errors?.length || !data?.order) return
        if (data.order.receipt) {
          retry = false
          callbacks.current.onSuccess(data.order.receipt)
          return
        }
        if (data.order.pendingAttemptId) {
          current.current = data.order.pendingAttemptId
          mode.current = 'reconcile'
        } else mode.current = input && current.current === attemptId ? 'submit' : 'reconcile'
      }
      const submit = mode.current === 'submit'
      const { data, errors } = await client.mutate({
        mutation: submit ? CHECKOUT : RECONCILE_CHECKOUT,
        variables: submit ? { input } : { orderId, attemptId: current.current },
        fetchPolicy: 'no-cache'
      })
      if (!mounted.current) return
      const result = submit ? data?.checkout : data?.reconcileCheckout
      if (errors?.length || !result) throw new Error()
      if (result.error === 'BUSY') { mode.current = 'read'; return }
      if (result.error === 'PENDING') { mode.current = submit ? 'read' : 'reconcile'; return }
      retry = false
      if (result.receipt) callbacks.current.onSuccess(result.receipt)
      else callbacks.current.onFailure(result.error || 'UNAVAILABLE')
    } catch {
      mode.current = 'read'
    } finally {
      running.current = false
      if (mounted.current) {
        setBusy(false)
        if (retry) timer.current = setTimeout(poll, 1500)
      }
    }
  }, [client, orderId, attemptId, input])

  useEffect(() => {
    mounted.current = true
    void check()
    return () => { mounted.current = false; clearTimeout(timer.current) }
  }, [check])
  return <section>
    <p role="status">Checking payment status</p>
    <button disabled={busy} onClick={() => void check()}>Check payment status</button>
  </section>
}
