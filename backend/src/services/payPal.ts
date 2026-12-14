import { MockProvider } from './paymentService';

export class MockPayPal extends MockProvider {
  private sessions = new Set<string>();

  active(user: string) {
    return this.sessions.has(user);
  }

  authorize(user: string, approved: boolean) {
    if (!approved) return { error: 'INVALID_PAYMENT' };
    this.sessions.add(user);
    return this.issue(user, 'paypal:' + user);
  }
}
