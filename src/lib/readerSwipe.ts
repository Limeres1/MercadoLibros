import { READER_SWIPE } from '@/constants/reader';

export interface SwipePoint {
  x: number;
  y: number;
}

export type SwipeDirection = 'next' | 'previous';

export const resolveSwipe = (start: SwipePoint, end: SwipePoint): SwipeDirection | null => {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  if (Math.abs(deltaX) < READER_SWIPE.minDistance) return null;
  if (Math.abs(deltaX) < Math.abs(deltaY) * READER_SWIPE.horizontalRatio) return null;
  return deltaX < 0 ? 'next' : 'previous';
};
