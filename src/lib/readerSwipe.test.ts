import { describe, expect, it } from 'vitest';

import { READER_SWIPE } from '@/constants/reader';
import { resolveSwipe } from '@/lib/readerSwipe';

const start = { x: 200, y: 300 };
const moved = (deltaX: number, deltaY = 0) => ({ x: start.x + deltaX, y: start.y + deltaY });

describe('resolveSwipe', () => {
  it('turns forward on a swipe to the left and back on a swipe to the right', () => {
    expect(resolveSwipe(start, moved(-120))).toBe('next');
    expect(resolveSwipe(start, moved(120))).toBe('previous');
  });

  it('ignores drags shorter than the threshold', () => {
    expect(resolveSwipe(start, moved(-(READER_SWIPE.minDistance - 1)))).toBeNull();
    expect(resolveSwipe(start, moved(-READER_SWIPE.minDistance))).toBe('next');
    expect(resolveSwipe(start, start)).toBeNull();
  });

  it('ignores vertical and diagonal drags so the page keeps scrolling', () => {
    expect(resolveSwipe(start, moved(0, -300))).toBeNull();
    expect(resolveSwipe(start, moved(-80, 200))).toBeNull();
    expect(resolveSwipe(start, moved(-100, 60))).toBeNull();
    expect(resolveSwipe(start, moved(-100, 50))).toBe('next');
  });
});
