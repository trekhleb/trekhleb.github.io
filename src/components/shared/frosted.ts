// A frosted sheet of the page's own background: translucent, blurred, with a hairline edge. It
// borrows the picture beneath it, so a control reads on a white screenshot and a dark one alike.
// In forced-colors (high contrast) mode the ring, a box-shadow, is dropped: a border stands in.
export const frostedClasses = 'bg-bg/80 ring-1 ring-line backdrop-blur-xl backdrop-saturate-150 [@media(forced-colors:active)]:border';

// A round icon button on that sheet (size it with h-*/w-*). Hover matches the site's other round
// icon buttons (social links, footer, tooltip close); a disabled one fades out of the way.
export const frostedButtonClasses = `pointer-events-auto flex items-center justify-center rounded-full text-fg shadow-[0_1px_4px_rgb(0_0_0/0.12)] transition duration-150 ease-out hover:bg-subtle hover:shadow-[0_2px_8px_rgb(0_0_0/0.16)] hover:ring-line-strong disabled:pointer-events-none disabled:opacity-0 ${frostedClasses}`;
