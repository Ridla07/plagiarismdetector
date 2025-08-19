/* ---------- Utilities ---------- */
function readFileContent(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = e => reject(e);
    reader.readAsText(file);
  });
}

function tokenize(text) {
  // words only, lowercase
  return (text.toLowerCase().match(/\b[a-z0-9']+\b/g) || []);
}

function ngrams(words, n) {
  const grams = [];
  for (let i = 0; i <= words.length - n; i++) {
    grams.push(words.slice(i, i + n).join(' '));
  }
  return grams;
}

function intersection(aSet, bSet) {
  const out = [];
  for (const v of aSet) if (bSet.has(v)) out.push(v);
  return out;
}

function jaccardSimilarity(setA, setB) {
  const inter = intersection(setA, setB).length;
  const union = new Set([...setA, ...setB]).size || 1;
  return inter / union;
}

function nowISO() {
  const d = new Date();
  return d.toISOString();
}

/* ---------- Global: holds last result for Save Report ---------- */
let LAST_REPORT = null;

/* ---------- Checker: file upload similarity ---------- */
async function checkPlagiarism() {
  const file1 = document.getElementById('file1')?.files?.[0];
  const file2 = document.getElementById('file2')?.files?.[0];
  const resultEl = document.getElementById('result');

  if (!file1 || !file2) {
    if (resultEl) resultEl.textContent = 'Please select both .txt files.';
    return;
  }

  try {
    const [text1, text2] = await Promise.all([
      readFileContent(file1),
      readFileContent(file2),
    ]);

    // Tokenize
    const w1 = tokenize(text1);
    const w2 = tokenize(text2);

    // Word-level Jaccard
    const wordSet1 = new Set(w1);
    const wordSet2 = new Set(w2);
    const wordJaccard = jaccardSimilarity(wordSet1, wordSet2);

    // N-gram Jaccard (more strict) — default n=5
    const N = 5;
    const g1 = new Set(ngrams(w1, N));
    const g2 = new Set(ngrams(w2, N));
    const ngramJaccard = jaccardSimilarity(g1, g2);

    // Collect example common n-grams (up to 10)
    const commonPhrases = intersection(g1, g2).slice(0, 10);

    const wordSimPct = (wordJaccard * 100).toFixed(2);
    const ngramSimPct = (ngramJaccard * 100).toFixed(2);

    const summary = [
      `Word-level similarity: ${wordSimPct}%`,
      `(${w1.length} vs ${w2.length} words)`,
      `N-gram (n=${N}) similarity: ${ngramSimPct}%`,
      commonPhrases.length
        ? `Examples of common phrases (top ${commonPhrases.length}): “${commonPhrases.join('” • “')}”`
        : 'No common 5-word phrases found.'
    ].join('\n');

    if (resultEl) {
      resultEl.style.whiteSpace = 'pre-wrap';
      resultEl.textContent = summary;
    }

    // Save state for "Save Report"
    LAST_REPORT = {
      id: crypto.randomUUID?.() || ('id_' + Math.random().toString(36).slice(2)),
      createdAt: nowISO(),
      file1Name: file1.name,
      file2Name: file2.name,
      wordCount1: w1.length,
      wordCount2: w2.length,
      wordJaccard: +wordSimPct,
      ngramJaccard: +ngramSimPct,
      n: N,
      commonPhrases,
    };
  } catch (e) {
    if (resultEl) resultEl.textContent = 'Error reading files. Make sure they are plain .txt.';
    console.error(e);
  }
}

/* ---------- Save report to localStorage ---------- */
function saveReport() {
  if (!LAST_REPORT) {
    alert('Run a check first, then try saving the report.');
    return;
  }
  const KEY = 'pc_reports';
  const maxReports = 25;
  const existing = JSON.parse(localStorage.getItem(KEY) || '[]');
  existing.unshift(LAST_REPORT);
  if (existing.length > maxReports) existing.length = maxReports;
  localStorage.setItem(KEY, JSON.stringify(existing));
  alert('Report saved! Check the Reports page.');
}

/* ---------- Highlighter (paste text side-by-side) ---------- */
function highlightText() {
  const t1 = document.getElementById('text1')?.value || '';
  const t2 = document.getElementById('text2')?.value || '';
  const out = document.getElementById('highlighted');
  if (!t1.trim() || !t2.trim()) {
    if (out) out.innerHTML = '<p>Please paste text in both boxes.</p>';
    return;
  }

  const words1 = tokenize(t1);
  const words2 = tokenize(t2);

  // Common words (filter short tokens to avoid noise)
  const minLen = 4;
  const set1 = new Set(words1.filter(w => w.length >= minLen));
  const set2 = new Set(words2.filter(w => w.length >= minLen));
  const common = new Set(intersection(set1, set2));

  // Build regex that matches any common word as a whole word
  if (common.size === 0) {
    out.innerHTML = '<p>No notable overlaps found to highlight.</p>';
    return;
  }

  // Sort by length desc to avoid partial overlaps in regex alternation
  const tokens = Array.from(common).sort((a, b) => b.length - a.length)
    .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); // escape

  const re = new RegExp(`\\b(${tokens.join('|')})\\b`, 'gi');

  const marked1 = t1.replace(re, m => `<mark class="hit">${m}</mark>`);
  const marked2 = t2.replace(re, m => `<mark class="hit">${m}</mark>`);

  out.innerHTML = `
    <div class="hl-grid">
      <div>
        <h3>Text 1</h3>
        <div class="hl-box">${marked1}</div>
      </div>
      <div>
        <h3>Text 2</h3>
        <div class="hl-box">${marked2}</div>
      </div>
    </div>
    <p class="hl-meta">Highlighted ${common.size} common words (≥ ${minLen} letters).</p>
  `;
}

/* ---------- Export helpers for reports page (optional use) ---------- */
function _formatPercent(v) { return (Math.round(v * 100) / 100).toFixed(2) + '%'; }
