import { describe, expect, it } from 'vitest';

import { getShareImage } from '../../src/utils/shareImage';
import { processedImage as processed } from './processedImage';

describe('getShareImage', () => {
  it('reads the real width from the srcSet and works out the height', () => {
    const image = processed('/static/x/cover.jpg', '/static/x/small.jpg 600w,\n/static/x/cover.jpg 1200w');
    expect(getShareImage(image)).toEqual({ src: '/static/x/cover.jpg', width: 1200, height: 600 });
  });

  it('declares no size it does not know', () => {
    expect(getShareImage(processed('/static/x/cover.jpg', ''))).toEqual({ src: '/static/x/cover.jpg' });
    const noHeight = { ...processed('/static/x/cover.jpg', '/static/x/cover.jpg 1200w'), height: 0 };
    expect(getShareImage(noHeight)).toEqual({ src: '/static/x/cover.jpg' });
  });

  it('gives nothing without an image', () => {
    expect(getShareImage(undefined)).toBe(undefined);
    expect(getShareImage(null)).toBe(undefined);
    expect(getShareImage(processed('', ''))).toBe(undefined);
  });
});
