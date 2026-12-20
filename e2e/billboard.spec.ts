import { test, expect } from '@playwright/test';

test.describe('Billboard Phase 2 Workspace', () => {
  test('renders Phase 2 previews, typography controls, and initializes worker', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByText('Billboard — Phase 2')).toBeVisible();
    await expect(page.getByText('1. Original Video')).toBeVisible();
    await expect(page.getByText('2. Billboard Composite')).toBeVisible();
    await expect(page.getByText('Billboard Typography')).toBeVisible();

    const workerBadge = page.getByTestId('worker-state-badge');
    await expect(workerBadge).toContainText(/Worker: (ready|initializing|recovering|failed)/);

    const backendBadge = page.getByTestId('backend-badge');
    await expect(backendBadge).toContainText(/Seg: (GPU|CPU)/, { timeout: 15000 });

    // Toggle debug views on and off
    await page.getByRole('button', { name: 'Show Mask / FG Debug' }).click();
    await expect(page.getByText('Debug: Person Mask')).toBeVisible();
    await expect(page.getByText('Debug: Isolated Foreground')).toBeVisible();

    // Toggle text-in-front debug button
    await page.getByRole('button', { name: 'Bring In Front (Debug)' }).click();
    await expect(page.getByText('Debug: Text in Front')).toBeVisible();
  });
});
