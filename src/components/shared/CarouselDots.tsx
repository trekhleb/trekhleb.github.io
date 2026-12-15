import React from 'react';

import { frostedClasses } from './frosted';

type CarouselDotsProps = {
  count: number,
  activeIndex: number,
  onSelect: (index: number) => void,
  // Stable identities for the dots, such as the pictures' paths (the position stands in if absent).
  keys?: (string | null | undefined)[],
  // 24px-wide targets (the size accessibility guidelines ask for) where there is room for them.
  wide?: boolean,
};

// The pager on a frosted lozenge: one dot per picture, the current one solid. Used by the
// achievement cards and by the viewer they open, so both read the same.
const CarouselDots = (props: CarouselDotsProps): React.ReactElement | null => {
  const {
    count,
    activeIndex,
    onSelect,
    keys = [],
    wide = false,
  } = props;

  if (count < 2) {
    return null;
  }

  return (
    <div className={`pointer-events-auto flex items-center rounded-full px-1 shadow-[0_1px_4px_rgb(0_0_0/0.10)] ${frostedClasses}`}>
      {Array.from({ length: count }, (_value: unknown, index: number) => {
        const isActive = index === activeIndex;
        return (
          <button
            // eslint-disable-next-line react/no-array-index-key
            key={`dot-${index}-${keys[index] || ''}`}
            type="button"
            onClick={(): void => onSelect(index)}
            aria-label={`Show picture ${index + 1} of ${count}`}
            aria-current={isActive || undefined}
            // The invisible `before` box reaches past the lozenge so a fingertip has something
            // to land on, while the lozenge itself stays as small and quiet as it looks.
            className={`group/dot relative flex h-5 items-center justify-center before:absolute before:-inset-y-2 before:inset-x-0 before:content-[''] ${wide ? 'w-6' : 'w-4'}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full transition-colors duration-200 ease-out ${isActive ? 'bg-fg [@media(forced-colors:active)]:bg-[CanvasText]' : 'bg-fg/25 group-hover/dot:bg-fg/50 [@media(forced-colors:active)]:bg-[GrayText]'}`}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
};

export default CarouselDots;
