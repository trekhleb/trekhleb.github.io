import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { IGatsbyImageData } from 'gatsby-plugin-image';
import { FiChevronLeft } from '@react-icons/all-files/fi/FiChevronLeft';
import { FiChevronRight } from '@react-icons/all-files/fi/FiChevronRight';

import { Image } from '../../types/Image';
import { Link } from '../../types/Link';
import { useSnapCarousel } from '../../hooks/useSnapCarousel';
import CardMedia, { cardMediaLinkClasses } from './CardMedia';
import CarouselDots from './CarouselDots';
import FluidImage from './FluidImage';
import HyperLink from './HyperLink';
import { frostedButtonClasses } from './frosted';

type CardMediaCarouselProps = {
  images: Image[],
  fluidImages: (IGatsbyImageData | null | undefined)[],
  // Where the picture at `index` leads when clicked. Slides without one simply are not clickable.
  slideLink?: (index: number) => Link | undefined,
  // A click on a picture (never the release of a drag). Prevent its default to keep the page.
  onSlideClick?: (index: number, event: React.MouseEvent<HTMLAnchorElement>) => void,
  // Called whenever a different slide comes to rest, so the card can follow the one on screen.
  onActiveIndexChange?: (index: number) => void,
  // Jumps to this slide whenever it changes: the viewer opened from the card has moved on, and the
  // card should be showing the same picture by the time the viewer closes.
  syncIndex?: number,
  // Changes whenever the list the card is in is re-ordered (see the effect below).
  listOrder?: string,
  // Names the set for screen readers — normally the title of the thing being illustrated.
  label?: string,
};

/*
  Several pictures where a card usually shows one: swipe with a finger or a trackpad, drag with a
  mouse, or use the chevrons and dots (the mechanics live in useSnapCarousel, shared with the
  picture viewer). Both controls sit *on* the picture, on the frosted sheet that keeps them
  legible, so giving an achievement more pictures shifts nothing below it and its title stays level
  with the single-picture cards beside it.
*/
const CardMediaCarousel = (props: CardMediaCarouselProps): React.ReactElement | null => {
  const {
    images,
    fluidImages,
    slideLink,
    onSlideClick,
    onActiveIndexChange,
    syncIndex,
    listOrder,
    label = 'Pictures',
  } = props;

  const count = fluidImages.length;

  const {
    trackRef,
    activeIndex,
    isDragging,
    scrollToIndex,
    trackProps,
    consumeDragClick,
  } = useSnapCarousel({ count });

  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // At either end of the row its chevron is disabled, which would drop keyboard focus on the
  // page: the other chevron takes it over first.
  const goTo = (index: number, from: 'prev' | 'next'): void => {
    scrollToIndex(index);
    const leaving = from === 'prev' ? prevRef.current : nextRef.current;
    const atEnd = from === 'prev' ? index <= 0 : index >= count - 1;
    if (atEnd && leaving && document.activeElement === leaving) {
      (from === 'prev' ? nextRef.current : prevRef.current)?.focus();
    }
  };

  useEffect(() => {
    if (onActiveIndexChange) {
      onActiveIndexChange(activeIndex);
    }
  }, [activeIndex, onActiveIndexChange]);

  useEffect(() => {
    if (typeof syncIndex === 'number') {
      scrollToIndex(syncIndex, true);
    }
  }, [syncIndex, scrollToIndex]);

  // Re-ordering the list moves the card, and a moved row of pictures is back at its first one with
  // no scroll event to say so. Before the move is painted, the row returns to the picture on show.
  useLayoutEffect(() => {
    scrollToIndex(activeIndex, true);
    // Only when the list is re-ordered, not when the picture on show changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listOrder]);

  if (!count) {
    return null;
  }

  const slides = fluidImages.map((
    fluidImage: IGatsbyImageData | null | undefined,
    index: number,
  ) => {
    const image: Image | undefined = images[index];
    const link = slideLink ? slideLink(index) : undefined;

    const handleClick = (event: React.MouseEvent<HTMLAnchorElement>): void => {
      if (consumeDragClick()) {
        event.preventDefault();
        return;
      }
      if (onSlideClick) {
        onSlideClick(index, event);
      }
    };

    const picture = (
      <FluidImage image={image} fluidImage={fluidImage} className="h-full w-full" />
    );

    return (
      <div
        // eslint-disable-next-line react/no-array-index-key
        key={`slide-${index}-${image?.srcPath || ''}`}
        className="h-full w-full shrink-0 snap-center snap-always"
        role="group"
        aria-roledescription="slide"
        aria-label={`${index + 1} of ${count}`}
      >
        {link?.url ? (
          <HyperLink
            link={link}
            formatted={false}
            className={cardMediaLinkClasses}
            onClick={handleClick}
          >
            {picture}
          </HyperLink>
        ) : picture}
      </div>
    );
  });

  // Always on screen, not only while the pointer is over the card, so it reads as a gallery at a
  // glance; the one that would do nothing at either end of the row fades out. Pointer devices
  // only — on a touch screen a swipe is the natural move and two floating buttons would just sit
  // on top of the picture.
  const chevrons = count > 1 ? (
    <div className="pointer-events-none absolute inset-y-0 left-0 right-0 hidden items-center justify-between px-2 [@media(hover:hover)]:flex">
      <button
        ref={prevRef}
        type="button"
        onClick={(): void => goTo(activeIndex - 1, 'prev')}
        disabled={activeIndex === 0}
        aria-label="Previous picture"
        className={`h-8 w-8 ${frostedButtonClasses}`}
      >
        <FiChevronLeft size={18} aria-hidden="true" />
      </button>
      <button
        ref={nextRef}
        type="button"
        onClick={(): void => goTo(activeIndex + 1, 'next')}
        disabled={activeIndex === count - 1}
        aria-label="Next picture"
        className={`h-8 w-8 ${frostedButtonClasses}`}
      >
        <FiChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  ) : null;

  const dots = count > 1 ? (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center pb-2.5">
      <CarouselDots
        count={count}
        activeIndex={activeIndex}
        onSelect={(index: number): void => scrollToIndex(index)}
        keys={images.map((image: Image) => image?.srcPath)}
      />
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {`Picture ${activeIndex + 1} of ${count}`}
      </span>
    </div>
  ) : null;

  return (
    <CardMedia>
      <div
        className="relative h-full w-full"
        role="group"
        aria-roledescription="carousel"
        aria-label={label}
      >
        <div
          ref={trackRef}
          {...trackProps}
          className={`flex h-full w-full overflow-x-auto overflow-y-hidden overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${isDragging ? 'snap-none scroll-auto select-none [&_a]:cursor-grabbing' : 'snap-x snap-mandatory scroll-smooth [&_a]:cursor-grab'}`}
        >
          {slides}
        </div>
        {chevrons}
        {dots}
      </div>
    </CardMedia>
  );
};

export default CardMediaCarousel;
