import { describe, expect, it } from 'vitest';
import type { IGatsbyImageData } from 'gatsby-plugin-image';

import { Image } from '../../src/types/Image';
import { fullSizeImageURL, toImageList } from '../../src/utils/image';
import { processedImage as processed } from './processedImage';

describe('toImageList', () => {
  it('turns no picture, one, or several into a list', () => {
    const one: Image = { srcPath: 'a.png' };
    const two: Image = { srcPath: 'b.png' };
    expect(toImageList(undefined)).toEqual([]);
    expect(toImageList(null)).toEqual([]);
    expect(toImageList(one)).toEqual([one]);
    expect(toImageList([one, two])).toEqual([one, two]);
  });

  it('drops empty entries', () => {
    const one: Image = { srcPath: 'a.png' };
    expect(toImageList([one, null, undefined] as unknown as Image[])).toEqual([one]);
  });
});

describe('fullSizeImageURL', () => {
  it('gives the processed file\'s absolute address', () => {
    const image = processed('/static/abc/cover.png', '/static/abc/cover.png 1200w');
    expect(fullSizeImageURL(image, 'https://trekhleb.dev')).toBe('https://trekhleb.dev/static/abc/cover.png');
  });

  it('gives nothing for an image that is not there', () => {
    expect(fullSizeImageURL(undefined, 'https://trekhleb.dev')).toBe(undefined);
    expect(fullSizeImageURL({} as IGatsbyImageData, 'https://trekhleb.dev')).toBe(undefined);
  });
});
