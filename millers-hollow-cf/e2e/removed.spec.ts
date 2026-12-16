import { expect, test } from '@playwright/test';
import { setupTable } from './helpers';

// A removed player is never stranded: the notice carries a way home, and the seat is forgotten.
test('a player removed in the lobby taps Back to start and lands on the home page', async ({ browser }) => {
  const table = await setupTable(browser, ['Linh', 'Bao', 'Alex', 'Mai']);
  const { gm } = table;
  const mai = table.player('Mai');

  await gm.getByRole('button', { name: 'Remove Mai' }).tap();
  await gm.getByRole('button', { name: 'Remove', exact: true }).tap();
  await expect(gm.getByRole('heading', { name: /^3 players joined$/i })).toBeVisible();

  const notice = mai.getByRole('alert').filter({ hasText: 'The Game Master removed you from this room' });
  await expect(notice).toBeVisible();
  await notice.getByRole('button', { name: 'Back to start' }).click();

  await expect(mai).toHaveURL(/\/$/);
  await expect(mai.getByRole('button', { name: 'Host a new game' })).toBeVisible();
  // A refresh stays home: the removed seat is not retried.
  await mai.reload();
  await expect(mai.getByRole('button', { name: 'Host a new game' })).toBeVisible();
});
