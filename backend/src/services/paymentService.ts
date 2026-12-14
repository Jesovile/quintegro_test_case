import { randomUUID } from 'node:crypto';

export type Outcome = 'SUCCESS' | 'FAILED' | 'PENDING';

export class MockProvider {
  private tokens = new Map<string, { user: string; instrument: string; until: number }>();
  private results = new Map<string, Outcome>();

  protected issue(user: string, instrument: string) {
    const token = randomUUID();
    this.tokens.set(token, { user, instrument, until: Date.now() + 900000 });
    return { token };
  }

  validate(user: string, token: string) {
    const entry = this.tokens.get(token);
    return entry && entry.user === user && Date.now() < entry.until ? entry.instrument : null;
  }

  async pay(key: string, instrument: string, totalCents: number): Promise<Outcome> {
    const result = this.results.get(key);
    if (result) return result;
    const outcome = !instrument || totalCents < 0 || instrument === 'declined' ? 'FAILED' : 'SUCCESS';
    this.results.set(key, outcome);
    return outcome;
  }

  async getStatus(key: string): Promise<Outcome> {
    return this.results.get(key) ?? 'PENDING';
  }
}

export class MockPaymentService extends MockProvider {
  cards(user: string) {
    return user === 'user-1' ? [{ id: 'recent-1', last4: '4242' }] : [];
  }

  prepare(user: string, id: string) {
    if (this.cards(user).some(card => card.id === id) || ['new-test', 'declined'].includes(id)) {
      return this.issue(user, id);
    }
    return { error: 'INVALID_PAYMENT' };
  }
}
