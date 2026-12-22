import type { IGatsbyImageData } from 'gatsby-plugin-image';

// A processed image as Gatsby describes a full-width one: a width of 1 and a height relative to it.
export const processedImage = (src: string, srcSet: string, height = 0.5): IGatsbyImageData => ({
  layout: 'fullWidth',
  width: 1,
  height,
  images: { fallback: { src, srcSet } },
});
