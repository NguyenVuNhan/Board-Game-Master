import { expect, test } from '@playwright/test';
import { deal, finishNight, setupTable, startNight, stepHeading } from './helpers';

test('a table hosts, deals, plays the first night and reaches the first day', async ({ browser }) => {
  const table = await setupTable(browser);
  const { gm } = table;

  await deal(gm);
  // Every player is shown their face-down card to peek at.
  await expect(table.players[0].getByRole('heading', { name: 'Your card is dealt' })).toBeVisible();

  await startNight(gm);
  await expect(stepHeading(gm)).toBeVisible();
  // Players' phones go dark at night.
  await expect(table.players[0].getByRole('heading', { name: 'Night 1' })).toBeVisible();

  await finishNight(gm);
  await expect(gm.getByRole('heading', { name: /Day 1: (elect a captain|debate and vote)/i })).toBeVisible();
  await expect(table.players[0].getByText(/Day 1/).first()).toBeVisible();
});
