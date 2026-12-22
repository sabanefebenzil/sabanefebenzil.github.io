/* =====================================================================
   sabanefebenzil.dev — Bağımsız Blog Modülü (blog.html)
   Okuma İlerleme Çubuğu, Kopyalanabilir Kod Blokları, TR/EN Dil Motoru,
   6 Görsel Tema, Low-End Modu ve Ortak data.js Senkronizasyonu
   ===================================================================== */

const $ = id => document.getElementById(id);
const clone = obj => JSON.parse(JSON.stringify(obj));
const store = SEB_SHELL.store;

/* =====================================================================
   1. KONFİGÜRASYON, DİL SÖZLÜĞÜ & DURUM
   ===================================================================== */
let SITE_CONFIG = clone(DEFAULT_SITE_CONFIG);
let activeCodeBlocks = [];

const blogState = {
    lang: "tr",
    category: "Tümü",
    search: "",
    activePostId: null
};

const CAT_LABELS_EN = {
    "Tümü": "All",
    "Makine & CAD": "Mechanical & CAD",
    "Donanım": "Hardware",
    "Yazılım & ROM": "Software & ROM",
    "Genel & Otomotiv": "General & Auto"
};

const tr = (key, fallback) => SEB_SHELL.t(key, fallback);
const catLabel = cat => blogState.lang === "en" ? (CAT_LABELS_EN[cat] || cat) : cat;

function loadConfigFromStorage() {
    SITE_CONFIG = clone(DEFAULT_SITE_CONFIG);
    const raw = store.get("seb_metro_config_v1");
    if (raw && raw !== "null") {
        try {
            const parsed = JSON.parse(raw);
            const defaultVer = DEFAULT_SITE_CONFIG.configVersion || 0;
            const storedVer = parsed?.configVersion || 0;
            if (parsed && parsed.fullName && Array.isArray(parsed.blogPosts) && storedVer > defaultVer) {
                SITE_CONFIG = Object.assign(clone(DEFAULT_SITE_CONFIG), parsed);
            }
        } catch {}
    }
    SITE_CONFIG.siteTexts = {
        tr: Object.assign({}, DEFAULT_SITE_CONFIG.siteTexts?.tr, SITE_CONFIG.siteTexts?.tr),
        en: Object.assign({}, DEFAULT_SITE_CONFIG.siteTexts?.en, SITE_CONFIG.siteTexts?.en)
    };
}

function handleBlogLangChange(lang) {
    blogState.lang = lang === "en" ? "en" : "tr";
    if (!blogState.activePostId) {
        document.title = tr("blogPageTitle", document.title);
    }
    if ($("blog-search-input")) $("blog-search-input").placeholder = tr("searchPh");
    renderCategoryFilters();
    renderBlogList();
    if (blogState.activePostId) openArticle(blogState.activePostId, false);
}

/* =====================================================================
   4. KATEGORİ FİLTRELERİ, ARAMA, OKUMA İLERLEMESİ & KOD BLOKLARI
   ===================================================================== */
function getBlogCategories() {
    const defaults = ["Tümü", "Makine & CAD", "Donanım", "Yazılım & ROM", "Genel & Otomotiv"];
    const extras = (SITE_CONFIG.blogPosts || []).map(p => p.category).filter(c => c && !defaults.includes(c));
    return [...defaults, ...new Set(extras)];
}

function renderCategoryFilters() {
    const el = $("blog-category-filters");
    if (!el) return;
    el.innerHTML = getBlogCategories().map(cat => `
        <button type="button" class="filter-pill ${blogState.category === cat ? "active" : ""}" onclick="setBlogCategory('${escapeHtml(cat)}')">
            ${escapeHtml(catLabel(cat))}
        </button>`).join("");
}

function setBlogCategory(cat) {
    blogState.category = cat;
    renderCategoryFilters();
    renderBlogList();
}

