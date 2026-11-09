// Client-side filtering and sorting for the reviewer queue (plan step 4.5).
// Pure functions over the queue the hook already loaded; nothing is fetched.

import type { ReviewQueueItem } from '@/hooks/use-role-home-data';

export type QueueSort = 'oldest' | 'newest';

export interface QueueFilters {
  /** A criterion ID, or null for every criterion. */
  criterionId: string | null;
  sort: QueueSort;
}

export const DEFAULT_QUEUE_FILTERS: QueueFilters = { criterionId: null, sort: 'oldest' };

export const QUEUE_SORT_LABELS: Record<QueueSort, string> = {
  oldest: 'Oldest first',
  newest: 'Newest first',
};

function submittedTime(item: ReviewQueueItem) {
  return new Date(item.submittedAt).getTime();
}

/** The queue narrowed to one criterion and sorted by submitted date. Never mutates the input. */
export function applyQueueFilters(queue: readonly ReviewQueueItem[], filters: QueueFilters): ReviewQueueItem[] {
  const direction = filters.sort === 'oldest' ? 1 : -1;
  return queue
    .filter((item) => filters.criterionId === null || item.criterionId === filters.criterionId)
    .sort((a, b) => direction * (submittedTime(a) - submittedTime(b)) || a.id.localeCompare(b.id));
}

/** One option per criterion in the queue, sorted by name. */
export function queueCriterionOptions(queue: readonly ReviewQueueItem[]): { id: string; name: string }[] {
  const byId = new Map<string, string>();
  for (const item of queue) byId.set(item.criterionId, item.criterionName);
  return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The oldest submission this reviewer can open: its own held review or an
 * unheld one. Another reviewer's held submission is never "next".
 * TODO(design): the frames don't say whether the reviewer's own held review
 * should come first.
 */
export function nextInQueue(queue: readonly ReviewQueueItem[]): ReviewQueueItem | undefined {
  return applyQueueFilters(queue, DEFAULT_QUEUE_FILTERS).find((item) => !item.heldBy || item.heldBy.self);
}

export function isHeldByAnotherReviewer(item: ReviewQueueItem): boolean {
  return !!item.heldBy && !item.heldBy.self;
}

/** The count line under the filter row ("6 in queue", "0 waiting", "2 matches"). */
export function queueCountLabel(total: number, shown: number, filtered: boolean): string {
  if (filtered) return `${shown} ${shown === 1 ? 'match' : 'matches'}`;
  return total === 0 ? '0 waiting' : `${total} in queue`;
}
