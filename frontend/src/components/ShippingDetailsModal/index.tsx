import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogCloseButton,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import AddressFields, { AddressField } from './AddressFields'
import PaymentMethodSelector from './PaymentMethodSelector'
import CardDetailsFields, { CardDetailField, CardDetailsValues } from './CardDetailsFields'
import { PaymentMethod, isCardPaymentMethod } from './constants'
import { processCardPayment } from './cardPaymentService'

export interface ShippingDetails {
  country: string
  city: string
  address: string
  postalCode: string
  paymentMethod: PaymentMethod | ''
  cardDetails: CardDetailsValues
}

interface ShippingDetailsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (details: ShippingDetails) => void
}

type FormErrors = Partial<Record<Exclude<keyof ShippingDetails, 'cardDetails'>, string>>
type CardFormErrors = Partial<Record<CardDetailField, string>>

const INITIAL_CARD_DETAILS: CardDetailsValues = {
  cardholderName: '',
  cardNumber: '',
  expiryDate: '',
  cvc: '',
}

const INITIAL_FORM: ShippingDetails = {
  country: '',
  city: '',
  address: '',
  postalCode: '',
  paymentMethod: '',
  cardDetails: INITIAL_CARD_DETAILS,
}

const ShippingDetailsModal: React.FC<ShippingDetailsModalProps> = ({
  open,
  onOpenChange,
  onSubmit,
}) => {
  const [form, setForm] = useState<ShippingDetails>(INITIAL_FORM)
  const [errors, setErrors] = useState<FormErrors>({})
  const [cardErrors, setCardErrors] = useState<CardFormErrors>({})
  const [isCheckingCard, setIsCheckingCard] = useState(false)

  const resetAndClose = () => {
    setForm(INITIAL_FORM)
    setErrors({})
    setCardErrors({})
    setIsCheckingCard(false)
    onOpenChange(false)
  }

  const handleAddressFieldChange =
    (field: AddressField) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((prev) => ({ ...prev, [field]: event.target.value }))
      // Clear the field's error as soon as the user starts fixing it
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }

  const handleSelectPaymentMethod = (method: PaymentMethod) => {
    setForm((prev) => ({ ...prev, paymentMethod: method }))
    setErrors((prev) => ({ ...prev, paymentMethod: undefined }))
  }

  const handleCardFieldChange =
    (field: CardDetailField) => (event: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({
        ...prev,
        cardDetails: { ...prev.cardDetails, [field]: event.target.value },
      }))
      setCardErrors((prev) => ({ ...prev, [field]: undefined }))
    }

  const validate = (values: ShippingDetails): { errors: FormErrors; cardErrors: CardFormErrors } => {
    const nextErrors: FormErrors = {}
    if (!values.country.trim()) nextErrors.country = 'Country is required'
    if (!values.city.trim()) nextErrors.city = 'City is required'
    if (!values.address.trim()) nextErrors.address = 'Address is required'
    if (!values.postalCode.trim()) nextErrors.postalCode = 'Postal code is required'
    if (!values.paymentMethod) nextErrors.paymentMethod = 'Payment method is required'

    const nextCardErrors: CardFormErrors = {}
    if (isCardPaymentMethod(values.paymentMethod)) {
      if (!values.cardDetails.cardholderName.trim())
        nextCardErrors.cardholderName = 'Cardholder name is required'
      if (!values.cardDetails.cardNumber.trim())
        nextCardErrors.cardNumber = 'Card number is required'
      if (!values.cardDetails.expiryDate.trim())
        nextCardErrors.expiryDate = 'Expiry date is required'
      if (!values.cardDetails.cvc.trim()) nextCardErrors.cvc = 'CVC is required'
    }

    return { errors: nextErrors, cardErrors: nextCardErrors }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const { errors: nextErrors, cardErrors: nextCardErrors } = validate(form)
    setErrors(nextErrors)
    setCardErrors(nextCardErrors)
    if (Object.keys(nextErrors).length > 0 || Object.keys(nextCardErrors).length > 0) {
      return
    }

    if (isCardPaymentMethod(form.paymentMethod)) {
      setIsCheckingCard(true)
      // Simulated check delay + the (stubbed) card verification request run
      // together; replace processCardPayment's body with a real Stripe call
      // once that's wired up.
      await Promise.all([
        processCardPayment({ paymentMethod: form.paymentMethod, cardDetails: form.cardDetails }),
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ])
      setIsCheckingCard(false)
    }

    onSubmit(form)
    resetAndClose()
  }

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent>
        <DialogCloseButton onClick={resetAndClose} />
        <DialogHeader>
          <DialogTitle>Shipping details</DialogTitle>
          <DialogDescription>
            Please provide your shipping details to submit the order.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <AddressFields
            values={form}
            errors={errors}
            onChange={handleAddressFieldChange}
          />

          <PaymentMethodSelector
            selected={form.paymentMethod}
            onSelect={handleSelectPaymentMethod}
            error={errors.paymentMethod}
          />

          {isCardPaymentMethod(form.paymentMethod) && (
            <>
              <CardDetailsFields
                values={form.cardDetails}
                errors={cardErrors}
                onChange={handleCardFieldChange}
              />
              {isCheckingCard && (
                <p className="text-sm text-gray-600">Card info checking</p>
              )}
            </>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={resetAndClose}
              disabled={isCheckingCard}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              disabled={isCheckingCard}
            >
              Confirm
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default ShippingDetailsModal