function renderBlogList() {
    const container = $("blog-list-container");
    if (!container) return;

    const q = blogState.search.toLowerCase().trim();
    const posts = (SITE_CONFIG.blogPosts || []).filter(p =>
        (blogState.category === "Tümü" || p.category === blogState.category) &&
        (!q || `${p.title} ${p.excerpt} ${p.content} ${p.category}`.toLowerCase().includes(q))
    );

    if (!posts.length) {
        container.innerHTML = `<div class="metro-panel"><p style="color:var(--text-secondary);">${escapeHtml(tr("noPosts"))}</p></div>`;
        return;
    }

    const byYear = {};
    for (const p of posts) {
        const yr = p.year || "2026";
        (byYear[yr] = byYear[yr] || []).push(p);
    }

    const years = Object.keys(byYear).sort((a, b) => Number(b) - Number(a));
    container.innerHTML = years.map(yr => `
        <div style="margin-bottom:24px;">
            <div class="year-badge-square" style="margin-bottom:12px;">${escapeHtml(yr)}</div>
            <div>
                ${byYear[yr].map(post => `
                    <article class="blog-row" onclick="openArticle('${escapeHtml(post.id)}')" role="button" tabindex="0"
                             onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openArticle('${escapeHtml(post.id)}');}">
                        <div class="blog-date-tile">
                            <span class="blog-day-num">${escapeHtml(post.day)}</span>
                            <span class="blog-month-lbl">${escapeHtml(post.month)}</span>
                        </div>
                        ${post.image ? `<div class="blog-thumb-box"><img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" loading="lazy" onerror="this.onerror=null;this.src='https://placehold.co/320x200/0f172a/0078D7?text=SEB+Blog'"></div>` : ""}
                        <div class="min-w-0" style="flex:1;">
                            <h3 class="blog-row-title">${escapeHtml(post.title)}</h3>
                            <p style="font-size:0.89rem;color:var(--text-secondary);margin-bottom:5px;">${escapeHtml(post.excerpt)}</p>
                            <div class="mono-sm" style="opacity:0.68;">${escapeHtml(catLabel(post.category))} · ${escapeHtml(post.year)}${post.readTime ? " · " + escapeHtml(post.readTime) : ""}</div>
                        </div>
                    </article>`).join("")}
            </div>
        </div>`).join("");
}

