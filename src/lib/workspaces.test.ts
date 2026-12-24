import { describe, expect, it } from 'vitest';
import {
  countWorkspaceCards,
  normalizeWorkspaces,
  WORKSPACE_MAX,
  WORKSPACE_UNCLASSIFIED_ID,
} from './workspaces';

describe('normalizeWorkspaces', () => {
  it('keeps valid workspaces and drops malformed entries', () => {
    const result = normalizeWorkspaces([
      { id: 'media', name: ' 媒体 ', categoryIds: ['a', 'a', 'b'] },
      { id: '', name: '无效', categoryIds: ['a'] },
      { id: 'media', name: '重复', categoryIds: ['c'] },
      { id: 'ops', name: '', categoryIds: [] },
      'bad',
      null,
      { id: 'work', name: '工作', categoryIds: [1, 'c', ''] },
    ]);
    expect(result).toEqual([
      { id: 'media', name: '媒体', categoryIds: ['a', 'b'] },
      { id: 'work', name: '工作', categoryIds: ['c'] },
    ]);
  });

  it('caps the number of workspaces', () => {
    const input = Array.from({ length: WORKSPACE_MAX + 5 }, (_, i) => ({
      id: `p${i}`,
      name: `页面 ${i}`,
      categoryIds: [],
    }));
    expect(normalizeWorkspaces(input)).toHaveLength(WORKSPACE_MAX);
  });

  it('returns empty list for non-array input', () => {
    expect(normalizeWorkspaces(null)).toEqual([]);
    expect(normalizeWorkspaces('x')).toEqual([]);
  });
});

describe('countWorkspaceCards', () => {
  it('counts selected categories and unclassified cards', () => {
    const categories = [
      { id: 'a', cards: [1, 2] },
      { id: 'b', cards: [1] },
    ];
    expect(
      countWorkspaceCards(
        {
          id: 'all-media',
          name: '媒体',
          categoryIds: ['a', WORKSPACE_UNCLASSIFIED_ID],
        },
        categories,
        3,
      ),
    ).toBe(5);
  });
});
