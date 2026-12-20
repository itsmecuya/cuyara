const DEFAULT_CONCURRENCY = Math.max(1, Math.min(8, Number(process.env.MEDIA_CONCURRENCY) || 2));

let active = 0;
let processed = 0;
let failed = 0;
let totalWaitMs = 0;
const queue = [];

function pump() {
  while (active < DEFAULT_CONCURRENCY && queue.length > 0) {
    const job = queue.shift();
    active += 1;
    totalWaitMs += Date.now() - job.enqueuedAt;
    Promise.resolve()
      .then(() => job.fn())
      .then((result) => {
        processed += 1;
        job.resolve(result);
      })
      .catch((err) => {
        failed += 1;
        job.reject(err);
      })
      .finally(() => {
        active -= 1;
        pump();
      });
  }
}

export function runWithMediaLimit(fn, label = "media") {
  return new Promise((resolve, reject) => {
    queue.push({ fn, label, enqueuedAt: Date.now(), resolve, reject });
    pump();
  });
}

export function getMediaQueueStatus() {
  return {
    ok: true,
    concurrency: DEFAULT_CONCURRENCY,
    active,
    queued: queue.length,
    processed,
    failed,
    avgWaitMs: processed + failed > 0 ? Math.round(totalWaitMs / (processed + failed)) : 0,
  };
}
