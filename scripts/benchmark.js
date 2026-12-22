const { performance } = require('node:perf_hooks');
const app = require('../server');

async function run() {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const t0 = performance.now();
  await fetch(`${baseUrl}/api/items?category=all`);
  const coldMs = performance.now() - t0;

  const iterations = 50;
  const t1 = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await fetch(`${baseUrl}/api/items?category=all`);
  }
  const warmAvgMs = (performance.now() - t1) / iterations;

  console.log(`Cold (Cache MISS): ${coldMs.toFixed(2)} ms`);
  console.log(`Warm Avg (Cache HIT, ${iterations} reqs): ${warmAvgMs.toFixed(2)} ms`);

  await new Promise((resolve) => server.close(resolve));
}

run();
