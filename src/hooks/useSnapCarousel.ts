import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

// How far a mouse must travel before the gesture stops counting as a click on the picture.
export const DRAG_THRESHOLD_PX = 6;
// Where a horizontal-only carousel decides which way a gesture is heading. The picture viewer
// decides its vertical drag-to-close at the same distance, by the same rule, so the two never both
// claim one gesture.
export const AXIS_LOCK_PX = 8;
// Letting go after dragging this share of a slide, or with a flick this fast (px per ms), moves on
// to the neighbour, as a finger's swipe does; anything less glides back.
const SWITCH_FRACTION = 0.15;
const FLICK_VELOCITY = 0.4;

type DragState = {
  pointerId: number,
  startX: number,
  startY: number,
  startScrollLeft: number,
  moved: boolean,
  lastX: number,
  lastTime: number,
  // Pointer speed (px per ms, smoothed); negative while heading for the next slide.
  velocity: number,
};

type UseSnapCarouselProps = {
  count: number,
  // The slide in view at first, so nothing has to jump to it after the first paint.
  initialIndex?: number,
  // A mouse drag starts only when it heads more sideways than up or down, leaving a vertical drag
  // free for something else (the picture viewer turns it into "drag to close").
  horizontalOnly?: boolean,
};

export type SnapCarouselTrackProps = {
  onScroll: () => void,
  onWheel: () => void,
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void,
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void,
  onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void,
  onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void,
  onDragStart: (event: React.DragEvent<HTMLDivElement>) => void,
};

export type SnapCarousel = {
  trackRef: React.RefObject<HTMLDivElement>,
  activeIndex: number,
  isDragging: boolean,
  // Brings a slide into view: a glide, or a jump with `instant` (for moves nobody should watch).
  scrollToIndex: (index: number, instant?: boolean) => void,
  trackProps: SnapCarouselTrackProps,
  // True, once, when the click arriving now is only the end of a drag and should do nothing.
  consumeDragClick: () => boolean,
  // For gestures handled outside the hook: the click that ends them should do nothing either.
  swallowNextClick: () => void,
  // Drops a mouse drag that has not started yet, when another gesture has claimed the pointer.
  cancelDrag: () => void,
  // Brings the row to rest at once, wherever it was going, and says on which slide: `index` if
  // given, else the one a glide or drag was heading for, else the nearest. For a moment when what
  // the row shows must stop moving (the viewer putting a picture back).
  stop: (index?: number) => number,
};

