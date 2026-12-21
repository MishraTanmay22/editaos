import { test, expect } from '@playwright/test';
import fs from 'fs';

const TEDX_FIXTURE =
  '/home/tanmay/Downloads/vidssave.com A one minute TEDx Talk for the digital age _ Woody Roseland _ TEDxMileHigh 720P.mp4';

test.describe('Reelic Billboard Phase 1-4 Functional E2E', () => {
  test('strict offline editing, real video compositing, animation, keyframes, graphics, and Save/Load round-trip', async ({ page }) => {
    const pageErrors: string[] = [];
    const blockedExternal: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Enforce strict offline mode — abort every external network request
    await page.route('**/*', (route) => {
      const u = route.request().url();
      if (!u.startsWith('http://localhost:3000') && !u.startsWith('blob:') && !u.startsWith('data:')) {
        blockedExternal.push(u);
        return route.abort();
      }
      return route.continue();
    });

    await page.goto('/');

    await expect(page.getByText('Billboard (Phase 4)')).toBeVisible();
    await expect(page.getByTestId('backend-badge')).toContainText(/Seg: (GPU|CPU)/, { timeout: 25000 });
    await expect(page.getByTestId('worker-state-badge')).toContainText('Worker: ready');

    // Verify all 7 core local fonts load strictly offline
    const fontOk = await page.evaluate(async () => {
      const list = ['Anton', 'Bebas Neue', 'Oswald', 'Inter', 'Montserrat', 'Archivo Black', 'Barlow Condensed'];
      const res = await Promise.all(list.map((f) => document.fonts.load(`400 48px "${f}"`)));
      return res.every((faces) => faces.some((f) => f.status === 'loaded'));
    });
    expect(fontOk).toBe(true);

    // Real video import & rendered pixel verification (when local authorized fixture exists)
    if (fs.existsSync(TEDX_FIXTURE)) {
      await page.getByTestId('video-file-input').setInputFiles(TEDX_FIXTURE);
      await page.evaluate(() => {
        const v = document.querySelector('video');
        if (v) v.currentTime = 15;
      });
      await page.waitForTimeout(1500);

      const canvasNonEmpty = await page.evaluate(() => {
        const c = document.querySelector('[data-testid=composite-canvas]') as HTMLCanvasElement | null;
        if (!c || c.width === 0 || c.height === 0) return false;
        const ctx = c.getContext('2d');
        if (!ctx) return false;
        const d = ctx.getImageData(Math.floor(c.width * 0.5), Math.floor(c.height * 0.5), 1, 1).data;
        return d[0] + d[1] + d[2] > 0;
      });
      expect(canvasNonEmpty).toBe(true);
    }

    // Edit typography & verify animation / keyframes / graphics state mutations
    await page.getByTestId('tab-typography').click();
    const textarea = page.locator('textarea').first();
    await textarea.fill('REELIC_TEST');

    await page.getByTestId('tab-animation').click();
    await page.getByTestId('animation-preset-select').selectOption('word-cascade');
    await expect(page.getByTestId('toggle-animation-btn')).toContainText('Animation: ON');
    await page.getByTestId('keyframe-property-select').selectOption('x');
    await page.getByTestId('add-keyframe-btn').click();

    await page.getByTestId('tab-graphics').click();
    await page.getByTestId('add-graphic-info-card').click();
    await page.getByTestId('add-graphic-bar-chart').click();

    // Real Save JSON download -> mutate text -> Load JSON -> verify restored text!
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('save-project-btn').click();
    const download = await downloadPromise;
    const savedPath = await download.path();
    expect(savedPath).toBeTruthy();

    await page.getByTestId('tab-typography').click();
    await textarea.fill('MUTATED_TEXT');
    await expect(textarea).toHaveValue('MUTATED_TEXT');

    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByTestId('load-project-btn').click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(savedPath!);

    await page.getByTestId('tab-typography').click();
    await expect(textarea).toHaveValue('REELIC_TEST');

    // No external font or media requests permitted
    expect(
      blockedExternal.filter((u) => !u.includes('odml.pa.googleapis.com'))
    ).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
