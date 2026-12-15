import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { IGatsbyImageData } from 'gatsby-plugin-image';
import { FiChevronLeft } from '@react-icons/all-files/fi/FiChevronLeft';
import { FiChevronRight } from '@react-icons/all-files/fi/FiChevronRight';
import { FiDownload } from '@react-icons/all-files/fi/FiDownload';
import { FiX } from '@react-icons/all-files/fi/FiX';

import { Image } from '../../types/Image';
import { AXIS_LOCK_PX, useSnapCarousel } from '../../hooks/useSnapCarousel';
import CarouselDots from './CarouselDots';
import { frostedButtonClasses } from './frosted';

type ImageLightboxProps = {
  images: Image[],
  fluidImages: (IGatsbyImageData | null | undefined)[],
  // The picture to open on.
  startIndex: number,
  // What the pictures show (an achievement's title): names the dialog and captions it.
  title?: string,
  // The full-size file behind the picture at `index`, for the "open in a new tab" button.
  fullSizeURL: (index: number) => string | undefined,
  // The picture on the page that the viewer grows out of and settles back into. Without one, or
  // when it is off screen, the viewer simply fades in and out.
  originRef?: React.RefObject<HTMLElement>,
  // Each time a different picture comes to rest, so the page can show the same one behind.
  onIndexChange?: (index: number) => void,
  // The viewer has finished closing, animation included: unmount it.
  onClose: () => void,
};

type DismissGesture = {
  pointerId: number,
  startX: number,
  startY: number,
  // Decided by the first few pixels (the same distance and rule as the row's own drag): up or down
  // is drag-to-close; sideways belongs to the row.
  axis: 'y' | null,
  // Travelled past the tap distance without committing (a finger leaning sideways, which the
  // browser may still take as a swipe): no longer a tap.
  moved: boolean,
  // The picture under the pointer, the one a drag-to-close moves.
  index: number,
  offset: number,
  lastY: number,
  lastTime: number,
  // px per ms, smoothed; a quick flick closes even when the distance is short.
  velocity: number,
};

type Flight = {
  transform: string,
  clipPath: string,
  // The shadow surrounds the whole picture; while the picture is cropped it shrinks to the band.
  shadow: string,
};

// iOS's curve for things that grow out of where you touched: a quick start, a long soft landing.
const EASE_SHEET = 'cubic-bezier(0.32, 0.72, 0, 1)';
// For springing back after an unfinished drag: a touch of overshoot-free bounce.
const EASE_SETTLE = 'cubic-bezier(0.25, 1, 0.5, 1)';
const OPEN_MS = 420;
const CLOSE_MS = 340;
const SETTLE_MS = 320;
// The viewer's pictures have the corners of `rounded-xl`.
const FIGURE_RADIUS_PX = 12;
const RESTING_CLIP = `inset(0% 0% 0% 0% round ${FIGURE_RADIUS_PX}px)`;
// What it takes for a drag to close the viewer.
const DISMISS_DISTANCE_PX = 110;
const DISMISS_VELOCITY = 0.45;

const prefersReducedMotion = (): boolean => (
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
);

// A place worth flying to: an origin scrolled out of view (or not laid out) is not.
const isOnScreen = (rect: DOMRect): boolean => (
  rect.width > 0 && rect.height > 0
  && rect.bottom > 0 && rect.right > 0
  && rect.top < window.innerHeight && rect.left < window.innerWidth
);

// The origin's corners (top, bottom): its own, or those of the framed picture it wraps.
const cornersOf = (origin: HTMLElement): [number, number] => {
  const { firstElementChild } = origin;
  const framed = firstElementChild instanceof HTMLElement ? firstElementChild : origin;
  const style = window.getComputedStyle(framed);
  return [
    parseFloat(style.borderTopLeftRadius) || 0,
    parseFloat(style.borderBottomLeftRadius) || 0,
  ];
};

// How much of the origin's top is tucked under the page's sticky header (which the viewer covers):
// the flight starts from, and lands on, only the part the page actually shows.
const hiddenUnderHeader = (rect: DOMRect): number => {
  const header = document.querySelector('header');
  if (!header) {
    return 0;
  }
  const { position } = window.getComputedStyle(header);
  if (position !== 'sticky' && position !== 'fixed') {
    return 0;
  }
  return Math.max(0, Math.min(rect.height, header.getBoundingClientRect().bottom - rect.top));
};

