/* =====================================================================
   sabanefebenzil.dev — /now & Indie Web Modülü (now.js)
   Tarih damgalı /now, TIL & Kod Parçacıkları, Medya Rafı, Yer İmleri,
   88x31 Retro Rozetler ve Site Changelog
   ===================================================================== */

const $ = id => document.getElementById(id);
const clone = obj => JSON.parse(JSON.stringify(obj));
const store = SEB_SHELL.store;

let SITE_CONFIG = clone(DEFAULT_SITE_CONFIG);
const nowState = {
    lang: "tr",
    tilCat: "Tümü",
    tilSearch: ""
};

function loadConfigFromStorage() {
    SITE_CONFIG = clone(DEFAULT_SITE_CONFIG);
    const raw = store.get("seb_metro_config_v1");
    if (raw && raw !== "null") {
        try {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.fullName && (parsed.configVersion || 0) > (DEFAULT_SITE_CONFIG.configVersion || 0)) {
                SITE_CONFIG = Object.assign(clone(DEFAULT_SITE_CONFIG), parsed);
            }
        } catch {}
    }
    SITE_CONFIG.nowPage = Object.assign(clone(DEFAULT_SITE_CONFIG.nowPage || {}), SITE_CONFIG.nowPage || {});
}

function getNowData() {
    return SITE_CONFIG.nowPage || DEFAULT_SITE_CONFIG.nowPage || {};
}

function copyTilCode(idx) {
    const tils = getNowData().tils || [];
    const item = tils[idx];
    if (!item?.code) return;
    copyText(item.code, nowState.lang === "en" ? "Snippet copied!" : "Kod parçacığı kopyalandı!");
}

function copyMy88x31Html() {
    const snippet = `<a href="https://sabanefebenzil.github.io/" target="_blank" rel="noopener"><span style="display:inline-block;width:88px;height:31px;background:#0078D7;color:#fff;font:bold 10px/14px monospace;text-align:center;border:2px outset #fff;box-sizing:border-box;">SEB.DEV<br><small>METRO UI</small></span></a>`;
    copyText(snippet, nowState.lang === "en" ? "88x31 badge HTML copied!" : "88x31 rozet HTML kodu kopyalandı!");
}

