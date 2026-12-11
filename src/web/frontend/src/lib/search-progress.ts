import type { SearchProgress } from './search-queries';
import type { RetryProgress } from '../../../../shared/retry.ts';

// Count completed pages within the current query. A query may finish below its limit.
export function searchProgressPercent(progress: SearchProgress, retry: RetryProgress | null): number {
  const { completed, total, currentQuery } = progress;
  if (total <= 0) return 0;
  if (completed >= total) return 100;
  let queryFraction = progress.limit ? (progress.received ?? 0) / progress.limit : 0;
  if (retry && currentQuery !== null) {
    const maxRetries = Math.max(0, retry.maxRetries);
    const attemptsUsed = Math.min(maxRetries, Math.max(0, retry.attempt));
    queryFraction += (1 - queryFraction) * attemptsUsed / (maxRetries + 1);
  }
  return (completed + queryFraction) / total * 100;
}
