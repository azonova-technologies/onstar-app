import { renderHook } from '@testing-library/react-native';

import {
  isEditableTarget,
  isOpenSearchKey,
  searchKeyAction,
  useOpenSearchShortcut,
  useSearchScreenKeys,
} from '@/features/search/use-search-shortcuts';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const BODY = { tagName: 'BODY' };
const INPUT = { tagName: 'INPUT' };

type Modifiers = { altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean };

/** A keydown as the browser would send it, without needing a DOM. */
function keydown(key: string, target: unknown = BODY, modifiers: Modifiers = {}) {
  const event = new Event('keydown', { cancelable: true });
  Object.assign(event, { key, altKey: false, ctrlKey: false, metaKey: false, ...modifiers });
  Object.defineProperty(event, 'target', { value: target });
  return event;
}

const plain = (key: string, target: unknown = BODY, modifiers: Modifiers = {}) => ({
  key,
  target,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  ...modifiers,
});

describe('search key rules', () => {
  it('treats inputs, text areas and editable content as fields, not buttons', () => {
    expect(isEditableTarget(INPUT)).toBe(true);
    expect(isEditableTarget({ tagName: 'textarea' })).toBe(true);
    expect(isEditableTarget({ isContentEditable: true })).toBe(true);
    expect(isEditableTarget({ tagName: 'BUTTON' })).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });

  it('opens Search on "/" unless typing or a modifier is held', () => {
    expect(isOpenSearchKey(plain('/'))).toBe(true);
    expect(isOpenSearchKey(plain('/', { tagName: 'BUTTON' }))).toBe(true);
    expect(isOpenSearchKey(plain('/', INPUT))).toBe(false);
    expect(isOpenSearchKey(plain('/', BODY, { ctrlKey: true }))).toBe(false);
    expect(isOpenSearchKey(plain('a'))).toBe(false);
  });

  it('maps Esc to clear while there is a query, then to cancel — even from the field', () => {
    expect(searchKeyAction(plain('Escape', INPUT), true)).toBe('clear');
    expect(searchKeyAction(plain('Escape', INPUT), false)).toBe('cancel');
    expect(searchKeyAction(plain('/'), true)).toBe('focus');
    expect(searchKeyAction(plain('ArrowDown'), true)).toBeNull();
  });
});

describe('useSearchScreenKeys', () => {
  it('reports actions and stops the browser default', async () => {
    const target = new EventTarget();
    const onAction = jest.fn();
    await renderHook(() => useSearchScreenKeys(true, true, onAction, target));

    const slash = keydown('/');
    target.dispatchEvent(slash);
    target.dispatchEvent(keydown('Escape', INPUT));

    expect(onAction.mock.calls.map(([action]) => action)).toEqual(['focus', 'clear']);
    expect(slash.defaultPrevented).toBe(true);
  });

  it('ignores other keys and does nothing while disabled', async () => {
    const target = new EventTarget();
    const onAction = jest.fn();
    await renderHook(() => useSearchScreenKeys(false, false, onAction, target));
    target.dispatchEvent(keydown('Escape'));
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe('useOpenSearchShortcut', () => {
  beforeEach(() => mockPush.mockClear());

  it('opens Search on "/" from another page', async () => {
    const target = new EventTarget();
    await renderHook(() => useOpenSearchShortcut(target, () => '/home'));

    const slash = keydown('/');
    target.dispatchEvent(slash);

    expect(mockPush).toHaveBeenCalledWith('/search');
    expect(slash.defaultPrevented).toBe(true);
  });

  it('leaves "/" alone in a field and on the Search page itself', async () => {
    const target = new EventTarget();
    let path = '/home';
    await renderHook(() => useOpenSearchShortcut(target, () => path));

    target.dispatchEvent(keydown('/', INPUT));
    path = '/search';
    target.dispatchEvent(keydown('/'));

    expect(mockPush).not.toHaveBeenCalled();
  });
});
