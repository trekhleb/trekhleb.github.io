import { expect, open, test } from './fixtures';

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

  test('resize a picture by content, seam by seam, to the size asked for', async ({ page }) => {
    test.slow();
    await open(page, '/blog/2021/content-aware-image-resizing-in-javascript/');
    // The first resizer: it works on the picture at the size it is shown.
    const original = page.getByRole('img', { name: 'Original', exact: true }).first();
    const isLoaded = (image: HTMLImageElement): boolean => image.complete && image.width > 0;
    await expect.poll(() => original.evaluate(isLoaded)).toBe(true);
    const sizeOf = (image: HTMLImageElement): { width: number, height: number } => (
      { width: image.width, height: image.height }
    );
    const shown = await original.evaluate(sizeOf);
    // A tenth narrower, as high: a quick run of every step of it.
    await page.getByRole('spinbutton', { name: 'Width, percent of the original' }).first().fill('90');
    await page.getByRole('spinbutton', { name: 'Height, percent of the original' }).first().fill('100');
    await page.getByRole('button', { name: 'Resize', exact: true }).first().click();
    const resized = page.getByRole('img', { name: 'Resized', exact: true }).first();
    await expect(resized).toBeVisible({ timeout: 60_000 });
    // Within a pixel: the resizer rounds its own way.
    const width = Number(await resized.getAttribute('width'));
    const height = Number(await resized.getAttribute('height'));
    expect(Math.abs(width - (90 * shown.width) / 100), `${width}px wide from ${shown.width}px`).toBeLessThanOrEqual(1);
    expect(Math.abs(height - shown.height), `${height}px high from ${shown.height}px`).toBeLessThanOrEqual(1);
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
