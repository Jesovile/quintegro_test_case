import React from 'react'
import { Input } from '@/components/ui/input'

export type CardDetailField = 'cardholderName' | 'cardNumber' | 'expiryDate' | 'cvc'

export interface CardDetailsValues {
  cardholderName: string
  cardNumber: string
  expiryDate: string
  cvc: string
}

interface CardDetailsFieldsProps {
  values: CardDetailsValues
  errors: Partial<Record<CardDetailField, string>>
  onChange: (field: CardDetailField) => (event: React.ChangeEvent<HTMLInputElement>) => void
}

// Plain text inputs for now (stub). Once Stripe is wired up, replace this
// block with Stripe Elements so raw card data never passes through our state.
const CardDetailsFields: React.FC<CardDetailsFieldsProps> = ({ values, errors, onChange }) => {
  return (
    <div className="space-y-4 rounded-lg border border-gray-200 p-4">
      <span className="text-sm font-medium text-gray-900">Card details</span>

      <div className="space-y-1.5">
        <label htmlFor="cardholderName" className="text-sm font-medium text-gray-900">
          Cardholder name
        </label>
        <Input
          id="cardholderName"
          type="text"
          value={values.cardholderName}
          onChange={onChange('cardholderName')}
          aria-invalid={Boolean(errors.cardholderName)}
          placeholder="e.g. John Doe"
        />
        {errors.cardholderName && (
          <p className="text-sm text-red-600">{errors.cardholderName}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="cardNumber" className="text-sm font-medium text-gray-900">
          Card number
        </label>
        <Input
          id="cardNumber"
          type="text"
          inputMode="numeric"
          value={values.cardNumber}
          onChange={onChange('cardNumber')}
          aria-invalid={Boolean(errors.cardNumber)}
          placeholder="1234 5678 9012 3456"
        />
        {errors.cardNumber && <p className="text-sm text-red-600">{errors.cardNumber}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="expiryDate" className="text-sm font-medium text-gray-900">
            Expiry (MM/YY)
          </label>
          <Input
            id="expiryDate"
            type="text"
            value={values.expiryDate}
            onChange={onChange('expiryDate')}
            aria-invalid={Boolean(errors.expiryDate)}
            placeholder="MM/YY"
          />
          {errors.expiryDate && <p className="text-sm text-red-600">{errors.expiryDate}</p>}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cvc" className="text-sm font-medium text-gray-900">
            CVC
          </label>
          <Input
            id="cvc"
            type="text"
            inputMode="numeric"
            value={values.cvc}
            onChange={onChange('cvc')}
            aria-invalid={Boolean(errors.cvc)}
            placeholder="123"
          />
          {errors.cvc && <p className="text-sm text-red-600">{errors.cvc}</p>}
        </div>
      </div>
    </div>
  )
}

export default CardDetailsFields
