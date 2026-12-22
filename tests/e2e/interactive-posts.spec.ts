import { expect, open, test } from './fixtures';

const resizerPost = '/blog/2021/content-aware-image-resizing-in-javascript/';

// A 64 x 48 PNG, all one colour: a picture for the reader to pick.
const pickedPicture = {
  name: 'picked.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAQ0lEQVR42u3PQQkAAAgEsItjCPtjLCv4FQYrsEzXaxEQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQuFoOKBDTXECg5QAAAABJRU5ErkJggg==', 'base64'),
};

// A tenth narrower, then a tenth lower: a quick run of every step of it, by columns and by rows.
const resizes = [
  { name: 'a tenth narrower', width: 90, height: 100 },
  { name: 'a tenth lower', width: 100, height: 90 },
];

/*
  The posts a reader can try things in: each one's widget works, the way a reader would use it.
  (The every-page tests load them; these use them.)
*/
test.describe('the interactive posts', () => {
  test('work out a 16-bit floating-point number from its bits, and again when a bit flips', async ({ page }) => {
    await open(page, '/blog/2021/binary-floating-point/');
    // The box under its title ("👉🏻 Half-precision…"): 16 bits, each a button, and the number
    // they make, worked out below. (Of the boxes around the bits, the biggest that leaves the title
    // out.)
    const calculator = page.locator('div')
      .filter({ has: page.getByRole('button', { name: /^[01]$/ }) })
      .filter({ hasNot: page.getByText(/Half-precision \(16 bits\) floating point format$/) })
      .first();
    const bits = calculator.getByRole('button', { name: /^[01]$/ });
    await expect(bits).toHaveCount(16);
    const value = calculator.getByText(/^-?\d+(\.\d+)?$/).last();
    // The number the bits make, the way the post works it out: a sign bit, 5 bits of exponent
    // (less a bias of 15) and 10 of fraction: sign × 2^(exponent − 15) × (1 + fraction / 1024).
    const fromBits = async (): Promise<number> => {
      const shown = (await bits.allInnerTexts()).join('');
      const sign = shown[0] === '1' ? -1 : 1;
      const exponent = parseInt(shown.slice(1, 6), 2);
      const fraction = parseInt(shown.slice(6), 2);
      return sign * 2 ** (exponent - 15) * (1 + fraction / 1024);
    };
    expect(Number(await value.innerText())).toBe(await fromBits());
    // The sign, a bit of the exponent and one of the fraction, each flipped on a click.
    for (const index of [0, 3, 12]) {
      const before = await bits.nth(index).innerText();
      await bits.nth(index).click();
      await expect(bits.nth(index)).toHaveText(before === '1' ? '0' : '1');
      const expected = await fromBits();
      await expect.poll(async () => Number(await value.innerText()), `after bit ${index + 1}`).toBe(expected);
    }
  });

  resizes.forEach((resize) => {
    test(`resize a picture by content, seam by seam, to the size asked for: ${resize.name}`, async ({ page }) => {
      test.slow();
      await open(page, resizerPost);
      // The first resizer: it works on the picture at the size it is shown.
      const original = page.getByRole('img', { name: 'Original', exact: true }).first();
      const isLoaded = (image: HTMLImageElement): boolean => image.complete && image.width > 0;
      await expect.poll(() => original.evaluate(isLoaded)).toBe(true);
      const sizeOf = (image: HTMLImageElement): { width: number, height: number } => (
        { width: image.width, height: image.height }
      );
      const shown = await original.evaluate(sizeOf);
      await page.getByRole('spinbutton', { name: 'Width, percent of the original' }).first().fill(String(resize.width));
      await page.getByRole('spinbutton', { name: 'Height, percent of the original' }).first().fill(String(resize.height));
      await page.getByRole('button', { name: 'Resize', exact: true }).first().click();
      const resized = page.getByRole('img', { name: 'Resized', exact: true }).first();
      await expect(resized).toBeVisible({ timeout: 60_000 });
      // Within a pixel: the resizer rounds its own way.
      const width = Number(await resized.getAttribute('width'));
      const height = Number(await resized.getAttribute('height'));
      expect(Math.abs(width - (resize.width * shown.width) / 100), `${width}px wide from ${shown.width}px`).toBeLessThanOrEqual(1);
      expect(Math.abs(height - (resize.height * shown.height) / 100), `${height}px high from ${shown.height}px`).toBeLessThanOrEqual(1);
    });
  });

  test('paint a mask over the picture with a mouse, and clear it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'painted with a mouse here');
    /*
      Known bug: the resizer learns its picture's size from a load event it listens for only once
      the page's scripts have started. When the picture has loaded before (in Chrome and Safari,
      most times), the mask (and the size beside the picture) never show; resizing the window
      brings the mask back. Take this line out once ImageResizer.tsx is fixed.
    */
    test.fixme(true, 'the resizer misses its picture\'s load event: no mask');
    await open(page, resizerPost);
    const original = page.getByRole('img', { name: 'Original', exact: true }).first();
    const isLoaded = (image: HTMLImageElement): boolean => image.complete && image.width > 0;
    await expect.poll(() => original.evaluate(isLoaded)).toBe(true);
    const clear = page.getByRole('button', { name: 'Clear mask' }).first();
    await expect(clear).toBeDisabled();
    // A stroke across the middle of the picture (the mask lies over it).
    await original.evaluate((image: HTMLElement) => image.scrollIntoView({ block: 'center' }));
    const box = await original.boundingBox();
    if (!box) {
      throw new Error('the picture is not on the page');
    }
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 10 });
    await page.mouse.up();
    await expect(clear).toBeEnabled();
    await clear.click();
    await expect(clear).toBeDisabled();
  });

  test('take a picture the reader picks, in place of the post\'s', async ({ page }) => {
    await open(page, resizerPost);
    await page.locator('input[type="file"]').first().setInputFiles(pickedPicture);
    // Shown with its size beside it (where the reader looks: Firefox and Safari load a picture
    // further down only once it comes near the screen).
    const original = page.getByRole('img', { name: 'Original', exact: true }).first();
    await original.evaluate((image: HTMLElement) => image.scrollIntoView({ block: 'center' }));
    const pickedWidth = (image: HTMLImageElement): number => image.naturalWidth;
    await expect.poll(() => original.evaluate(pickedWidth)).toBe(64);
    await expect(page.getByText('64 x 48 px', { exact: true })).toBeVisible();
  });

  test('show the angles a device reports, once the reader turns them on', async ({ page, context, browserName }) => {
    // Chrome asks for the motion sensors before it reports angles: a reader's Chrome allows them
    // by default, a test's asks (and nobody answers).
    if (browserName === 'chromium') {
      await context.grantPermissions(['accelerometer', 'gyroscope', 'magnetometer']);
    }
    await open(page, '/blog/2021/gyro-web/');
    await page.getByText('Show orientation angles', { exact: true }).click();
    await expect(page.getByText('Hide orientation angles', { exact: true })).toBeVisible();
    /*
      The device turned, as a phone's sensors report it, again and again. (A browser without
      sensors reports nothing once on its own, which may come after the test's reading; Safari
      builds no DeviceOrientationEvent for a page, so the reading is a plain event with angles.)
    */
    const angles = page.getByRole('main').getByRole('listitem').filter({ hasText: /^[ɑβγ]:/ });
    await expect(async () => {
      await page.evaluate(() => {
        const reading = new Event('deviceorientation');
        Object.assign(reading, {
          alpha: 12.3456, beta: 67.891, gamma: -23.4567, absolute: false,
        });
        window.dispatchEvent(reading);
      });
      // Rounded to hundredths.
      await expect(angles).toHaveText(['ɑ: 12.35', 'β: 67.89', 'γ: -23.46'], { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
  });

  test('turn the cube as the device turns, once the reader turns it on', async ({ page, context, browserName }) => {
    if (browserName === 'chromium') {
      await context.grantPermissions(['accelerometer', 'gyroscope', 'magnetometer']);
    }
    await open(page, '/blog/2021/gyro-web/');
    await page.getByText('Turn the Gyro-Cube ON', { exact: true }).click();
    await expect(page.getByText('Turn the Gyro-Cube OFF', { exact: true })).toBeVisible();
    // The device turned (as in the test above); the cube turns the other way, to stay level.
    const cube = page.locator('.gyro-cube');
    await expect(async () => {
      await page.evaluate(() => {
        const reading = new Event('deviceorientation');
        Object.assign(reading, {
          alpha: 30, beta: 120, gamma: -45, absolute: false,
        });
        window.dispatchEvent(reading);
      });
      await expect(cube).toHaveAttribute('style', /rotateX\(30deg\) rotateY\(45deg\) rotateZ\(30deg\)/, { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
  });

  test('zoom the observations post\'s graph in and out, and move it with a mouse', async ({ page, isMobile }) => {
    await open(page, '/blog/2023/observations/');
    const viewport = page.locator('.react-flow__viewport');
    // Its scale and where it stands, as the browser computes it (the style attribute is written
    // differently from one browser to another): [scale, x, y].
    const transform = (): Promise<number[]> => viewport.evaluate((element: Element) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
      return [matrix.a, matrix.e, matrix.f];
    });
    const scale = async (): Promise<number> => (await transform())[0];
    await expect.poll(scale, 'the graph drawn').toBeGreaterThan(0);
    const start = await scale();
    await page.getByRole('button', { name: 'zoom in' }).click();
    await expect.poll(scale, 'zoomed in').toBeGreaterThan(start);
    const zoomed = await scale();
    await page.getByRole('button', { name: 'zoom out' }).click();
    await expect.poll(scale, 'zoomed out').toBeLessThan(zoomed);
    if (!isMobile) {
      // Dragged from a corner of the graph (between its nodes): the whole graph moves with it.
      const pane = page.locator('.react-flow__pane');
      await pane.evaluate((element: Element) => element.scrollIntoView({ block: 'center' }));
      const box = await pane.boundingBox();
      if (!box) {
        throw new Error('the graph is not on the page');
      }
      const [, x, y] = await transform();
      await page.mouse.move(box.x + 12, box.y + 12);
      await page.mouse.down();
      await page.mouse.move(box.x + 112, box.y + 72, { steps: 10 });
      await page.mouse.up();
      await expect.poll(async () => (await transform()).slice(1), 'moved').toEqual([x + 100, y + 60]);
    }
  });

  test('draw the observations post\'s graph, each observation a node that leads to it', async ({ page }) => {
    await open(page, '/blog/2023/observations/');
    await page.getByRole('link', { name: 'Go to observations dependency graph' }).click();
    await expect(page).toHaveURL(/#observations-dependency-graph$/);
    // "Sections in total: 24".
    const total = (await page.getByText(/^Sections in total:/).innerText()).match(/\d+/)?.[0];
    expect(Number(total)).toBeGreaterThan(10);
    await page.getByRole('button', { name: '2D people in 3D world', exact: true }).click();
    await expect(page).toHaveURL(/#assumption-wb3$/);
    await expect(page.getByRole('heading', { name: /We are like 2D people/ })).toBeInViewport();
  });
});
