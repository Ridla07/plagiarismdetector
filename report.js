const KEY = 'pc_reports';

function loadReports() {
  const container = document.getElementById('reports');
  const data = JSON.parse(localStorage.getItem(KEY) || '[]');

  if (!container) return;

  if (!data.length) {
    container.innerHTML = '<p>No reports saved yet.</p>';
    return;
  }

  const cards = data.map((r, idx) => {
    return `
      <div class="card">
        <div class="card-top">
          <div>
            <div class="card-title">Report #${data.length - idx}</div>
            <div class="card-sub">Created: ${new Date(r.createdAt).toLocaleString()}</div>
            <div class="card-sub">Files: <strong>${r.file1Name}</strong> vs <strong>${r.file2Name}</strong></div>
          </div>
          <div class="badges">
            <span class="badge">Word Sim: ${r.wordJaccard?.toFixed(2)}%</span>
            <span class="badge">N-gram (n=${r.n}) Sim: ${r.ngramJaccard?.toFixed(2)}%</span>
          </div>
        </div>

        ${r.commonPhrases?.length
          ? `<details>
               <summary>Common phrases (top ${r.commonPhrases.length})</summary>
               <ul class="phrases">${r.commonPhrases.map(p => `<li>“${p}”</li>`).join('')}</ul>
             </details>`
          : '<div class="card-sub">No common phrases recorded.</div>'}

        <div class="card-actions">
          <button class="btn" data-action="download" data-id="${r.id}">Download JSON</button>
          <button class="btn danger" data-action="delete" data-id="${r.id}">Delete</button>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="toolbar">
      <button class="btn" id="clearAll">Clear All</button>
    </div>
    ${cards}
  `;

  // Attach handlers
  document.getElementById('clearAll')?.addEventListener('click', clearAll);

  container.querySelectorAll('button[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', () => deleteReport(btn.dataset.id));
  });

  container.querySelectorAll('button[data-action="download"]').forEach(btn => {
    btn.addEventListener('click', () => downloadReport(btn.dataset.id));
  });
}

function deleteReport(id) {
  const data = JSON.parse(localStorage.getItem(KEY) || '[]');
  const next = data.filter(r => r.id !== id);
  localStorage.setItem(KEY, JSON.stringify(next));
  loadReports();
}

function clearAll() {
  if (!confirm('Delete all saved reports?')) return;
  localStorage.removeItem(KEY);
  loadReports();
}

function downloadReport(id) {
  const data = JSON.parse(localStorage.getItem(KEY) || '[]');
  const item = data.find(r => r.id === id);
  if (!item) return;
  const blob = new Blob([JSON.stringify(item, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `plagiarism-report-${item.id}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

document.addEventListener('DOMContentLoaded', loadReports);
