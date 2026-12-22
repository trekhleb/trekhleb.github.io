import React, {
  CSSProperties, useEffect, useId, useRef, useState,
} from 'react';

type TooltipProps = {
  content: React.ReactNode,
  children: React.ReactNode,
  // Accessible name of the trigger button (the children are usually just an icon).
  label?: string,
};

const POPOVER_MAX_WIDTH = 320;
const VIEWPORT_GUTTER = 16;
// How long a mouse may be off it before it closes: long enough to cross the hair's-breadth gap
// between the round button and the popover on the way to a link in it.
const CLOSE_DELAY_MS = 150;

// Whether the keyboard's focus (the one shown: :focus-visible) is in an element.
const hasKeyboardFocus = (element: HTMLElement | null): boolean => {
  try {
    return !!element?.querySelector(':focus-visible');
  } catch (error) {
    // A browser that does not know :focus-visible: any focus counts.
    return !!element?.contains(document.activeElement);
  }
};

/*
  Rich tooltip that also works without a mouse: opens on hover (a mouse's), on tap/click and on
  keyboard focus, stays open while the keyboard moves through its links, and closes with Escape
  (the keyboard back on its button) or a click outside. The popover is shifted so it never leaves
  the viewport and is not rendered while closed (so it can never cause horizontal overflow on
  phones). Open, it is drawn above the other tooltips' buttons, which come later on the page.
*/
const Tooltip = (props: TooltipProps): React.ReactElement => {
  const { children, content, label = 'More details' } = props;

  const [isVisible, setIsVisible] = useState(false);
  const [style, setStyle] = useState<CSSProperties>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number>();
  const id = useId();

  const place = (): void => {
    const el = containerRef.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const viewport = window.innerWidth;
    const width = Math.min(POPOVER_MAX_WIDTH, viewport - 2 * VIEWPORT_GUTTER);
    let left = rect.left + rect.width / 2 - width / 2;
    left = Math.max(VIEWPORT_GUTTER, Math.min(left, viewport - VIEWPORT_GUTTER - width));
    setStyle({ width, left: left - rect.left });
  };

  const show = (): void => {
    place();
    setIsVisible(true);
  };

  const hide = (): void => setIsVisible(false);

  const toggle = (): void => {
    if (isVisible) {
      hide();
    } else {
      show();
    }
  };

  useEffect(() => {
    if (!isVisible) {
      return undefined;
    }
    const onPointerDown = (event: MouseEvent | TouchEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        hide();
      }
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        // From one of its links, the keyboard goes back to the button.
        const focused = document.activeElement;
        if (focused !== buttonRef.current && containerRef.current?.contains(focused)) {
          buttonRef.current?.focus();
        }
        hide();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return (): void => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isVisible]);

  useEffect(() => (): void => window.clearTimeout(closeTimer.current), []);

  // A mouse's hover opens it, not a finger's: a tap is a hover and a click at once on a phone, and
  // the click would close at once what the hover opened. A mouse that leaves has a moment to come
  // back (onto the popover's links) before it closes, unless the keyboard is in it.
  const onPointerEnter = (event: React.PointerEvent): void => {
    if (event.pointerType === 'mouse') {
      window.clearTimeout(closeTimer.current);
      show();
    }
  };
  const onPointerLeave = (event: React.PointerEvent): void => {
    if (event.pointerType === 'mouse') {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = window.setTimeout(() => {
        if (!hasKeyboardFocus(containerRef.current)) {
          hide();
        }
      }, CLOSE_DELAY_MS);
    }
  };

  // Focus from the keyboard opens it; focus from a tap or a click is left to that click.
  const onFocus = (event: React.FocusEvent<HTMLButtonElement>): void => {
    let fromKeyboard = true;
    try {
      fromKeyboard = event.currentTarget.matches(':focus-visible');
    } catch (error) {
      // A browser that does not know :focus-visible: any focus opens it.
    }
    if (fromKeyboard) {
      show();
    }
  };

  // Open while the keyboard is on the button or on one of its links; closed once it leaves them.
  // A press of the mouse on it moves the focus out first (to the row, or nowhere: Safari does not
  // focus a link it clicks), so while the pointer is on it, it stays open.
  const onBlur = (event: React.FocusEvent<HTMLDivElement>): void => {
    const container = event.currentTarget;
    if (!container.contains(event.relatedTarget as Node | null) && !container.matches(':hover')) {
      hide();
    }
  };

  return (
    <div
      ref={containerRef}
      // Open, above the other tooltips' buttons (z-10, later on the page), below the header (z-40).
      className={`shared-tooltip-container relative inline-flex ${isVisible ? 'z-30' : 'z-10'}`}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onBlur={onBlur}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={isVisible}
        aria-controls={id}
        onClick={toggle}
        onFocus={onFocus}
        className="-m-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-fg"
      >
        {children}
      </button>
      <div
        id={id}
        role="tooltip"
        style={style}
        className={`absolute top-full z-20 pt-2 ${isVisible ? 'block animate-fade-in' : 'hidden'}`}
      >
        <div className="shared-tooltip-content rounded-xl bg-fg px-4 py-3 text-left text-sm font-normal leading-relaxed text-bg shadow-card">
          {content}
        </div>
      </div>
    </div>
  );
};

export default Tooltip;
