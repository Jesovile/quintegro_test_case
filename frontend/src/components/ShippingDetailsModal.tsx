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
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { COUNTRIES } from '@/lib/countries'

export interface ShippingDetails {
  country: string
  city: string
  address: string
  postalCode: string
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

  const handleChange =
    (field: keyof ShippingDetails) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((prev) => ({ ...prev, [field]: event.target.value }))
      // Clear the field's error as soon as the user starts fixing it
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }

  const validate = (values: ShippingDetails): FormErrors => {
    const nextErrors: FormErrors = {}
    if (!values.country.trim()) nextErrors.country = 'Country is required'
    if (!values.city.trim()) nextErrors.city = 'City is required'
    if (!values.address.trim()) nextErrors.address = 'Address is required'
    if (!values.postalCode.trim()) nextErrors.postalCode = 'Postal code is required'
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
          <div className="space-y-1.5">
            <label htmlFor="country" className="text-sm font-medium text-gray-900">
              Country
            </label>
            <Select
              id="country"
              value={form.country}
              onChange={handleChange('country')}
              aria-invalid={Boolean(errors.country)}
            >
              <option value="">Select a country...</option>
              {COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </Select>
            {errors.country && (
              <p className="text-sm text-red-600">{errors.country}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="city" className="text-sm font-medium text-gray-900">
              City
            </label>
            <Input
              id="city"
              type="text"
              value={form.city}
              onChange={handleChange('city')}
              aria-invalid={Boolean(errors.city)}
              placeholder="e.g. Berlin"
            />
            {errors.city && <p className="text-sm text-red-600">{errors.city}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="address" className="text-sm font-medium text-gray-900">
              Address
            </label>
            <Input
              id="address"
              type="text"
              value={form.address}
              onChange={handleChange('address')}
              aria-invalid={Boolean(errors.address)}
              placeholder="Street and house number"
            />
            {errors.address && (
              <p className="text-sm text-red-600">{errors.address}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="postalCode" className="text-sm font-medium text-gray-900">
              Postal / ZIP code
            </label>
            <Input
              id="postalCode"
              type="text"
              value={form.postalCode}
              onChange={handleChange('postalCode')}
              aria-invalid={Boolean(errors.postalCode)}
              placeholder="e.g. 10115"
            />
            {errors.postalCode && (
              <p className="text-sm text-red-600">{errors.postalCode}</p>
            )}
          </div>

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
