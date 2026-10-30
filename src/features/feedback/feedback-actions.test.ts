import * as Network from 'expo-network';

import { FeedbackSendError, isOffline, sendFeedback } from '@/features/feedback/feedback-actions';
import { supabase } from '@/lib/supabase';
import { mockNetwork, NetworkStateType } from '@/test-support/expo-network-mock';
import type { FeedbackInsert } from '@/types/feedback';

const mockInsert = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn(() => ({ insert: mockInsert })) } }));

const ROW: FeedbackInsert = {
  id: '11111111-1111-4111-8111-111111111111',
  category: 'bug',
  message: 'The video stops at 2:10.',
  contact_ok: true,
  contact_email: 'p@x.io',
  app_version: '1.0.0',
  platform: 'web',
  os_version: '',
  app_language: 'en',
};

const ONLINE = { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true };
const OFFLINE = { type: NetworkStateType.NONE, isConnected: false, isInternetReachable: false };

async function failureOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error instanceof FeedbackSendError ? error.failure : 'other';
  }
  return 'none';
}

describe('Feedback actions (6.4-I, L)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNetwork.state = ONLINE;
    mockInsert.mockResolvedValue({ error: null, status: 201 });
  });

  it('inserts one row into feedback, without asking for it back', async () => {
    await sendFeedback(ROW);
    expect(supabase.from).toHaveBeenCalledWith('feedback');
    expect(mockInsert).toHaveBeenCalledWith(ROW);
    // `insert(...)` is awaited directly: no `.select()` is chained (RLS would refuse the read).
    expect(mockInsert.mock.results[0]?.value).toBeInstanceOf(Promise);
  });

  it('offline: no request at all', async () => {
    mockNetwork.state = OFFLINE;
    expect(await failureOf(sendFeedback(ROW))).toBe('offline');
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('a duplicate id counts as sent (6.4 Q6)', async () => {
    mockInsert.mockResolvedValue({ error: { code: '23505', message: 'duplicate key value' } });
    expect(await failureOf(sendFeedback(ROW))).toBe('none');
  });

  it('the daily limit (PT429)', async () => {
    mockInsert.mockResolvedValue({ error: { code: 'PT429', message: 'feedback_rate_limited' } });
    expect(await failureOf(sendFeedback(ROW))).toBe('rateLimited');
  });

  it('any other error: failed', async () => {
    mockInsert.mockResolvedValue({ error: { code: '42501', message: 'row-level security' } });
    expect(await failureOf(sendFeedback(ROW))).toBe('failed');
  });

  it('a network error that turns out to be offline', async () => {
    mockInsert.mockImplementation(async () => {
      mockNetwork.state = OFFLINE;
      return { error: { message: 'TypeError: Failed to fetch' } };
    });
    expect(await failureOf(sendFeedback(ROW))).toBe('offline');
  });

  it('a thrown error is a failure, not a crash', async () => {
    mockInsert.mockRejectedValue(new Error('boom'));
    expect(await failureOf(sendFeedback(ROW))).toBe('failed');
  });

  it('a failed network check counts as online', async () => {
    jest.mocked(Network.getNetworkStateAsync).mockRejectedValueOnce(new Error('no'));
    expect(await isOffline()).toBe(false);
  });
});
