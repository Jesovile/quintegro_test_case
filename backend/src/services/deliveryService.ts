export type Delivery = 'FREE' | 'EXPRESS';

export interface Address {
  firstName: string; lastName: string; line1: string; line2?: string | null;
  city: string; state: string; zip: string; country: string;
}

export const states = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const routes = [
  { city: 'San Francisco', state: 'CA', zip: '94105', price: 1000 },
  { city: 'Boston', state: 'MA', zip: '02108', price: 750 }
];

export type FieldError = { field: string; message: string };
type Rates = { options: { method: Delivery; priceCents: number }[]; fields?: never }
  | { options?: never; fields: FieldError[] };

export function normalizeAddress(a: Address): Address {
  return {
    firstName: a.firstName.trim(), lastName: a.lastName.trim(),
    line1: a.line1.trim(), line2: a.line2?.trim() || null,
    city: a.city.trim(), state: a.state.trim().toUpperCase(),
    zip: a.zip.trim(), country: a.country.trim().toUpperCase()
  };
}

export class MockDeliveryService {
  async quote(address: Address): Promise<Rates> {
    const a = normalizeAddress(address);
    const fields: FieldError[] = [];
    const invalid = (key: string, message: string) => fields.push({ field: 'address.' + key, message });
    for (const key of ['firstName', 'lastName', 'line1', 'city'] as const) {
      if (!a[key]) invalid(key, 'Required');
    }
    if (!states.includes(a.state)) invalid('state', 'Choose a state');
    if (a.country !== 'US') invalid('country', 'US addresses only');
    if (!/^\d{5}(-\d{4})?$/.test(a.zip)) invalid('zip', 'Invalid ZIP Code');
    if (fields.length) return { fields };
    const zip = a.zip.slice(0, 5);
    const city = a.city.toLowerCase();
    const route = routes.find(r => r.zip === zip);
    const byCity = routes.find(r => r.city.toLowerCase() === city);
    if (route && route.state !== a.state) invalid('state', 'State does not match ZIP Code');
    if (route && route.city.toLowerCase() !== city) invalid('city', 'City does not match ZIP Code');
    if (byCity && byCity.zip !== zip) invalid('zip', 'ZIP Code does not match city');
    if (a.line1.toLowerCase() === 'unavailable') invalid('line1', 'Address not served');
    if (fields.length) return { fields };
    return { options: [
      { method: 'FREE', priceCents: 0 },
      { method: 'EXPRESS', priceCents: route?.price ?? 1000 }
    ] };
  }
}
