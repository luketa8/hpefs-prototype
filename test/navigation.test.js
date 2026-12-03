import { test } from 'node:test';
import { deepStrictEqual } from 'node:assert';
import { sectionOrder, sections } from '../src/navigation.js';

test('navigation sections and page labels match the HPEFS menu schema', () => {
  deepStrictEqual(
    sectionOrder.map(id => [
      sections[id].label,
      sections[id].icon,
      sections[id].items.map(item => item.label),
    ]),
    [
      ['Home', 'home', []],
      ['Contracts & documents', 'contracts', ['View contracts', 'View documents', 'Sign documents']],
      ['Invoices', 'invoices', ['Open invoices', 'Closed invoices', 'Invoice management']],
      ['Reports', 'reports', ['View reports', 'Personalize column headers', 'Upload personalized data', 'Settlement report archive']],
      ['Assets & requests', 'assets', ['View assets', 'Start an asset request', 'Asset requests', 'Asset maintenance']],
      ['User maintenance', 'user', []],
      ['Support', 'support', []],
      ['Administration', 'settings', ['Account settings', 'Settlement upload', 'Country restriction']],
    ],
  );
  deepStrictEqual(sections['contracts-documents'].items[2].badge, '2');
});