// Whether the card already shows the picture at `index` fully loaded (a GatsbyImage fades its
// picture in): only then can the viewer's copy land on it without a dim flash underneath.
const canLandOn = (origin: HTMLElement, index: number): boolean => {
  const pictures = origin.querySelectorAll<HTMLImageElement>('img[data-main-image]');
  if (!pictures.length) {
    return true;
  }
  const picture = pictures[index];
  return !!picture
    && picture.complete
    && parseFloat(window.getComputedStyle(picture).opacity) > 0.99;
};

/*
  Where the viewer's picture has to be, and how much of it may show, to sit exactly on the card's
  picture. The card crops its picture to fill a 2:1 frame (object-fit: cover, centred), so the full
  picture is scaled to that frame's width (or height) and the overhang is clipped away; the clip's
  corners are drawn before the scale, so the scale is divided back out of them. A top tucked under
  the sticky header (`hiddenTop`, px) is clipped too, with a straight edge where the header cuts it.
*/
const flightBetween = (
  figure: DOMRect,
  origin: DOMRect,
  corners: [number, number],
  hiddenTop = 0,
): Flight => {
  const figureRatio = figure.width / figure.height;
  const originRatio = origin.width / origin.height;
  let scale = origin.width / figure.width;
  let insetX = 0;
  let insetY = ((1 - origin.height / (figure.height * scale)) / 2) * 100;
  if (figureRatio > originRatio) {
    scale = origin.height / figure.height;
    insetX = ((1 - origin.width / (figure.width * scale)) / 2) * 100;
    insetY = 0;
  }
  const dx = (origin.left + origin.width / 2) - (figure.left + figure.width / 2);
  const dy = (origin.top + origin.height / 2) - (figure.top + figure.height / 2);
  const [top, bottom] = corners.map((corner: number) => corner / scale);
  const tucked = (hiddenTop / (figure.height * scale)) * 100;
  const clipTop = insetY + tucked;
  const topCorner = tucked > 0 ? 0 : top;
  return {
    transform: `translate(${dx}px, ${dy}px) scale(${scale})`,
    clipPath: `inset(${clipTop}% ${insetX}% ${insetY}% ${insetX}% round ${topCorner}px ${topCorner}px ${bottom}px ${bottom}px)`,
    // Centred on the visible band, which a tucked-away top moves down.
    shadow: `translateY(${tucked / 2}%) scale(${1 - insetX / 50}, ${1 - (2 * insetY + tucked) / 100})`,
  };
};

// Drops the inline transform and opacity a drag wrote, leaving the stylesheet's values.
const clearInlineMotion = (...elements: (HTMLElement | null | undefined)[]): void => {
  elements.forEach((element: HTMLElement | null | undefined) => {
    if (element) {
      element.style.removeProperty('transform');
      element.style.removeProperty('opacity');
    }
  });
};

const cancelAnimations = (...elements: (Element | null | undefined)[]): void => {
  elements.forEach((element: Element | null | undefined) => {
    if (element) {
      element.getAnimations().forEach((animation: Animation) => animation.cancel());
    }
  });
};

