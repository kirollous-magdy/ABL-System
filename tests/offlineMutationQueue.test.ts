import { describe, expect, it } from 'vitest';
import { isNetworkFailure, isQueueExcluded } from '../src/services/offlineMutationQueue';

describe('offline mutation queue classification', () => {
  it('classifies fetch transport failures but not HTTP/API errors', () => {
    expect(isNetworkFailure(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetworkFailure(new Error('API request failed with status 500.'))).toBe(false);
    expect(isNetworkFailure({ status: 503 })).toBe(false);
  });

  it('excludes authentication, password, and account-creation requests', () => {
    expect(isQueueExcluded('/auth/login', JSON.stringify({ email: 'a@b.test', password: 'secret' }))).toBe(true);
    expect(isQueueExcluded('/auth/profile/password', JSON.stringify({ newPassword: 'secret' }))).toBe(true);
    expect(isQueueExcluded('/clients', JSON.stringify({ name: 'Client', password: 'secret' }))).toBe(true);
    expect(isQueueExcluded('/members', JSON.stringify({ name: 'Member', password: 'secret' }))).toBe(true);
  });

  it('excludes nested credential fields and unsupported request bodies', () => {
    expect(isQueueExcluded('/calendarentries', JSON.stringify({ metadata: { credential: 'secret' } }))).toBe(true);
    expect(isQueueExcluded('/calendarentries', 'password=secret')).toBe(true);
    expect(isQueueExcluded('/calendarentries', new URLSearchParams({ title: 'Meeting' }))).toBe(true);
    expect(isQueueExcluded('/calendarentries', JSON.stringify({ title: 'Meeting' }))).toBe(false);
  });
});
