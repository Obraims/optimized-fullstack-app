export function renderAnalytics(container, items) {
  const byCategory = items.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {});

  container.classList.remove('hidden');
  container.innerHTML = `
    <h3>Lazy-Loaded Analytics</h3>
    <p style="color:#94a3b8;font-size:0.85rem;margin:6px 0 10px;">
      This module was dynamically imported on demand via ES Module code splitting.
    </p>
    <ul>
      ${Object.entries(byCategory)
        .map(([cat, count]) => `<li><strong>${cat}</strong>: ${count} item(s)</li>`)
        .join('')}
    </ul>
  `;
}
