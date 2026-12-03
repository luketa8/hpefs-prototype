const cases = [
  { number: 'CS-104298', title: 'Unable to download invoice statement', account: 'Acme Manufacturing', status: 'In progress', updated: '12 Oct 2026', created: '10 Oct 2026' },
  { number: 'CS-104301', title: 'Update billing contact', account: 'Northstar Industries', status: 'Waiting on support', updated: '11 Oct 2026', created: '09 Oct 2026' },
  { number: 'CS-104303', title: 'Request an agreement copy', account: 'Unassigned Account', status: 'Waiting on you', updated: '10 Oct 2026', created: '08 Oct 2026' },
  { number: 'CS-104305', title: 'End-of-lease return status', account: 'Ridgeway Services', status: 'New', updated: '09 Oct 2026', created: '09 Oct 2026' },
  { number: 'CS-104309', title: 'Question about an invoice line item', account: 'Acme Manufacturing', status: 'In progress', updated: '08 Oct 2026', created: '08 Oct 2026' },
  { number: 'CS-104312', title: 'Support Hub access issue', account: 'Westbridge Systems', status: 'Waiting on support', updated: '07 Oct 2026', created: '06 Oct 2026' },
  { number: 'CS-104317', title: 'Request a contract schedule', account: 'Northstar Industries', status: 'In progress', updated: '05 Oct 2026', created: '04 Oct 2026' },
  { number: 'CS-104320', title: 'Question about an asset return', account: 'Ridgeway Services', status: 'Waiting on you', updated: '03 Oct 2026', created: '02 Oct 2026' },
  { number: 'CS-104322', title: 'Duplicate invoice review', account: 'Acme Manufacturing', status: 'Resolved', updated: '02 Oct 2026', created: '30 Sep 2026', rating: 5 },
  { number: 'CS-104325', title: 'Data export request', account: 'Westbridge Systems', status: 'Closed', updated: '01 Oct 2026', created: '29 Sep 2026', rating: 0 },
];

export function initializeCases() {
  const search = document.querySelector('#cases-search');
  const rows = document.querySelector('#cases-rows');
  const filters = [...document.querySelectorAll('[data-case-status]')];
  const pageSize = document.querySelector('#cases-page-size');
  const pages = document.querySelector('#cases-pages');
  const previous = document.querySelector('#cases-previous');
  const next = document.querySelector('#cases-next');
  const summary = document.querySelector('#cases-summary');
  const sortButtons = [...document.querySelectorAll('[data-case-sort]')];
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  let status = 'all';
  let sortColumn = 'updated';
  let sortDirection = 'descending';
  let page = 1;
  let pageCount = 1;
  let resultCount = cases.length;
  let announcementTimer;

  function announceResults() {
    document.querySelector('#cases-status').textContent = `${resultCount} ${resultCount === 1 ? 'case' : 'cases'} found. ${summary.textContent}.`;
  }

  function render(announce = false) {
    window.clearTimeout(announcementTimer);
    const query = search.value.trim().toLowerCase();
    const filtered = cases.filter(item => {
      const closed = item.status === 'Closed' || item.status === 'Resolved';
      return (status === 'all' || (status === 'closed' ? closed : !closed))
        && [item.number, item.title, item.account, item.status, item.updated, item.created]
          .some(value => value.toLowerCase().includes(query));
    });
    filtered.sort((left, right) => {
      const a = left[sortColumn];
      const b = right[sortColumn];
      if (sortColumn === 'rating') {
        if (!a || !b) return a ? -1 : b ? 1 : 0;
        return (a - b) * (sortDirection === 'ascending' ? 1 : -1);
      }
      const comparison = sortColumn === 'updated' || sortColumn === 'created'
        ? Date.parse(`${a} 00:00:00 GMT`) - Date.parse(`${b} 00:00:00 GMT`)
        : collator.compare(a, b);
      return comparison * (sortDirection === 'ascending' ? 1 : -1);
    });
    const size = Number(pageSize.value);
    resultCount = filtered.length;
    pageCount = Math.max(1, Math.ceil(filtered.length / size));
    page = Math.min(page, pageCount);
    rows.replaceChildren();
    for (const item of filtered.slice((page - 1) * size, page * size)) {
      const row = document.createElement('tr');
      for (const [index, value] of [item.number, item.title, item.account, item.status, item.updated, item.rating, item.created].entries()) {
        const cell = document.createElement(index === 0 ? 'th' : 'td');
        if (index === 0) cell.scope = 'row';
        if (index === 5 && value !== undefined) {
          cell.className = 'cases-rating';
          const stars = document.createElement('span');
          stars.setAttribute('aria-hidden', 'true');
          stars.textContent = value === 5 ? '\u2605\u2605\u2605\u2605\u2605' : '\u2606\u2606\u2606\u2606\u2606';
          const description = document.createElement('span');
          description.className = 'sr-only';
          description.textContent = value === 0 ? 'Not yet rated' : 'Rated 5 out of 5';
          cell.append(stars, description);
        } else cell.textContent = value ?? '';
        row.append(cell);
      }
      rows.append(row);
    }
    document.querySelector('#cases-empty').hidden = filtered.length > 0;
    const start = filtered.length ? (page - 1) * size + 1 : 0;
    summary.textContent = `Showing ${start}-${Math.min(page * size, filtered.length)} of ${filtered.length} items`;
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.caseStatus === status)));
    previous.disabled = page === 1;
    next.disabled = page === pageCount;
    pages.replaceChildren();
    for (let number = 1; number <= pageCount; number += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = String(number);
      button.setAttribute('aria-label', `Page ${number}`);
      if (number === page) button.setAttribute('aria-current', 'page');
      button.addEventListener('click', () => {
        page = number;
        render(true);
        pages.querySelector('[aria-current="page"]').focus();
      });
      pages.append(button);
    }
    if (announce) announceResults();
  }

  search.addEventListener('input', () => {
    page = 1;
    render();
    announcementTimer = window.setTimeout(announceResults, 500);
  });
  sortButtons.forEach(button => button.addEventListener('click', () => {
    const column = button.dataset.caseSort;
    sortDirection = column === sortColumn && sortDirection === 'ascending' ? 'descending' : 'ascending';
    sortColumn = column;
    sortButtons.forEach(item => {
      if (item === button) item.parentElement.setAttribute('aria-sort', sortDirection);
      else item.parentElement.removeAttribute('aria-sort');
    });
    page = 1;
    render();
    document.querySelector('#cases-status').textContent = `Sorted by ${button.textContent}, ${sortDirection}. ${summary.textContent}.`;
  }));
  pageSize.addEventListener('change', () => { page = 1; render(true); });
  filters.forEach(button => button.addEventListener('click', () => {
    status = button.dataset.caseStatus;
    page = 1;
    render(true);
  }));
  previous.addEventListener('click', () => {
    page -= 1;
    render(true);
    if (previous.disabled) pages.querySelector('[aria-current="page"]').focus();
  });
  next.addEventListener('click', () => {
    page += 1;
    render(true);
    if (next.disabled) pages.querySelector('[aria-current="page"]').focus();
  });
  render();
}
