import { describe, expect, it } from 'vitest';
import {
  type CardUsageRecord,
  getFrequentCardIds,
  getRecentCardIds,
  recordCardUsage,
} from './card-usage';

describe('card usage tracking', () => {
  it('counts clicks and moves the card to most recent', () => {
    let records = recordCardUsage([], 'a', 100);
    records = recordCardUsage(records, 'b', 200);
    records = recordCardUsage(records, 'a', 300);
    expect(records).toEqual([
      { id: 'a', count: 2, lastAt: 300 },
      { id: 'b', count: 1, lastAt: 200 },
    ]);
    expect(getRecentCardIds(records)).toEqual(['a', 'b']);
  });

  it('ranks frequent cards by count, then recency', () => {
    const records = recordCardUsage(
      recordCardUsage(recordCardUsage([], 'a', 10), 'b', 20),
      'c',
      30,
    );
    expect(getFrequentCardIds(records)).toEqual(['c', 'b', 'a']);
  });

  it('respects the limit', () => {
    let records: CardUsageRecord[] = [];
    for (let i = 0; i < 10; i++) {
      records = recordCardUsage(records, `card-${i}`, i + 1);
    }
    expect(getRecentCardIds(records, 3)).toEqual([
      'card-9',
      'card-8',
      'card-7',
    ]);
  });
});
