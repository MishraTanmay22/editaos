import { test, expect } from '@playwright/test';

test.describe('Reelic Billboard Phase 1-4 Workspace E2E', () => {
  test('exercises segmentation, local fonts, typography, animation, keyframes, graphics, layering, and save/load with zero page errors', async ({ page }) => {
    const pageErrors: string[] = [];
    const externalFontRequests: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
        externalFontRequests.push(url);
      }
    });

    await page.goto('/');

    // 1. Verify workspace & previews
    await expect(page.getByText('Billboard (Phase 4)')).toBeVisible();
    await expect(page.getByText('1. Original Video')).toBeVisible();
    await expect(page.getByText('2. Billboard Composite')).toBeVisible();

    // 2. Initialize MediaPipe segmentation locally
    const backendBadge = page.getByTestId('backend-badge');
    await expect(backendBadge).toContainText(/Seg: (GPU|CPU)/, { timeout: 25000 });
    await expect(page.getByTestId('worker-state-badge')).toContainText('Worker: ready');

    // 3. Verify locally bundled fonts load with zero external Google Fonts requests
    const loadedFamilies = await page.evaluate(async () => {
      const targets = [
        '400 48px "Anton"',
        '400 48px "Bebas Neue"',
        '400 48px "Oswald"',
        '400 48px "Inter"',
        '400 48px "Montserrat"',
        '400 48px "Archivo Black"',
        '400 48px "Barlow Condensed"',
      ];
      const results = await Promise.all(targets.map((f) => document.fonts.load(f)));
      return results.map((faces, i) => ({
        target: targets[i],
        loaded: faces.some((f) => f.status === 'loaded'),
      }));
    });
    for (const r of loadedFamilies) {
      expect(r.loaded, `Font failed to load: ${r.target}`).toBe(true);
    }
    expect(externalFontRequests).toEqual([]);

    // 4. Typography tab & Auto Fit
    await page.getByTestId('tab-typography').click();
    await page.getByRole('button', { name: 'Auto Fit' }).click();

    // 5. Animation tab: preset, exit, stagger, end time, replay, reset
    await page.getByTestId('tab-animation').click();
    await page.getByTestId('animation-preset-select').selectOption('word-cascade');
    await expect(page.getByTestId('toggle-animation-btn')).toContainText('Animation: ON');
    await page.getByTestId('animation-end-input').fill('4.5');
    await page.getByTestId('replay-animation-btn').click();
    await page.getByTestId('animation-easing-select').selectOption('cubic-bezier');
    await expect(page.getByText('Bezier x1')).toBeVisible();

    // 6. Keyframes editor: add, edit, verify, clear
    await page.getByTestId('keyframe-property-select').selectOption('x');
    await page.getByTestId('add-keyframe-btn').click();
    await expect(page.getByTestId('clear-keyframes-btn')).toBeVisible();
    await page.getByTestId('clear-keyframes-btn').click();

    // 7. Motion Graphics tab: add bar-chart & info-card, verify conditional controls
    await page.getByTestId('tab-graphics').click();
    await page.getByTestId('add-graphic-info-card').click();
    await expect(page.getByText('Label')).toBeVisible();
    await expect(page.getByText('Layer Z-Index')).toBeVisible();
    await page.getByTestId('add-graphic-bar-chart').click();
    await expect(page.getByText('Data (0-1 CSV)')).toBeVisible();

    // 8. Colours, Styles, Layers tabs + foreground/background layering
    await page.getByTestId('tab-colours').click();
    await expect(page.getByTestId('extract-colours-btn')).toBeVisible();
    await page.getByTestId('tab-styles').click();
    await page.getByTestId('generate-variations-btn').click();
    await page.getByTestId('tab-layers').click();
    await page.getByRole('button', { name: '+ Add Text Layer' }).click();

    await page.getByRole('button', { name: 'Show Mask / FG Debug' }).click();
    await expect(page.getByText('Debug: Person Mask')).toBeVisible();
    await page.getByRole('button', { name: 'Bring In Front (Debug)' }).click();
    await expect(page.getByText('Debug: Text in Front')).toBeVisible();
    await page.getByRole('button', { name: 'Send Behind Speaker' }).click();
    await expect(page.getByText('Text Behind Speaker')).toBeVisible();

    // 9. Project Save/Load controls present
    await expect(page.getByTestId('save-project-btn')).toBeVisible();
    await expect(page.getByTestId('load-project-btn')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
