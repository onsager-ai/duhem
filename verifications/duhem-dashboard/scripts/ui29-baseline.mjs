import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { chromium } from '../../../crates/duhem-actions/sidecar/node_modules/playwright/index.mjs';

const { assertAnalyticsBreakdowns } = await import(pathToFileURL(process.argv[2]).href);
const base = 'http://127.0.0.1:7878/';
const runId = 'dashboard-fixture-run';
const liveId = 'dashboard-live-run';
const timeout = 5000;

// From Overview.tsx and VerdictTrend.tsx. Run verification, verdict and
// lifecycle are recorded dimensions. Failing verifications already selects
// failing verdicts, and Running already selects the running lifecycle.
const inventory = {
  overview: {
    passRate: { dimensions: ['verification'], comparisons: [] },
    failingVerifications: { dimensions: ['verification'], comparisons: [] },
    running: { dimensions: ['verification'], comparisons: [] },
    recordedRuns: { dimensions: ['verification', 'verdict', 'status'], comparisons: [] },
    recentTrend: { dimensions: ['verification', 'verdict'], comparisons: [] },
  },
};

// Expected values come from up.sh's two genuine runs: one decided pass
// and one in-flight without a verdict, with different verification names.
const metric = (label, expectedValue) => ({
  selector: `div:has(> dt:text-is(${JSON.stringify(label)}))`,
  populated: 'dd',
  expectedValue,
});
const bindings = {
  passRate: metric('Pass rate', '100% 1/1 decided'),
  failingVerifications: metric('Failing verifications', '0/2'),
  running: metric('Running', '1'),
  recordedRuns: metric('Recorded runs', '2 2 verifications'),
  recentTrend: {
    selector: '[data-slot="card"]:has([data-slot="card-title"]:text-is("Recent trend"))',
    populated: 'div:has(> dt:text-is("Pass")) > dd',
    expectedValue: '1',
  },
};
const overview = {
  url: `${base}#/`,
  ready: 'main [data-slot="card-title"]:text-is("Recorded health")',
  charts: 'main [data-slot="card"]:has([data-slot="card-title"]:text-is("Recorded health")) dl > div, main [data-slot="card"]:has([data-slot="card-title"]:text-is("Recent trend"))',
  bindings: {},
};
const badges = ':text-matches("^[+−-]\\\\s*[$€£]?\\\\d+(?:[.,]\\\\d+)?\\\\s*(?:%|pp)?$")';
for (const [id, binding] of Object.entries(bindings)) {
  overview.bindings[id] = { ...binding, badges, comparisons: {}, dimensions: {} };
}

const normalize = (text) => text.replace(/\s+/gu, ' ').trim();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const findings = [];
  const record = async (route, assertion, check) => {
    try {
      findings.push({ route, assertion, status: 'pass', observed: await check() });
    } catch (error) {
      findings.push({ route, assertion, status: 'fail', message: error.message });
    }
  };

  await record('overview', 'populated analytics inventory', async () => {
    assert((await page.goto(overview.url, { timeout }))?.ok());
    await page.locator(overview.ready).waitFor({ timeout });
    assert.equal(await page.locator(overview.charts).count(), Object.keys(inventory.overview).length);
    return Object.keys(inventory.overview);
  });

  for (const [id, binding] of Object.entries(bindings)) {
    const chart = page.locator('main').locator(binding.selector);
    await record('overview', `${id} populated value`, async () => {
      const observed = normalize(await chart.locator(binding.populated).innerText({ timeout }));
      assert.equal(observed, binding.expectedValue);
      return observed;
    });
    await record('overview', `${id} breakdown control`, async () => {
      const control = chart.locator('a, button, select, input, [role="button"], [role="combobox"]');
      const count = await control.filter({ visible: true }).count();
      assert(count > 0, `No visible metric controls for ${inventory.overview[id].dimensions.join(', ')}`);
      return count;
    });
    await record('overview', `${id} comparison applicability`, async () => {
      const count = await chart.locator(badges).filter({ visible: true }).count();
      assert.equal(count, 0, 'Unexpected signed comparison badge');
      return { comparison: 'not_applicable', visibleSignedBadges: count };
    });
  }
  await record('overview', 'recent verdict strip', async () => {
    const trend = page.locator(bindings.recentTrend.selector);
    const bars = trend.locator('[aria-hidden="true"] > span').filter({ visible: true });
    const tones = await bars.evaluateAll((elements) => elements.map((el) =>
      [...el.classList].find((token) => token.startsWith('bg-'))));
    assert.deepEqual(tones, ['bg-muted-foreground/25', 'bg-pass']);
    const counts = await trend.locator('dd').allTextContents();
    assert.deepEqual(counts, ['1', '0', '0']);
    return { tones, pass: 1, fail: 0, inconclusive: 0 };
  });

  await record('runs', 'Overview to Runs list', async () => {
    await page.getByRole('link', { name: 'View all runs', exact: true }).click({ timeout });
    await page.waitForURL(`${base}#/runs`, { timeout });
    const table = page.getByRole('table', { name: 'Runs newest first' });
    await table.locator(`[data-run-id="${liveId}"]`).waitFor({ timeout });
    const runIds = await table.locator('tbody [data-run-id]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-run-id')));
    assert.deepEqual(runIds, [runId, liveId]);
    return runIds;
  });
  await record('runs', 'Pass filter and By verification view', async () => {
    await page.getByRole('button', { name: 'pass', exact: true }).click({ timeout });
    await page.waitForURL(`${base}#/runs?verdict=pass`, { timeout });
    await page.getByRole('button', { name: 'By verification', exact: true }).click({ timeout });
    await page.waitForURL(`${base}#/runs?verdict=pass&view=verification`, { timeout });
    const table = page.getByRole('table', { name: 'Runs grouped by verification' });
    await table.locator(`[data-run-id="${runId}"]`).waitFor({ timeout });
    const runIds = await table.locator('tbody [data-run-id]').evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-run-id')));
    assert.deepEqual(runIds, [runId]);
    return { filter: 'pass', view: 'verification', runIds };
  });
  await record('runs', 'recorded run detail', async () => {
    await page.getByRole('table', { name: 'Runs grouped by verification' })
      .locator(`a[href="#/run/${runId}"]`).click({ timeout });
    await page.getByTestId('run-summary').waitFor({ timeout });
    await page.waitForURL(`${base}#/run/${runId}`, { timeout });
    return { route: new URL(page.url()).hash, filterInDetailRoute: null };
  });

  // The Runs row link above opens run evidence. The chart-level interaction
  // required by UI-29 cannot bind to that link or to the Runs view selector.
  await record('overview', 'pinned shared UI-29 assertion', async () => {
    // From the existing tab, another hash navigation returns no HTTP response.
    const helperPage = await page.context().newPage();
    return assertAnalyticsBreakdowns(helperPage, { inventory, routes: { overview } });
  });
  console.log(JSON.stringify(findings));
  if (findings.some(({ status }) => status === 'fail')) process.exitCode = 1;
} finally {
  await browser.close();
}
