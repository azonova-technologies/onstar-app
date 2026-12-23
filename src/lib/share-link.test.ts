import { Share } from 'react-native';

import { appLinkUrl, shareLink, shareLinkOnWeb } from '@/lib/share-link';

jest.mock('expo-linking', () => ({ createURL: (path: string) => `onstar://${path.replace(/^\//, '')}` }));

const content = { title: 'OnStar TV', message: 'Watch short dramas on OnStar TV: onstar://home', url: 'onstar://home' };

describe('share-link (6.1-E)', () => {
  it('builds an app link to a path on iOS / Android', () => {
    expect(appLinkUrl('/home')).toBe('onstar://home');
  });

  it('opens the native share sheet with the message and link', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction });
    await expect(shareLink(content)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith(content);
  });

  it('reports a dismissed sheet and a failure', async () => {
    jest.spyOn(Share, 'share').mockResolvedValueOnce({ action: Share.dismissedAction });
    await expect(shareLink(content)).resolves.toBe('cancelled');
    jest.spyOn(Share, 'share').mockRejectedValueOnce(new Error('nope'));
    await expect(shareLink(content)).resolves.toBe('failed');
  });

  it('on web, sends the message as text and copies the link when there is no share sheet', async () => {
    const share = jest.fn().mockResolvedValue(undefined);
    await expect(shareLinkOnWeb(content, { share })).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'OnStar TV', text: content.message, url: content.url });

    const writeText = jest.fn().mockResolvedValue(undefined);
    await expect(shareLinkOnWeb(content, { clipboard: { writeText } })).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(content.url);
    await expect(shareLinkOnWeb(content, {}, () => false)).resolves.toBe('failed');
  });
});