/*
  A row of full-width slides that you swipe with a finger or a trackpad, drag with a mouse, or move
  with buttons. The sliding is the browser's own (CSS scroll snapping on the track), so it keeps
  native momentum and works before the JavaScript loads; this hook only reads which slide came to
  rest, moves the row when a control asks, and lends a mouse the drag that touch has natively.
  Gliding comes from the track's `scroll-smooth` class rather than from script, so the global
  `prefers-reduced-motion` rule switches it off. Shared by the achievement cards and the viewer
  they open, so a swipe feels the same in both.
*/
export const useSnapCarousel = (props: UseSnapCarouselProps): SnapCarousel => {
  const { count, initialIndex = 0, horizontalOnly = false } = props;

  const trackRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const dragRef = useRef<DragState | null>(null);
  // Set when a drag ends and read by the click the browser fires straight after, so that letting
  // go of a picture you have just dragged does not also open it.
  const swallowClickRef = useRef<boolean>(false);
  // Where a glide started by a control or a drag is heading, until the row comes to rest.
  const targetRef = useRef<number | null>(null);
  const releaseFrameRef = useRef<number | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(initialIndex);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const clampIndex = useCallback((index: number): number => {
    return Math.min(Math.max(index, 0), Math.max(count - 1, 0));
  }, [count]);

  // Which slide is in view, read back from the scroll position the browser settled on.
  const syncActiveIndex = useCallback((): void => {
    const track = trackRef.current;
    if (!track) {
      return;
    }
    const slideWidth = track.clientWidth || 1;
    const index = clampIndex(Math.round(track.scrollLeft / slideWidth));
    // A glide has arrived: there is nowhere left it is heading for.
    if (targetRef.current !== null
      && Math.abs(track.scrollLeft - targetRef.current * slideWidth) < 1) {
      targetRef.current = null;
    }
    setActiveIndex((current: number) => (current === index ? current : index));
  }, [clampIndex]);

  // Scrolling fires far more often than the picture can change, so fold it into one frame.
  const onScroll = useCallback((): void => {
    if (frameRef.current !== null) {
      return;
    }
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null;
      syncActiveIndex();
    });
  }, [syncActiveIndex]);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }
      if (releaseFrameRef.current !== null) {
        window.cancelAnimationFrame(releaseFrameRef.current);
      }
    };
  }, []);

  const scrollToIndex = useCallback((index: number, instant = false): void => {
    const track = trackRef.current;
    if (!track) {
      return;
    }
    const target = clampIndex(index);
    const left = target * track.clientWidth;
    if (!instant) {
      targetRef.current = target;
      track.scrollTo({ left });
      return;
    }
    targetRef.current = null;
    // The track's `scroll-smooth` class would make even this a glide; for one move, it must not.
    const { style } = track;
    const previousBehavior = style.scrollBehavior;
    style.scrollBehavior = 'auto';
    track.scrollLeft = left;
    style.scrollBehavior = previousBehavior;
    syncActiveIndex();
  }, [clampIndex, syncActiveIndex]);

  /*
    A finger and a trackpad slide the row natively; a mouse does not, so these handlers lend it the
    same gesture. Snapping is off while dragging — mandatory snap would yank the row back on every
    pixel — and returns on release, a frame later so the class is on the element first.
  */
  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>): void => {
    swallowClickRef.current = false;
    // Whatever a control set the row gliding to, the hand on it now decides.
    targetRef.current = null;
    const track = trackRef.current;
    if (!track || event.pointerType !== 'mouse' || event.button !== 0) {
      return;
    }
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScrollLeft: track.scrollLeft,
      moved: false,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      velocity: 0,
    };
  }, []);

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current;
    const track = trackRef.current;
    if (!drag || !track || event.pointerId !== drag.pointerId) {
      return;
    }
    const travelled = event.clientX - drag.startX;
    // Below the threshold the pointer is still making a click, not a drag.
    if (!drag.moved) {
      const across = Math.abs(travelled);
      if (horizontalOnly) {
        const down = Math.abs(event.clientY - drag.startY);
        if (Math.max(across, down) < AXIS_LOCK_PX) {
          return;
        }
        if (down > across) {
          dragRef.current = null;
          return;
        }
      } else if (across < DRAG_THRESHOLD_PX) {
        return;
      }
      drag.moved = true;
      setIsDragging(true);
      track.setPointerCapture(drag.pointerId);
    }
    const elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) {
      drag.velocity = 0.7 * ((event.clientX - drag.lastX) / elapsed) + 0.3 * drag.velocity;
    }
    drag.lastX = event.clientX;
    drag.lastTime = event.timeStamp;
    track.scrollLeft = drag.startScrollLeft - travelled;
  }, [horizontalOnly]);

  const onPointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>): void => {
    const drag = dragRef.current;
    const track = trackRef.current;
    dragRef.current = null;
    if (!drag || !track || event.pointerId !== drag.pointerId || !drag.moved) {
      return;
    }
    if (track.hasPointerCapture(drag.pointerId)) {
      track.releasePointerCapture(drag.pointerId);
    }
    // Only the click that this very release produces is swallowed: it comes in the same task, so
    // the flag is gone by the next one and a later click (or a keyboard Enter) works as usual.
    swallowClickRef.current = true;
    window.setTimeout(() => {
      swallowClickRef.current = false;
    }, 0);
    setIsDragging(false);
    const width = track.clientWidth || 1;
    const startedOn = Math.round(drag.startScrollLeft / width);
    const dragged = (track.scrollLeft - drag.startScrollLeft) / width;
    // A pause before letting go is not a flick, however fast the drag was before it.
    const velocity = event.timeStamp - drag.lastTime > 100 ? 0 : drag.velocity;
    let landedOn = Math.round(track.scrollLeft / width);
    if (landedOn === startedOn) {
      if (dragged > SWITCH_FRACTION || velocity < -FLICK_VELOCITY) {
        landedOn = startedOn + 1;
      } else if (dragged < -SWITCH_FRACTION || velocity > FLICK_VELOCITY) {
        landedOn = startedOn - 1;
      }
    }
    targetRef.current = clampIndex(landedOn);
    releaseFrameRef.current = window.requestAnimationFrame(() => {
      releaseFrameRef.current = null;
      scrollToIndex(landedOn);
    });
  }, [clampIndex, scrollToIndex]);

  // A trackpad or wheel swipe takes the row over from a glide, as a pointer does.
  const onWheel = useCallback((): void => {
    targetRef.current = null;
  }, []);

  // Browsers want to drag a picture off the page; here that gesture belongs to the carousel.
  const onDragStart = useCallback((event: React.DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
  }, []);

  const consumeDragClick = useCallback((): boolean => {
    if (!swallowClickRef.current) {
      return false;
    }
    swallowClickRef.current = false;
    return true;
  }, []);

  const swallowNextClick = useCallback((): void => {
    swallowClickRef.current = true;
  }, []);

  const cancelDrag = useCallback((): void => {
    if (dragRef.current && !dragRef.current.moved) {
      dragRef.current = null;
    }
  }, []);

  const stop = useCallback((index?: number): number => {
    if (releaseFrameRef.current !== null) {
      window.cancelAnimationFrame(releaseFrameRef.current);
      releaseFrameRef.current = null;
    }
    const track = trackRef.current;
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag && drag.moved && track && track.hasPointerCapture(drag.pointerId)) {
      track.releasePointerCapture(drag.pointerId);
    }
    setIsDragging(false);
    if (!track) {
      return clampIndex(index ?? 0);
    }
    let target = Math.round(track.scrollLeft / (track.clientWidth || 1));
    if (typeof index === 'number') {
      target = index;
    } else if (targetRef.current !== null) {
      target = targetRef.current;
    }
    target = clampIndex(target);
    // An instant jump also ends any glide (smooth scroll or momentum) still under way.
    scrollToIndex(target, true);
    return target;
  }, [clampIndex, scrollToIndex]);

  return {
    trackRef,
    activeIndex,
    isDragging,
    scrollToIndex,
    trackProps: {
      onScroll,
      onWheel,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onDragStart,
    },
    consumeDragClick,
    swallowNextClick,
    cancelDrag,
    stop,
  };
};
