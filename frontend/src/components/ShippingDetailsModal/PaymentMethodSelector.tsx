import React from 'react'
import { cn } from '@/lib/utils'
import { PAYMENT_METHODS, PaymentMethod } from './constants'

interface PaymentMethodSelectorProps {
  selected: PaymentMethod | ''
  onSelect: (method: PaymentMethod) => void
  error?: string
}

const PaymentMethodSelector: React.FC<PaymentMethodSelectorProps> = ({
  selected,
  onSelect,
  error,
}) => {
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-gray-900">Payment method</span>
      <div className="grid grid-cols-3 gap-2">
        {PAYMENT_METHODS.map(({ id, label, icon: Icon }) => {
          const isSelected = selected === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-pressed={isSelected}
              className={cn(
                'flex flex-col items-center justify-center gap-1.5 rounded-lg border px-3 py-3 text-sm font-medium transition-colors',
                isSelected
                  ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600'
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          )
        })}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

export default PaymentMethodSelector
