import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { sampleNotifications } from '@/data/mock-notifications';
import { useNotificationsStore } from '@/features/notifications/notifications-store';
import type { StoredNotification } from '@/types/notifications';

const NOW = new Date('2026-10-28T10:00:00.000Z');
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const row = (id: string, overrides: Partial<StoredNotification> = {}): StoredNotification => ({
  id,
  type: 'newEpisodes',
  seriesId: 'monsoon-hearts',
  fromEpisode: 21,
  toEpisode: 25,
  createdAt: NOW.toISOString(),
  readAt: null,
  ...overrides,
});

describe('notifications store (5.3-F)', () => {
  beforeEach(async () => {
    useNotificationsStore.setState({ items: sampleNotifications(NOW), retiredIds: [] });
    await tick();
  });

  it('first run starts with the three sample rows, one unread', () => {
    const { items } = useNotificationsStore.getState();
    expect(Object.keys(items)).toEqual(['new-eps:bengaluru-roommates:12', 'series-complete:ghar-wapsi', 'vip-renewal:sample']);
    expect(Object.values(items).filter((item) => item.readAt === null)).toHaveLength(1);
  });

  it('markRead / markAllRead; doing it again doesn’t change state', () => {
    const { markRead, markAllRead } = useNotificationsStore.getState();
    markRead('new-eps:bengaluru-roommates:12', NOW);
    const afterOne = useNotificationsStore.getState().items;
    expect(afterOne['new-eps:bengaluru-roommates:12'].readAt).toBe(NOW.toISOString());
    markRead('new-eps:bengaluru-roommates:12', NOW);
    markAllRead(NOW);
    expect(useNotificationsStore.getState().items).toBe(afterOne);
  });

  it('addFound adds a new id and ignores known ones', () => {
    const before = useNotificationsStore.getState();
    before.addFound([row('new-eps:bengaluru-roommates:12')], NOW);
    expect(useNotificationsStore.getState()).toBe(before);
    before.addFound([row('new-eps:monsoon-hearts:25')], NOW);
    expect(Object.keys(useNotificationsStore.getState().items)).toContain('new-eps:monsoon-hearts:25');
  });

  it('is stored under its own key, onstar.notifications', async () => {
    useNotificationsStore.getState().markAllRead(NOW);
    await tick();
    const stored = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.notifications)) ?? '{}');
    expect(STORAGE_KEYS.notifications).toBe('onstar.notifications');
    expect(Object.keys(stored.state)).toEqual(['items', 'retiredIds']);
    expect(Object.values(stored.state.items as Record<string, StoredNotification>).every((item) => item.readAt)).toBe(true);
  });

  it('stored rows replace the sample; data without retiredIds loads too (no migration)', async () => {
    const mine = row('new-eps:monsoon-hearts:25');
    await AsyncStorage.setItem(STORAGE_KEYS.notifications, JSON.stringify({ state: { items: { [mine.id]: mine } }, version: 0 }));
    await useNotificationsStore.persist.rehydrate();
    expect(useNotificationsStore.getState().items).toEqual({ [mine.id]: mine });
    expect(useNotificationsStore.getState().retiredIds).toEqual([]);
  });

  it('nothing stored → the sample stays', async () => {
    await AsyncStorage.removeItem(STORAGE_KEYS.notifications);
    await useNotificationsStore.persist.rehydrate();
    expect(Object.keys(useNotificationsStore.getState().items)).toHaveLength(3);
  });

  it('other stores keep their own keys', () => {
    expect(new Set(Object.values(STORAGE_KEYS)).size).toBe(Object.values(STORAGE_KEYS).length);
  });
});
