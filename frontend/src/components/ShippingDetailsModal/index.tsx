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
import { PaymentMethod } from './constants'

export interface ShippingDetails {
  country: string
  city: string
  address: string
  postalCode: string
  paymentMethod: PaymentMethod | ''
}

interface ShippingDetailsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (details: ShippingDetails) => void
}

type FormErrors = Partial<Record<keyof ShippingDetails, string>>

const INITIAL_FORM: ShippingDetails = {
  country: '',
  city: '',
  address: '',
  postalCode: '',
  paymentMethod: '',
}

const ShippingDetailsModal: React.FC<ShippingDetailsModalProps> = ({
  open,
  onOpenChange,
  onSubmit,
}) => {
  const [form, setForm] = useState<ShippingDetails>(INITIAL_FORM)
  const [errors, setErrors] = useState<FormErrors>({})

  const resetAndClose = () => {
    setForm(INITIAL_FORM)
    setErrors({})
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

  const validate = (values: ShippingDetails): FormErrors => {
    const nextErrors: FormErrors = {}
    if (!values.country.trim()) nextErrors.country = 'Country is required'
    if (!values.city.trim()) nextErrors.city = 'City is required'
    if (!values.address.trim()) nextErrors.address = 'Address is required'
    if (!values.postalCode.trim()) nextErrors.postalCode = 'Postal code is required'
    if (!values.paymentMethod) nextErrors.paymentMethod = 'Payment method is required'
    return nextErrors
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors = validate(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }

    // Frontend only: no backend call here. Just report the collected
    // shipping details to the caller (which currently just logs them).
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

          <DialogFooter>
            <Button type="button" variant="outline" onClick={resetAndClose}>
              Cancel
            </Button>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
              Confirm
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default ShippingDetailsModal
