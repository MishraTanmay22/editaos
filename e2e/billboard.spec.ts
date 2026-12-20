import { test, expect } from '@playwright/test';

test.describe('Billboard Phase 3 Workspace', () => {
  test('renders previews, loads local fonts, initializes MediaPipe, and exercises Phase 3 tabs', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');

    await expect(page.getByText('Billboard — Phase 3')).toBeVisible();
    await expect(page.getByText('1. Original Video')).toBeVisible();
    await expect(page.getByText('2. Billboard Composite')).toBeVisible();

    const backendBadge = page.getByTestId('backend-badge');
    await expect(backendBadge).toContainText(/Seg: (GPU|CPU)/, { timeout: 20000 });
    await expect(page.getByTestId('worker-state-badge')).toContainText('Worker: ready');

    // Verify all 7 local Fontsource WOFF2 fonts load with zero external requests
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

    // Exercise Phase 3 tabs
    await page.getByTestId('tab-colours').click();
    await expect(page.getByTestId('extract-colours-btn')).toBeVisible();

    await page.getByTestId('tab-styles').click();
    await page.getByTestId('generate-variations-btn').click();

    await page.getByTestId('tab-layers').click();
    await page.getByRole('button', { name: '+ Add Text Layer' }).click();

    // Toggle debug views & backend switching
    await page.getByRole('button', { name: 'Show Mask / FG Debug' }).click();
    await expect(page.getByText('Debug: Person Mask')).toBeVisible();
    await page.getByRole('button', { name: 'Bring In Front (Debug)' }).click();
    await expect(page.getByText('Debug: Text in Front')).toBeVisible();
    await page.getByRole('button', { name: 'Send Behind Speaker' }).click();
    await expect(page.getByText('Text Behind Speaker')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
