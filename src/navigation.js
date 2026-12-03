export const sections = {
  home: { label: 'Home', icon: 'home', items: [] },
  'contracts-documents': {
    label: 'Contracts & documents',
    icon: 'contracts',
    items: [
      { id: 'contracts-view-contracts', label: 'View contracts' },
      { id: 'contracts-view-documents', label: 'View documents' },
      { id: 'contracts-sign-documents', label: 'Sign documents', badge: '2' },
    ],
  },
  invoices: {
    label: 'Invoices',
    icon: 'invoices',
    items: [
      { id: 'invoices-open', label: 'Open invoices' },
      { id: 'invoices-closed', label: 'Closed invoices' },
      { id: 'invoices-management', label: 'Invoice management' },
    ],
  },
  reports: {
    label: 'Reports',
    icon: 'reports',
    items: [
      { id: 'reports-view', label: 'View reports' },
      { id: 'reports-personalize-columns', label: 'Personalize column headers' },
      { id: 'reports-upload-data', label: 'Upload personalized data' },
      { id: 'reports-settlement-archive', label: 'Settlement report archive' },
    ],
  },
  'assets-requests': {
    label: 'Assets & requests',
    icon: 'assets',
    items: [
      { id: 'assets-view', label: 'View assets' },
      { id: 'assets-start-request', label: 'Start an asset request' },
      { id: 'assets-requests', label: 'Asset requests' },
      { id: 'assets-maintenance', label: 'Asset maintenance' },
    ],
  },
  'user-maintenance': { label: 'User maintenance', icon: 'user', items: [] },
  support: { label: 'Support', icon: 'support', items: [] },
  administration: {
    label: 'Administration',
    icon: 'settings',
    items: [
      { id: 'admin-account-settings', label: 'Account settings' },
      { id: 'admin-settlement-upload', label: 'Settlement upload' },
      { id: 'admin-country-restriction', label: 'Country restriction' },
    ],
  },
};

export const sectionOrder = Object.keys(sections);
