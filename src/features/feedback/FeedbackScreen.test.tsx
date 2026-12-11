import type { Session } from '@supabase/supabase-js';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, BackHandler, StyleSheet } from 'react-native';

import { FEEDBACK_COPY, FEEDBACK_LAYOUT } from '@/constants/feedback';
import { ROUTES, signInFromFeedbackHref } from '@/constants/routes';
import { SETTINGS_COLORS } from '@/constants/settings';
import { profileDetailsQueryKey } from '@/features/edit-profile/profile-details-actions';
import { returnToProfile } from '@/features/profile/use-profile';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLayoutMetrics } from '@/hooks/use-layout-metrics';
import { createQueryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth';
import { mockNetwork, NetworkStateType } from '@/test-support/expo-network-mock';
import type { LayoutMetrics } from '@/types/home';
import FeedbackRoute from '../../app/feedback';

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};
const mockStackOptions = jest.fn();

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => mockRouter,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(() => effect(), [effect]),
    Stack: { Screen: (props: { options: unknown }) => (mockStackOptions(props.options), null) },
  };
});
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

/** In-memory Supabase: the profile read and the feedback insert. */
const mockDb = {
  details: { display_name: null, contact_email: null, avatar_url: null } as Record<string, string | null>,
  failSelect: false,
  holdSelect: false,
  inserts: [] as Record<string, unknown>[],
  /** Errors for the next inserts, in order; none = success. */
  insertErrors: [] as ({ code?: string; message?: string } | null)[],
  holdInsert: false,
  release: () => {},
};
jest.mock('@/lib/supabase', () => {
  const query = () => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      single: async () => {
        if (mockDb.holdSelect) await new Promise<void>((resolve) => (mockDb.release = resolve));
        if (mockDb.failSelect) return { data: null, error: new Error('select failed') };
        return { data: { ...mockDb.details }, error: null };
      },
      insert: async (row: Record<string, unknown>) => {
        mockDb.inserts.push(row);
        if (mockDb.holdInsert) await new Promise<void>((resolve) => (mockDb.release = resolve));
        return { error: mockDb.insertErrors.shift() ?? null };
      },
    };
    return chain;
  };
  return { supabase: { from: () => query(), auth: {} } };
});
jest.mock('@/features/profile/use-profile', () => ({ returnToProfile: jest.fn() }));
// Desktop wraps the page in Profile's panel; here a stand-in with its × (the panel has its own tests).
jest.mock('@/components/ProfileSubpagePanel', () => {
  const { Pressable, View } = jest.requireActual('react-native');
  return {
    ProfileSubpagePanel: ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => (
      <View testID="subpage-panel">
        <Pressable role="button" aria-label="Close panel" onPress={onClose} />
        {children}
      </View>
    ),
  };
});
jest.mock('@/hooks/use-layout-metrics', () => ({ useLayoutMetrics: jest.fn() }));
jest.mock('@/hooks/use-color-scheme', () => ({ useColorScheme: jest.fn(() => 'dark') }));

const layout = jest.mocked(useLayoutMetrics);
const PHONE: LayoutMetrics = { isWide: false, contentWidth: 375 };
const DESKTOP: LayoutMetrics = { isWide: true, contentWidth: 1440 };
const USER_ID = 'u1';
const google = {
  user: { id: USER_ID, is_anonymous: false, email: 'Priya.Sharma@gmail.com', user_metadata: { full_name: 'Priya Sharma' } },
} as unknown as Session;
const guest = { user: { id: 'g1', is_anonymous: true } } as unknown as Session;
const GOOD = 'The video stops at 2:10 every time.';

let client = createQueryClient();

async function renderFeedback({ waitForEmail = true } = {}) {
  await render(
    <QueryClientProvider client={client}>
      <FeedbackRoute />
    </QueryClientProvider>,
  );
  if (waitForEmail) await screen.findByTestId('feedback-contact');
}

const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
const message = () => screen.getByLabelText(FEEDBACK_COPY.message);
const sendButton = () => screen.getByRole('button', { name: FEEDBACK_COPY.send });
const topic = (label: string) => screen.getByRole('radio', { name: label });
const checked = (node: { props: Record<string, unknown> }) =>
  Boolean((node.props.accessibilityState as { checked?: boolean } | undefined)?.checked ?? node.props['aria-checked']);
