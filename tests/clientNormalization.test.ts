import { describe, expect, it } from 'vitest';
import { normalizeClient, serializeClient } from '../src/services/api';

describe('client assigned briefs contract', () => {
  it('normalizes the server JSON field to assignedBriefs', () => {
    expect(normalizeClient({
      id: 'c1', name: 'Client', companyId: 'company', assignedBriefIdsJson: '["b1", 2]',
    })).toMatchObject({ assignedBriefs: ['b1', '2'] });
  });

  it('normalizes array input and ignores malformed JSON', () => {
    expect(normalizeClient({ id: 'c1', name: 'Client', companyId: 'company', assignedBriefs: ['b1'] })).toMatchObject({ assignedBriefs: ['b1'] });
    expect(normalizeClient({ id: 'c1', name: 'Client', companyId: 'company', assignedBriefIdsJson: 'invalid' })).toMatchObject({ assignedBriefs: [] });
  });

  it('serializes the frontend field without sending assignedBriefs', () => {
    expect(serializeClient({ id: 'c1', name: 'Client', companyId: 'company', assignedBriefs: ['b1'], password: 'secret' })).toMatchObject({
      id: 'c1', name: 'Client', companyId: 'company', assignedBriefIdsJson: '["b1"]', password: 'secret',
    });
    expect(serializeClient({ id: 'c1', name: 'Client', companyId: 'company', assignedBriefs: ['b1'] }))
      .not.toHaveProperty('assignedBriefs');
  });
});
