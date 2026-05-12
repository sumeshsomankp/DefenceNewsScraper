// ── Supabase config ──────────────────────────────────────────────────────
// Fill these in after creating your Supabase project.
// The anon key is safe to commit — it is read-only by design (enforced by RLS).
const SUPABASE_URL = "https://gbbowfspjrpznpzjzxml.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_4Dzl56eD3wH7xA-PaphfnA_xweU1kUc";

const PAGE_SIZE = 25;

// ── State ────────────────────────────────────────────────────────────────
let currentPage = 0;
let activeSource = "all";
let totalCount = 0;
let sourceColorMap = {};
let colorIndex = 0;

// ── Supabase REST helpers ────────────────────────────────────────────────
async function queryArticles(page, source) {
  const offset = page * PAGE_SIZE;
  const params = new URLSearchParams({
    select: "title,url,summary,source_name,published_at",
    order: "published_at.desc",
    offset: String(offset),
    limit: String(PAGE_SIZE),
  });

  if (source !== "all") {
    params.set("source_name", `eq.${source}`);
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/articles?${params}`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      Prefer: "count=exact",
    },
  });

  if (!res.ok) throw new Error(`Supabase error ${res.status}`);

  const contentRange = res.headers.get("Content-Range") || "";
  const total = parseInt(contentRange.split("/")[1] || "0", 10);
  const articles = await res.json();
  return { articles, total };
}

async function querySources() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/articles?select=source_name&order=source_name.asc`,
    {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    }
  );
  if (!res.ok) return [];
  const rows = await res.json();
  return [...new Set(rows.map((r) => r.source_name))];
}

// ── Rendering ────────────────────────────────────────────────────────────
function badgeClass(sourceName) {
  if (!(sourceName in sourceColorMap)) {
    sourceColorMap[sourceName] = `badge-${colorIndex % 10}`;
    colorIndex++;
  }
  return sourceColorMap[sourceName];
}

function formatDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  const now = Date.now();
  const diff = now - date.getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function renderArticles(articles) {
  const grid = document.getElementById("articles-grid");

  if (!articles.length) {
    grid.innerHTML = `<div class="empty-state"><p>No articles found.</p></div>`;
    return;
  }

  grid.innerHTML = articles
    .map(
      (a) => `
    <article class="article-card" role="listitem">
      <div class="card-meta">
        <span class="source-badge ${badgeClass(a.source_name)}">${escHtml(a.source_name)}</span>
        <time class="article-date" datetime="${escHtml(a.published_at || "")}">${formatDate(a.published_at)}</time>
      </div>
      <a class="article-title" href="${escHtml(a.url)}" target="_blank" rel="noopener noreferrer">
        ${escHtml(a.title)}
      </a>
      ${a.summary ? `<p class="article-summary">${escHtml(a.summary)}</p>` : ""}
    </article>`
    )
    .join("");
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderPagination(total, page) {
  const nav = document.getElementById("pagination");
  const totalPages = Math.ceil(total / PAGE_SIZE);
  if (totalPages <= 1) { nav.innerHTML = ""; return; }

  const btn = (label, targetPage, disabled = false, active = false) =>
    `<button class="page-btn${active ? " active" : ""}" data-page="${targetPage}" ${disabled ? "disabled" : ""}>${label}</button>`;

  const ellipsis = `<span class="page-ellipsis">…</span>`;

  let pages = [];
  pages.push(btn("&lsaquo;", page - 1, page === 0));

  const delta = 2;
  const range = [];
  for (let i = Math.max(0, page - delta); i <= Math.min(totalPages - 1, page + delta); i++) {
    range.push(i);
  }

  if (range[0] > 0) {
    pages.push(btn("1", 0));
    if (range[0] > 1) pages.push(ellipsis);
  }
  range.forEach((p) => pages.push(btn(p + 1, p, false, p === page)));
  if (range[range.length - 1] < totalPages - 1) {
    if (range[range.length - 1] < totalPages - 2) pages.push(ellipsis);
    pages.push(btn(totalPages, totalPages - 1));
  }

  pages.push(btn("&rsaquo;", page + 1, page >= totalPages - 1));

  nav.innerHTML = pages.join("");
  nav.querySelectorAll(".page-btn:not([disabled])").forEach((b) => {
    b.addEventListener("click", () => loadPage(parseInt(b.dataset.page, 10)));
  });
}

function renderSourceFilters(sources) {
  const container = document.getElementById("source-filters");
  const allBtn = container.querySelector('[data-source="all"]');
  sources.forEach((src) => {
    const btn = document.createElement("button");
    btn.className = "filter-btn";
    btn.dataset.source = src;
    btn.textContent = src;
    container.appendChild(btn);
  });

  container.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;
    container.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeSource = btn.dataset.source;
    loadPage(0);
  });
}

function setLastUpdated() {
  const el = document.getElementById("last-updated");
  el.textContent = `Updated ${new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
}

// ── Data loading ─────────────────────────────────────────────────────────
async function loadPage(page) {
  currentPage = page;
  const grid = document.getElementById("articles-grid");
  grid.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Loading…</p></div>`;
  window.scrollTo({ top: 0, behavior: "smooth" });

  try {
    const { articles, total } = await queryArticles(page, activeSource);
    totalCount = total;
    renderArticles(articles);
    renderPagination(total, page);
  } catch (err) {
    grid.innerHTML = `<div class="error-state"><p>Failed to load articles. Check your Supabase config.</p><p style="font-size:0.75rem;margin-top:0.5rem">${escHtml(err.message)}</p></div>`;
    console.error(err);
  }
}

async function init() {
  setLastUpdated();
  const sources = await querySources().catch(() => []);
  if (sources.length) renderSourceFilters(sources);
  await loadPage(0);
}

init();
