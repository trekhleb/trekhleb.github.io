import { describe, expect, it } from 'vitest';

import { boldParts, plainText } from '../../src/utils/text';

describe('boldParts', () => {
  it('splits a text into its plain and **bold** parts', () => {
    expect(boldParts('Wrote **the guide** and the **test plan**.')).toEqual([
      { text: 'Wrote ', bold: false },
      { text: 'the guide', bold: true },
      { text: ' and the ', bold: false },
      { text: 'test plan', bold: true },
      { text: '.', bold: false },
    ]);
  });

  it('takes a text without markers as one plain part', () => {
    expect(boldParts('No bold here.')).toEqual([{ text: 'No bold here.', bold: false }]);
  });

  it('bolds a whole text, or its start or end, with no empty parts around', () => {
    expect(boldParts('**All of it**')).toEqual([{ text: 'All of it', bold: true }]);
    expect(boldParts('**6x** faster')).toEqual([{ text: '6x', bold: true }, { text: ' faster', bold: false }]);
  });

  it('leaves an unpaired marker as written, bolding nothing after it', () => {
    expect(boldParts('a **b** c **d')).toEqual([
      { text: 'a ', bold: false }, { text: 'b', bold: true }, { text: ' c **d', bold: false },
    ]);
  });
});

describe('plainText', () => {
  it('drops the markers, keeping the words', () => {
    expect(plainText('Focused on **AI/ML platforms** and **developer tools**.'))
      .toBe('Focused on AI/ML platforms and developer tools.');
  });
});
