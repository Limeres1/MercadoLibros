export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export interface ShareLinkData {
  title: string;
  text?: string;
  url: string;
}

export const shareLink = async (data: ShareLinkData): Promise<ShareOutcome> => {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (error) {
      if ((error as { name?: string })?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(data.url);
    return 'copied';
  } catch {
    return 'failed';
  }
};
