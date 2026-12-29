// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it, onTestFinished, vi,
} from 'vitest';

import {
  ANCHOR_OFFSET, installHashScroll, pauseScrollAnchoring, scrollToHash,
} from '../../src/utils/scroll';

/*
  jsdom lays nothing out and scrolls nowhere, so the page is played here: 5000px tall in jsdom's
  768px window, scrolled by window.scrollTo, with the heading 1000px down it.
*/
const page = { height: 5000, headingAt: 1000, scrolledTo: 0 };
const bottom = (): number => page.height - window.innerHeight;

const setUp = (href = '#section'): HTMLAnchorElement => {
  document.body.innerHTML = `<h2 id="section">Section</h2><a href="${href}">To the section</a>`;
  const heading = document.getElementById('section') as HTMLElement;
  vi.spyOn(heading, 'getBoundingClientRect').mockImplementation(() => ({ top: page.headingAt - page.scrolledTo }) as DOMRect);
  return document.querySelector('a') as HTMLAnchorElement;
};

// A reader who prefers less motion gets a jump; anyone else, a glide.
const preferLessMotion = (less: boolean): void => {
  vi.stubGlobal('matchMedia', () => ({ matches: less }));
};

beforeEach(() => {
  Object.assign(page, { headingAt: 1000, scrolledTo: 0 });
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockImplementation(() => page.height);
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => page.scrolledTo);
  vi.spyOn(window, 'scrollTo').mockImplementation(((x: number, y: number) => {
    page.scrolledTo = y;
  }) as typeof window.scrollTo);
  preferLessMotion(true);
});

// Clicks the link as a reader would, and says whether the page took the click over. (The click
// then goes no further: jsdom cannot follow a link to another page.)
const click = (link: HTMLElement, init: MouseEventInit = {}): boolean => {
  let takenOver = false;
  window.addEventListener('click', (event: Event) => {
    takenOver = event.defaultPrevented;
    event.preventDefault();
  }, { once: true });
  link.dispatchEvent(new MouseEvent('click', {
    bubbles: true, cancelable: true, button: 0, ...init,
  }));
  return takenOver;
};

describe('scrolling to a "#…" link', () => {
  let uninstall: () => void;
  beforeEach(() => {
    window.history.replaceState(null, '', '/blog/post/');
    uninstall = installHashScroll();
    return uninstall;
  });

  it('takes over a link to an element on the page: puts it under the header, the anchor in the address as a new history entry', () => {
    const entries = window.history.length;
    expect(click(setUp())).toBe(true);
    expect(page.scrolledTo).toBe(1000 - ANCHOR_OFFSET);
    expect(window.location.hash).toBe('#section');
    expect(window.history.length).toBe(entries + 1);
  });

  it('leaves the browser a click with a modifier key or another button, a bare "#", or an unknown anchor', () => {
    expect(click(setUp(), { metaKey: true })).toBe(false);
    expect(click(setUp(), { ctrlKey: true })).toBe(false);
    expect(click(setUp(), { shiftKey: true })).toBe(false);
    expect(click(setUp(), { altKey: true })).toBe(false);
    expect(click(setUp(), { button: 1 })).toBe(false);
    expect(click(setUp('#'))).toBe(false);
    expect(click(setUp('#nowhere'))).toBe(false);
    expect(click(setUp('/projects/'))).toBe(false);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('leaves alone a click something else on the page has taken over', () => {
    const link = setUp();
    link.addEventListener('click', (event: Event) => event.preventDefault());
    click(link);
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('');
  });

  it('stops taking clicks over once uninstalled', () => {
    uninstall();
    expect(click(setUp())).toBe(false);
  });
});

describe('scrollToHash', () => {
  beforeEach(() => {
    setUp();
  });

  it('scrolls to an element by its anchor, percent-encoded or not', () => {
    expect(scrollToHash('#section')).toBe(true);
    document.getElementById('section')?.setAttribute('id', 'café');
    expect(scrollToHash('#caf%C3%A9')).toBe(true);
    expect(window.scrollTo).toHaveBeenCalledTimes(2);
  });

  it('stops with the element just under the header, never above the top or past the bottom', () => {
    scrollToHash('#section');
    expect(page.scrolledTo).toBe(1000 - ANCHOR_OFFSET);
    page.headingAt = 30;
    scrollToHash('#section');
    expect(page.scrolledTo).toBe(0);
    page.headingAt = 4900;
    scrollToHash('#section');
    expect(page.scrolledTo).toBe(bottom());
  });

  it('glides there in a quarter of a second, then makes up for pictures that loaded on the way', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'performance', 'setTimeout'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    preferLessMotion(false);
    scrollToHash('#section');
    vi.advanceTimersByTime(100);
    expect(page.scrolledTo).toBeGreaterThan(0);
    expect(page.scrolledTo).toBeLessThan(1000 - ANCHOR_OFFSET);
    vi.advanceTimersByTime(200);
    expect(page.scrolledTo).toBe(1000 - ANCHOR_OFFSET);
    // A picture above the heading loads and pushes it 300px down.
    page.headingAt = 1300;
    vi.advanceTimersByTime(500);
    expect(page.scrolledTo).toBe(1300 - ANCHOR_OFFSET);
  });

  it('lets the reader take the scroll over once the glide is done', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'performance', 'setTimeout'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    preferLessMotion(false);
    scrollToHash('#section');
    vi.advanceTimersByTime(300);
    page.scrolledTo = 3000;
    page.headingAt = 1300;
    vi.advanceTimersByTime(500);
    expect(page.scrolledTo).toBe(3000);
  });

  it('does nothing for an empty or unknown anchor', () => {
    expect(scrollToHash('#')).toBe(false);
    expect(scrollToHash('#nowhere')).toBe(false);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});

describe('pauseScrollAnchoring', () => {
  const anchoring = (): string => document.documentElement.style.overflowAnchor;
  const nextFrame = (): Promise<number> => new Promise(requestAnimationFrame);

  it('turns the browser\'s scroll anchoring off until the page is drawn', async () => {
    pauseScrollAnchoring();
    expect(anchoring()).toBe('none');
    // The page is laid out at the end of this frame.
    await nextFrame();
    expect(anchoring()).toBe('none');
    await nextFrame();
    expect(anchoring()).toBe('');
  });

  it('turns it on at once when asked to, and leaves the next pause alone', async () => {
    const resume = pauseScrollAnchoring();
    await nextFrame();
    resume();
    expect(anchoring()).toBe('');
    pauseScrollAnchoring();
    await nextFrame();
    expect(anchoring(), 'a frame into the next pause').toBe('none');
    await nextFrame();
    expect(anchoring()).toBe('');
  });
});
