// Replace these neutral navigation labels with the new application's structure.
export const sections = {
  overview: { label: 'Overview', group: 'Explore', items: ['Getting started', 'Activity', 'Updates'] },
  workspace: { label: 'Workspace', group: 'Work', items: ['Projects', 'Items', 'Settings'] },
  resources: { label: 'Resources', group: 'Reference', items: ['Guides', 'Support'] }
};

export function filterItems(items, query) {
  const term = query.trim().toLocaleLowerCase();
  return items.filter(item => item.toLocaleLowerCase().includes(term));
}