function renderArticleProse(rawContent) {
    activeCodeBlocks = [];
    const normalized = String(rawContent || "").replace(/\r\n/g, "\n");

    const withPlaceholders = normalized.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
        const idx = activeCodeBlocks.length;
        activeCodeBlocks.push({
            lang: (lang || "").trim().toUpperCase(),
            code: code.replace(/\n$/, "")
        });
        return `\n\n@@CODE_BLOCK_${idx}@@\n\n`;
    });

    return withPlaceholders
        .split(/\n\s*\n/)
        .map(block => {
            const trimmed = block.trim();
            if (!trimmed) return "";

            const codeMatch = trimmed.match(/^@@CODE_BLOCK_(\d+)@@$/);
            if (codeMatch) {
                const idx = Number(codeMatch[1]);
                const entry = activeCodeBlocks[idx];
                if (!entry) return "";
                const langBadge = entry.lang || tr("codeLabel");
                return `
                    <div class="article-code-box">
                        <div class="article-code-head">
                            <span class="metro-micro" style="color:var(--accent-light);">${escapeHtml(langBadge)}</span>
                            <button type="button" class="metro-flat-btn xs" onclick="copyArticleCodeBlock(${idx})">${escapeHtml(tr("copyCode"))}</button>
                        </div>
                        <pre class="article-code-pre"><code>${escapeHtml(entry.code)}</code></pre>
                    </div>`;
            }

            if (trimmed.startsWith("### ")) {
                return `<h3>${escapeHtml(trimmed.slice(4))}</h3>`;
            }

            const inlineFormatted = escapeHtml(trimmed)
                .replace(/`([^`]+)`/g, '<code style="font-family:var(--font-mono);font-size:0.86em;padding:1px 5px;background:rgba(0,0,0,0.36);border:1px solid rgba(255,255,255,0.16);color:var(--accent-light);">$1</code>')
                .replace(/\n/g, "<br>");
            return `<p>${inlineFormatted}</p>`;
        })
        .join("");
}

function copyArticleCodeBlock(idx) {
    const entry = activeCodeBlocks[idx];
    if (!entry) return;
    copyText(entry.code, tr("codeCopied"));
}

function updateReadingProgress() {
    const overlay = $("blog-reader-overlay");
    const fill = $("blog-reading-progress-fill");
    if (!overlay || !fill || overlay.classList.contains("hidden")) return;

    const maxScroll = overlay.scrollHeight - overlay.clientHeight;
    const pct = maxScroll <= 0 ? 100 : Math.min(100, Math.max(0, (overlay.scrollTop / maxScroll) * 100));
    fill.style.width = `${pct.toFixed(1)}%`;
}

function openArticle(id, pushUrl = true) {
    const list = SITE_CONFIG.blogPosts || [];
    const idx = list.findIndex(b => b.id === id);
    if (idx < 0) return;

    const post = list[idx];
    const prevPost = list[idx - 1] || null;
    const nextPost = list[idx + 1] || null;

    blogState.activePostId = post.id;
    document.title = `${post.title} — sabanefebenzil.dev`;
    if ($("blog-breadcrumb")) $("blog-breadcrumb").textContent = `BLOG / ${post.day} ${post.month}`;

    if (pushUrl && history.replaceState) {
        const url = new URL(window.location.href);
        url.searchParams.set("post", post.id);
        history.replaceState(null, "", url.toString());
    }

    const blocks = renderArticleProse(post.content);

    $("blog-reader-body").innerHTML = `
        <div class="row-between flex-wrap" style="padding-bottom:14px;margin-bottom:18px;border-bottom:1px solid rgba(255,255,255,0.16);">
            <div class="row-center" style="gap:10px;">
                <button type="button" class="win-backbutton" style="width:36px;height:36px;min-width:36px;" onclick="closeArticle()" title="Esc" aria-label="Back">←</button>
                <button type="button" class="metro-flat-btn" onclick="closeArticle()">${escapeHtml(tr("allPosts"))}</button>
                <button type="button" class="metro-flat-btn" onclick="copyArticleLink('${escapeHtml(post.id)}')">${escapeHtml(tr("copyLink"))}</button>
            </div>
            <span class="mono-sm" style="opacity:0.82;">${escapeHtml(post.day)} ${escapeHtml(post.month)} ${escapeHtml(post.year)} · ${escapeHtml(catLabel(post.category))}${post.readTime ? " · " + escapeHtml(post.readTime) : ""}</span>
        </div>
        ${post.image ? `<div class="article-cover-wrap"><img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" class="article-cover-img" onerror="this.onerror=null;this.src='https://placehold.co/900x400/0f172a/0078D7?text=SEB+Blog'"></div>` : ""}
        <h1 class="metro-display" style="font-size:clamp(1.7rem,3.6vw,2.5rem);margin-bottom:10px;">${escapeHtml(post.title)}</h1>
        <p style="color:var(--accent-light);font-size:1.02rem;margin-bottom:20px;">${escapeHtml(post.excerpt)}</p>
        <div class="article-prose">${blocks}</div>
        <div class="row-between flex-wrap divider-top" style="margin-top:26px;padding-top:16px;gap:10px;">
            ${prevPost ? `<button type="button" class="metro-flat-btn" onclick="openArticle('${escapeHtml(prevPost.id)}')">← ${escapeHtml(prevPost.title.slice(0, 36))}${prevPost.title.length > 36 ? "…" : ""}</button>` : "<span></span>"}
            ${nextPost ? `<button type="button" class="metro-flat-btn" onclick="openArticle('${escapeHtml(nextPost.id)}')">${escapeHtml(nextPost.title.slice(0, 36))}${nextPost.title.length > 36 ? "…" : ""} →</button>` : `<button type="button" class="metro-btn-primary" onclick="closeArticle()">${escapeHtml(tr("closeReader"))}</button>`}
        </div>`;

    const overlay = $("blog-reader-overlay");
    const fill = $("blog-reading-progress-fill");
    if (fill) fill.style.width = "0%";
    overlay.classList.remove("hidden");
    overlay.scrollTop = 0;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(updateReadingProgress);
}

function closeArticle() {
    blogState.activePostId = null;
    activeCodeBlocks = [];
    const fill = $("blog-reading-progress-fill");
    if (fill) fill.style.width = "0%";
    $("blog-reader-overlay")?.classList.add("hidden");
    document.body.style.overflow = "";
    document.title = tr("blogPageTitle", "Blog — sabanefebenzil.dev | Şaban Efe Benzil");
    if ($("blog-breadcrumb")) $("blog-breadcrumb").textContent = tr("blogCrumb", "BLOG");
    if (history.replaceState) {
        const url = new URL(window.location.href);
        url.searchParams.delete("post");
        history.replaceState(null, "", url.pathname + url.search);
    }
}

function copyArticleLink(id) {
    const url = new URL(window.location.href);
    url.searchParams.set("post", id);
    copyText(url.toString(), tr("linkCopied"));
}

function handleBlogBack() {
    if (blogState.activePostId) closeArticle();
    else window.location.href = "index.html";
}

/* =====================================================================
   5. BAŞLATMA
   ===================================================================== */
function initBlogPage() {
    loadConfigFromStorage();

    SEB_SHELL.init({
        mode: "page",
        activePage: "blog",
        subpageVeil: true,
        getConfig: () => SITE_CONFIG,
        onLangChange: handleBlogLangChange,
        onStorageConfig: () => {
            loadConfigFromStorage();
            renderCategoryFilters();
            renderBlogList();
        },
        onResize: updateReadingProgress,
        onEscape: () => {
            if (blogState.activePostId) closeArticle();
            else window.location.href = "index.html";
        }
    });

    const searchInput = $("blog-search-input");
    if (searchInput) {
        searchInput.addEventListener("input", e => {
            blogState.search = e.target.value;
            renderBlogList();
        });
    }

    const readerOverlay = $("blog-reader-overlay");
    if (readerOverlay) {
        readerOverlay.addEventListener("scroll", updateReadingProgress, { passive: true });
    }

    const postParam = new URLSearchParams(window.location.search).get("post");
    if (postParam) openArticle(postParam, false);
}

document.addEventListener("DOMContentLoaded", initBlogPage);