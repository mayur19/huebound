import { test } from '@playwright/test';

/**
 * Multi-client flows. Each test opens several browser contexts against one
 * server. All are pending (test.fixme) until the tickets in parentheses land.
 * Selectors use data-testid attributes defined in SPEC UI-001.
 */
test.describe('E2E multiplayer (pending)', () => {
  test.fixme('E2E-010 host creates a private lobby and a second client joins by code (HB-046, HB-100)', async ({ browser }) => {
    const host = await (await browser.newContext()).newPage();
    const guest = await (await browser.newContext()).newPage();
    await host.goto('/');
    await host.getByTestId('create-lobby').click();
    const code = await host.getByTestId('join-code').innerText();
    await guest.goto('/');
    await guest.getByTestId('join-code-input').fill(code);
    await guest.getByTestId('join-lobby').click();
    await host.getByTestId('lobby-player').nth(1).waitFor();
  });

  test.fixme('E2E-011 a full round: hide, paint, seek, tag, results (HB-101)', async () => {
    // Host + 2 guests ready up; seeker view is blinded during hide; hider paints one stroke;
    // seeker tags the hider; results screen lists scores matching SPEC SCORE examples.
  });

  test.fixme('E2E-012 seekers see a black screen during the hide phase (HB-101)', async () => {
    // The seeker canvas must be uniformly black (all pixels < 8) for the whole hide phase.
  });

  test.fixme('E2E-013 wet-paint shimmer is visible to seekers after a hider moves (HB-101)', async () => {
    // Hider moves during seek; seeker canvas shows the shimmer overlay for wetPaintMs.
  });

  test.fixme('E2E-014 reconnecting within the grace period restores the player (HB-046, HB-101)', async () => {
    // Close the guest page mid-seek, reopen within 30 s; the guest is back in the same role.
  });

  test.fixme('E2E-015 streamer mode hides the join code and admits viewers from the queue (HB-053, HB-102)', async () => {
    // Host enables streamer mode: join code renders as ***-***; viewer joins queue; host admits.
  });

  test.fixme('E2E-016 room editor: build, validate, export, import a room package (HB-110)', async () => {
    // Place 3 objects, export package file, re-import it in a fresh context, compare object list.
  });

  test.fixme('E2E-017 replay viewer plays back a finished match deterministically (HB-081)', async () => {
    // Download replay at results, load it in the viewer, final state hash equals server hash.
  });

  test.fixme('E2E-018 colour-assist mode toggles for seekers and persists in settings (HB-090, HB-091)', async () => {
    // Enable deutan assist in settings, reload, setting persists, seeker frame differs from normal.
  });

  test.fixme('E2E-019 a bot fills an empty slot and plays a round (HB-072)', async () => {
    // Host adds a computer player; it hides during hide and appears in results.
  });
});
