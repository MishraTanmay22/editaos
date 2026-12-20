import { test, expect } from '@playwright/test';

test.describe('Billboard Phase 1 Workspace', () => {
  test('renders 3 preview panels, controls, and initializes MediaPipe worker', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByText('Billboard — Phase 1')).toBeVisible();
    await expect(page.getByText('1. Original Video')).toBeVisible();
    await expect(page.getByText('2. Person Mask')).toBeVisible();
    await expect(page.getByText('3. Isolated Foreground')).toBeVisible();

    await expect(page.getByText('Confidence Threshold')).toBeVisible();
    await expect(page.getByText('Edge Feathering')).toBeVisible();
    await expect(page.getByText('Temporal Smoothing')).toBeVisible();

    const backendBadge = page.getByTestId('backend-badge');
    await expect(backendBadge).toContainText(/Backend: (GPU|CPU)/, { timeout: 15000 });
  });
});