const ariaDisabled = (node: { props: Record<string, unknown> }) =>
  Boolean((node.props.accessibilityState as { disabled?: boolean } | undefined)?.disabled ?? node.props['aria-disabled']);
const press = (node: Parameters<typeof fireEvent.press>[0]) => act(async () => fireEvent.press(node));
const type = (text: string) => act(async () => fireEvent.changeText(message(), text));
const blur = () => act(async () => fireEvent(message(), 'blur'));
const flush = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));

async function fillIn(label = 'Playback', text = GOOD) {
  await press(topic(label));
  await type(text);
}

describe('Feedback (6.4)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDb.details = { display_name: null, contact_email: null, avatar_url: null };
    mockDb.failSelect = false;
    mockDb.holdSelect = false;
    mockDb.inserts = [];
    mockDb.insertErrors = [];
    mockDb.holdInsert = false;
    mockNetwork.state = { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true };
    mockRouter.canGoBack.mockReturnValue(true);
    client = createQueryClient();
    // Mutations too: their default 5-minute clean-up timer would keep Jest running (as 6.3).
    client.setDefaultOptions({ queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } });
    layout.mockReturnValue(PHONE);
    jest.mocked(useColorScheme).mockReturnValue('dark');
    useAuthStore.setState({ session: google, status: 'ready' });
  });

  afterEach(async () => {
    await flush();
    client.clear();
  });

  describe('layout (wireframe 6.4 with the brief’s form)', () => {
    it('‹ Back, "Feedback" level 1; Topic, Message, the checkbox, the helper; Give Feedback pinned at the bottom', async () => {
      await renderFeedback();
      expect(screen.getByRole('heading', { name: FEEDBACK_COPY.title }).props['aria-level']).toBe(1);
      expect(screen.getByRole('button', { name: FEEDBACK_COPY.back })).toBeTruthy();
      const group = screen.getByTestId('feedback-topics');
      expect([group.props.role, group.props['aria-label']]).toEqual(['radiogroup', 'Topic']);
      expect(within(group).getAllByRole('radio')).toHaveLength(5);
      for (const label of ['Bug', 'Playback', 'Content', 'Suggestion', 'Other']) expect(checked(topic(label))).toBe(false);
      expect(message().props.multiline).toBe(true);
      expect(message().props.placeholder).toBe('Tell us what happened or what you’d like to see.');
      expect(screen.getByTestId('feedback-message-counter')).toHaveTextContent('0 / 1000');
      expect(screen.getByText(FEEDBACK_COPY.helper)).toBeTruthy();
      expect(within(screen.getByTestId('feedback-bottom-bar')).getByRole('button', { name: FEEDBACK_COPY.send })).toBeTruthy();
      expect(screen.getAllByRole('button', { name: FEEDBACK_COPY.send })).toHaveLength(1);
    });

    it('sizes: chips and the checkbox row 44 px, the message box about six lines', async () => {
      await renderFeedback();
      expect(flat(topic('Bug')).minHeight).toBe(44);
      expect(flat(screen.getByTestId('feedback-contact')).minHeight).toBe(44);
      expect(flat(message()).minHeight).toBe(FEEDBACK_LAYOUT.messageMinHeight);
      expect(FEEDBACK_LAYOUT.messageMinHeight).toBeGreaterThanOrEqual(6 * FEEDBACK_LAYOUT.inputLineHeight);
    });

    it('Give Feedback is dimmed (0.4) and reads disabled until a topic and a valid message (6.4-P)', async () => {
      await renderFeedback();
      expect(ariaDisabled(sendButton())).toBe(true);
      expect(flat(sendButton()).opacity).toBe(0.4);
      await fillIn();
      expect(ariaDisabled(sendButton())).toBe(false);
      expect(flat(sendButton()).opacity).toBe(1);
    });

    it('desktop: in Profile\'s panel with ‹ Profile, 32 px title, 720 px column, button at the end', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderFeedback();
      expect(screen.getByRole('button', { name: 'Back to Profile' })).toBeTruthy();
      expect(flat(screen.getByRole('heading', { name: FEEDBACK_COPY.title })).fontSize).toBe(32);
      expect(flat(screen.getByTestId('feedback-column')).maxWidth).toBe(720);
      expect(screen.queryByTestId('feedback-bottom-bar')).toBeNull();
      expect(within(screen.getByTestId('feedback-form')).getByRole('button', { name: FEEDBACK_COPY.send })).toBeTruthy();
      await press(screen.getByRole('button', { name: 'Close panel' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
    });

    it('dark: error red #FF6369', async () => {
      jest.mocked(useColorScheme).mockReturnValue('dark');
      await renderFeedback();
      await press(sendButton());
      expect(flat(screen.getByText(FEEDBACK_COPY.topicRequired)).color).toBe(SETTINGS_COLORS.danger);
      expect(flat(message()).borderColor).toBe(SETTINGS_COLORS.danger);
    });
  });

  describe('topic and message (6.4-C, E)', () => {
    it('one topic at a time', async () => {
      await renderFeedback();
      await press(topic('Bug'));
      expect(checked(topic('Bug'))).toBe(true);
      await press(topic('Content'));
      expect(checked(topic('Bug'))).toBe(false);
      expect(checked(topic('Content'))).toBe(true);
    });

    it('the counter counts the trimmed text; over 1000 it turns red', async () => {
      await renderFeedback();
      await type('   hello   ');
      expect(screen.getByTestId('feedback-message-counter')).toHaveTextContent('5 / 1000');
      await type('x'.repeat(1001));
      expect(screen.getByTestId('feedback-message-counter')).toHaveTextContent('1001 / 1000');
      expect(flat(screen.getByTestId('feedback-message-counter')).color).toBe(SETTINGS_COLORS.danger);
    });

    it('errors on blur, as the field’s hint (phones)', async () => {
      await renderFeedback();
      await type('too short');
      expect(screen.queryByText(FEEDBACK_COPY.messageTooShort)).toBeNull();
      await blur();
      expect(screen.getByText(FEEDBACK_COPY.messageTooShort)).toBeTruthy();
      expect(message().props.accessibilityHint).toBe(`${FEEDBACK_COPY.messageTooShort} 9 of 1000 characters ${FEEDBACK_COPY.helper}`);
      await type('x'.repeat(1001));
      expect(screen.getByText(FEEDBACK_COPY.messageTooLong)).toBeTruthy();
      await type(GOOD);
      expect(screen.queryByText(FEEDBACK_COPY.messageTooLong)).toBeNull();
    });

    it('pressing Give Feedback early shows every problem and sends nothing', async () => {
      await renderFeedback();
      await press(sendButton());
      expect(screen.getByText(FEEDBACK_COPY.topicRequired)).toBeTruthy();
      expect(screen.getByText(FEEDBACK_COPY.messageTooShort)).toBeTruthy();
      expect(mockDb.inserts).toEqual([]);
      await press(topic('Bug'));
      expect(screen.queryByText(FEEDBACK_COPY.topicRequired)).toBeNull();
    });
  });

  describe('contact checkbox (6.4-F, Q4)', () => {
    it('on by default, showing the Google email when no receipts email is saved', async () => {
      await renderFeedback();
      const box = screen.getByRole('checkbox', { name: 'You can email me about this, priya.sharma@gmail.com' });
      expect(checked(box)).toBe(true);
      expect(screen.getByTestId('feedback-contact-email', { includeHiddenElements: true })).toHaveTextContent('priya.sharma@gmail.com');
    });

    it('the receipts email when one is saved', async () => {
      mockDb.details = { display_name: null, contact_email: 'bills@example.com', avatar_url: null };
      await renderFeedback();
      expect(screen.getByTestId('feedback-contact-email', { includeHiddenElements: true })).toHaveTextContent('bills@example.com');
    });

    it('waits for the profile read; a failed read uses the Google email', async () => {
      mockDb.holdSelect = true;
      mockDb.failSelect = true;
      await renderFeedback({ waitForEmail: false });
      expect(screen.queryByTestId('feedback-contact')).toBeNull();
      await act(async () => mockDb.release());
      expect(await screen.findByTestId('feedback-contact-email', { includeHiddenElements: true })).toHaveTextContent('priya.sharma@gmail.com');
    });

    it('cached details draw it at once', async () => {
      client.setQueryData(profileDetailsQueryKey(USER_ID), { displayName: null, contactEmail: 'cached@x.io', avatarUrl: null });
      mockDb.holdSelect = true;
      await renderFeedback({ waitForEmail: false });
      expect(screen.getByTestId('feedback-contact-email', { includeHiddenElements: true })).toHaveTextContent('cached@x.io');
      await act(async () => mockDb.release());
    });

    it('no usable email: no checkbox', async () => {
      useAuthStore.setState({ session: { user: { ...google.user, email: undefined } } as unknown as Session, status: 'ready' });
      await renderFeedback({ waitForEmail: false });
      await flush();
      expect(screen.queryByTestId('feedback-contact')).toBeNull();
    });
  });

  describe('sending (6.4-G, I, K, L)', () => {
    it('one insert with the trimmed message, email snapshot and device; back to Profile with thanks', async () => {
      await renderFeedback();
      await fillIn('Playback', `  ${GOOD}  `);
      await press(sendButton());
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
      expect(mockDb.inserts).toHaveLength(1);
      expect(mockDb.inserts[0]).toEqual({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        category: 'playback',
        message: GOOD,
        contact_ok: true,
        contact_email: 'priya.sharma@gmail.com',
        app_version: expect.any(String),
        platform: 'ios',
        os_version: expect.any(String),
        app_language: 'en',
      });
      expect(String(mockDb.inserts[0]?.app_version)).not.toBe('');
      expect(jest.mocked(returnToProfile)).toHaveBeenCalledWith('feedback', 'Thanks for your feedback');
    });

    it('unticked: contact_ok false and no email', async () => {
      await renderFeedback();
      await press(screen.getByRole('checkbox'));
      expect(checked(screen.getByRole('checkbox'))).toBe(false);
      await fillIn();
      await press(sendButton());
      await waitFor(() => expect(mockDb.inserts).toHaveLength(1));
      expect(mockDb.inserts[0]).toMatchObject({ contact_ok: false, contact_email: '' });
    });

    it('nothing behind: Profile replaces this screen', async () => {
      mockRouter.canGoBack.mockReturnValue(false);
      await renderFeedback();
      await fillIn();
      await press(sendButton());
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile));
    });

    it('while sending: spinner, busy, fields locked, no second send, Back ignored', async () => {
      mockDb.holdInsert = true;
      await renderFeedback();
      await fillIn();
      await press(sendButton());
      expect(screen.getByTestId('feedback-sending')).toBeTruthy();
      expect(sendButton().props['aria-busy'] ?? sendButton().props.accessibilityState?.busy).toBe(true);
      expect(screen.getByTestId('feedback-form').props['aria-busy']).toBe(true);
      expect(message().props.editable).toBe(false);
      expect(ariaDisabled(topic('Bug'))).toBe(true);
      expect(ariaDisabled(screen.getByRole('checkbox'))).toBe(true);
      await press(sendButton());
      await press(screen.getByRole('button', { name: FEEDBACK_COPY.back }));
      expect(screen.queryByTestId('feedback-discard-modal')).toBeNull();
      expect(mockDb.inserts).toHaveLength(1);
      await act(async () => mockDb.release());
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
    });

    it('failure: stays, keeps everything, says so above the form; the next edit hides it', async () => {
      mockDb.insertErrors = [{ code: '500', message: 'server' }];
      await renderFeedback();
      await fillIn();
      await press(sendButton());
      expect(await screen.findByText(FEEDBACK_COPY.sendFailed)).toBeTruthy();
      expect(message().props.value).toBe(GOOD);
      expect(checked(topic('Playback'))).toBe(true);
      expect(ariaDisabled(sendButton())).toBe(false);
      expect(mockRouter.back).not.toHaveBeenCalled();
      await type(`${GOOD}!`);
      expect(screen.queryByText(FEEDBACK_COPY.sendFailed)).toBeNull();
    });

    it('a retry of the same message reuses its id; an edit makes a new one (6.4 Q6)', async () => {
      mockDb.insertErrors = [{ code: '500' }, { code: '500' }];
      await renderFeedback();
      await fillIn();
      await press(sendButton());
      await screen.findByText(FEEDBACK_COPY.sendFailed);
      await press(sendButton());
      await waitFor(() => expect(mockDb.inserts).toHaveLength(2));
      expect(mockDb.inserts[1]?.id).toBe(mockDb.inserts[0]?.id);
      await type(`${GOOD}!`);
      await press(sendButton());
      await waitFor(() => expect(mockDb.inserts).toHaveLength(3));
      expect(mockDb.inserts[2]?.id).not.toBe(mockDb.inserts[0]?.id);
    });

    it('a duplicate id (the earlier try arrived) counts as sent', async () => {
      mockDb.insertErrors = [{ code: '23505', message: 'duplicate key value violates unique constraint "feedback_pkey"' }];
      await renderFeedback();
      await fillIn();
      await press(sendButton());
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    });

    it('offline: its own message, no request', async () => {
      mockNetwork.state = { type: NetworkStateType.NONE, isConnected: false, isInternetReachable: false };
      await renderFeedback();
      await fillIn();
      await press(sendButton());
      expect(await screen.findByText(FEEDBACK_COPY.offline)).toBeTruthy();
      expect(mockDb.inserts).toEqual([]);
    });

    it('offline as TanStack Query sees it: the message at once, and nothing is sent later when back online', async () => {
      // Loaded online (the profile read is a query, which TanStack would pause too), then offline.
      await renderFeedback();
      await fillIn();
      mockNetwork.state = { type: NetworkStateType.NONE, isConnected: false, isInternetReachable: false };
      await act(async () => onlineManager.setOnline(false));
      try {
        await press(sendButton());
        expect(await screen.findByText(FEEDBACK_COPY.offline)).toBeTruthy();
        expect(screen.queryByTestId('feedback-sending')).toBeNull();
      } finally {
        mockNetwork.state = { type: NetworkStateType.WIFI, isConnected: true, isInternetReachable: true };
        await act(async () => onlineManager.setOnline(true));
      }
      await flush();
      expect(mockDb.inserts).toEqual([]);
      expect(returnToProfile).not.toHaveBeenCalled();
    });

    it('the daily limit (6.4-J)', async () => {
      mockDb.insertErrors = [{ code: 'PT429', message: 'feedback_rate_limited' }];
      await renderFeedback();
      await fillIn();
      await press(sendButton());
      expect(await screen.findByText('You’ve sent a lot of feedback today. Try again tomorrow.')).toBeTruthy();
    });

    it('the error sits in a live region above the form', async () => {
      mockDb.insertErrors = [{ code: '500' }];
      await renderFeedback();
      await fillIn();
      await press(sendButton());
      const error = await screen.findByTestId('feedback-send-error');
      expect(error.parent?.parent?.props['aria-live'] ?? error.parent?.props['aria-live']).toBe('polite');
    });
  });

  describe('leaving (6.4-M)', () => {
    it('nothing entered: leaves at once, focus on Profile’s Feedback row', async () => {
      await renderFeedback();
      await press(screen.getByRole('button', { name: FEEDBACK_COPY.back }));
      expect(mockRouter.back).toHaveBeenCalled();
      expect(jest.mocked(returnToProfile)).toHaveBeenCalledWith('feedback');
    });

    it('spaces only, or just unticking, leave at once too', async () => {
      await renderFeedback();
      await type('    ');
      await press(screen.getByRole('checkbox'));
      expect(mockStackOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
      await press(screen.getByRole('button', { name: FEEDBACK_COPY.back }));
      expect(mockRouter.back).toHaveBeenCalled();
    });

    it('nothing behind: Back goes to Profile', async () => {
      mockRouter.canGoBack.mockReturnValue(false);
      await renderFeedback();
      await press(screen.getByRole('button', { name: FEEDBACK_COPY.back }));
      expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile);
    });

    it('a topic picked: "Discard feedback?" — Keep editing stays, Discard leaves', async () => {
      await renderFeedback();
      await press(topic('Bug'));
      expect(mockStackOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });
      await press(screen.getByRole('button', { name: FEEDBACK_COPY.back }));
      expect(screen.getByRole('heading', { name: 'Discard feedback?' })).toBeTruthy();
      expect(screen.getByText('Your feedback won’t be sent.')).toBeTruthy();
      await press(screen.getByRole('button', { name: 'Keep editing' }));
      expect(screen.queryByRole('heading', { name: 'Discard feedback?' })).toBeNull();
      expect(checked(topic('Bug'))).toBe(true);

      await press(screen.getByRole('button', { name: FEEDBACK_COPY.back }));
      await press(screen.getByRole('button', { name: 'Discard' }));
      expect(mockRouter.back).toHaveBeenCalled();
      expect(jest.mocked(returnToProfile)).toHaveBeenCalledWith('feedback');
      expect(mockDb.inserts).toEqual([]);
    });

    it('Android Back asks the same question', async () => {
      const listeners: (() => boolean)[] = [];
      const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
        listeners.push(handler as () => boolean);
        return { remove: jest.fn() };
      });
      await renderFeedback();
      await type('Something to say');
      let handled = false;
      await act(async () => {
        handled = listeners[listeners.length - 1]?.() ?? false;
      });
      expect(handled).toBe(true);
      expect(screen.getByRole('heading', { name: 'Discard feedback?' })).toBeTruthy();
      spy.mockRestore();
    });

    it('closing the panel asks too, and Discard then goes Home', async () => {
      layout.mockReturnValue(DESKTOP);
      await renderFeedback();
      await type('Something to say');
      await press(screen.getByRole('button', { name: 'Close panel' }));
      await press(screen.getByRole('button', { name: 'Discard' }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(ROUTES.home);
      expect(mockRouter.back).not.toHaveBeenCalled();
    });

    it('after sending, leaving doesn’t ask', async () => {
      await renderFeedback();
      await fillIn();
      await press(sendButton());
      await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole('heading', { name: 'Discard feedback?' })).toBeNull();
    });
  });

  describe('guests and no session (6.4-H)', () => {
    it('guest: a Sign in card, no form, no Give Feedback; nothing read', async () => {
      useAuthStore.setState({ session: guest, status: 'ready' });
      await renderFeedback({ waitForEmail: false });
      expect(screen.getByTestId('feedback-guest-card')).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'Sign in to send feedback' })).toBeTruthy();
      expect(screen.getByText('Guests can’t send feedback. Sign in with Apple, Google or phone to send it.')).toBeTruthy();
      expect(screen.queryByTestId('feedback-form')).toBeNull();
      expect(screen.queryByRole('button', { name: FEEDBACK_COPY.send })).toBeNull();
      await press(screen.getByRole('button', { name: 'Sign in' }));
      expect(mockRouter.push).toHaveBeenCalledWith(signInFromFeedbackHref);
    });

    it('no session: the same card; Back focuses Profile’s Feedback row', async () => {
      useAuthStore.setState({ session: null, status: 'ready' });
      await renderFeedback({ waitForEmail: false });
      expect(screen.getByTestId('feedback-guest-card')).toBeTruthy();
      await press(screen.getByRole('button', { name: FEEDBACK_COPY.back }));
      expect(jest.mocked(returnToProfile)).toHaveBeenCalledWith('feedback');
    });

    it('session restoring: a spinner, no form', async () => {
      useAuthStore.setState({ session: null, status: 'restoring' });
      await renderFeedback({ waitForEmail: false });
      expect(screen.getByTestId('feedback-restoring')).toBeTruthy();
      expect(screen.queryByTestId('feedback-form')).toBeNull();
    });
  });

  describe('focus', () => {
    it('the heading on open; Sign in after coming back from it', async () => {
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      useAuthStore.setState({ session: guest, status: 'ready' });
      await renderFeedback({ waitForEmail: false });
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      const headingNode = focus.mock.calls[0][0];
      await press(screen.getByRole('button', { name: 'Sign in' }));
      await screen.unmount();

      focus.mockClear();
      await renderFeedback({ waitForEmail: false });
      await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
      // Compared by identity only: printing a host node runs out of memory.
      const returned = focus.mock.calls[0][0];
      expect(returned !== headingNode && returned !== null).toBe(true);
      focus.mockRestore();
    });

    it('pressing Give Feedback early moves to the first problem', async () => {
      await renderFeedback();
      await flush();
      const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
      await press(sendButton());
      // The last focus move is the first chip (an earlier one can be the heading's, on open).
      const testIdOf = (node: unknown) => (node as { props?: { testID?: string } } | null)?.props?.testID;
      expect(testIdOf(focus.mock.calls.at(-1)?.[0])).toBe('feedback-topic-bug');
      await press(topic('Bug'));
      focus.mockClear();
      await press(sendButton());
      expect(testIdOf(focus.mock.calls.at(-1)?.[0])).toBe('feedback-message');
      focus.mockRestore();
    });
  });
});