/*
  Pictures at full size, over the page. It grows out of the picture you clicked and settles back
  into it, like a photo on a phone: the card crops its pictures to 2:1, so the viewer's picture
  starts out scaled and clipped to that crop and opens up to the whole frame. Swipe, drag with a
  mouse, use the chevrons, the dots or the arrow keys to move between pictures (the row is the same
  native scroll-snapping row as the card's); drag a picture up or down, tap beside it, press Escape
  or use the close button to put it back. Pinch to zoom in (the browser's own zoom; while zoomed,
  the viewer keeps out of the way of panning). The download button opens the full-size file in a
  new tab. The page behind is frosted, locked and inert while the viewer is open, and focus
  returns to the picture on show. With reduced motion, everything simply appears and disappears.
*/
const ImageLightbox = (props: ImageLightboxProps): React.ReactElement | null => {
  const {
    images,
    fluidImages,
    startIndex,
    title,
    fullSizeURL,
    originRef,
    onIndexChange,
    onClose,
  } = props;

  const count = fluidImages.length;
  const firstIndex = Math.min(Math.max(startIndex, 0), Math.max(count - 1, 0));
  const captionId = useId();

  const {
    trackRef,
    activeIndex,
    isDragging,
    scrollToIndex,
    trackProps,
    consumeDragClick,
    cancelDrag,
    stop,
  } = useSnapCarousel({ count, initialIndex: firstIndex, horizontalOnly: true });

  const rootRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const chromeRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const figureRefs = useRef<(HTMLDivElement | null)[]>([]);
  const clipRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([]);
  // The opening flight and the closing one: while either runs, the viewer takes no gestures.
  const openingRef = useRef<boolean>(false);
  const closingRef = useRef<boolean>(false);
  const gestureRef = useRef<DismissGesture | null>(null);
  // The picture being dragged to close, if any, so a close mid-drag puts that one back.
  const draggedIndexRef = useRef<number | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const dragOffsetRef = useRef<number>(0);
  // Pinch-zoomed by the browser: pans then belong to the zoomed view, not to the viewer.
  const [zoomed, setZoomed] = useState<boolean>(false);
  const zoomedRef = useRef<boolean>(false);
  zoomedRef.current = zoomed;
  // Handlers read the current picture from here, so they need not be rebuilt on every change.
  const activeIndexRef = useRef<number>(activeIndex);
  activeIndexRef.current = activeIndex;

  // While open: the page cannot scroll, cannot be reached by keyboard or screen reader, and gets
  // its scroll, focus and picture back when the viewer goes. Before the opening is measured, since
  // hiding the page's scrollbar widens the viewer.
  useLayoutEffect(() => {
    const html = document.documentElement;
    const { body } = document;
    const page = document.getElementById('___gatsby');
    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const previous = { overflow: html.style.overflow, paddingRight: body.style.paddingRight };
    // Hiding the scrollbar would widen the page; padding keeps everything where it was.
    const scrollbarWidth = window.innerWidth - html.clientWidth;
    html.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
    if (page) {
      page.setAttribute('inert', '');
    }
    rootRef.current?.focus({ preventScroll: true });
    const origin = originRef?.current;
    return () => {
      html.style.overflow = previous.overflow;
      body.style.paddingRight = previous.paddingRight;
      if (page) {
        page.removeAttribute('inert');
      }
      if (origin) {
        origin.style.visibility = '';
      }
      if (dragFrameRef.current !== null) {
        window.cancelAnimationFrame(dragFrameRef.current);
      }
      // Back to where focus was. If that was one of the card's pictures, to the one the card
      // shows now: the viewer may have moved it on, and the old one is out of sight.
      let target = previouslyFocused;
      if (origin && previouslyFocused && origin.contains(previouslyFocused)) {
        const slide = origin.querySelectorAll('[aria-roledescription="slide"]')[activeIndexRef.current];
        target = slide?.querySelector<HTMLElement>('a[href]') || previouslyFocused;
      }
      if (target) {
        target.focus({ preventScroll: true });
      }
    };
    // Set up once for the life of the viewer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opening: on the clicked picture straight away, then grow it out of the card. Before the first
  // paint, so the full-size picture is never seen in its final place before it flies there.
  useLayoutEffect(() => {
    scrollToIndex(firstIndex, true);
    if (prefersReducedMotion()) {
      return;
    }
    const root = rootRef.current;
    const figure = figureRefs.current[firstIndex];
    const origin = originRef?.current;
    backdropRef.current?.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 280, easing: 'ease-out' },
    );
    chromeRef.current?.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      {
        duration: 220,
        delay: 180,
        easing: 'ease-out',
        fill: 'backwards',
      },
    );
    if (!figure) {
      return;
    }
    // Until it lands, the picture takes no gestures: a drag or a swipe would tear it off its path.
    // The viewer still catches every touch (so a pinch cannot reach the page beneath); the
    // handlers just ignore them for now.
    openingRef.current = true;
    if (root) {
      root.style.touchAction = 'none';
    }
    const landed = (): void => {
      openingRef.current = false;
      if (root && !closingRef.current) {
        root.style.removeProperty('touch-action');
      }
    };
    let flight: Animation;
    const originRect = origin ? origin.getBoundingClientRect() : null;
    const tucked = originRect ? hiddenUnderHeader(originRect) : 0;
    if (origin && originRect && isOnScreen(originRect) && tucked < originRect.height) {
      const path = flightBetween(
        figure.getBoundingClientRect(),
        originRect,
        cornersOf(origin),
        tucked,
      );
      const timing = { duration: OPEN_MS, easing: EASE_SHEET };
      flight = figure.animate([{ transform: path.transform }, { transform: 'none' }], timing);
      clipRefs.current[firstIndex]?.animate(
        [{ clipPath: path.clipPath }, { clipPath: RESTING_CLIP }],
        timing,
      );
      shadowRefs.current[firstIndex]?.animate(
        [{ opacity: 0, transform: path.shadow }, { opacity: 1, transform: 'none' }],
        timing,
      );
      // The picture has left the card: leave no copy of it behind.
      origin.style.visibility = 'hidden';
    } else {
      flight = figure.animate(
        [{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }],
        { duration: 280, easing: EASE_SHEET },
      );
    }
    flight.finished.then(landed, landed);
    // Opening is a one-time thing: later renders must not replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (onIndexChange) {
      onIndexChange(activeIndex);
    }
  }, [activeIndex, onIndexChange]);

  // A resized or rotated window changes the slide width: stay on the same picture.
  useEffect(() => {
    const handleResize = (): void => scrollToIndex(activeIndexRef.current, true);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [scrollToIndex]);

  // Follows the browser's pinch zoom (on phones, and trackpad pinch on a Mac). The zoom enlarges
  // everything on screen, the viewer's controls included, and pans them out of sight: they are
  // pinned to the visible part of the screen at their normal size, so the close button is always
  // where you expect it.
  useEffect(() => {
    const viewport = window.visualViewport;
    const chrome = chromeRef.current;
    if (!viewport) {
      return undefined;
    }
    const update = (): void => {
      const isZoomed = viewport.scale > 1.01;
      setZoomed(isZoomed);
      if (!chrome) {
        return;
      }
      if (isZoomed) {
        chrome.style.transformOrigin = '0 0';
        chrome.style.transform = `translate(${viewport.offsetLeft}px, ${viewport.offsetTop}px) scale(${1 / viewport.scale})`;
      } else {
        chrome.style.removeProperty('transform-origin');
        chrome.style.removeProperty('transform');
      }
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  // Closing: back into the card if it is on screen and shows that picture (from wherever a drag
  // left it), else a fade. First the row stops on the picture it was heading for — or the one being
  // dragged — and that is the one that goes back; the card follows the viewer to it.
  const close = useCallback((): void => {
    if (closingRef.current) {
      return;
    }
    closingRef.current = true;
    gestureRef.current = null;
    if (rootRef.current) {
      rootRef.current.style.touchAction = 'none';
    }
    const index = stop(draggedIndexRef.current ?? undefined);
    const origin = originRef?.current;
    const finish = (): void => {
      if (origin) {
        origin.style.visibility = '';
      }
      onClose();
    };
    const figure = figureRefs.current[index];
    const clip = clipRefs.current[index];
    const shadow = shadowRefs.current[index];
    const backdrop = backdropRef.current;
    const chrome = chromeRef.current;
    if (!figure || prefersReducedMotion()) {
      finish();
      return;
    }
    if (dragFrameRef.current !== null) {
      window.cancelAnimationFrame(dragFrameRef.current);
      dragFrameRef.current = null;
    }
    // Where everything is right now — mid-drag or mid-opening included — before letting go of the
    // inline styles and running animations that put it there.
    const from = {
      transform: window.getComputedStyle(figure).transform,
      clipPath: clip ? window.getComputedStyle(clip).clipPath : 'none',
      backdrop: backdrop ? window.getComputedStyle(backdrop).opacity : '1',
      chrome: chrome ? window.getComputedStyle(chrome).opacity : '1',
    };
    cancelAnimations(figure, clip, shadow, backdrop, chrome);
    clearInlineMotion(figure, backdrop, chrome);
    const timing: KeyframeAnimationOptions = {
      duration: CLOSE_MS,
      easing: EASE_SHEET,
      fill: 'forwards',
    };
    const flights: Animation[] = [];
    const originRect = origin ? origin.getBoundingClientRect() : null;
    const tucked = originRect ? hiddenUnderHeader(originRect) : 0;
    const landable = origin && originRect && isOnScreen(originRect) && tucked < originRect.height;
    if (origin && originRect && landable && canLandOn(origin, index)) {
      const path = flightBetween(
        figure.getBoundingClientRect(),
        originRect,
        cornersOf(origin),
        tucked,
      );
      flights.push(figure.animate(
        [{ transform: from.transform }, { transform: path.transform }],
        timing,
      ));
      if (clip) {
        const clipFrom = from.clipPath === 'none' ? RESTING_CLIP : from.clipPath;
        flights.push(clip.animate([{ clipPath: clipFrom }, { clipPath: path.clipPath }], timing));
      }
      shadow?.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: path.shadow }],
        timing,
      );
    } else {
      // Nowhere to land: the card comes back as the viewer fades over it.
      if (origin) {
        origin.style.visibility = '';
      }
      const lifted = from.transform === 'none' ? '' : from.transform;
      flights.push(figure.animate(
        [
          { transform: from.transform, opacity: 1 },
          { transform: `${lifted} scale(0.96)`, opacity: 0 },
        ],
        { ...timing, duration: 240 },
      ));
    }
    backdrop?.animate([{ opacity: from.backdrop }, { opacity: 0 }], timing);
    chrome?.animate(
      [{ opacity: from.chrome }, { opacity: 0 }],
      { duration: 140, easing: 'ease-out', fill: 'forwards' },
    );
    Promise.all(flights.map((animation: Animation) => animation.finished)).then(finish, finish);
  }, [onClose, originRef, stop]);

  // Drag-to-close: the picture follows the pointer, shrinking a little, while the page shows
  // through more and the controls fade, all written once per frame.
  const applyDrag = useCallback((index: number, offset: number): void => {
    const distance = Math.abs(offset);
    const figure = figureRefs.current[index];
    if (figure) {
      figure.style.transform = `translate3d(0, ${offset}px, 0) scale(${1 - Math.min(distance / 1600, 0.2)})`;
    }
    if (backdropRef.current) {
      backdropRef.current.style.opacity = `${1 - Math.min(distance / 480, 0.9)}`;
    }
    if (chromeRef.current) {
      chromeRef.current.style.opacity = `${1 - Math.min(distance / 140, 1)}`;
    }
  }, []);

  const scheduleDrag = useCallback((index: number, offset: number): void => {
    dragOffsetRef.current = offset;
    if (dragFrameRef.current !== null) {
      return;
    }
    dragFrameRef.current = window.requestAnimationFrame(() => {
      dragFrameRef.current = null;
      applyDrag(index, dragOffsetRef.current);
    });
  }, [applyDrag]);

  // An unfinished drag springs back into place.
  const settle = useCallback((index: number): void => {
    draggedIndexRef.current = null;
    if (dragFrameRef.current !== null) {
      window.cancelAnimationFrame(dragFrameRef.current);
      dragFrameRef.current = null;
    }
    const figure = figureRefs.current[index];
    const backdrop = backdropRef.current;
    const chrome = chromeRef.current;
    const from = {
      transform: figure ? figure.style.transform || 'none' : 'none',
      backdrop: backdrop ? backdrop.style.opacity || '1' : '1',
      chrome: chrome ? chrome.style.opacity || '1' : '1',
    };
    clearInlineMotion(figure, backdrop, chrome);
    if (prefersReducedMotion()) {
      return;
    }
    const timing = { duration: SETTLE_MS, easing: EASE_SETTLE };
    figure?.animate([{ transform: from.transform }, { transform: 'none' }], timing);
    backdrop?.animate([{ opacity: from.backdrop }, { opacity: 1 }], timing);
    chrome?.animate([{ opacity: from.chrome }, { opacity: 1 }], timing);
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (closingRef.current || openingRef.current || zoomedRef.current) {
      return;
    }
    trackProps.onPointerDown(event);
    // One gesture at a time: a second finger neither starts another nor takes this one over.
    if (gestureRef.current || (event.pointerType === 'mouse' && event.button !== 0)) {
      return;
    }
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      axis: null,
      moved: false,
      index: activeIndexRef.current,
      offset: 0,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      velocity: 0,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    trackProps.onPointerMove(event);
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (!gesture.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < AXIS_LOCK_PX) {
        return;
      }
      if (Math.abs(dy) <= Math.abs(dx)) {
        if (event.pointerType === 'mouse') {
          // Sideways with a mouse: the row's drag (the hook decided the same on this move).
          gestureRef.current = null;
          return;
        }
        // A finger leaning sideways: if the browser takes it as a swipe it cancels this pointer;
        // if not, it can still turn into drag-to-close below. Either way it is not a tap.
        gesture.moved = true;
        return;
      }
      gesture.axis = 'y';
      cancelDrag();
      // The row holds still under the picture being dragged, whatever glide it was in.
      gesture.index = stop(activeIndexRef.current);
      draggedIndexRef.current = gesture.index;
      trackRef.current?.setPointerCapture(event.pointerId);
      cancelAnimations(
        figureRefs.current[gesture.index],
        clipRefs.current[gesture.index],
        shadowRefs.current[gesture.index],
        backdropRef.current,
        chromeRef.current,
      );
    }
    const elapsed = event.timeStamp - gesture.lastTime;
    if (elapsed > 0) {
      const sample = (event.clientY - gesture.lastY) / elapsed;
      gesture.velocity = 0.7 * sample + 0.3 * gesture.velocity;
    }
    gesture.lastY = event.clientY;
    gesture.lastTime = event.timeStamp;
    gesture.offset = dy;
    scheduleDrag(gesture.index, dy);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>): void => {
    trackProps.onPointerUp(event);
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }
    gestureRef.current = null;
    if (!gesture.axis) {
      // A tap. Beside the picture it puts the picture away (Escape does the same from the
      // keyboard); on the picture itself, or after a lean or a drag, it does nothing.
      if (gesture.moved || consumeDragClick()) {
        return;
      }
      const figure = figureRefs.current[activeIndexRef.current];
      if (!(figure && event.target instanceof Node && figure.contains(event.target))) {
        close();
      }
      return;
    }
    const track = trackRef.current;
    if (track && track.hasPointerCapture(event.pointerId)) {
      track.releasePointerCapture(event.pointerId);
    }
    // A pause before letting go is not a flick, however fast the drag was before it.
    const sinceLastMove = event.timeStamp - gesture.lastTime;
    const velocity = sinceLastMove > 100 ? 0 : gesture.velocity;
    const flung = Math.abs(velocity) > DISMISS_VELOCITY
      && Math.sign(velocity) === Math.sign(gesture.offset);
    if (Math.abs(gesture.offset) > DISMISS_DISTANCE_PX || flung) {
      if (dragFrameRef.current !== null) {
        window.cancelAnimationFrame(dragFrameRef.current);
        dragFrameRef.current = null;
        applyDrag(gesture.index, gesture.offset);
      }
      close();
      return;
    }
    settle(gesture.index);
  };

  const handlePointerCancel = (event: React.PointerEvent<HTMLDivElement>): void => {
    trackProps.onPointerCancel(event);
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }
    gestureRef.current = null;
    if (gesture.axis === 'y') {
      settle(gesture.index);
    }
  };

  // The chevrons. At either end of the row one is disabled, which would drop keyboard focus out
  // of the dialog: the other chevron takes it over first.
  const goPrevious = (): void => {
    const target = activeIndexRef.current - 1;
    scrollToIndex(target);
    if (target <= 0 && document.activeElement === prevRef.current) {
      nextRef.current?.focus();
    }
  };

  const goNext = (): void => {
    const target = activeIndexRef.current + 1;
    scrollToIndex(target);
    if (target >= count - 1 && document.activeElement === nextRef.current) {
      prevRef.current?.focus();
    }
  };

  // Keep Tab inside the viewer: the page behind is inert, so focus would otherwise leave the tab.
  const trapFocus = (event: KeyboardEvent): void => {
    const root = rootRef.current;
    if (!root) {
      return;
    }
    const focusable = Array.from(
      root.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
    ).filter((element: HTMLElement) => element.offsetParent !== null);
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const focused = document.activeElement;
    if (event.shiftKey && (focused === first || focused === root)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (focused === last || !root.contains(focused))) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleKeyDown = (event: KeyboardEvent): void => {
    // Browser and system shortcuts (Back and Forward, Ctrl+Home…) keep their meaning.
    if (event.altKey || event.metaKey || event.ctrlKey) {
      return;
    }
    if (closingRef.current) {
      if (event.key === 'Tab') {
        event.preventDefault();
      }
      return;
    }
    // Moving between pictures waits for the opening to land, and leaves a zoomed view alone.
    const canMove = !openingRef.current && !zoomedRef.current;
    const moveTo = (index: number): void => {
      event.preventDefault();
      scrollToIndex(index);
    };
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        close();
        break;
      case 'ArrowLeft':
        if (canMove) {
          moveTo(activeIndexRef.current - 1);
        }
        break;
      case 'ArrowRight':
        if (canMove) {
          moveTo(activeIndexRef.current + 1);
        }
        break;
      case 'Home':
        if (canMove) {
          moveTo(0);
        }
        break;
      case 'End':
        if (canMove) {
          moveTo(count - 1);
        }
        break;
      case 'Tab':
        trapFocus(event);
        break;
      default:
        break;
    }
  };

  // Listened for on the window, so Escape and the arrows work wherever focus happens to be; the
  // latest handler is read through a ref, so the listener is added only once.
  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(handleKeyDown);
  keyHandlerRef.current = handleKeyDown;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => keyHandlerRef.current(event);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!count || typeof document === 'undefined') {
    return null;
  }

  const several = count > 1;

  const slides = fluidImages.map((
    fluidImage: IGatsbyImageData | null | undefined,
    index: number,
  ) => {
    const image: Image | undefined = images[index];
    const ratio = fluidImage && fluidImage.height ? fluidImage.width / fluidImage.height : 16 / 10;
    const fallback = fluidImage?.images?.fallback;
    const sources = fluidImage?.images?.sources || [];
    // The title is the dialog's name and caption already; the picture just says which one it is.
    const alt = image?.caption || (several ? `Picture ${index + 1} of ${count}` : 'Picture');
    // The same `srcset` and `sizes` as the card's picture, so the browser reuses the file it
    // already has and the picture is there, sharp, from the first frame of the flight.
    const picture = fallback ? (
      <picture>
        {sources.map((source) => (
          <source
            key={source.type}
            type={source.type}
            srcSet={source.srcSet}
            sizes={source.sizes}
          />
        ))}
        <img
          src={fallback.src}
          srcSet={fallback.srcSet}
          sizes={fallback.sizes}
          alt={alt}
          draggable={false}
          decoding={index === firstIndex ? 'sync' : 'async'}
          loading={Math.abs(index - firstIndex) <= 1 ? 'eager' : 'lazy'}
          className="h-full w-full object-cover"
        />
      </picture>
    ) : null;

    return (
      <div
        // eslint-disable-next-line react/no-array-index-key
        key={`viewer-slide-${index}-${image?.srcPath || ''}`}
        // Room below for the caption (and the dots); side gutters for the chevrons only where a
        // pointer can use them.
        className={`h-full w-full shrink-0 snap-center snap-always px-3 pt-16 sm:px-8 sm:pt-20 ${several ? 'pb-28 sm:pb-32 [@media(hover:hover)]:sm:px-20' : 'pb-20 sm:pb-24'} [@media(max-height:480px)]:!px-16 [@media(max-height:480px)]:!py-3`}
        role={several ? 'group' : undefined}
        aria-roledescription={several ? 'slide' : undefined}
        aria-label={several ? `${index + 1} of ${count}` : undefined}
      >
        {/* A size container: the picture fits it like `object-fit: contain`, in pure CSS. */}
        <div className="flex h-full w-full items-center justify-center [container-type:size]">
          <div
            ref={(element: HTMLDivElement | null): void => {
              figureRefs.current[index] = element;
            }}
            className={`relative w-full ${several && !zoomed ? 'cursor-grab' : ''}`}
            style={{ width: `min(100cqw, calc(100cqh * ${ratio}))`, aspectRatio: `${ratio}` }}
          >
            <div
              ref={(element: HTMLDivElement | null): void => {
                shadowRefs.current[index] = element;
              }}
              className="absolute inset-0 rounded-xl shadow-[0_2px_6px_rgb(0_0_0/0.06),0_24px_64px_-16px_rgb(0_0_0/0.28)]"
              aria-hidden="true"
            />
            <div
              ref={(element: HTMLDivElement | null): void => {
                clipRefs.current[index] = element;
              }}
              className="absolute inset-0 overflow-hidden rounded-xl"
              style={{ backgroundColor: fluidImage?.backgroundColor }}
            >
              {picture}
              <div
                className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(17_17_19/0.08)]"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </div>
    );
  });

  const downloadURL = fullSizeURL(activeIndex);

  const topControls = (
    <div className="absolute right-3 top-3 flex gap-2 sm:right-5 sm:top-5">
      {downloadURL ? (
        <a
          href={downloadURL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open the full-size picture in a new tab"
          title="Open the full-size picture in a new tab"
          className={`h-11 w-11 [@media(hover:hover)]:sm:h-10 [@media(hover:hover)]:sm:w-10 ${frostedButtonClasses}`}
        >
          <FiDownload size={18} aria-hidden="true" />
        </a>
      ) : null}
      <button
        type="button"
        onClick={close}
        aria-label="Close"
        className={`h-11 w-11 [@media(hover:hover)]:sm:h-10 [@media(hover:hover)]:sm:w-10 ${frostedButtonClasses}`}
      >
        <FiX size={20} aria-hidden="true" />
      </button>
    </div>
  );

  // Pointer devices only, as on the cards: on a touch screen the swipe is the way.
  const chevrons = several && !zoomed ? (
    <div className="absolute inset-x-0 bottom-28 top-16 hidden items-center justify-between px-3 sm:bottom-32 sm:top-20 sm:px-5 [@media(hover:hover)]:flex [@media(max-height:480px)]:!inset-y-0">
      <button
        ref={prevRef}
        type="button"
        onClick={goPrevious}
        disabled={activeIndex === 0}
        aria-label="Previous picture"
        className={`h-10 w-10 ${frostedButtonClasses}`}
      >
        <FiChevronLeft size={20} aria-hidden="true" />
      </button>
      <button
        ref={nextRef}
        type="button"
        onClick={goNext}
        disabled={activeIndex === count - 1}
        aria-label="Next picture"
        className={`h-10 w-10 ${frostedButtonClasses}`}
      >
        <FiChevronRight size={20} aria-hidden="true" />
      </button>
    </div>
  ) : null;

  // The caption keeps full contrast over whatever page shows through the frosting: dark text on a
  // soft white fade that rises behind it. On a phone held sideways it steps aside so the picture
  // gets the height (not on a desktop zoomed in).
  const footer = (
    <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-gradient-to-t from-bg/70 to-transparent px-6 pb-5 pt-8 sm:pb-8 [@media(max-height:480px)]:!pb-5">
      {title ? (
        <p
          id={captionId}
          className="line-clamp-2 max-w-2xl text-center text-[13px] leading-snug text-fg sm:text-sm [@media(max-height:480px)_and_(pointer:coarse)]:hidden"
        >
          {title}
        </p>
      ) : null}
      {zoomed ? null : (
        <CarouselDots
          count={count}
          activeIndex={activeIndex}
          onSelect={(index: number): void => scrollToIndex(index)}
          keys={images.map((image: Image) => image?.srcPath)}
          wide
        />
      )}
    </div>
  );

  // While pinch-zoomed, every touch belongs to panning the zoomed view; otherwise a finger swipes
  // the row sideways (natively) and drags up or down to close, and two fingers zoom.
  const touchClasses = zoomed
    ? 'overflow-x-hidden [touch-action:auto]'
    : 'overflow-x-auto [touch-action:pan-x_pinch-zoom]';

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? captionId : undefined}
      aria-label={title ? undefined : 'Pictures'}
      tabIndex={-1}
      className={`fixed inset-0 z-[60] select-none outline-none ${zoomed ? '[touch-action:auto]' : '[touch-action:pinch-zoom]'}`}
    >
      {/* Frosted glass over the page: you still feel where you are (its colours and shapes
          come through, softened), but nothing in it is sharp enough to pull the eye away. */}
      <div
        ref={backdropRef}
        className="absolute inset-0 bg-bg/40 backdrop-blur-xl backdrop-saturate-[1.8] [@media(prefers-reduced-transparency:reduce)]:bg-bg"
        aria-hidden="true"
      />
      <div
        ref={trackRef}
        // Not a Tab stop of its own (browsers make bare scrollable boxes focusable): the arrow keys
        // and the controls move the pictures.
        tabIndex={-1}
        onScroll={trackProps.onScroll}
        onWheel={trackProps.onWheel}
        onDragStart={trackProps.onDragStart}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className={`absolute inset-0 flex overflow-y-hidden overscroll-contain outline-none [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${touchClasses} ${isDragging ? 'snap-none scroll-auto [&_*]:cursor-grabbing' : 'snap-x snap-mandatory scroll-smooth'}`}
      >
        {slides}
      </div>
      {/* Only the controls take clicks; around them, a click reaches the slide (and closes). */}
      <div ref={chromeRef} className="pointer-events-none absolute inset-0">
        {topControls}
        {chevrons}
        {footer}
      </div>
      {several ? (
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {`Picture ${activeIndex + 1} of ${count}`}
        </span>
      ) : null}
    </div>,
    document.body,
  );
};

export default ImageLightbox;
