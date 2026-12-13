import type { StoryDocument } from '../contracts/story'
import type { TimelineEvent } from '../contracts/timeline'

export function sortByOrder<T>(items: readonly T[], getOrder: (item: T) => number): T[] {
  return [...items].sort((left, right) => getOrder(left) - getOrder(right))
}

export function sortStoryDocuments(documents: readonly StoryDocument[]): StoryDocument[] {
  return sortByOrder(documents, (document) => document.sortOrder)
}

export function sortTimelineEvents(events: readonly TimelineEvent[]): TimelineEvent[] {
  return sortByOrder(events, (event) => event.sortIndex)
}

export function nextSortOrder<T>(items: readonly T[], getOrder: (item: T) => number): number {
  return items.reduce((max, item) => Math.max(max, getOrder(item)), -1) + 1
}
