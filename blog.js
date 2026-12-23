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
    renderCommunitySection();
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
                            <p style="font-size:0.89rem;color:var(--text-secondary);margin-bottom:5px;">${escapeHtml(post.excerpt)}</p>
                            <div class="row-between flex-wrap" style="gap:8px;">
                                <div class="mono-sm" style="opacity:0.68;">${escapeHtml(catLabel(post.category))} · ${escapeHtml(post.year)}${post.readTime ? " · " + escapeHtml(post.readTime) : ""}</div>
                                <button type="button" class="metro-flat-btn xs blog-like-btn ${isPostLiked(post.id) ? "liked" : ""}" onclick="event.stopPropagation();togglePostLike('${escJsAttr(post.id)}')" title="${escapeHtml(blogState.lang === "en" ? "Helpful / Like" : "Beğen / Faydalı Oldu")}">
                                    ${isPostLiked(post.id) ? "♥" : "♡"} ${getPostLikeCount(post.id)}
                                </button>
                            </div>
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

    // Otomatik İçindekiler (TOC)
    const tocHtml = toc.length >= 2 ? `
        <nav class="article-toc" aria-label="${escapeHtml(en ? "Table of Contents" : "İçindekiler")}">
            <div class="metro-micro" style="color:var(--accent-light);margin-bottom:6px;">📑 ${escapeHtml(en ? "TABLE OF CONTENTS" : "İÇİNDEKİLER")}</div>
            <ul class="article-toc-list">
                ${toc.map(item => `
                    <li class="toc-lvl-${item.level}">
                        <button type="button" class="article-toc-btn" onclick="scrollToArticleHeading('${escJsAttr(item.id)}')">${escapeHtml(item.text)}</button>
                    </li>`).join("")}
            </ul>
        </nav>` : "";

    const previewBanner = isPreviewHidden ? `
        <div class="article-callout callout-warn" style="margin-bottom:14px;">
            <div class="article-callout-title">⚠ ${escapeHtml(post.draft ? (en ? "Draft Preview" : "Taslak Önizleme") : (en ? "Scheduled Post Preview" : "Planlı Yazı Önizleme"))}</div>
            <div class="article-callout-body">${escapeHtml(post.draft ? (en ? "This post is marked as draft and hidden from visitors." : "Bu yazı taslak olarak işaretli ve ziyaretçilere gizlidir.") : ((en ? "Scheduled for: " : "Planlı yayın zamanı: ") + (post.publishAt || "")))}</div>
        </div>` : "";

    $("blog-reader-body").innerHTML = `
        <div class="row-between flex-wrap" style="padding-bottom:14px;margin-bottom:18px;border-bottom:1px solid rgba(255,255,255,0.16);">
            <div class="row-center" style="gap:10px;">
                <button type="button" class="win-backbutton" style="width:36px;height:36px;min-width:36px;" onclick="closeArticle()" title="Esc" aria-label="Back">←</button>
                <button type="button" class="metro-flat-btn" onclick="closeArticle()">${escapeHtml(tr("allPosts"))}</button>
                <button type="button" class="metro-flat-btn" onclick="copyArticleLink('${escJsAttr(post.id)}')">${escapeHtml(tr("copyLink"))}</button>
            </div>
            <span class="mono-sm" style="opacity:0.82;">${escapeHtml(post.day)} ${escapeHtml(post.month)} ${escapeHtml(post.year)} · ${escapeHtml(catLabel(post.category))}${post.readTime ? " · " + escapeHtml(post.readTime) : ""}</span>
        </div>
        ${previewBanner}
        ${post.image && isSafeMediaUrl(post.image) ? `<div class="article-cover-wrap"><img src="${escapeHtml(post.image)}" alt="${escapeHtml(post.title)}" class="article-cover-img article-zoomable" title="${escapeHtml(en ? "Click to zoom" : "Büyütmek için tıkla")}" onclick="openBlogLightbox(this.src, this.alt)" onerror="this.onerror=null;this.src='https://placehold.co/900x400/0f172a/0078D7?text=SEB+Blog'"></div>` : ""}
        <h1 class="metro-display" style="font-size:clamp(1.7rem,3.6vw,2.5rem);margin-bottom:10px;">${escapeHtml(post.title)}</h1>
        <p style="color:var(--accent-light);font-size:1.02rem;margin-bottom:16px;">${escapeHtml(post.excerpt)}</p>
        <div id="blog-tts-slot" class="hidden" style="margin-bottom:16px;"></div>
        ${seriesHtml}
        ${tocHtml}
        <div class="article-prose">${blocks}</div>
        <div class="metro-panel row-between flex-wrap" style="margin-top:22px;gap:10px;border-left:4px solid var(--accent);">
            <div class="row-center flex-wrap" style="gap:8px;">
                <button type="button" id="reader-like-btn" class="metro-btn-primary blog-like-btn ${isPostLiked(post.id) ? "liked" : ""}" onclick="togglePostLike('${escJsAttr(post.id)}')">
                    ${isPostLiked(post.id) ? "♥" : "👍"} ${escapeHtml(en ? "Helpful / Like" : "Beğen / Faydalı Oldu")} (${getPostLikeCount(post.id)})
                </button>
                <span class="mono-sm" style="opacity:0.75;">${escapeHtml(en ? "No login required · Saved locally" : "Giriş gerektirmez · Tarayıcıda saklanır")}</span>
            </div>
            <a href="rss.xml" target="_blank" rel="noopener noreferrer" class="metro-flat-btn xs">📡 RSS 2.0 ↗</a>
        </div>
        <div class="row-between flex-wrap divider-top" style="margin-top:26px;padding-top:16px;gap:10px;">
            ${prevPost ? `<button type="button" class="metro-flat-btn" onclick="openArticle('${escJsAttr(prevPost.id)}')">← ${escapeHtml(prevPost.title.slice(0, 36))}${prevPost.title.length > 36 ? "…" : ""}</button>` : "<span></span>"}
            ${nextPost ? `<button type="button" class="metro-flat-btn" onclick="openArticle('${escJsAttr(nextPost.id)}')">${escapeHtml(nextPost.title.slice(0, 36))}${nextPost.title.length > 36 ? "…" : ""} →</button>` : `<button type="button" class="metro-btn-primary" onclick="closeArticle()">${escapeHtml(tr("closeReader"))}</button>`}
        </div>`;

    SEB_SHELL.tts?.mount("blog-tts-slot", buildBlogTtsSections(post));

    const overlay = $("blog-reader-overlay");
    const fill = $("blog-reading-progress-fill");
    if (fill) fill.style.width = "0%";
    overlay.classList.remove("hidden");
    overlay.scrollTop = 0;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(updateReadingProgress);
}

