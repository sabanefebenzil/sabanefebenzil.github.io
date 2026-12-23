/* =====================================================================
   sabanefebenzil.dev — Bağımsız Blog Modülü (blog.html)
   Okuma İlerleme Çubuğu, Kopyalanabilir Kod Blokları, TR/EN Dil Motoru,
   6 Görsel Tema, Low-End Modu ve Ortak data.js Senkronizasyonu
   ===================================================================== */

const $ = id => document.getElementById(id);
const clone = obj => JSON.parse(JSON.stringify(obj));
const store = SEB_SHELL.store;

function escJsAttr(str) {
    return escapeHtml(String(str ?? "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'")
        .replace(/\r/g, "\\r")
        .replace(/\n/g, "\\n"));
}

/* =====================================================================
   1. KONFİGÜRASYON, DİL SÖZLÜĞÜ & DURUM
   ===================================================================== */
let SITE_CONFIG = clone(DEFAULT_SITE_CONFIG);
let activeCodeBlocks = [];

const blogState = {
    lang: "tr",
    category: "Tümü",
    search: "",
    activePostId: null,
    ttsOpen: false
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
    SITE_CONFIG.community = Object.assign(clone(DEFAULT_SITE_CONFIG.community || {}), SITE_CONFIG.community || {});
    SITE_CONFIG.community.giscus = Object.assign(clone(DEFAULT_SITE_CONFIG.community?.giscus || {}), SITE_CONFIG.community?.giscus || {});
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
   4. KATEGORİ FİLTRELERİ, ARAMA, OKUMA İLERLEMESİ & ZENGİN OKUYUCU
   ===================================================================== */
function isPostVisiblePublic(post) {
    return SEB_SHELL.isBlogPostPublic ? SEB_SHELL.isBlogPostPublic(post) : (post && post.draft !== true);
}

function getVisibleBlogPosts() {
    return (SITE_CONFIG.blogPosts || []).filter(isPostVisiblePublic);
}

function getBlogCategories() {
    const defaults = ["Tümü", "Makine & CAD", "Donanım", "Yazılım & ROM", "Genel & Otomotiv"];
    const extras = getVisibleBlogPosts().map(p => p.category).filter(c => c && !defaults.includes(c));
    return [...defaults, ...new Set(extras)];
}

function renderCategoryFilters() {
    const el = $("blog-category-filters");
    if (!el) return;
    el.innerHTML = getBlogCategories().map(cat => `
        <button type="button" class="filter-pill ${blogState.category === cat ? "active" : ""}" onclick="setBlogCategory('${escJsAttr(cat)}')">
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
    const posts = getVisibleBlogPosts().filter(p =>
        (blogState.category === "Tümü" || p.category === blogState.category) &&
        (!q || `${p.title} ${p.excerpt} ${p.content} ${p.category} ${p.seriesId || ""}`.toLowerCase().includes(q))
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
                    <article class="blog-row" onclick="openArticle('${escJsAttr(post.id)}')" role="button" tabindex="0"
                             onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openArticle('${escJsAttr(post.id)}');}">
                        <div class="blog-date-tile">
                            <span class="blog-day-num">${escapeHtml(post.day)}</span>
                            <span class="blog-month-lbl">${escapeHtml(post.month)}</span>
                        </div>
                        ${post.image && isSafeMediaUrl(post.image) ? `<div class="blog-thumb-box"><img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" loading="lazy" onerror="this.onerror=null;this.src='https://placehold.co/320x200/0f172a/0078D7?text=SEB+Blog'"></div>` : ""}
                        <div class="min-w-0" style="flex:1;">
                            <div class="row-center flex-wrap" style="gap:6px;margin-bottom:3px;">
                                <h3 class="blog-row-title" style="margin-bottom:0;">${escapeHtml(post.title)}</h3>
                                ${post.seriesId ? `<span class="corner-badge" style="color:var(--accent-light);">${escapeHtml(blogState.lang === "en" ? "Series" : "Seri")}: ${escapeHtml(post.seriesId)}${post.seriesOrder ? " #" + escapeHtml(String(post.seriesOrder)) : ""}</span>` : ""}
                            </div>
                            <p style="font-size:0.89rem;color:var(--text-secondary);margin-bottom:6px;">${escapeHtml(post.excerpt)}</p>
                            <div class="mono-sm" style="opacity:0.68;">${escapeHtml(catLabel(post.category))} · ${escapeHtml(post.year)}${post.readTime ? " · " + escapeHtml(post.readTime) : ""}</div>
                        </div>
                    </article>`).join("")}
            </div>
        </div>`).join("");
}

function isSafeMediaUrl(url) {
    const s = String(url || "").trim();
    if (!s) return false;
    if (/^(https?:\/\/|data:image\/)/i.test(s)) return true;
    return !s.startsWith("//") && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(s);
}

function highlightCode(rawCode, lang) {
    const escaped = escapeHtml(rawCode);
    const l = String(lang || "").toLowerCase();
    const tokens = [];
    const stash = (cls, txt) => {
        const key = `\u0001T${tokens.length}\u0002`;
        tokens.push(`<span class="${cls}">${txt}</span>`);
        return key;
    };

    let out = escaped;
    // Comments (#, //, /* */)
    out = out.replace(/(\/\*[\s\S]*?\*\/)/g, m => stash("tok-cmt", m));
    out = out.replace(/(^|\s)(\/\/[^\n]*)/gm, (_, sp, c) => sp + stash("tok-cmt", c));
    if (!l || /bash|sh|zsh|shell|py|python|yaml|yml|toml|powershell|ps1|ini/.test(l)) {
        out = out.replace(/(^|\s)(#[^\n]*)/gm, (_, sp, c) => sp + stash("tok-cmt", c));
    }
    // Strings
    out = out.replace(/(&quot;(?:\\.|[^&]|&(?!quot;))*?&quot;|'(?:\\.|[^'\\])*?')/g, m => stash("tok-str", m));
    // CLI flags (--flag, -f) for shell/adb/fastboot
    if (/bash|sh|zsh|shell|cmd|powershell|ps1|adb|fastboot/.test(l)) {
        out = out.replace(/(\s)(--?[a-zA-Z0-9_-]+)/g, (_, sp, fl) => sp + stash("tok-flag", fl));
    }
    // Keywords
    const kwRe = /\b(const|let|var|function|return|if|else|for|while|switch|case|break|continue|async|await|try|catch|import|from|export|class|new|true|false|null|undefined|def|elif|pass|with|as|in|not|and|or|sudo|adb|fastboot|winget|git|docker|systemctl|apt|echo|cd|ls|mkdir|chmod)\b/g;
    out = out.replace(kwRe, m => stash("tok-kw", m));
    // Numbers
    out = out.replace(/\b(\d+(?:\.\d+)?)\b/g, m => stash("tok-num", m));

    return out.replace(/\u0001T(\d+)\u0002/g, (_, i) => tokens[Number(i)] || "");
}

function formatInlineMarkdown(text) {
    let out = escapeHtml(text);
    const stashed = [];
    const keep = html => {
        const key = `\u0001M${stashed.length}\u0002`;
        stashed.push(html);
        return key;
    };
    // Inline code & links stashed first so * inside code/URLs is preserved
    out = out.replace(/`([^`]+)`/g, (_, c) => keep(`<code class="article-inline-code">${c}</code>`));
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, lbl, url) => keep(`<a href="${url}" target="_blank" rel="noopener noreferrer" class="article-inline-link">${lbl} ↗</a>`));
    // Bold & italic
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    out = out.replace(/\u0001M(\d+)\u0002/g, (_, i) => stashed[Number(i)] || "");
    return out.replace(/\n/g, "<br>");
}

const CALLOUT_META = {
    note:    { cls: "info", icon: "ℹ", tr: "Not", en: "Note" },
    info:    { cls: "info", icon: "ℹ", tr: "Bilgi", en: "Info" },
    bilgi:   { cls: "info", icon: "ℹ", tr: "Bilgi", en: "Info" },
    tip:     { cls: "tip",  icon: "💡", tr: "İpucu", en: "Tip" },
    ipucu:   { cls: "tip",  icon: "💡", tr: "İpucu", en: "Tip" },
    warning: { cls: "warn", icon: "⚠", tr: "Uyarı", en: "Warning" },
    uyari:   { cls: "warn", icon: "⚠", tr: "Uyarı", en: "Warning" },
    uyarı:   { cls: "warn", icon: "⚠", tr: "Uyarı", en: "Warning" },
    caution: { cls: "danger", icon: "🛑", tr: "Dikkat", en: "Caution" },
    danger:  { cls: "danger", icon: "🛑", tr: "Tehlike", en: "Danger" }
};

function renderArticleProse(rawContent) {
    activeCodeBlocks = [];
    const toc = [];
    const normalized = String(rawContent || "").replace(/\r\n/g, "\n");

    const withPlaceholders = normalized.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
        const idx = activeCodeBlocks.length;
        activeCodeBlocks.push({
            lang: (lang || "").trim().toUpperCase(),
            code: code.replace(/\n$/, "")
        });
        return `\n\n@@CODE_BLOCK_${idx}@@\n\n`;
    });

    const html = withPlaceholders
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
                        <pre class="article-code-pre"><code>${highlightCode(entry.code, entry.lang)}</code></pre>
                    </div>`;
            }

            // Headings ## and ###
            const h2Match = trimmed.match(/^##\s+(.+)$/);
            if (h2Match) {
                const hid = `toc-h-${toc.length}`;
                const hText = h2Match[1].trim();
                toc.push({ id: hid, level: 2, text: hText });
                return `<h2 id="${hid}">${escapeHtml(hText)}</h2>`;
            }
            const h3Match = trimmed.match(/^###\s+(.+)$/);
            if (h3Match) {
                const hid = `toc-h-${toc.length}`;
                const hText = h3Match[1].trim();
                toc.push({ id: hid, level: 3, text: hText });
                return `<h3 id="${hid}">${escapeHtml(hText)}</h3>`;
            }

            // Callout or blockquote (> [!NOTE] ... or > ...)
            if (trimmed.split("\n").every(l => l.trim().startsWith(">"))) {
                const lines = trimmed.split("\n").map(l => l.trim().replace(/^>\s?/, ""));
                const first = lines[0] || "";
                const callMatch = first.match(/^\[!([a-zA-ZçğıöşüÇĞİÖŞÜ]+)\]\s*(.*)$/);
                if (callMatch) {
                    const key = callMatch[1].toLocaleLowerCase("tr-TR");
                    const meta = CALLOUT_META[key] || CALLOUT_META.note;
                    const customTitle = callMatch[2].trim();
                    const title = customTitle || (blogState.lang === "en" ? meta.en : meta.tr);
                    const bodyLines = lines.slice(1).join("\n").trim();
                    return `
                        <aside class="article-callout callout-${meta.cls}">
                            <div class="article-callout-title"><span aria-hidden="true">${meta.icon}</span> ${escapeHtml(title)}</div>
                            ${bodyLines ? `<div class="article-callout-body">${formatInlineMarkdown(bodyLines)}</div>` : ""}
                        </aside>`;
                }
                return `<blockquote class="article-quote">${formatInlineMarkdown(lines.join("\n"))}</blockquote>`;
            }

            // Standalone Markdown Image ![alt](url)
            const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
            if (imgMatch && isSafeMediaUrl(imgMatch[2])) {
                const alt = imgMatch[1].trim() || "Görsel";
                const src = imgMatch[2].trim();
                return `
                    <figure class="article-inline-figure">
                        <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="article-inline-img" loading="lazy" onclick="openBlogLightbox(this.src, this.alt)">
                        ${imgMatch[1].trim() ? `<figcaption class="mono-sm">${escapeHtml(alt)}</figcaption>` : ""}
                    </figure>`;
            }

            // Bullet list
            const blockLines = trimmed.split("\n").map(l => l.trim()).filter(Boolean);
            if (blockLines.length && blockLines.every(l => /^[-*•]\s+/.test(l))) {
                const lis = blockLines.map(l => `<li>${formatInlineMarkdown(l.replace(/^[-*•]\s+/, ""))}</li>`).join("");
                return `<ul class="article-list">${lis}</ul>`;
            }

            return `<p>${formatInlineMarkdown(trimmed)}</p>`;
        })
        .join("");

    return { html, toc };
}

function buildBlogTtsSections(post) {
    const sections = [{
        label: blogState.lang === "en" ? "Introduction" : "Giriş",
        text: `${post.title}. ${post.excerpt || ""}`
    }];
    const clean = String(post.content || "")
        .replace(/\r\n/g, "\n")
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    const blocks = clean.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
    let currentLabel = blogState.lang === "en" ? "Content" : "İçerik";
    let buf = [];
    const flush = () => {
        const text = buf.join(" ").replace(/\s+/g, " ").trim();
        if (text) sections.push({ label: currentLabel, text });
        buf = [];
    };
    for (const blk of blocks) {
        if (/^#{2,3}\s+/.test(blk)) {
            flush();
            currentLabel = blk.replace(/^#{2,3}\s+/, "").trim();
            buf.push(currentLabel + ".");
        } else {
            const plain = blk
                .replace(/^>\s*\[![^\]]+\]\s*/gm, "")
                .replace(/^>\s?/gm, "")
                .replace(/[*`]/g, "")
                .replace(/^[-*•]\s+/gm, "");
            buf.push(plain);
            if (buf.join(" ").length > 420) flush();
        }
    }
    flush();
    return sections;
}

function scrollToArticleHeading(id) {
    const overlay = $("blog-reader-overlay");
    const target = $(id);
    if (!overlay || !target) return;
    const top = target.getBoundingClientRect().top - overlay.getBoundingClientRect().top + overlay.scrollTop - 22;
    overlay.scrollTo({ top: Math.max(0, top), behavior: SEB_SHELL.state?.lowEnd ? "auto" : "smooth" });
}

function openBlogLightbox(src, caption) {
    if (!src || !isSafeMediaUrl(src)) return;
    const lb = $("blog-lightbox");
    const img = $("blog-lightbox-img");
    const cap = $("blog-lightbox-cap");
    if (!lb || !img) return;
    img.src = src;
    img.alt = caption || "";
    if (cap) cap.textContent = caption || "";
    lb.classList.remove("hidden");
}

function closeBlogLightbox() {
    const lb = $("blog-lightbox");
    const img = $("blog-lightbox-img");
    if (lb) lb.classList.add("hidden");
    if (img) img.src = "";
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
    const previewMode = new URLSearchParams(window.location.search).get("preview") === "1";
    const visibleList = getVisibleBlogPosts();
    let post = visibleList.find(b => b.id === id);
    let isPreviewHidden = false;
    if (!post && previewMode) {
        post = (SITE_CONFIG.blogPosts || []).find(b => b.id === id);
        if (post) isPreviewHidden = true;
    }
    if (!post) return;

    const idx = visibleList.findIndex(b => b.id === post.id);
    const prevPost = idx > 0 ? visibleList[idx - 1] : null;
    const nextPost = idx >= 0 && idx < visibleList.length - 1 ? visibleList[idx + 1] : null;

    blogState.activePostId = post.id;
    document.title = `${post.title} — sabanefebenzil.dev`;
    if ($("blog-breadcrumb")) $("blog-breadcrumb").textContent = `BLOG / ${post.day} ${post.month}`;

    if (pushUrl && history.replaceState) {
        const url = new URL(window.location.href);
        url.searchParams.set("post", post.id);
        history.replaceState(null, "", url.toString());
    }

    const { html: blocks, toc } = renderArticleProse(post.content);
    const en = blogState.lang === "en";

    // Yazı Serisi (seriesId / seriesOrder)
    let seriesHtml = "";
    if (post.seriesId) {
        const seriesList = (previewMode ? (SITE_CONFIG.blogPosts || []) : visibleList)
            .filter(p => p.seriesId === post.seriesId)
            .sort((a, b) => (Number(a.seriesOrder) || 0) - (Number(b.seriesOrder) || 0));
        if (seriesList.length > 0) {
            const sIdx = seriesList.findIndex(p => p.id === post.id);
            const sPrev = sIdx > 0 ? seriesList[sIdx - 1] : null;
            const sNext = sIdx >= 0 && sIdx < seriesList.length - 1 ? seriesList[sIdx + 1] : null;
            seriesHtml = `
                <aside class="article-series-box" aria-label="${escapeHtml(en ? "Article Series" : "Yazı Serisi")}">
                    <div class="row-between flex-wrap" style="margin-bottom:8px;">
                        <span class="metro-micro" style="color:var(--accent-light);">📚 ${escapeHtml(en ? "SERIES" : "YAZI SERİSİ")}: ${escapeHtml(post.seriesId)}</span>
                        <span class="mono-sm" style="opacity:0.8;">${escapeHtml(en ? "Part" : "Bölüm")} ${sIdx + 1} / ${seriesList.length}</span>
                    </div>
                    <ol class="article-series-list">
                        ${seriesList.map((sp, i) => `
                            <li class="${sp.id === post.id ? "active" : ""}">
                                ${sp.id === post.id
                                    ? `<span><strong>${i + 1}. ${escapeHtml(sp.title)}</strong></span>`
                                    : `<button type="button" class="article-series-link" onclick="openArticle('${escJsAttr(sp.id)}')">${i + 1}. ${escapeHtml(sp.title)}</button>`}
                            </li>`).join("")}
                    </ol>
                    <div class="row-between flex-wrap" style="margin-top:10px;gap:8px;">
                        ${sPrev ? `<button type="button" class="metro-flat-btn xs" onclick="openArticle('${escJsAttr(sPrev.id)}')">← ${escapeHtml(en ? "Previous Part" : "Önceki Bölüm")}</button>` : "<span></span>"}
                        ${sNext ? `<button type="button" class="metro-flat-btn xs" onclick="openArticle('${escJsAttr(sNext.id)}')">${escapeHtml(en ? "Next Part" : "Sonraki Bölüm")} →</button>` : "<span></span>"}
                    </div>
                </aside>`;
        }
    }

    // Otomatik İçindekiler (TOC — varsayılan kapalı <details>)
    const tocHtml = toc.length >= 2 ? `
        <details class="article-toc" aria-label="${escapeHtml(en ? "Table of Contents" : "İçindekiler")}">
            <summary class="article-toc-summary metro-micro">
                <span>📑 ${escapeHtml(en ? "TABLE OF CONTENTS" : "İÇİNDEKİLER")} (${toc.length})</span>
                <span class="article-toc-chevron" aria-hidden="true">▾</span>
            </summary>
            <ul class="article-toc-list">
                ${toc.map(item => `
                    <li class="toc-lvl-${item.level}">
                        <button type="button" class="article-toc-btn" onclick="scrollToArticleHeading('${escJsAttr(item.id)}')">${escapeHtml(item.text)}</button>
                    </li>`).join("")}
            </ul>
        </details>` : "";

    const previewBanner = isPreviewHidden ? `
        <div class="article-callout callout-warn" style="margin-bottom:18px;">
            <div class="article-callout-title">⚠ ${escapeHtml(post.draft ? (en ? "Draft Preview" : "Taslak Önizleme") : (en ? "Scheduled Post Preview" : "Planlı Yazı Önizleme"))}</div>
            <div class="article-callout-body">${escapeHtml(post.draft ? (en ? "This post is marked as draft and hidden from visitors." : "Bu yazı taslak olarak işaretli ve ziyaretçilere gizlidir.") : ((en ? "Scheduled for: " : "Planlı yayın zamanı: ") + (post.publishAt || "")))}</div>
        </div>` : "";

    blogState.ttsOpen = false;
    SEB_SHELL.tts?.stop(false);
    const hasTts = Boolean(SEB_SHELL.tts?.isSupported?.());

    $("blog-reader-body").innerHTML = `
        <div class="row-between flex-wrap blog-reader-topbar">
            <div class="row-center flex-wrap" style="gap:8px;">
                <button type="button" class="win-backbutton" style="width:36px;height:36px;min-width:36px;" onclick="closeArticle()" title="Esc" aria-label="Back">←</button>
                <button type="button" class="metro-flat-btn" onclick="closeArticle()">${escapeHtml(tr("allPosts"))}</button>
                <button type="button" class="metro-flat-btn" onclick="copyArticleLink('${escJsAttr(post.id)}')">${escapeHtml(tr("copyLink"))}</button>
                ${hasTts ? `<button type="button" id="blog-tts-toggle-btn" class="metro-flat-btn" aria-expanded="false" onclick="toggleBlogTts()">🔊 ${escapeHtml(en ? "Listen" : "Dinle")}</button>` : ""}
            </div>
            <span class="mono-sm" style="opacity:0.82;">${escapeHtml(post.day)} ${escapeHtml(post.month)} ${escapeHtml(post.year)} · ${escapeHtml(catLabel(post.category))}${post.readTime ? " · " + escapeHtml(post.readTime) : ""}</span>
        </div>
        <div id="blog-tts-slot" class="hidden" style="margin-bottom:20px;"></div>
        ${previewBanner}
        ${post.image && isSafeMediaUrl(post.image) ? `<div class="article-cover-wrap"><img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" class="article-cover-img article-zoomable" title="${escapeHtml(en ? "Click to zoom" : "Büyütmek için tıkla")}" onclick="openBlogLightbox(this.src, this.alt)" onerror="this.onerror=null;this.src='https://placehold.co/900x400/0f172a/0078D7?text=SEB+Blog'"></div>` : ""}
        <h1 class="metro-display blog-reader-title">${escapeHtml(post.title)}</h1>
        <p class="blog-reader-excerpt">${escapeHtml(post.excerpt)}</p>
        ${seriesHtml}
        ${tocHtml}
        <div class="article-prose">${blocks}</div>
        <div class="row-between flex-wrap divider-top" style="margin-top:28px;padding-top:18px;gap:10px;">
            ${prevPost ? `<button type="button" class="metro-flat-btn" onclick="openArticle('${escJsAttr(prevPost.id)}')">← ${escapeHtml(prevPost.title.slice(0, 36))}${prevPost.title.length > 36 ? "…" : ""}</button>` : "<span></span>"}
            ${nextPost ? `<button type="button" class="metro-flat-btn" onclick="openArticle('${escJsAttr(nextPost.id)}')">${escapeHtml(nextPost.title.slice(0, 36))}${nextPost.title.length > 36 ? "…" : ""} →</button>` : `<button type="button" class="metro-btn-primary" onclick="closeArticle()">${escapeHtml(tr("closeReader"))}</button>`}
        </div>
        <div id="reader-giscus-wrap" class="reader-giscus-wrap hidden">
            <div class="metro-micro" style="margin-bottom:10px;color:var(--accent-light);">💬 ${escapeHtml(en ? "Comments" : "Yorumlar")}</div>
            <div id="reader-giscus-slot"></div>
        </div>`;

    mountGiscusInReader();

    const overlay = $("blog-reader-overlay");
    const fill = $("blog-reading-progress-fill");
    if (fill) fill.style.width = "0%";
    overlay.classList.remove("hidden");
    overlay.scrollTop = 0;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(updateReadingProgress);
}

function toggleBlogTts() {
    const slot = $("blog-tts-slot");
    const btn = $("blog-tts-toggle-btn");
    if (!slot || !blogState.activePostId) return;
    const nextOpen = !blogState.ttsOpen;
    blogState.ttsOpen = nextOpen;

    if (nextOpen) {
        const post = (SITE_CONFIG.blogPosts || []).find(b => b.id === blogState.activePostId);
        if (post) SEB_SHELL.tts?.mount("blog-tts-slot", buildBlogTtsSections(post));
        slot.classList.remove("hidden");
    } else {
        SEB_SHELL.tts?.stop(false);
        slot.classList.add("hidden");
    }

    if (btn) {
        btn.classList.toggle("active-flag", nextOpen);
        btn.setAttribute("aria-expanded", String(nextOpen));
    }
}

function closeArticle() {
    SEB_SHELL.tts?.stop(false);
    blogState.ttsOpen = false;
    closeBlogLightbox();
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
        url.searchParams.delete("preview");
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
            const lb = $("blog-lightbox");
            if (lb && !lb.classList.contains("hidden")) { closeBlogLightbox(); return; }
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

/* =====================================================================
   6. OPSİYONEL GISCUS YORUMLARI (Yalnızca repoId & categoryId doluysa)
   ===================================================================== */
function mountGiscusInReader() {
    const wrap = $("reader-giscus-wrap");
    const host = $("reader-giscus-slot");
    if (!wrap || !host) return;
    const g = SITE_CONFIG.community?.giscus || DEFAULT_SITE_CONFIG.community?.giscus || {};
    const hasIds = Boolean(String(g.repoId || "").trim() && String(g.categoryId || "").trim());
    if (!hasIds) {
        host.innerHTML = "";
        wrap.classList.add("hidden");
        return;
    }
    const en = blogState.lang === "en";
    wrap.classList.remove("hidden");
    host.innerHTML = "";
    const sc = document.createElement("script");
    sc.src = "https://giscus.app/client.js";
    sc.async = true;
    sc.crossOrigin = "anonymous";
    sc.setAttribute("data-repo", g.repo || "sabanefebenzil/sabanefebenzil.github.io");
    sc.setAttribute("data-repo-id", g.repoId);
    sc.setAttribute("data-category", g.category || "General");
    sc.setAttribute("data-category-id", g.categoryId);
    sc.setAttribute("data-mapping", g.mapping || "pathname");
    sc.setAttribute("data-strict", "0");
    sc.setAttribute("data-reactions-enabled", "1");
    sc.setAttribute("data-emit-metadata", "0");
    sc.setAttribute("data-input-position", "top");
    sc.setAttribute("data-theme", g.theme || "transparent_dark");
    sc.setAttribute("data-lang", en ? "en" : "tr");
    sc.setAttribute("data-loading", "lazy");
    host.appendChild(sc);
}

document.addEventListener("DOMContentLoaded", initBlogPage);