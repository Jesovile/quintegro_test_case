import React from 'react'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { COUNTRIES } from '@/lib/countries'

export type AddressField = 'country' | 'city' | 'address' | 'postalCode'

export interface AddressValues {
  country: string
  city: string
  address: string
  postalCode: string
}

interface AddressFieldsProps {
  values: AddressValues
  errors: Partial<Record<AddressField, string>>
  onChange: (
    field: AddressField
  ) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void
}

const AddressFields: React.FC<AddressFieldsProps> = ({ values, errors, onChange }) => {
  return (
    <>
      <div className="space-y-1.5">
        <label htmlFor="country" className="text-sm font-medium text-gray-900">
          Country
        </label>
        <Select
          id="country"
          value={values.country}
          onChange={onChange('country')}
          aria-invalid={Boolean(errors.country)}
        >
          <option value="">Select a country...</option>
          {COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </Select>
        {errors.country && <p className="text-sm text-red-600">{errors.country}</p>}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="city" className="text-sm font-medium text-gray-900">
          City
        </label>
        <Input
          id="city"
          type="text"
          value={values.city}
          onChange={onChange('city')}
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
          value={values.address}
          onChange={onChange('address')}
          aria-invalid={Boolean(errors.address)}
          placeholder="Street and house number"
        />
        {errors.address && <p className="text-sm text-red-600">{errors.address}</p>}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="postalCode" className="text-sm font-medium text-gray-900">
          Postal / ZIP code
        </label>
        <Input
          id="postalCode"
          type="text"
          value={values.postalCode}
          onChange={onChange('postalCode')}
          aria-invalid={Boolean(errors.postalCode)}
          placeholder="e.g. 10115"
        />
        {errors.postalCode && <p className="text-sm text-red-600">{errors.postalCode}</p>}
      </div>
    </>
  )
}

export default AddressFields
