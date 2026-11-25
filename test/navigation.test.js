import { test } from 'node:test';
import { deepStrictEqual } from 'node:assert';
import { filterItems, sections } from '../src/navigation.js';

test('filtering is case-insensitive and ignores surrounding whitespace', () => {
  deepStrictEqual(filterItems(sections.overview.items, '  ACT  '), ['Activity']);
});

test('empty and unmatched queries return the expected items', () => {
  deepStrictEqual(filterItems(['One', 'Two'], ''), ['One', 'Two']);
  deepStrictEqual(filterItems(['One', 'Two'], 'missing'), []);
});