function closeArticle() {
    SEB_SHELL.tts?.stop(false);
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
            renderCommunitySection();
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
    renderCommunitySection();
}

/* =====================================================================
   6. TOPLULUK & INDIE WEB (BEĞEN, GISCUS, RETRO SAYAÇ, PİKSEL DUVARI, GITHUB ISI HARİTASI)
   ===================================================================== */
const BLOG_LIKES_KEY = "seb_blog_likes_v1";
const RETRO_HITS_KEY = "seb_retro_hits_v1";
const PIXEL_WALL_KEY = "seb_pixel_wall_v1";

function getLikesMap() {
    try {
        const raw = store.get(BLOG_LIKES_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch { return {}; }
}

function isPostLiked(postId) {
    return Boolean(getLikesMap()[postId]?.liked);
}

function getPostLikeCount(postId) {
    const entry = getLikesMap()[postId];
    return Number(entry?.count || 0);
}

function togglePostLike(postId) {
    const map = getLikesMap();
    const cur = map[postId] || { liked: false, count: 0 };
    const nextLiked = !cur.liked;
    map[postId] = {
        liked: nextLiked,
        count: Math.max(0, Number(cur.count || 0) + (nextLiked ? 1 : -1))
    };
    store.set(BLOG_LIKES_KEY, JSON.stringify(map));
    renderBlogList();
    if (blogState.activePostId === postId) {
        const btn = $("reader-like-btn");
        if (btn) {
            const en = blogState.lang === "en";
            btn.classList.toggle("liked", nextLiked);
            btn.textContent = `${nextLiked ? "♥" : "👍"} ${en ? "Helpful / Like" : "Beğen / Faydalı Oldu"} (${getPostLikeCount(postId)})`;
        }
    }
    showToast(nextLiked ? tr("likedToast", "Geri bildirimin yerel olarak kaydedildi!") : (blogState.lang === "en" ? "Like removed." : "Beğeni kaldırıldı."));
}

let retroSessionIncremented = false;
function getRetroCounterState() {
    const cfgUrl = String(SITE_CONFIG.community?.counterUrl || DEFAULT_SITE_CONFIG.community?.counterUrl || "").trim();
    let hits = Number(store.get(RETRO_HITS_KEY, "0")) || 0;
    if (!retroSessionIncremented) {
        hits += 1;
        store.set(RETRO_HITS_KEY, String(hits));
        retroSessionIncremented = true;
    }
    return { externalUrl: cfgUrl, hits };
}

let ghHeatmapCache = null;
let ghHeatmapInFlight = null;
async function loadGitHubHeatmap(containerId) {
    const slot = $(containerId);
    if (!slot) return;
    const en = blogState.lang === "en";
    const u = SITE_CONFIG.username || "sabanefebenzil";
    const cacheKey = "seb_gh_heatmap_v1";
    const ttlMs = 10 * 60 * 1000;

    if (!ghHeatmapCache) {
        try {
            const raw = sessionStorage.getItem(cacheKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Date.now() - (parsed.ts || 0) < ttlMs) ghHeatmapCache = parsed;
            }
        } catch {}
    }

    if (!ghHeatmapCache) {
        if (!ghHeatmapInFlight) {
            ghHeatmapInFlight = (async () => {
                try {
                    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(u)}/events/public?per_page=100`);
                    if (!res.ok) throw new Error(String(res.status));
                    const events = await res.json();
                    const counts = {};
                    if (Array.isArray(events)) {
                        for (const ev of events) {
                            const day = String(ev?.created_at || "").slice(0, 10);
                            if (day) counts[day] = (counts[day] || 0) + 1;
                        }
                    }
                    ghHeatmapCache = { live: true, ts: Date.now(), counts };
                    try { sessionStorage.setItem(cacheKey, JSON.stringify(ghHeatmapCache)); } catch {}
                } catch {
                    ghHeatmapCache = { live: false, ts: Date.now(), counts: {} };
                } finally {
                    ghHeatmapInFlight = null;
                }
            })();
        }
        await ghHeatmapInFlight;
    }
    if (!$(containerId)) return;

    const totalDays = 84; // 12 weeks
    const today = new Date();
    const cells = [];
    let totalEvents = 0;

    for (let i = totalDays - 1; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const iso = d.toISOString().slice(0, 10);
        let c = 0;
        if (ghHeatmapCache.live) {
            c = ghHeatmapCache.counts[iso] || 0;
        } else {
            // Deterministic lightweight fallback pattern
            const seed = (d.getDate() * 7 + d.getMonth() * 13 + i * 3) % 11;
            c = seed > 7 ? (seed - 6) : (seed % 3 === 0 ? 1 : 0);
        }
        totalEvents += c;
        const lvl = c === 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : c <= 5 ? 3 : 4;
        cells.push(`<span class="gh-hm-cell lvl-${lvl}" title="${escapeHtml(iso)}: ${c} ${escapeHtml(en ? "events" : "etkinlik")}"></span>`);
    }

    slot.innerHTML = `
        <div class="row-between flex-wrap" style="margin-bottom:8px;">
            <span class="metro-micro" style="color:var(--accent-light);">🟩 ${escapeHtml(en ? "GitHub Activity Heatmap (12 Weeks)" : "GitHub Katkı Isı Haritası (12 Hafta)")}</span>
            <span class="source-badge ${ghHeatmapCache.live ? "live" : ""}">${escapeHtml(ghHeatmapCache.live ? (en ? `Live · ${totalEvents} events` : `Canlı · ${totalEvents} etkinlik`) : (en ? "Fallback Cache" : "Önbellek / Fallback"))}</span>
        </div>
        <div class="gh-heatmap-grid" role="img" aria-label="${escapeHtml(en ? "GitHub contribution heatmap" : "GitHub katkı ısı haritası")}">${cells.join("")}</div>
        <div class="row-between mono-sm" style="margin-top:8px;opacity:0.75;">
            <span>@${escapeHtml(u)}</span>
            <a href="https://github.com/${encodeURIComponent(u)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-light);">GitHub ↗</a>
        </div>`;
}

// Mini Piksel / İmza Duvarı (24x16)
const PIXEL_COLS = 24;
const PIXEL_ROWS = 16;
const PIXEL_SCALE = 12;
const PIXEL_PALETTE = ["#64beff", "#0078D7", "#34d399", "#fbbf24", "#f87171", "#c084fc", "#ffffff", "#0b111e"];
let pixelColor = PIXEL_PALETTE[0];
let pixelDrawing = false;
let pixelGrid = Array.from({ length: PIXEL_COLS * PIXEL_ROWS }, () => "");

function getSavedPixelWall() {
    try {
        const raw = store.get(PIXEL_WALL_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
    } catch { return []; }
}

function drawPixelCanvas() {
    const cvs = $("pixel-wall-canvas");
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "#0b111e";
    ctx.fillRect(0, 0, cvs.width, cvs.height);
    for (let y = 0; y < PIXEL_ROWS; y++) {
        for (let x = 0; x < PIXEL_COLS; x++) {
            const col = pixelGrid[y * PIXEL_COLS + x];
            if (col) {
                ctx.fillStyle = col;
                ctx.fillRect(x * PIXEL_SCALE, y * PIXEL_SCALE, PIXEL_SCALE, PIXEL_SCALE);
            }
            ctx.strokeStyle = "rgba(255,255,255,0.08)";
            ctx.strokeRect(x * PIXEL_SCALE, y * PIXEL_SCALE, PIXEL_SCALE, PIXEL_SCALE);
        }
    }
}

function paintPixelAtEvent(e) {
    const cvs = $("pixel-wall-canvas");
    if (!cvs) return;
    const rect = cvs.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const x = Math.floor(((clientX - rect.left) / rect.width) * PIXEL_COLS);
    const y = Math.floor(((clientY - rect.top) / rect.height) * PIXEL_ROWS);
    if (x < 0 || x >= PIXEL_COLS || y < 0 || y >= PIXEL_ROWS) return;
    pixelGrid[y * PIXEL_COLS + x] = pixelColor === "#0b111e" ? "" : pixelColor;
    drawPixelCanvas();
}

function setPixelColor(col) {
    pixelColor = col;
    document.querySelectorAll(".pixel-swatch").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.color === col);
    });
}

function clearPixelCanvas() {
    pixelGrid.fill("");
    drawPixelCanvas();
}

function savePixelToWall() {
    const cvs = $("pixel-wall-canvas");
    if (!cvs) return;
    const author = ($("pixel-author-input")?.value || "").trim().slice(0, 24) || (blogState.lang === "en" ? "Visitor" : "Ziyaretçi");
    const dataUrl = cvs.toDataURL("image/png");
    const list = getSavedPixelWall();
    list.unshift({ id: "px-" + Date.now(), author, date: new Date().toISOString().slice(0, 10), img: dataUrl });
    store.set(PIXEL_WALL_KEY, JSON.stringify(list.slice(0, 12)));
    if ($("pixel-author-input")) $("pixel-author-input").value = "";
    renderPixelGallery();
    showToast(blogState.lang === "en" ? "Saved to local pixel wall!" : "Yerel piksel duvarına kaydedildi!");
}

function downloadPixelPng() {
    const cvs = $("pixel-wall-canvas");
    if (!cvs) return;
    const a = document.createElement("a");
    a.href = cvs.toDataURL("image/png");
    a.download = `sabanefebenzil-pixel-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(blogState.lang === "en" ? "PNG downloaded." : "Piksel çizimi PNG olarak indirildi.");
}

function renderPixelGallery() {
    const gal = $("pixel-wall-gallery");
    if (!gal) return;
    const en = blogState.lang === "en";
    const list = getSavedPixelWall();
    if (!list.length) {
        gal.innerHTML = `<div class="mono-sm" style="opacity:0.68;">${escapeHtml(en ? "No saved signatures yet — draw above and save!" : "Henüz kayıtlı imza yok — yukarıda çizip duvara ekle!")}</div>`;
        return;
    }
    gal.innerHTML = list.map(item => `
        <div class="pixel-gal-card">
            <img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.author)}" width="144" height="96">
            <div class="mono-sm truncate" style="margin-top:4px;">${escapeHtml(item.author)} · ${escapeHtml(item.date)}</div>
        </div>`).join("");
}

let pixelWindowEventsBound = false;
function bindPixelCanvasEvents() {
    const cvs = $("pixel-wall-canvas");
    if (!cvs || cvs.dataset.bound === "1") return;
    cvs.dataset.bound = "1";
    cvs.addEventListener("mousedown", e => { pixelDrawing = true; paintPixelAtEvent(e); });
    cvs.addEventListener("mousemove", e => { if (pixelDrawing) paintPixelAtEvent(e); });
    cvs.addEventListener("touchstart", e => { e.preventDefault(); pixelDrawing = true; paintPixelAtEvent(e); }, { passive: false });
    cvs.addEventListener("touchmove", e => { e.preventDefault(); if (pixelDrawing) paintPixelAtEvent(e); }, { passive: false });
    if (!pixelWindowEventsBound) {
        pixelWindowEventsBound = true;
        window.addEventListener("mouseup", () => { pixelDrawing = false; });
        window.addEventListener("touchend", () => { pixelDrawing = false; });
    }
    drawPixelCanvas();
}

function mountGiscusBox() {
    const host = $("giscus-mount-slot");
    if (!host) return;
    const en = blogState.lang === "en";
    const g = SITE_CONFIG.community?.giscus || DEFAULT_SITE_CONFIG.community?.giscus || {};
    const hasIds = Boolean(String(g.repoId || "").trim() && String(g.categoryId || "").trim());
    if (!hasIds) {
        host.innerHTML = `
            <div class="article-callout callout-info" style="margin:0;">
                <div class="article-callout-title">💬 ${escapeHtml(en ? "Giscus Comments — Configuration Needed" : "Giscus Yorumlar — Yapılandırma Notu")}</div>
                <div class="article-callout-body">
                    ${escapeHtml(en
                        ? "Giscus is ready to mount, but repoId and categoryId are currently empty in data.js (community.giscus). Enable GitHub Discussions on your repo, generate IDs at giscus.app, and add them to data.js."
                        : "Giscus yorum sistemi hazır ancak data.js içindeki community.giscus.repoId ve categoryId alanları boş. GitHub deponuzda Discussions özelliğini açıp giscus.app üzerinden aldığınız ID'leri data.js dosyasına eklediğinizde yorumlar otomatik yüklenir.")}
                </div>
            </div>`;
        return;
    }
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

function renderCommunitySection() {
    const sec = $("blog-community-section");
    if (!sec) return;
    const en = blogState.lang === "en";
    const counter = getRetroCounterState();
    const digits = String(counter.hits).padStart(6, "0");

    sec.innerHTML = `
        <h2 class="metro-section-head" style="margin-top:28px;">${escapeHtml(en ? "community & indie web" : "topluluk & indie web")}</h2>
        <div class="two-col-grid" style="margin-bottom:16px;">
            <article class="metro-panel" style="border-left:4px solid var(--accent);">
                <div id="blog-gh-heatmap-slot" class="mono-sm">${escapeHtml(en ? "Loading GitHub heatmap..." : "GitHub ısı haritası yükleniyor...")}</div>
            </article>
            <article class="metro-panel" style="border-left:4px solid #f59e0b;display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
                <div>
                    <div class="row-between flex-wrap" style="margin-bottom:8px;">
                        <span class="metro-micro" style="color:#fcd34d;">📟 ${escapeHtml(en ? "Retro Hit Counter" : "Retro Ziyaret Sayacı")}</span>
                        <a href="rss.xml" target="_blank" rel="noopener noreferrer" class="metro-flat-btn xs">📡 RSS 2.0</a>
                    </div>
                    ${counter.externalUrl && isSafeMediaUrl(counter.externalUrl)
                        ? `<img src="${escapeHtml(counter.externalUrl)}" alt="Hit Counter" style="max-height:38px;display:block;margin-bottom:6px;" onerror="this.style.display='none'">`
                        : ""}
                    <div class="retro-counter-digits" aria-label="Counter">${digits.split("").map(d => `<span>${escapeHtml(d)}</span>`).join("")}</div>
                    <p class="mono-sm" style="margin-top:8px;opacity:0.78;">
                        ${counter.externalUrl
                            ? escapeHtml(en ? "External counter configured." : "Harici sayaç bağlı.")
                            : escapeHtml(en ? "Note: Local session counter (no external counter URL configured in data.js)." : "Not: Yerel oturum sayacı (data.js içinde harici sayaç URL'si tanımlanmadı).")}
                    </p>
                </div>
                <div class="row-center flex-wrap" style="gap:8px;">
                    <a href="now.html" class="metro-flat-btn xs">🧭 /now &amp; Indie Web →</a>
                    <a href="cv.html" class="metro-flat-btn xs">📄 ${escapeHtml(en ? "Printable CV" : "Yazdırılabilir CV")} →</a>
                </div>
            </article>
        </div>

        <article class="metro-panel" style="margin-bottom:16px;border-left:4px solid #10b981;">
            <div class="row-between flex-wrap" style="margin-bottom:10px;gap:8px;">
                <div>
                    <div class="metro-micro" style="color:var(--accent-light);">🎨 ${escapeHtml(en ? "Mini Pixel & Signature Wall (localStorage + PNG)" : "Mini Piksel / İmza Duvarı (localStorage + PNG)")}</div>
                    <div class="mono-sm" style="opacity:0.72;">${escapeHtml(en ? "Draw a 24×16 pixel badge, save locally, or export as PNG." : "24×16 piksel imza çiz, yerel duvara kaydet veya PNG olarak indir.")}</div>
                </div>
                <div class="row-center flex-wrap" style="gap:6px;">
                    <button type="button" class="metro-flat-btn xs" onclick="clearPixelCanvas()">${escapeHtml(en ? "Clear" : "Temizle")}</button>
                    <button type="button" class="metro-flat-btn xs" onclick="downloadPixelPng()">⬇ ${escapeHtml(en ? "Download PNG" : "PNG İndir")}</button>
                </div>
            </div>
            <div class="pixel-wall-layout">
                <div>
                    <canvas id="pixel-wall-canvas" width="${PIXEL_COLS * PIXEL_SCALE}" height="${PIXEL_ROWS * PIXEL_SCALE}" class="pixel-wall-canvas"></canvas>
                    <div class="pixel-palette-row">
                        ${PIXEL_PALETTE.map(c => `<button type="button" class="pixel-swatch ${pixelColor === c ? "active" : ""}" data-color="${c}" style="background:${c};" onclick="setPixelColor('${c}')" title="${c === "#0b111e" ? (en ? "Eraser" : "Silgi") : c}"></button>`).join("")}
                    </div>
                    <div class="row-center flex-wrap" style="margin-top:8px;gap:6px;">
                        <input type="text" id="pixel-author-input" class="metro-input" style="flex:1;min-width:140px;padding:6px 9px;font-size:0.8rem;" maxlength="24" placeholder="${escapeHtml(en ? "Your nickname..." : "Adın / takma adın...")}">
                        <button type="button" class="metro-btn-primary" style="padding:6px 12px;font-size:0.78rem;" onclick="savePixelToWall()">${escapeHtml(en ? "Save to Wall" : "Duvara Ekle")}</button>
                    </div>
                </div>
                <div class="pixel-wall-gallery" id="pixel-wall-gallery"></div>
            </div>
        </article>

        <article class="metro-panel" style="border-left:4px solid var(--accent-light);">
            <div class="metro-micro" style="margin-bottom:10px;color:var(--accent-light);">💬 ${escapeHtml(en ? "Comments (Giscus)" : "Yorumlar (Giscus)")}</div>
            <div id="giscus-mount-slot"></div>
        </article>`;

    bindPixelCanvasEvents();
    renderPixelGallery();
    mountGiscusBox();
    loadGitHubHeatmap("blog-gh-heatmap-slot");
}

document.addEventListener("DOMContentLoaded", initBlogPage);