function renderNowPage() {
    const root = $("now-root");
    if (!root) return;
    const en = nowState.lang === "en";
    const np = getNowData();
    const focus = np.focus || [];
    const tils = np.tils || [];
    const media = np.mediaShelf || [];
    const bookmarks = np.bookmarks || [];
    const badges = np.badges88x31 || [];
    const changelog = np.changelog || [];

    const tilCats = ["Tümü", ...new Set(tils.map(x => x.cat).filter(Boolean))];
    const q = (nowState.tilSearch || "").trim().toLowerCase();
    const filteredTils = tils
        .map((item, origIdx) => ({ item, origIdx }))
        .filter(({ item }) =>
            (nowState.tilCat === "Tümü" || item.cat === nowState.tilCat) &&
            (!q || `${item.title} ${item.note} ${item.code} ${item.cat}`.toLowerCase().includes(q))
        );

    document.title = SEB_SHELL.t("nowPageTitle", "/now & Indie Web — sabanefebenzil.dev");

    root.innerHTML = `
        <section class="metro-panel now-hero">
            <div class="row-between flex-wrap" style="gap:8px;margin-bottom:8px;">
                <div>
                    <div class="metro-micro" style="color:var(--accent-light);">/now · ${escapeHtml(np.location || SITE_CONFIG.district || "Kayseri")}</div>
                    <h1 class="metro-display" style="font-size:clamp(1.7rem,3.4vw,2.4rem);margin-top:4px;">${escapeHtml(en ? "What I'm Focused On Now" : "Şu An Nelerle Uğraşıyorum?")}</h1>
                </div>
                <span class="source-badge live">${escapeHtml(en ? "Updated" : "Son Güncelleme")}: ${escapeHtml(np.updatedAt || "2026")}</span>
            </div>
            <p style="font-size:0.88rem;color:var(--text-secondary);">
                ${escapeHtml(en
                    ? "An Indie Web /now snapshot — current engineering, hardware, and life priorities."
                    : "Indie Web /now sayfası — güncel mühendislik, donanım, yazılım ve günlük yaşam odağım.")}
            </p>
        </section>

        <section class="now-section">
            <h2 class="metro-section-head">${escapeHtml(en ? "current focus" : "güncel odak")}</h2>
            <div class="two-col-grid">
                ${focus.map((f, i) => `
                    <article class="metro-panel" style="border-left:4px solid var(--accent);">
                        <div class="mono-sm" style="color:var(--accent-light);margin-bottom:4px;">0${i + 1}</div>
                        <h3 style="font-size:1.02rem;font-weight:600;margin-bottom:5px;">${escapeHtml(en ? (f.titleEn || f.title) : f.title)}</h3>
                        <p style="font-size:0.85rem;color:var(--text-secondary);">${escapeHtml(en ? (f.descEn || f.desc) : f.desc)}</p>
                    </article>`).join("")}
            </div>
        </section>

        <section class="now-section">
            <div class="row-between flex-wrap" style="gap:10px;margin-bottom:10px;">
                <h2 class="metro-section-head" style="margin-bottom:0;">${escapeHtml(en ? "til & code snippets" : "til & kod parçacıkları")}</h2>
                <input type="search" class="metro-input" style="max-width:260px;" placeholder="${escapeHtml(en ? "Search TIL..." : "TIL veya kod ara...")}" value="${escapeHtml(nowState.tilSearch)}" oninput="nowState.tilSearch=this.value;renderNowPage()">
            </div>
            <div class="filter-row">
                ${tilCats.map(cat => `<button type="button" class="filter-pill ${nowState.tilCat === cat ? "active" : ""}" onclick="nowState.tilCat='${escapeHtml(cat)}';renderNowPage()">${escapeHtml(en && cat === "Tümü" ? "All" : cat)}</button>`).join("")}
            </div>
            <div class="two-col-grid">
                ${filteredTils.length ? filteredTils.map(({ item, origIdx }) => `
                    <article class="metro-panel" style="display:flex;flex-direction:column;justify-content:space-between;">
                        <div>
                            <div class="row-between flex-wrap" style="margin-bottom:5px;">
                                <span class="corner-badge" style="color:var(--accent-light);">${escapeHtml(item.cat || "TIL")}</span>
                                <span class="mono-sm" style="opacity:0.7;">${escapeHtml(item.date || "")}</span>
                            </div>
                            <h3 style="font-size:0.96rem;font-weight:600;margin-bottom:5px;">${escapeHtml(item.title)}</h3>
                            <p style="font-size:0.83rem;color:var(--text-secondary);">${escapeHtml(item.note || "")}</p>
                            ${item.code ? `<pre class="now-code-pre"><code>${escapeHtml(item.code)}</code></pre>` : ""}
                        </div>
                        ${item.code ? `
                            <div class="row-between divider-top" style="padding-top:8px;margin-top:10px;">
                                <span class="mono-sm" style="opacity:0.65;">${escapeHtml((item.lang || "code").toUpperCase())}</span>
                                <button type="button" class="metro-flat-btn xs" onclick="copyTilCode(${origIdx})">${escapeHtml(en ? "Copy Snippet" : "Kodu Kopyala")}</button>
                            </div>` : ""}
                    </article>`).join("") : `<div class="metro-panel"><p class="mono-sm" style="opacity:0.75;">${escapeHtml(en ? "No TIL matched." : "Eşleşen TIL kaydı yok.")}</p></div>`}
            </div>
        </section>

        <section class="now-section">
            <h2 class="metro-section-head">${escapeHtml(en ? "media & culture shelf" : "medya & kültür rafı")}</h2>
            <div class="three-col-grid">
                ${media.map(m => `
                    <article class="skill-card">
                        <div class="row-between" style="margin-bottom:6px;">
                            <span class="corner-badge">${escapeHtml(m.type)}</span>
                            <span class="source-badge live">${escapeHtml(m.status)}</span>
                        </div>
                        <h4>${escapeHtml(m.title)}</h4>
                        <p>${escapeHtml(m.note)}</p>
                    </article>`).join("")}
            </div>
        </section>

        <section class="now-section">
            <div class="two-col-grid">
                <article class="metro-panel" style="border-left:4px solid var(--accent);">
                    <h2 class="metro-section-head" style="font-size:1.34rem;">${escapeHtml(en ? "bookmarks" : "yer imleri")}</h2>
                    <div style="display:flex;flex-direction:column;gap:8px;">
                        ${bookmarks.map(b => `
                            <a href="${escapeHtml(b.url)}" target="_blank" rel="noopener noreferrer" class="gh-repo-link">
                                <div class="row-between" style="font-size:0.84rem;font-weight:600;">
                                    <span>${escapeHtml(b.name)} ↗</span>
                                    <span class="corner-badge">${escapeHtml(b.cat)}</span>
                                </div>
                                <div style="font-size:0.76rem;color:var(--text-secondary);margin-top:2px;">${escapeHtml(b.note)}</div>
                            </a>`).join("")}
                    </div>
                </article>

                <article class="metro-panel" style="border-left:4px solid #f59e0b;display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
                    <div>
                        <div class="row-between flex-wrap" style="margin-bottom:10px;">
                            <h2 class="metro-section-head" style="font-size:1.34rem;margin-bottom:0;">${escapeHtml(en ? "88x31 retro badges" : "88x31 retro rozetler")}</h2>
                            <button type="button" class="metro-flat-btn xs" onclick="copyMy88x31Html()">${escapeHtml(en ? "Copy My Badge" : "Rozetimi Kopyala")}</button>
                        </div>
                        <p style="font-size:0.81rem;color:var(--text-secondary);margin-bottom:12px;">
                            ${escapeHtml(en ? "Classic 88×31 web buttons — click any badge to jump." : "Klasik 88×31 Indie Web rozetleri — ilgili bölüme gitmek için tıkla.")}
                        </p>
                        <div class="badges-88x31-wrap">
                            ${badges.map(b => {
                                const ext = /^https?:\/\//i.test(b.href || "");
                                return `
                                    <a href="${escapeHtml(b.href || "#")}" ${ext ? 'target="_blank" rel="noopener noreferrer"' : ""} class="badge-88x31" style="background:${escapeHtml(b.bg)};color:${escapeHtml(b.fg)};">
                                        <span class="badge-88x31-top">${escapeHtml(b.label)}</span>
                                        <span class="badge-88x31-sub">${escapeHtml(b.sub)}</span>
                                    </a>`;
                            }).join("")}
                        </div>
                    </div>
                    <div class="row-between flex-wrap divider-top" style="padding-top:10px;">
                        <a href="cv.html" class="metro-flat-btn xs">📄 ${escapeHtml(en ? "Printable CV (A4)" : "Yazdırılabilir CV (A4)")} →</a>
                        <a href="blog.html" class="metro-flat-btn xs">💬 ${escapeHtml(en ? "Blog & Community" : "Blog & Topluluk")} →</a>
                    </div>
                </article>
            </div>
        </section>

        <section class="now-section">
            <h2 class="metro-section-head">${escapeHtml(en ? "site changelog" : "site değişiklik günlüğü (changelog)")}</h2>
            <div style="display:flex;flex-direction:column;gap:10px;">
                ${changelog.map(ch => `
                    <article class="changelog-item">
                        <div class="row-between flex-wrap">
                            <div class="row-center" style="gap:8px;">
                                <span class="source-badge live">${escapeHtml(ch.ver)}</span>
                                <strong style="font-size:0.95rem;">${escapeHtml(ch.title)}</strong>
                            </div>
                            <span class="mono-sm" style="opacity:0.75;">${escapeHtml(ch.date)}</span>
                        </div>
                        <ul>
                            ${(ch.items || []).map(it => `<li>${escapeHtml(it)}</li>`).join("")}
                        </ul>
                    </article>`).join("")}
            </div>
        </section>`;
}

document.addEventListener("DOMContentLoaded", () => {
    loadConfigFromStorage();
    SEB_SHELL.init({
        mode: "page",
        activePage: "now",
        subpageVeil: true,
        getConfig: () => SITE_CONFIG,
        onLangChange: lang => {
            nowState.lang = lang === "en" ? "en" : "tr";
            renderNowPage();
        },
        onStorageConfig: () => {
            loadConfigFromStorage();
            renderNowPage();
        },
        onEscape: () => { window.location.href = "index.html"; }
    });
});
