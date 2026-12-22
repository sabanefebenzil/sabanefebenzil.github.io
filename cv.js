/* =====================================================================
   sabanefebenzil.dev — Yazdırılabilir Metro CV Modülü (cv.js)
   data.js verisinden dinamik TR/EN özgeçmiş + tek tıkla A4 PDF baskı
   ===================================================================== */

const $ = id => document.getElementById(id);
const clone = obj => JSON.parse(JSON.stringify(obj));
const store = SEB_SHELL.store;

let SITE_CONFIG = clone(DEFAULT_SITE_CONFIG);
const cvState = { lang: "tr" };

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
    SITE_CONFIG.cvData = Object.assign(clone(DEFAULT_SITE_CONFIG.cvData || {}), SITE_CONFIG.cvData || {});
}

function renderCvPage() {
    const sheet = $("cv-sheet");
    if (!sheet) return;
    const en = cvState.lang === "en";
    const cv = SITE_CONFIG.cvData || DEFAULT_SITE_CONFIG.cvData || {};
    const skills = en
        ? (SITE_CONFIG.skillsEn || DEFAULT_SITE_CONFIG.skillsEn || SITE_CONFIG.skills || [])
        : (SITE_CONFIG.skills || DEFAULT_SITE_CONFIG.skills || []);
    const projects = (SITE_CONFIG.projects || []).slice(0, 5);
    const edu = cv.education || [];
    const exp = cv.experience || [];
    const langs = cv.languages || [];
    const ghTile = (SITE_CONFIG.socialTiles || []).find(s => s.icon === "github");
    const liTile = (SITE_CONFIG.socialTiles || []).find(s => s.icon === "linkedin");
    const ytTile = (SITE_CONFIG.socialTiles || []).find(s => s.icon === "youtube");

    document.title = SEB_SHELL.t("cvPageTitle", en ? "Resume (CV) — sabanefebenzil.dev" : "Özgeçmiş (CV) — sabanefebenzil.dev");

    const lead = en
        ? (SITE_CONFIG.aboutLeadEn || DEFAULT_SITE_CONFIG.aboutLeadEn || SITE_CONFIG.aboutLead || "")
        : (SITE_CONFIG.aboutLead || DEFAULT_SITE_CONFIG.aboutLead || "");

    sheet.innerHTML = `
        <header class="cv-header">
            <div class="min-w-0" style="flex:1;">
                <h1 class="cv-name">${escapeHtml(SITE_CONFIG.fullName)}</h1>
                <div class="cv-headline">${escapeHtml(en ? (cv.headlineEn || cv.headline || SITE_CONFIG.subtitleEn) : (cv.headline || SITE_CONFIG.subtitle))}</div>
                <p class="cv-entry-desc" style="margin-top:8px;max-width:640px;">${escapeHtml(lead)}</p>
            </div>
            <div class="cv-contact-col">
                <div>📍 ${escapeHtml(SITE_CONFIG.district || "Kayseri, Türkiye")}</div>
                <div>✉ ${escapeHtml(SITE_CONFIG.email || "iletisim@sabanefebenzil.dev")}</div>
                <div>🌐 https://sabanefebenzil.github.io</div>
                ${ghTile ? `<div>GitHub: github.com/${escapeHtml(SITE_CONFIG.username || "sabanefebenzil")}</div>` : ""}
                ${liTile ? `<div>LinkedIn: ${escapeHtml(liTile.handle || SITE_CONFIG.fullName)}</div>` : ""}
                ${ytTile ? `<div>YouTube: ${escapeHtml(ytTile.handle || "@nptechtr")}</div>` : ""}
            </div>
        </header>

        <div class="cv-grid">
            <div>
                <section class="cv-block">
                    <h2 class="cv-block-title">${escapeHtml(en ? "Experience & Research" : "Deneyim & Araştırma")}</h2>
                    ${exp.map(item => `
                        <div class="cv-entry">
                            <div class="cv-entry-head">
                                <span class="cv-entry-title">${escapeHtml(en ? (item.roleEn || item.role) : item.role)}</span>
                                <span class="cv-entry-meta">${escapeHtml(en ? (item.periodEn || item.period) : item.period)}</span>
                            </div>
                            <div class="mono-sm" style="opacity:0.78;">${escapeHtml(item.org || "")}</div>
                            <p class="cv-entry-desc">${escapeHtml(en ? (item.descEn || item.desc) : item.desc)}</p>
                        </div>`).join("")}
                </section>

                <section class="cv-block">
                    <h2 class="cv-block-title">${escapeHtml(en ? "Selected Projects" : "Seçili Projeler")}</h2>
                    ${projects.map(p => `
                        <div class="cv-entry">
                            <div class="cv-entry-head">
                                <span class="cv-entry-title">${escapeHtml(p.title)}</span>
                                <span class="cv-entry-meta">${escapeHtml(p.year || "")}</span>
                            </div>
                            <p class="cv-entry-desc">${escapeHtml(String(p.description || "").split("\n")[0])}</p>
                            ${(p.tech && p.tech.length) ? `<div class="cv-tags">${p.tech.map(tg => `<span class="tech-tag">${escapeHtml(tg)}</span>`).join("")}</div>` : ""}
                        </div>`).join("")}
                </section>
            </div>

            <div>
                <section class="cv-block">
                    <h2 class="cv-block-title">${escapeHtml(en ? "Education" : "Eğitim")}</h2>
                    ${edu.map(ed => `
                        <div class="cv-entry">
                            <div class="cv-entry-head">
                                <span class="cv-entry-title">${escapeHtml(ed.school)}</span>
                                <span class="cv-entry-meta">${escapeHtml(en ? (ed.periodEn || ed.period) : ed.period)}</span>
                            </div>
                            <div class="mono-sm" style="opacity:0.85;">${escapeHtml(en ? (ed.degreeEn || ed.degree) : ed.degree)} · ${escapeHtml(ed.location || "")}</div>
                            <p class="cv-entry-desc">${escapeHtml(en ? (ed.notesEn || ed.notes) : ed.notes)}</p>
                        </div>`).join("")}
                </section>

                <section class="cv-block">
                    <h2 class="cv-block-title">${escapeHtml(en ? "Technical Skills" : "Teknik Yetkinlikler")}</h2>
                    ${skills.map(sk => `
                        <div class="cv-entry">
                            <div class="cv-entry-title">${escapeHtml(sk.title)}</div>
                            <p class="cv-entry-desc">${escapeHtml(sk.desc)}</p>
                        </div>`).join("")}
                </section>

                <section class="cv-block">
                    <h2 class="cv-block-title">${escapeHtml(en ? "Languages" : "Diller")}</h2>
                    ${langs.map(l => `
                        <div class="row-between" style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.1);font-size:0.85rem;">
                            <strong>${escapeHtml(en ? (l.nameEn || l.name) : l.name)}</strong>
                            <span class="mono-sm" style="color:var(--accent-light);">${escapeHtml(en ? (l.levelEn || l.level) : l.level)}</span>
                        </div>`).join("")}
                </section>
            </div>
        </div>

        <div class="row-between flex-wrap divider-top no-print" style="margin-top:14px;padding-top:12px;">
            <span class="mono-sm" style="opacity:0.72;">${escapeHtml(en ? "Generated live from data.js · Press Print for clean A4 PDF." : "data.js verisinden canlı üretildi · Temiz A4 PDF için Yazdır'a tıkla.")}</span>
            <button type="button" class="metro-btn-primary" onclick="window.print()">${escapeHtml(SEB_SHELL.t("printCvBtn", "🖨 A4 PDF / Yazdır"))}</button>
        </div>`;
}

document.addEventListener("DOMContentLoaded", () => {
    loadConfigFromStorage();
    SEB_SHELL.init({
        mode: "page",
        activePage: "cv",
        subpageVeil: true,
        getConfig: () => SITE_CONFIG,
        onLangChange: lang => {
            cvState.lang = lang === "en" ? "en" : "tr";
            renderCvPage();
        },
        onStorageConfig: () => {
            loadConfigFromStorage();
            renderCvPage();
        },
        onEscape: () => { window.location.href = "index.html"; }
    });
});
