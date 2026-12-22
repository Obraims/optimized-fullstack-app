let csrfToken = '';
let currentItems = [];

const cacheBadge = document.getElementById('cacheBadge');
const itemsList = document.getElementById('itemsList');
const filterCategory = document.getElementById('filterCategory');
const itemForm = document.getElementById('itemForm');
const loadAnalyticsBtn = document.getElementById('loadAnalyticsBtn');
const analyticsPanel = document.getElementById('analyticsPanel');

async function fetchCsrfToken() {
  const res = await fetch('/api/csrf-token');
  const data = await res.json();
  csrfToken = data.csrfToken;
}

async function loadItems() {
  const cat = encodeURIComponent(filterCategory.value);
  const res = await fetch(`/api/items?category=${cat}`);
  cacheBadge.textContent = `Cache: ${res.headers.get('X-Cache') || 'NONE'}`;
  const data = await res.json();
  currentItems = data.items || [];
  renderItems();
}

function renderItems() {
  itemsList.innerHTML = '';
  currentItems.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <div class="item-top">
        <strong>${item.title}</strong>
        <button class="del-btn" title="Delete">✕</button>
      </div>
      <div class="badge">${item.category} · ${item.priority}</div>
    `;
    card.querySelector('.del-btn').addEventListener('click', async () => {
      await fetch(`/api/items/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': csrfToken },
      });
      await loadItems();
    });
    itemsList.appendChild(card);
  });
}

itemForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = document.getElementById('titleInput').value.trim();
  const category = document.getElementById('categoryInput').value;
  const priority = document.getElementById('priorityInput').value;
  if (!title) return;

  await fetch('/api/items', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify({ title, category, priority }),
  });

  document.getElementById('titleInput').value = '';
  await loadItems();
});

filterCategory.addEventListener('change', loadItems);

// Code-splitting & Lazy Loading: only fetch analytics.js when requested
loadAnalyticsBtn.addEventListener('click', async () => {
  const { renderAnalytics } = await import('/analytics.js');
  renderAnalytics(analyticsPanel, currentItems);
});

await fetchCsrfToken();
await loadItems();
