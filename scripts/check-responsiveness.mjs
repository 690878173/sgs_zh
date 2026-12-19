import { createHarness, container } from './test-harness.mjs';

const h = await createHarness({ original: process.argv.includes('--original'), realTimers: true });
const results = container();
h.api.renderSoundResults(results, '', 10);
setTimeout(() => {
  console.log(JSON.stringify({ responsive: true, message: results.innerHTML }));
}, 50);
