/* =====================================================================
   sabanefebenzil.dev — Ana Sayfa Motoru (index.html)
   Yatay Windows 8 Start Screen, Asenkron Windows Phone Live Tiles,
   TR/EN Dil Motoru, Canvas, Saat, Open-Meteo Hava Durumu + Atmosfer Tema
   Önerisi, 40 Hadis, YT Music, GitHub, @nptechtr Videoları, 51 Oyunluk
   Arcade Merkezi (Sinema Modu), Sistem/IP, Format & ISO, Android & ADB
   Mod Arşivi, EV Şarj & Yol Maliyeti Karşılaştırıcı, Ctrl+K Search Charm
   ve Şifreli Admin Paneli
   ===================================================================== */

const $ = id => document.getElementById(id);
const $$ = (sel, root = document) => root.querySelectorAll(sel);
const clone = obj => JSON.parse(JSON.stringify(obj));
const store = SEB_SHELL.store;

function hexToRgba(hex, alpha) {
    const c = String(hex || "#0078D7").replace("#", "");
    const n = parseInt(c.length === 3 ? c.replace(/(.)/g, "$1$1") : c, 16);
    return isNaN(n) ? `rgba(0, 120, 215, ${alpha})` : `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function calculateAge(birthStr) {
    const [y, m, d] = (birthStr || "2007-09-20").split("-").map(Number);
    const now = new Date();
    let age = now.getFullYear() - y;
    if ((now.getMonth() + 1) < m || ((now.getMonth() + 1) === m && now.getDate() < d)) age--;
    return age;
}

/* =====================================================================
   1. UYGULAMA DURUMU, TR/EN DİL SÖZLÜĞÜ & KALICI CONFIG
   ===================================================================== */
let SITE_CONFIG = clone(DEFAULT_SITE_CONFIG);

const state = {
    lang: "tr",
    view: "home", projectFilter: "all", hadithSearch: "",
    gameCat: "Tümü", gameSearch: "", gameCinema: false,
    toolkitCat: "Tümü", selectedToolkitIds: null,
    androidCmdCat: "Tümü", adbFile: "magisk_patched.img", adbPkg: "com.miui.analytics",
    adbRes: "1920x1080", adbDpi: "240", webUsbInfo: "",
    evPresetId: "togg-ac", evCapacity: 88.5, evSocStart: 20, evSocTarget: 80,
    evPowerKw: 11, evEfficiency: 92, evConsumption: 16.8, evTariff: 2.85,
    evTripKm: 320, evIceL100: 5.8, evFuelPrice: 46.50,
    searchQuery: "",
    theme: "harmony", accentHex: "#0078D7", lowEnd: false,
    charmsOpen: false, charmTab: "theme",
    weatherTemp: 8, weatherFeels: 6, weatherDesc: "parçalı bulutlu",
    weatherCode: 2, weatherIsDay: 1, weatherHumidity: 62, weatherWind: 11,
    weatherMin: 2, weatherMax: 11, weatherRainProb: 15, weatherLive: false,
    activePlaylistIdx: 0, ytmEmbedOpen: false,
    todayHadithIdx: 0, hadithIdx: 0,
    sysInfo: {
        ip: "Algılanıyor...", ipVersion: "IPv4 / IPv6", isp: "Sorgulanıyor...", asn: "—",
        city: "—", country: "—", ipSource: "Bekleniyor", pingMs: null,
        os: "Algılanıyor...", arch: "—", browser: "Algılanıyor...", engine: "—",
        cores: "—", ram: "—", gpu: "Algılanıyor...", screenRes: "—", viewport: "—",
        dpr: "—", colorDepth: "—", timezone: "—", utcOffset: "—", language: "—",
        connType: "—", downlink: "—", rtt: "—", online: true, battery: "Kontrol ediliyor...", fps: 60
    },
    adminUnlocked: false, adminTab: "social", adminEditSocialId: null,
    adminEditBlogId: null, adminEditProjectId: null, adminEditAppId: null,
    adminEditGameId: null, adminEditAiRuleId: null, adminAiTestQuery: "",
    newsDoc: null, adminEditNewsId: null, adminNewsDraftForm: null,
    adminNewsRawOpen: false, adminNewsServerOpen: false, newsServerStatus: "",
    aiHistory: [], aiDrawerOpen: false,
    uploadedBlogImage: "", confirmResetStep: false, ghBusy: false
};

const GAME_CAT_EN = {
    "Tümü": "All",
    "Arcade": "Arcade",
    "Bulmaca": "Puzzle",
    "Strateji & Masa": "Strategy & Board",
    "Hız & Refleks": "Speed & Reflex",
    "Kart & Şans": "Card & Chance"
};

function getSiteText(key, fallback) {
    const lang = state.lang === "en" ? "en" : "tr";
    const cfgTexts = SITE_CONFIG.siteTexts || {};
    const defTexts = DEFAULT_SITE_CONFIG.siteTexts || {};
    return cfgTexts[lang]?.[key]
        ?? defTexts[lang]?.[key]
        ?? cfgTexts.tr?.[key]
        ?? defTexts.tr?.[key]
        ?? fallback
        ?? key;
}

function getModuleText(section, key, fallback) {
    const lang = state.lang === "en" ? "en" : "tr";
    return SITE_CONFIG[section]?.[lang]?.[key]
        ?? DEFAULT_SITE_CONFIG[section]?.[lang]?.[key]
        ?? SITE_CONFIG[section]?.tr?.[key]
        ?? DEFAULT_SITE_CONFIG[section]?.tr?.[key]
        ?? fallback
        ?? key;
}

function getHadiths() {
    if (Array.isArray(SITE_CONFIG.hadiths) && SITE_CONFIG.hadiths.length) return SITE_CONFIG.hadiths;
    return FORTY_HADITHS;
}

const t = (key, fallback) => getSiteText(key, fallback);
const isEn = () => state.lang === "en";
const gameCatLabel = cat => isEn() ? (GAME_CAT_EN[cat] || cat) : cat;

function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function hashPin(pin) {
    let h = 2166136261;
    const s = "se_metro_" + String(pin);
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
}

const getStoredPinHash = () => SITE_CONFIG.customPinHash || store.get("seb_admin_pin_hash") || hashPin("Sucukluyumurta2042@");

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
    delete SITE_CONFIG.xFeed;
    SITE_CONFIG.siteTexts = {
        tr: Object.assign({}, DEFAULT_SITE_CONFIG.siteTexts?.tr, SITE_CONFIG.siteTexts?.tr),
        en: Object.assign({}, DEFAULT_SITE_CONFIG.siteTexts?.en, SITE_CONFIG.siteTexts?.en)
    };
    SITE_CONFIG.androidTexts = {
        tr: Object.assign({}, DEFAULT_SITE_CONFIG.androidTexts?.tr, SITE_CONFIG.androidTexts?.tr),
        en: Object.assign({}, DEFAULT_SITE_CONFIG.androidTexts?.en, SITE_CONFIG.androidTexts?.en)
    };
    SITE_CONFIG.evTexts = {
        tr: Object.assign({}, DEFAULT_SITE_CONFIG.evTexts?.tr, SITE_CONFIG.evTexts?.tr),
        en: Object.assign({}, DEFAULT_SITE_CONFIG.evTexts?.en, SITE_CONFIG.evTexts?.en)
    };
    SITE_CONFIG.aboutCards = Array.isArray(SITE_CONFIG.aboutCards) && SITE_CONFIG.aboutCards.length ? SITE_CONFIG.aboutCards : clone(DEFAULT_SITE_CONFIG.aboutCards || []);
    SITE_CONFIG.setupCards = Array.isArray(SITE_CONFIG.setupCards) && SITE_CONFIG.setupCards.length ? SITE_CONFIG.setupCards : clone(DEFAULT_SITE_CONFIG.setupCards || []);
    SITE_CONFIG.setupLiveSlides = SITE_CONFIG.setupLiveSlides || clone(DEFAULT_SITE_CONFIG.setupLiveSlides);
    SITE_CONFIG.xPosts = Array.isArray(SITE_CONFIG.xPosts) ? SITE_CONFIG.xPosts : clone(DEFAULT_SITE_CONFIG.xPosts || []);
    SITE_CONFIG.hadiths = Array.isArray(SITE_CONFIG.hadiths) && SITE_CONFIG.hadiths.length ? SITE_CONFIG.hadiths : clone(FORTY_HADITHS);
    SITE_CONFIG.toolkit = SITE_CONFIG.toolkit || clone(DEFAULT_SITE_CONFIG.toolkit);
    SITE_CONFIG.androidModding = SITE_CONFIG.androidModding || clone(DEFAULT_SITE_CONFIG.androidModding);
    SITE_CONFIG.androidModding.deviceArchive = SITE_CONFIG.androidModding.deviceArchive || clone(DEFAULT_SITE_CONFIG.androidModding.deviceArchive || []);
    SITE_CONFIG.nptechYoutube = SITE_CONFIG.nptechYoutube || clone(DEFAULT_SITE_CONFIG.nptechYoutube);
    SITE_CONFIG.evPresets = SITE_CONFIG.evPresets || clone(DEFAULT_SITE_CONFIG.evPresets);
    SITE_CONFIG.evCompare = Object.assign(clone(DEFAULT_SITE_CONFIG.evCompare || {}), SITE_CONFIG.evCompare || {});
    SITE_CONFIG.games = Array.isArray(SITE_CONFIG.games) ? SITE_CONFIG.games : clone(DEFAULT_SITE_CONFIG.games || []);
    const defAi = clone(DEFAULT_SITE_CONFIG.aiAssistant || {});
    SITE_CONFIG.aiAssistant = Object.assign(defAi, SITE_CONFIG.aiAssistant || {});
    SITE_CONFIG.aiAssistant.quickChips = Array.isArray(SITE_CONFIG.aiAssistant.quickChips) ? SITE_CONFIG.aiAssistant.quickChips : clone(DEFAULT_SITE_CONFIG.aiAssistant?.quickChips || []);
    SITE_CONFIG.aiAssistant.rules = Array.isArray(SITE_CONFIG.aiAssistant.rules) ? SITE_CONFIG.aiAssistant.rules : clone(DEFAULT_SITE_CONFIG.aiAssistant?.rules || []);
}

function saveConfigToStorage() {
    delete SITE_CONFIG.xFeed;
    SITE_CONFIG.configVersion = Date.now();
    store.set("seb_metro_config_v1", JSON.stringify(SITE_CONFIG));
}

function getMonogramSvg() {
    const mono = escapeHtml(SITE_CONFIG.monogram || "SEB").slice(0, 3).toUpperCase();
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="seG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1268c4"/><stop offset="100%" stop-color="#07182f"/></linearGradient></defs><rect width="100" height="100" fill="url(#seG)"/><rect x="64" y="64" width="36" height="36" fill="rgba(255,255,255,0.14)"/><text x="50" y="61" text-anchor="middle" fill="#fff" font-family="Segoe UI Light,Work Sans,sans-serif" font-weight="300" font-size="${mono.length > 2 ? 30 : 40}">${mono}</text><rect x="0" y="94" width="100" height="6" fill="var(--accent,#0078D7)"/></svg>`;
}

function getAvatarMarkup() {
    const url = SITE_CONFIG.avatarUrl?.trim();
    return url
        ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(SITE_CONFIG.fullName)}" onerror="this.onerror=null;this.parentElement.innerHTML=getMonogramSvg()">`
        : getMonogramSvg();
}

const getSocialIconSvg = key => SOCIAL_ICON_SVGS[key] || SOCIAL_ICON_SVGS.globe;

/* =====================================================================
   2. WINDOWS PHONE ASENKRON LIVE TILES MOTORU
   (Canvas motoru ui-shell.js içindedir)
   ===================================================================== */
const liveTilesEngine = {
    entries: new Map(),
    running: false,
    bound: false,
    suggestedGameId: null,
    projCursor: 0,
    setupCursor: 0,
    blogCursor: 0,

    specs: [
        { key: "blog",     initialDelay: 1600, frontMin: 6200, frontMax: 9600, backMin: 4400, backMax: 6000 },
        { key: "games",    initialDelay: 4100, frontMin: 5800, frontMax: 9000, backMin: 4600, backMax: 6200 },
        { key: "projects", initialDelay: 6700, frontMin: 6800, frontMax: 10200, backMin: 4200, backMax: 5800 },
        { key: "hadis",    initialDelay: 9200, frontMin: 7200, frontMax: 10800, backMin: 4800, backMax: 6400 },
        { key: "setup",    initialDelay: 11600, frontMin: 6500, frontMax: 9800, backMin: 4300, backMax: 5900 }
    ],

    rand(min, max) {
        return Math.floor(min + Math.random() * (max - min));
    },

    init() {
        if (!this.bound) {
            this.bound = true;
            this.specs.forEach(spec => {
                const el = document.querySelector(`[data-live-tile="${spec.key}"]`);
                if (!el) return;
                const rec = { el, spec, timerId: null, hovered: false, flipped: false };
                el.addEventListener("mouseenter", () => { rec.hovered = true; }, { passive: true });
                el.addEventListener("mouseleave", () => { rec.hovered = false; }, { passive: true });
                this.entries.set(spec.key, rec);
            });
        }
        this.refreshAllContent();
        if (!state.lowEnd && !document.hidden) this.start();
    },

    updateBackFace(key) {
        const back = $(`lt-back-${key}`);
        if (!back) return;

        if (key === "blog") {
            const posts = SITE_CONFIG.blogPosts || [];
            if (!posts.length) return;
            const post = posts[this.blogCursor % posts.length];
            this.blogCursor++;
            back.innerHTML = `
                <span class="lt-back-kicker">${escapeHtml(t("ltLatestBlog"))} · ${escapeHtml(post.day)} ${escapeHtml(post.month)}</span>
                <span class="lt-back-title">${escapeHtml(post.title)}</span>
                <span class="lt-back-meta">${escapeHtml(post.readTime || "blog.html")} →</span>`;
            return;
        }

        if (key === "games") {
            const games = SITE_CONFIG.games || [];
            if (!games.length) return;
            const g = games[Math.floor(Math.random() * games.length)];
            this.suggestedGameId = g.id;
            back.innerHTML = `
                <span class="lt-back-kicker">${escapeHtml(t("ltRandomGame"))} · #${escapeHtml(g.num || "00")}</span>
                <span class="lt-back-title">${escapeHtml(g.icon || "🎮")} ${escapeHtml(g.title)}</span>
                <span class="lt-back-meta">${escapeHtml(t("ltClickPlay"))}</span>`;
            return;
        }

        if (key === "projects") {
            const list = SITE_CONFIG.projects || [];
            if (!list.length) return;
            const p = list[this.projCursor % list.length];
            this.projCursor++;
            back.innerHTML = `
                <span class="lt-back-kicker">${escapeHtml(t("ltFeaturedProj"))}</span>
                <span class="lt-back-title">${escapeHtml(p.title)}</span>
                <span class="lt-back-meta">${escapeHtml(p.year)} · ${escapeHtml(t("detailArrow"))}</span>`;
            return;
        }

        if (key === "hadis") {
            const hadiths = getHadiths();
            const h = hadiths[state.todayHadithIdx % hadiths.length];
            if (!h) return;
            back.innerHTML = `
                <span class="lt-back-kicker">${escapeHtml(t("hadithOfDay"))}</span>
                <span class="lt-back-title">${escapeHtml(h.title)}</span>
                <span class="lt-back-meta">${escapeHtml(t("hadithWord"))} #${escapeHtml(h.id)} / ${hadiths.length}</span>`;
            return;
        }

        if (key === "setup") {
            const langKey = isEn() ? "en" : "tr";
            const slides = SITE_CONFIG.setupLiveSlides?.[langKey]
                || DEFAULT_SITE_CONFIG.setupLiveSlides?.[langKey]
                || DEFAULT_SITE_CONFIG.setupLiveSlides?.tr
                || [];
            if (!slides.length) return;
            const sl = slides[this.setupCursor % slides.length];
            this.setupCursor++;
            back.innerHTML = `
                <span class="lt-back-kicker">${escapeHtml(sl.k)}</span>
                <span class="lt-back-title">${escapeHtml(sl.title)}</span>
                <span class="lt-back-meta">${escapeHtml(sl.meta)}</span>`;
        }
    },

    refreshAllContent() {
        this.specs.forEach(s => this.updateBackFace(s.key));
    },

    scheduleNext(rec, delayOverride = null) {
        if (rec.timerId) clearTimeout(rec.timerId);
        if (!this.running || state.lowEnd || document.hidden) return;

        const wait = delayOverride !== null
            ? delayOverride
            : (rec.flipped
                ? this.rand(rec.spec.backMin, rec.spec.backMax)
                : this.rand(rec.spec.frontMin, rec.spec.frontMax));

        rec.timerId = setTimeout(() => {
            if (!this.running || state.lowEnd || document.hidden) return;
            if (state.view !== "home" || rec.hovered) {
                this.scheduleNext(rec, 2200);
                return;
            }

            rec.flipped = !rec.flipped;
            rec.el.classList.toggle("is-flipped", rec.flipped);

            if (!rec.flipped) {
                setTimeout(() => {
                    if (!rec.flipped) this.updateBackFace(rec.spec.key);
                }, 760);
            }
            this.scheduleNext(rec);
        }, wait);
    },

    start() {
        if (state.lowEnd || document.hidden || this.running) return;
        this.running = true;
        this.entries.forEach(rec => {
            this.scheduleNext(rec, rec.spec.initialDelay + this.rand(0, 900));
        });
    },

    stop() {
        this.running = false;
        this.entries.forEach(rec => {
            if (rec.timerId) { clearTimeout(rec.timerId); rec.timerId = null; }
            rec.flipped = false;
            rec.el.classList.remove("is-flipped");
        });
    }
};

function handleGamesLiveTileClick() {
    const rec = liveTilesEngine.entries.get("games");
    if (rec?.flipped && liveTilesEngine.suggestedGameId) {
        openGameModal(liveTilesEngine.suggestedGameId);
        return;
    }
    navigateTo("games");
}

/* =====================================================================
   3. SHELL GERİ ÇAĞRILARI, HAVA ÖNERİLERİ & 3D METRO TILT
   (Tema, Vurgu, Low-End, Yoğunluk ve Dil çekirdeği ui-shell.js içindedir)
   ===================================================================== */
function handleShellLangChange(lang) {
    state.lang = lang === "en" ? "en" : "tr";
    document.title = t("homePageTitle", document.title);
    if ($("about-tile-summary")) $("about-tile-summary").textContent = t("aboutTileSummary");
    if ($("hub-footer-text")) $("hub-footer-text").textContent = SITE_CONFIG.footerText || DEFAULT_SITE_CONFIG.footerText || "sabanefebenzil.dev";
    if ($("ytm-hint-text")) $("ytm-hint-text").innerHTML = escapeHtml(t("ytmHint")).replace(/\{\{PLAY\}\}/g, `<strong>${escapeHtml(t("play"))}</strong>`);
    if ($("feeds-head-title")) $("feeds-head-title").textContent = t("feedsHead");
    if ($("feeds-sub-label")) $("feeds-sub-label").textContent = t("feedsSub");

    state.weatherDesc = wmoToText(state.weatherCode);
    renderWhoamiAndBrand();
    renderHadithTile();
    renderYtmTile();
    updateLiveClock();
    loadNptechVideosTile();
    loadGitHubTile();
    renderHomeNewsBriefTile();
    updateHomeSysInfoTile();
    renderAiHomeWidget();
    if (state.aiDrawerOpen) renderAiDrawer();
    liveTilesEngine.refreshAllContent();

    if (state.view !== "home") renderSubpage();
}

function handleShellLowEndChange(enabled) {
    state.lowEnd = Boolean(enabled);
    if (state.lowEnd) liveTilesEngine.stop();
    else liveTilesEngine.start();
}

function handleShellThemeChange(themeId) {
    state.theme = themeId;
    renderWeatherTile();
}

function toggleWeatherAdvice() {
    state.adviceOpen = !state.adviceOpen;
    renderWeatherTile();
}

function bindMetroTilt(root = document) {
    $$("[data-metro-tilt]", root).forEach(tile => {
        if (tile.dataset.tiltBound) return;
        tile.dataset.tiltBound = "1";
        let pending = false, lx = 0, ly = 0;
        const update = () => {
            pending = false;
            if (state.lowEnd) return;
            const r = tile.getBoundingClientRect();
            const rx = (0.5 - (ly - r.top) / r.height) * 7;
            const ry = ((lx - r.left) / r.width - 0.5) * 7;
            tile.style.transform = `perspective(800px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(1.005)`;
        };
        tile.addEventListener("mousemove", e => {
            if (state.lowEnd) return;
            lx = e.clientX; ly = e.clientY;
            if (!pending) { pending = true; requestAnimationFrame(update); }
        }, { passive: true });
        tile.addEventListener("mouseleave", () => { tile.style.transform = ""; }, { passive: true });
    });
}

/* =====================================================================
   4. CANLI KAYSERİ SAATİ & 40 HADİS
   ===================================================================== */
const istanbulTimeFmt = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const istanbulDateFmtTr = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric", weekday: "long" });
const istanbulDateFmtEn = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric", weekday: "long" });
const istanbulPartsFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" });

function getIstanbulDayOfYear() {
    try {
        const p = Object.fromEntries(istanbulPartsFmt.formatToParts(new Date()).map(x => [x.type, Number(x.value)]));
        return Math.floor((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(p.year, 0, 1)) / 86400000) + 1;
    } catch { return 1; }
}

function updateLiveClock() {
    if (document.hidden) return;
    try {
        const now = new Date();
        const p = Object.fromEntries(istanbulTimeFmt.formatToParts(now).map(x => [x.type, x.value]));
        if ($("top-clock-text")) $("top-clock-text").textContent = `${p.hour}:${p.minute}:${p.second}`;
        if ($("tile-clock-hm")) $("tile-clock-hm").textContent = `${p.hour}:${p.minute}`;
        if ($("tile-clock-sec")) $("tile-clock-sec").textContent = `:${p.second}`;
        if ($("tile-clock-date")) {
            const dStr = (isEn() ? istanbulDateFmtEn : istanbulDateFmtTr).format(now);
            $("tile-clock-date").textContent = dStr.charAt(0).toUpperCase() + dStr.slice(1);
        }
        if ($("clock-greeting")) {
            const h = Number(p.hour);
            $("clock-greeting").textContent = h >= 5 && h < 12 ? t("greetMorn") : h >= 12 && h < 18 ? t("greetDay") : h >= 18 && h < 22 ? t("greetEve") : t("greetNight");
        }
        const hadiths = getHadiths();
        const doyIdx = (getIstanbulDayOfYear() - 1) % hadiths.length;
        if (doyIdx !== state.todayHadithIdx) {
            state.todayHadithIdx = state.hadithIdx = doyIdx;
            renderHadithTile();
            liveTilesEngine.updateBackFace("hadis");
        }
    } catch {}
}

function renderHadithTile() {
    const hadiths = getHadiths();
    const h = hadiths[state.hadithIdx % hadiths.length];
    const body = $("hadith-tile-body");
    if (!h || !body) return;
    if ($("hadith-num-badge")) $("hadith-num-badge").textContent = `${t("hadithWord")} #${h.id} / ${hadiths.length}`;
    if ($("hadith-source-el")) $("hadith-source-el").textContent = h.source;
    if ($("hadith-today-btn")) $("hadith-today-btn").style.opacity = state.hadithIdx === state.todayHadithIdx ? "0.45" : "1";
    body.innerHTML = `<div style="font-size:0.8rem;font-weight:600;color:var(--accent-light);margin-top:5px;">${escapeHtml(h.title)}</div><p class="hadith-quote">“${escapeHtml(h.text)}”</p>`;
}

const stepHadith = delta => { const len = getHadiths().length; state.hadithIdx = (state.hadithIdx + delta + len) % len; renderHadithTile(); };
function resetHadithToToday() {
    const hadiths = getHadiths();
    state.hadithIdx = state.todayHadithIdx;
    renderHadithTile();
    showToast(`${t("todayHadithToast")} (#${hadiths[state.todayHadithIdx % hadiths.length]?.id ?? 1}).`);
}

/* =====================================================================
   5. SOSYAL KUTUCUKLAR, WHOAMI, KAYSERİ HAVA & ATMOSFER, YT MUSIC, GITHUB
   ===================================================================== */
function renderSocialTiles(containerId) {
    const el = $(containerId);
    if (!el) return;
    const list = SITE_CONFIG.socialTiles || [];
    if (containerId === "home-social-grid" && $("social-count-label")) {
        $("social-count-label").textContent = `${list.length} ${t("accountsWord")}`;
    }
    el.innerHTML = list.map(s => `
        <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer"
           class="metro-tile social-metro-tile" data-metro-tilt style="background:${hexToRgba(s.color, 0.88)};">
            <div class="social-logo-box">${getSocialIconSvg(s.icon)}</div>
            <div class="min-w-0" style="flex:1;">
                <div class="social-name"><span>${escapeHtml(s.name)}</span><span style="font-size:0.74rem;opacity:0.86;">↗</span></div>
                <div class="social-handle truncate">${escapeHtml(s.handle)}</div>
            </div>
        </a>
    `).join("");
    bindMetroTilt(el);
}

function renderWhoamiAndBrand() {
    const age = calculateAge(SITE_CONFIG.birthDate);
    const temp = Math.round(state.weatherTemp);
    const weatherStr = isEn() ? `${temp}°C and ${state.weatherDesc}` : `${temp}°C ve ${state.weatherDesc}`;

    if ($("weather-pill-text")) $("weather-pill-text").textContent = `${t("weatherCity")} · ${temp}°C · ${state.weatherDesc}`;
    if ($("tile-clock-weather")) $("tile-clock-weather").textContent = `${t("weatherCity")} · ${temp}°C (${state.weatherDesc})`;
    if ($("site-title-el")) $("site-title-el").innerHTML = `${escapeHtml(SITE_CONFIG.domainPrefix)}<span class="domain-tld">${escapeHtml(SITE_CONFIG.domainSuffix)}</span>`;
    if ($("site-subtitle-el")) $("site-subtitle-el").textContent = isEn() ? (SITE_CONFIG.subtitleEn || DEFAULT_SITE_CONFIG.subtitleEn || SITE_CONFIG.subtitle) : SITE_CONFIG.subtitle;
    if ($("hub-footer-text")) $("hub-footer-text").textContent = SITE_CONFIG.footerText || DEFAULT_SITE_CONFIG.footerText || "sabanefebenzil.dev";
    if ($("home-avatar-slot")) $("home-avatar-slot").innerHTML = getAvatarMarkup();

    if ($("whoami-bio-box")) {
        const paras = isEn()
            ? (SITE_CONFIG.bioParagraphsEn || DEFAULT_SITE_CONFIG.bioParagraphsEn || SITE_CONFIG.bioParagraphs || [])
            : (SITE_CONFIG.bioParagraphs || DEFAULT_SITE_CONFIG.bioParagraphs || []);
        $("whoami-bio-box").innerHTML = paras.map(p => `<p>${
            escapeHtml(p)
                .replace(/\{\{AGE\}\}/g, `<span class="whoami-highlight">${age}</span>`)
                .replace(/\{\{WEATHER\}\}/g, `<span class="whoami-highlight">${escapeHtml(weatherStr)}</span>`)
        }</p>`).join("");
    }

    if ($("tile-count-projects")) $("tile-count-projects").textContent = String(SITE_CONFIG.projects.length);
    if ($("tile-count-blog")) $("tile-count-blog").textContent = String(SITE_CONFIG.blogPosts.length);
    if ($("tile-count-games")) $("tile-count-games").textContent = String((SITE_CONFIG.games || []).length);
    renderSocialTiles("home-social-grid");
    renderWeatherTile();
}

function wmoToText(code) {
    if (isEn()) {
        if (code === 0) return "clear & sunny";
        if (code <= 2) return "partly cloudy";
        if (code === 3) return "overcast";
        if (code === 45 || code === 48) return "foggy";
        if (code >= 51 && code <= 67) return "rainy";
        if (code >= 71 && code <= 86) return "snowy";
        if (code >= 95) return "thunderstorm";
        return "variable clouds";
    }
    if (code === 0) return "açık ve güneşli";
    if (code <= 2) return "parçalı bulutlu";
    if (code === 3) return "bulutlu";
    if (code === 45 || code === 48) return "sisli";
    if (code >= 51 && code <= 67) return "yağmurlu";
    if (code >= 71 && code <= 86) return "kar yağışlı";
    if (code >= 95) return "sağanak yağışlı";
    return "değişken bulutlu";
}

function wmoToEmoji(code, isDay = 1) {
    if (code === 0) return isDay ? "☀️" : "🌙";
    if (code <= 2) return isDay ? "⛅" : "☁️";
    if (code === 3) return "☁️";
    if (code === 45 || code === 48) return "🌫️";
    if (code >= 51 && code <= 67) return "🌧️";
    if (code >= 71 && code <= 86) return "❄️";
    if (code >= 95) return "⛈️";
    return "🌤️";
}

function getKayseriAtmosphere() {
    const code = Number(state.weatherCode || 0);
    const isDay = Number(state.weatherIsDay ?? 1);
    const temp = Math.round(state.weatherTemp);
    const en = isEn();

    let themeId = "harmony";
    let mood = en ? "Crisp Kayseri Sky" : "Kayseri Ferah Hava";
    let icon = "🌤️";

    if (code >= 95 || code === 45 || code === 48) {
        themeId = "gothic";
        mood = code >= 95 ? (en ? "Stormy Mood" : "Fırtınalı Atmosfer") : (en ? "Misty & Foggy" : "Sisli & Puslu");
        icon = code >= 95 ? "⛈️" : "🌫️";
    } else if ((code >= 71 && code <= 86) || (code >= 51 && code <= 67)) {
        themeId = "aurora";
        mood = code >= 71 ? (en ? "Snowy Kayseri" : "Karlı Kayseri") : (en ? "Rainy Breeze" : "Yağışlı Hava");
        icon = code >= 71 ? "❄️" : "🌧️";
    } else if (!isDay) {
        themeId = "twilight";
        mood = en ? "Kayseri Night" : "Kayseri Gecesi";
        icon = "🌙";
    } else if (code === 0 && temp >= 18) {
        themeId = "meadow";
        mood = en ? "Warm & Sunny" : "Güneşli & Sıcak";
        icon = "☀️";
    } else if (code === 3) {
        themeId = "lale";
        mood = en ? "Calm Overcast" : "Sakin & Bulutlu";
        icon = "☁️";
    }

    const themeObj = VISUAL_THEMES.find(th => th.id === themeId) || VISUAL_THEMES[0];
    return { icon, mood, themeId: themeObj.id, themeName: themeObj.short };
}

function buildWeatherAdvice() {
    const feels = Math.round(state.weatherFeels);
    const code = Number(state.weatherCode || 0);
    const rainProb = Number(state.weatherRainProb || 0);
    const wind = Math.round(state.weatherWind || 0);
    const minT = Math.round(state.weatherMin);
    const maxT = Math.round(state.weatherMax);

    const isRainCode = (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
    const isSnowCode = (code >= 71 && code <= 77) || code === 85 || code === 86;

    if (isEn()) {
        let outfit = "";
        if (feels <= 0) outfit = "Wear a heavy winter coat, scarf, beanie, gloves, and sturdy insulated boots.";
        else if (feels <= 7) outfit = "A warm winter jacket layered over a sweater or hoodie is recommended.";
        else if (feels <= 14) outfit = "A mid-season jacket, cardigan, or thick sweatshirt will feel right.";
        else if (feels <= 20) outfit = "A light jacket or long-sleeve shirt is enough; watch for cool evenings.";
        else if (feels <= 27) outfit = "A T-shirt and comfortable breathable clothing are ideal.";
        else outfit = "Wear light-colored, breathable fabrics; carry water and sunglasses.";

        let rainTip = "";
        if (isSnowCode) rainTip = "Snow expected — wear waterproof boots and a hooded coat.";
        else if (isRainCode || rainProb >= 55) rainTip = `Definitely bring an umbrella and water-resistant shoes (${rainProb}% rain chance).`;
        else if (rainProb >= 30) rainTip = `Brief showers possible (${rainProb}%); keep a compact umbrella in your bag.`;
        else rainTip = `No umbrella needed today (${rainProb}% rain chance).`;

        const items = [
            { icon: "🧥", label: "Outfit", text: outfit },
            { icon: isSnowCode ? "❄️" : "☂️", label: isSnowCode ? "Snow" : "Umbrella", text: rainTip }
        ];
        if (wind >= 28) items.push({ icon: "💨", label: "Wind", text: `Strong wind (${wind} km/h); a windproof outer layer is advised.` });
        else if (code === 45 || code === 48) items.push({ icon: "🌫️", label: "Visibility", text: "Fog may reduce visibility; drive carefully." });
        else if (maxT - minT >= 10) items.push({ icon: "🌡️", label: "Temp Swing", text: `Wide day/night swing in Kayseri (${minT}°C / ${maxT}°C); bring an extra layer for evening.` });
        else if (code === 0 && state.weatherIsDay && feels >= 22) items.push({ icon: "🕶️", label: "Sun", text: "Clear and sunny — sunglasses and sunscreen are helpful." });
        return items;
    }

    let outfit = "";
    if (feels <= 0) outfit = "Kalın kışlık mont, atkı, bere ve eldiven giy; don ve buzlanmaya karşı sağlam bot tercih et.";
    else if (feels <= 7) outfit = "Kalın mont veya kaban içine kazak/hoodie ile katmanlı giyinmen iyi olur.";
    else if (feels <= 14) outfit = "Mevsimlik ceket, hırka veya kalın sweatshirt tam kıvamında olur.";
    else if (feels <= 20) outfit = "İnce ceket, gömlek veya uzun kollu tişört yeterli; akşam serinliğine dikkat.";
    else if (feels <= 27) outfit = "Tişört ve rahat, nefes alan kıyafetler uygun.";
    else outfit = "Açık renkli, ince ve pamuklu kıyafetler giy; yanına su ve güneş gözlüğü al.";

    let rainTip = "";
    if (isSnowCode) rainTip = "Kar yağışı görülüyor; su geçirmez bot ve kapüşonlu mont tercih et.";
    else if (isRainCode || rainProb >= 55) rainTip = `Yanına mutlaka şemsiye ve suya dayanıklı ayakkabı al (yağış ihtimali %${rainProb}).`;
    else if (rainProb >= 30) rainTip = `Gün içinde kısa süreli yağış olabilir (%${rainProb}); çantada küçük bir şemsiye bulundur.`;
    else rainTip = `Şemsiyeye gerek görünmüyor (yağış ihtimali %${rainProb}).`;

    const items = [
        { icon: "🧥", label: "Kıyafet", text: outfit },
        { icon: isSnowCode ? "❄️" : "☂️", label: isSnowCode ? "Kar" : "Şemsiye", text: rainTip }
    ];
    if (wind >= 28) items.push({ icon: "💨", label: "Rüzgâr", text: `Rüzgâr kuvvetli (${wind} km/s); rüzgâr kesen dış katman konfor sağlar.` });
    else if (code === 45 || code === 48) items.push({ icon: "🌫️", label: "Görüş", text: "Sis nedeniyle görüş mesafesi düşebilir, sürüşte dikkatli ol." });
    else if (maxT - minT >= 10) items.push({ icon: "🌡️", label: "Sıcaklık Farkı", text: `Kayseri'de gece-gündüz farkı yüksek (${minT}°C / ${maxT}°C); akşam dışarıdaysan ekstra katman al.` });
    else if (code === 0 && state.weatherIsDay && feels >= 22) items.push({ icon: "🕶️", label: "Güneş", text: "Hava açık ve güneşli; güneş gözlüğü ve güneş kremi işine yarar." });
    return items;
}

function renderWeatherTile() {
    if (!$("weather-live-tile")) return;
    const temp = Math.round(state.weatherTemp);
    const feels = Math.round(state.weatherFeels);
    const minT = Math.round(state.weatherMin);
    const maxT = Math.round(state.weatherMax);
    const hum = Math.round(state.weatherHumidity);
    const wind = Math.round(state.weatherWind);
    const rain = Math.round(state.weatherRainProb);

    const badge = $("weather-mode-badge");
    if (badge) {
        badge.textContent = state.weatherLive ? t("weatherLiveBadge") : t("cacheBadge");
        badge.classList.toggle("live", state.weatherLive);
    }
    if ($("weather-icon-el")) $("weather-icon-el").textContent = wmoToEmoji(state.weatherCode, state.weatherIsDay);
    if ($("weather-temp-big")) $("weather-temp-big").textContent = `${temp}°C`;
    if ($("weather-desc-big")) $("weather-desc-big").textContent = state.weatherDesc;
    if ($("weather-meta-line")) $("weather-meta-line").textContent = `${t("feelsLbl")} ${feels}°C · ${t("dailyLbl")} ${minT}°C / ${maxT}°C`;
    if ($("weather-sub-line")) $("weather-sub-line").textContent = `${t("humLbl")} ${hum}% · ${t("windLbl")} ${wind} ${t("windUnit")} · ${t("rainLbl")} ${rain}%`;

    const atmoSlot = $("weather-atmosphere-slot");
    if (atmoSlot) {
        const atmo = getKayseriAtmosphere();
        const isMatched = state.theme === atmo.themeId;
        atmoSlot.classList.remove("hidden");
        atmoSlot.innerHTML = `
            <span class="weather-atmo-label">
                <span aria-hidden="true">${escapeHtml(atmo.icon)}</span>
                <span class="weather-atmo-chip">${escapeHtml(atmo.mood)}</span>
            </span>
            ${isMatched
                ? `<span class="mono-sm" style="color:#a7f3d0;">${escapeHtml(t("atmoMatched"))}</span>`
                : `<button type="button" class="metro-flat-btn xs" onclick="applyTheme('${escapeHtml(atmo.themeId)}',true)">🎨 ${escapeHtml(t("atmoApplyBtn"))} ${escapeHtml(atmo.themeName)}</button>`}`;
    }

    const slot = $("weather-advice-slot");
    if (slot) {
        const open = !!state.adviceOpen;
        slot.classList.toggle("is-collapsed", !open);
        const toggleLbl = open ? (isEn() ? "Hide tips ▴" : "Önerileri gizle ▴") : (isEn() ? "Show tips ▾" : "Önerileri göster ▾");
        slot.innerHTML = `<button type="button" class="metro-flat-btn xs advice-toggle" aria-expanded="${open}" onclick="toggleWeatherAdvice()">${escapeHtml(toggleLbl)}</button>` + buildWeatherAdvice().map(it => `
            <div class="weather-advice-item">
                <span aria-hidden="true">${escapeHtml(it.icon)}</span>
                <span><strong>${escapeHtml(it.label)}:</strong> ${escapeHtml(it.text)}</span>
            </div>`).join("");
    }
}

async function fetchKayseriWeather(notify = false) {
    const { lat, lon } = SITE_CONFIG.weather;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=Europe%2FIstanbul`;
    try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw 0;
        const data = await res.json();
        const c = data?.current;
        const d = data?.daily;
        if (c) {
            state.weatherTemp = c.temperature_2m;
            state.weatherFeels = c.apparent_temperature ?? c.temperature_2m;
            state.weatherHumidity = c.relative_humidity_2m ?? state.weatherHumidity;
            state.weatherWind = c.wind_speed_10m ?? state.weatherWind;
            state.weatherCode = c.weather_code ?? 0;
            state.weatherIsDay = c.is_day ?? 1;
            state.weatherDesc = wmoToText(state.weatherCode);
            if (d) {
                if (Array.isArray(d.temperature_2m_min) && d.temperature_2m_min.length) state.weatherMin = d.temperature_2m_min[0];
                if (Array.isArray(d.temperature_2m_max) && d.temperature_2m_max.length) state.weatherMax = d.temperature_2m_max[0];
                if (Array.isArray(d.precipitation_probability_max) && d.precipitation_probability_max.length) state.weatherRainProb = d.precipitation_probability_max[0] ?? 0;
            }
            state.weatherLive = true;
            if (notify) showToast(isEn()
                ? `Kayseri weather updated: ${Math.round(state.weatherTemp)}°C, ${state.weatherDesc}`
                : `Kayseri hava durumu güncellendi: ${Math.round(state.weatherTemp)}°C, ${state.weatherDesc}`);
        }
    } catch {
        state.weatherLive = false;
        if (notify) showToast(isEn() ? "Weather update failed, showing cached data." : "Hava durumu güncellenemedi, önbellek gösteriliyor.");
    }
    renderWhoamiAndBrand();
}

function renderYtmTile() {
    const list = SITE_CONFIG.youtubeMusic.playlists || [];
    if (!list.length) return;
    if (state.activePlaylistIdx >= list.length) state.activePlaylistIdx = 0;
    const active = list[state.activePlaylistIdx];

    $("ytm-tabs").innerHTML = list.map((p, i) =>
        `<button type="button" class="ytm-tab ${i === state.activePlaylistIdx ? "active" : ""}" onclick="selectYtmPlaylist(${i})">${escapeHtml(p.name)}</button>`
    ).join("");
    $("ytm-active-title").textContent = active.name;
    $("ytm-active-mood").textContent = active.artist || "";
    $("ytm-open-link").href = active.url || (active.playlistId
        ? `https://music.youtube.com/playlist?list=${encodeURIComponent(active.playlistId)}`
        : `https://music.youtube.com/watch?v=${encodeURIComponent(active.videoId || "")}`);

    const embedUrl = active.playlistId
        ? `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(active.playlistId)}`
        : (active.videoId ? `https://www.youtube.com/embed/${encodeURIComponent(active.videoId)}?rel=0` : "");

    const showEmbed = state.ytmEmbedOpen && Boolean(embedUrl);
    $("ytm-embed-toggle").textContent = showEmbed ? t("hide") : t("play");
    if ($("ytm-hint-text")) $("ytm-hint-text").innerHTML = escapeHtml(t("ytmHint")).replace(/\{\{PLAY\}\}/g, `<strong>${escapeHtml(t("play"))}</strong>`);
    $("ytm-strip").classList.toggle("hidden", showEmbed);
    $("ytm-embed-wrap").classList.toggle("hidden", !showEmbed);
    const iframe = $("ytm-iframe");
    if (showEmbed && iframe.src !== embedUrl) iframe.src = embedUrl;
    else if (!showEmbed && iframe.src) iframe.src = "";
}

const selectYtmPlaylist = i => { state.activePlaylistIdx = i; renderYtmTile(); };
const toggleYtmEmbed = () => { state.ytmEmbedOpen = !state.ytmEmbedOpen; renderYtmTile(); };

async function loadNptechVideosTile() {
    const slot = $("nptech-videos-slot");
    if (!slot) return;
    const np = SITE_CONFIG.nptechYoutube || DEFAULT_SITE_CONFIG.nptechYoutube;
    const chUrl = np.channelUrl || "https://www.youtube.com/@nptechtr";
    if ($("nptech-channel-link")) $("nptech-channel-link").href = chUrl;

    let videos = (np.videos || []).map(v => ({ ...v }));
    let live = false;

    const chId = (np.channelId || "").trim();
    if (chId) {
        try {
            const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(chId)}`;
            const res = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`);
            if (res.ok) {
                const data = await res.json();
                if (data.status === "ok" && Array.isArray(data.items) && data.items.length) {
                    videos = data.items.slice(0, 3).map((it, idx) => ({
                        id: "yt-live-" + idx,
                        title: it.title,
                        date: String(it.pubDate || "").slice(0, 10),
                        duration: isEn() ? "New" : "Yeni",
                        url: it.link || chUrl
                    }));
                    live = true;
                }
            }
        } catch {}
    }

    const badge = $("nptech-mode-badge");
    if (badge) {
        badge.textContent = live ? t("liveRss") : t("channelArchive");
        badge.classList.toggle("live", live);
    }

    slot.innerHTML = videos.map(v => `
        <a href="${escapeHtml(v.url || chUrl)}" target="_blank" rel="noopener noreferrer" class="gh-repo-link">
            <div class="row-between" style="font-size:0.76rem;font-weight:600;gap:8px;">
                <span class="truncate">${escapeHtml(v.title)}</span>
                <span class="mono-sm" style="color:#ff9e9e;flex-shrink:0;">${escapeHtml(v.duration || "▶")}</span>
            </div>
            <div class="truncate" style="font-size:0.68rem;opacity:0.82;">${escapeHtml(v.date || "@nptechtr")} · ${escapeHtml(t("watchYt"))}</div>
        </a>`).join("");
}

async function loadGitHubTile() {
    const u = SITE_CONFIG.username || "sabanefebenzil";
    const ghUrl = SITE_CONFIG.socialTiles.find(s => s.icon === "github")?.url || `https://github.com/${u}`;
    $("gh-profile-link").href = ghUrl;

    let name = SITE_CONFIG.fullName, bio = `@${u}`, reposCount = 12, followers = 18, live = false, avHtml = getAvatarMarkup();
    let repos = [
        { name: "teng-wear-signal-analyzer", description: "Triboelektrik Nanogeneratör motor aşınma analizörü", stars: 9, url: ghUrl },
        { name: "ai-adfilter-rss-bot", description: "Oracle Cloud AI reklam filtreli Telegram otomasyon botu", stars: 14, url: ghUrl },
        { name: "sabanefebenzil.github.io", description: "Kişisel portfolyo & Metro UI web sitesi", stars: 11, url: ghUrl }
    ];

    try {
        const [uRes, rRes] = await Promise.all([
            fetch(`https://api.github.com/users/${encodeURIComponent(u)}`),
            fetch(`https://api.github.com/users/${encodeURIComponent(u)}/repos?sort=updated&per_page=3`)
        ]);
        if (uRes.ok) {
            const ud = await uRes.json();
            name = ud.name || ud.login || name;
            bio = ud.bio || `@${ud.login}`;
            reposCount = ud.public_repos ?? reposCount;
            followers = ud.followers ?? followers;
            if (ud.avatar_url) avHtml = `<img src="${escapeHtml(ud.avatar_url)}" alt="GitHub" style="width:100%;height:100%;object-fit:cover;">`;
            live = true;
        }
        if (rRes.ok) {
            const rd = await rRes.json();
            if (Array.isArray(rd) && rd.length) {
                repos = rd.slice(0, 3).map(r => ({ name: r.name, description: r.description || "GitHub repository", stars: r.stargazers_count || 0, url: r.html_url }));
            }
        }
    } catch {}

    $("gh-name-el").textContent = name;
    $("gh-bio-el").textContent = bio;
    $("gh-repo-count").textContent = reposCount;
    $("gh-follower-count").textContent = followers;
    $("gh-avatar-slot").innerHTML = avHtml;
    $("gh-mode-badge").textContent = live ? t("liveApi") : t("cacheBadge");
    $("gh-mode-badge").classList.toggle("live", live);

    $("gh-repos-slot").innerHTML = repos.map(r => `
        <a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="gh-repo-link">
            <div class="row-between" style="font-size:0.75rem;font-weight:600;">
                <span class="truncate">${escapeHtml(r.name)}</span>
                <span class="mono-sm">★ ${r.stars}</span>
            </div>
            <div class="truncate" style="font-size:0.68rem;opacity:0.82;">${escapeHtml(r.description)}</div>
        </a>`).join("");
}

function renderHomeNewsBriefTile() {
    const slot = $("home-news-slot");
    if (!slot) return;
    const en = isEn();
    if ($("home-news-card-title")) $("home-news-card-title").textContent = en ? "Daily Briefing" : "Günün Özeti";
    if ($("home-news-all-link")) $("home-news-all-link").textContent = en ? "All →" : "Tümü →";

    const doc = state.newsDoc || window.NewsProvider?.cachedDoc;
    const published = window.NewsProvider ? window.NewsProvider.getPublishedItems(doc) : [];
    const badge = $("home-news-badge");

    if (!published.length) {
        if (badge) {
            badge.textContent = en ? "Standby" : "Hazır";
            badge.classList.remove("live");
        }
        slot.innerHTML = `
            <a href="news.html" class="home-news-item">
                <div class="home-news-headline truncate">${escapeHtml(en ? "No published briefing yet" : "Henüz yayınlanmış brifing yok")}</div>
                <div class="mono-sm truncate" style="opacity:0.78;">${escapeHtml(en ? "Open Daily Briefing Center →" : "Günlük Brifing Merkezi'ni aç →")}</div>
            </a>`;
        return;
    }

    const latest = published[0];
    if (badge) {
        badge.textContent = latest.date;
        badge.classList.add("live");
    }

    const catMap = window.NEWS_CAT_EN || {};
    const catLabel = c => (en ? (catMap[c] || c) : c);
    const topHighlights = (latest.highlights || []).slice(0, 3);

    if (!topHighlights.length) {
        slot.innerHTML = `
            <a href="news.html?id=${encodeURIComponent(latest.id)}" class="home-news-item">
                <div class="home-news-cat">${escapeHtml(latest.readTime || "")}</div>
                <div class="home-news-headline truncate">${escapeHtml(latest.title)}</div>
            </a>`;
        return;
    }

    slot.innerHTML = topHighlights.map(h => `
        <a href="news.html?id=${encodeURIComponent(latest.id)}" class="home-news-item" title="${escapeHtml(h.title)}">
            <div class="home-news-cat truncate">${escapeHtml(catLabel(h.category))}</div>
            <div class="home-news-headline truncate">${escapeHtml(h.title)}</div>
        </a>`).join("");
}

async function loadHomeNewsBriefTile() {
    if (!window.NewsProvider) return;
    try {
        state.newsDoc = await window.NewsProvider.load();
    } catch {
        state.newsDoc = window.NewsProvider.createEmptyDoc();
    }
    renderHomeNewsBriefTile();
}

function refreshAllLiveTiles() {
    fetchKayseriWeather(false);
    loadGitHubTile();
    loadNptechVideosTile();
    loadHomeNewsBriefTile();
    fetchVisitorIpInfo(false);
    measureVisitorLatency(false);
    liveTilesEngine.refreshAllContent();
    showToast(t("toastRefreshed"));
}

/* =====================================================================
   6. ZİYARETÇİ SİSTEM BİLGİLERİ, IP ADRESİ, PİNG & CANLI FPS
   ===================================================================== */
let sysFpsRafId = null;

function startSysFpsMonitor() {
    if (sysFpsRafId) return;
    let frames = 0, last = performance.now();
    const loop = now => {
        if (state.view !== "sysinfo" || document.hidden) { sysFpsRafId = null; return; }
        frames++;
        if (now - last >= 500) {
            state.sysInfo.fps = Math.round((frames * 1000) / (now - last));
            frames = 0; last = now;
            if ($("sys-fps-val")) $("sys-fps-val").textContent = `${state.sysInfo.fps} FPS`;
        }
        sysFpsRafId = requestAnimationFrame(loop);
    };
    sysFpsRafId = requestAnimationFrame(loop);
}

const stopSysFpsMonitor = () => { if (sysFpsRafId) { cancelAnimationFrame(sysFpsRafId); sysFpsRafId = null; } };

function updateHomeSysInfoTile() {
    const s = state.sysInfo;
    if ($("home-sysinfo-ip")) $("home-sysinfo-ip").textContent = s.ip;
    if ($("home-sysinfo-os")) $("home-sysinfo-os").textContent = `${s.os} · ${s.browser}`;
    if ($("home-sysinfo-ping")) $("home-sysinfo-ping").textContent = s.pingMs !== null ? `${s.pingMs} ms` : (isEn() ? "measuring" : "ölçülüyor");
}

function detectWebGLGpu() {
    try {
        const gl = document.createElement("canvas").getContext("webgl") || document.createElement("canvas").getContext("experimental-webgl");
        if (!gl) return "WebGL N/A";
        const dbg = gl.getExtension("WEBGL_debug_renderer_info");
        const raw = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        return raw ? String(raw).replace(/^ANGLE \((.+)\)$/, "$1") : "Standard GPU";
    } catch { return "Hidden by browser"; }
}

function parseUA() {
    const ua = navigator.userAgent || "";
    const osRules = [
        [/Windows NT 10\.0/, () => "Windows 10 / 11"],
        [/Windows NT 6\.3/, () => "Windows 8.1"],
        [/Windows NT 6\.2/, () => "Windows 8"],
        [/Windows NT 6\.1/, () => "Windows 7"],
        [/Android\s+([0-9.]+)/, m => `Android ${m[1]}`],
        [/iPhone OS\s+([0-9_]+)/, m => `iOS ${m[1].replace(/_/g, ".")}`],
        [/iPad; CPU OS\s+([0-9_]+)/, m => `iPadOS ${m[1].replace(/_/g, ".")}`],
        [/Mac OS X\s+([0-9_]+)/, m => `macOS ${m[1].replace(/_/g, ".")}`],
        [/CrOS/, () => "ChromeOS"],
        [/Linux/, () => "Linux"]
    ];
    let os = "Unknown OS";
    for (const [re, fn] of osRules) { const m = ua.match(re); if (m) { os = fn(m); break; } }

    const brRules = [
        [/Edg\/([0-9.]+)/, m => [`Microsoft Edge ${m[1]}`, "Blink"]],
        [/OPR\/([0-9.]+)/, m => [`Opera ${m[1]}`, "Blink"]],
        [/Firefox\/([0-9.]+)/, m => [`Mozilla Firefox ${m[1]}`, "Gecko"]],
        [/Chrome\/([0-9.]+)/, m => !/Chromium/.test(ua) ? [`Google Chrome ${m[1]}`, "Blink"] : null],
        [/Version\/([0-9.]+).*Safari/, m => [`Apple Safari ${m[1]}`, "WebKit"]]
    ];
    let browser = "Unknown Browser", engine = "Unknown";
    for (const [re, fn] of brRules) {
        const m = ua.match(re);
        const hit = m && fn(m);
        if (hit) { [browser, engine] = hit; break; }
    }
    return { os, browser, engine };
}

async function detectClientHardwareAndBrowser() {
    const s = state.sysInfo;
    Object.assign(s, parseUA(), { arch: navigator.platform || "—" });

    if (navigator.userAgentData?.getHighEntropyValues) {
        try {
            const h = await navigator.userAgentData.getHighEntropyValues(["platform", "platformVersion", "architecture", "bitness"]);
            if (h.platform === "Windows" && h.platformVersion) {
                s.os = parseInt(h.platformVersion.split(".")[0], 10) >= 13 ? "Windows 11" : "Windows 10";
            } else if (h.platform && h.platformVersion) {
                s.os = `${h.platform} ${h.platformVersion}`;
            }
            if (h.architecture) s.arch = `${h.architecture}${h.bitness ? ` (${h.bitness}-bit)` : ""}`;
        } catch {}
    }

    s.cores = navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} cores` : "Hidden";
    s.ram = navigator.deviceMemory ? `~${navigator.deviceMemory} GB` : "Hidden";
    s.gpu = detectWebGLGpu();
    s.screenRes = `${screen.width} × ${screen.height} px`;
    s.viewport = `${innerWidth} × ${innerHeight} px`;
    s.dpr = `${(devicePixelRatio || 1).toFixed(2).replace(/\.00$/, "")}x`;
    s.colorDepth = `${screen.colorDepth || 24}-bit`;

    try {
        s.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "—";
        const off = -new Date().getTimezoneOffset();
        s.utcOffset = `UTC${off >= 0 ? "+" : "-"}${String(Math.floor(Math.abs(off) / 60)).padStart(2, "0")}:${String(Math.abs(off) % 60).padStart(2, "0")}`;
    } catch {}

    s.language = navigator.languages?.length
        ? `${navigator.language} (${navigator.languages.slice(0, 3).join(", ")})`
        : (navigator.language || "tr-TR");

    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    s.online = navigator.onLine !== false;
    s.connType = conn?.effectiveType ? String(conn.effectiveType).toUpperCase() : (s.online ? "Online" : "Offline");
    s.downlink = typeof conn?.downlink === "number" ? `${conn.downlink} Mbps` : "—";
    s.rtt = typeof conn?.rtt === "number" ? `${conn.rtt} ms` : "—";

    if (navigator.getBattery) {
        try {
            const b = await navigator.getBattery();
            s.battery = `${Math.round(b.level * 100)}% · ${b.charging ? "Charging ⚡" : "Battery"}`;
        } catch { s.battery = "Desktop / Hidden"; }
    } else {
        s.battery = "Desktop / N/A";
    }

    updateHomeSysInfoTile();
    if (state.view === "sysinfo") renderSubpage();
}

async function fetchVisitorIpInfo(notify = false) {
    const s = state.sysInfo;
    const providers = [
        {
            url: "https://ipapi.co/json/", name: "ipapi.co",
            parse: d => d?.ip && !d.error ? { ip: d.ip, isp: d.org, asn: d.asn, city: d.city || d.region, country: d.country_name || d.country } : null
        },
        {
            url: "https://ipwho.is/", name: "ipwho.is",
            parse: d => d?.success && d.ip ? { ip: d.ip, ipVersion: d.type, isp: d.connection?.isp || d.connection?.org, asn: d.connection?.asn ? `AS${d.connection.asn}` : "—", city: d.city || d.region, country: d.country } : null
        },
        {
            url: "https://api.ipify.org?format=json", name: "ipify.org",
            parse: d => d?.ip ? { ip: d.ip } : null
        }
    ];

    for (const p of providers) {
        try {
            const res = await fetch(p.url, { cache: "no-store" });
            if (!res.ok) continue;
            const info = p.parse(await res.json());
            if (info) {
                Object.assign(s, {
                    ip: info.ip,
                    ipVersion: info.ipVersion || (info.ip.includes(":") ? "IPv6" : "IPv4"),
                    isp: info.isp || s.isp,
                    asn: info.asn || s.asn,
                    city: info.city || s.city,
                    country: info.country || s.country,
                    ipSource: p.name
                });
                updateHomeSysInfoTile();
                if (state.view === "sysinfo") renderSubpage();
                if (notify) showToast(isEn() ? `IP updated: ${s.ip}` : `IP bilgileri güncellendi: ${s.ip}`);
                return;
            }
        } catch {}
    }

    s.ip = isEn() ? "Blocked (AdBlock/VPN)" : "Engellendi (AdBlock/VPN)";
    s.ipSource = isEn() ? "Unreachable" : "Erişilemedi";
    updateHomeSysInfoTile();
    if (state.view === "sysinfo") renderSubpage();
    if (notify) showToast(isEn() ? "Could not reach IP service." : "IP servisine ulaşılamadı.");
}

async function measureVisitorLatency(notify = false) {
    const endpoints = [
        { url: "https://www.cloudflare.com/cdn-cgi/trace", mode: "no-cors" },
        { url: "https://api.ipify.org?format=json", mode: "cors" }
    ];
    for (const ep of endpoints) {
        try {
            const t0 = performance.now();
            await fetch(`${ep.url}${ep.url.includes("?") ? "&" : "?"}_t=${Date.now()}`, { mode: ep.mode, cache: "no-store" });
            state.sysInfo.pingMs = Math.max(1, Math.round(performance.now() - t0));
            updateHomeSysInfoTile();
            if (state.view === "sysinfo") renderSubpage();
            if (notify) showToast(isEn() ? `HTTP Latency: ${state.sysInfo.pingMs} ms` : `Ağ gecikmesi (HTTP Ping): ${state.sysInfo.pingMs} ms`);
            return;
        } catch {}
    }
    if (notify) showToast(isEn() ? "Could not measure latency." : "Gecikme ölçülemedi.");
}

function copyVisitorIp() {
    const ip = state.sysInfo.ip;
    if (!ip || /Algılanıyor|Engellendi|Blocked/i.test(ip)) return showToast(isEn() ? "No copyable IP yet." : "Kopyalanabilir bir IP adresi henüz alınmadı.");
    copyText(ip, isEn() ? `IP copied: ${ip}` : `IP adresi kopyalandı: ${ip}`);
}

function copySystemReport() {
    const s = state.sysInfo;
    copyText([
        "=== sabanefebenzil.dev — System & Network Report ===",
        `Public IP   : ${s.ip} (${s.ipVersion})`,
        `ISP / Org   : ${s.isp} (${s.asn})`,
        `Location    : ${s.city}, ${s.country}`,
        `HTTP Ping   : ${s.pingMs !== null ? s.pingMs + " ms" : "N/A"}`,
        `Connection  : ${s.connType} · Downlink: ${s.downlink} · RTT: ${s.rtt}`,
        `Timezone    : ${s.timezone} (${s.utcOffset})`,
        `OS          : ${s.os} [${s.arch}]`,
        `Browser     : ${s.browser} (${s.engine})`,
        `CPU / RAM   : ${s.cores} / ${s.ram}`,
        `GPU         : ${s.gpu}`,
        `Display     : ${s.screenRes} / ${s.viewport} (DPR ${s.dpr}, ${s.colorDepth})`,
        `Battery     : ${s.battery}`,
        `Language    : ${s.language}`
    ].join("\n"), isEn() ? "System report copied to clipboard." : "Sistem ve IP raporu panoya kopyalandı.");
}

/* =====================================================================
   7. NAVİGASYON, ALT SAYFALAR, OYUNLAR, FORMAT/ISO, ANDROID & EV ŞARJ
   ===================================================================== */
const VALID_SUBPAGES = new Set(["projects", "games", "about", "setup", "hadis", "sysinfo", "toolkit", "android", "evcharge", "contact"]);

function navigateTo(view, updateHash = true, navOpts = null) {
    if (view === "blog") {
        window.location.href = "blog.html";
        return;
    }
    if (view === "news") {
        window.location.href = "news.html";
        return;
    }
    if (navOpts?.toolkitCat) state.toolkitCat = navOpts.toolkitCat;
    if (navOpts?.hadithSearch !== undefined) state.hadithSearch = navOpts.hadithSearch;
    const target = VALID_SUBPAGES.has(view) ? view : "home";
    state.view = target;
    target === "sysinfo" ? startSysFpsMonitor() : stopSysFpsMonitor();

    const isHome = target === "home";
    document.body.classList.toggle("metro-home-desktop", isHome);
    $("home-view").classList.toggle("hidden", !isHome);
    $("subpage-view").classList.toggle("hidden", isHome);
    $("subpage-veil")?.classList.toggle("active", !isHome);

    if (updateHash && history.replaceState) {
        const nextUrl = isHome ? window.location.pathname : `${window.location.pathname}#${target}`;
        history.replaceState(null, "", nextUrl);
    }

    if (!isHome) {
        SEB_SHELL.setActivePivot(target);
        renderSubpage();
    }
    window.scrollTo(0, 0);
}

const handleBackAction = () => navigateTo("home");

const SUBPAGE_RENDERERS = {
    projects(c, crumb) {
        const en = isEn();
        crumb.textContent = t("crumbProjects");
        const filters = [
            { id: "all", label: en ? "All" : "Tümü" },
            { id: "muhendislik", label: en ? "Engineering / CAD" : "Mühendislik / CAD" },
            { id: "donanim", label: en ? "Hardware / Android" : "Donanım / Android" },
            { id: "yazilim", label: en ? "Software / Server" : "Yazılım / Sunucu" }
        ];
        const list = state.projectFilter === "all" ? SITE_CONFIG.projects : SITE_CONFIG.projects.filter(p => p.category === state.projectFilter);
        c.innerHTML = `
            <div class="filter-row">
                ${filters.map(f => `<button type="button" class="filter-pill ${state.projectFilter === f.id ? "active" : ""}" onclick="state.projectFilter='${escapeHtml(f.id)}';renderSubpage()">${escapeHtml(f.label)}</button>`).join("")}
            </div>
            <div class="two-col-grid">
                ${list.map((p, idx) => `
                    <article class="project-card" onclick="openProjectModal('${escapeHtml(p.id)}')">
                        <div>
                            <div class="row-between" style="margin-bottom:8px;">
                                <span class="metro-display" style="font-size:1.6rem;color:var(--accent-light);">${String(idx + 1).padStart(2, "0")}</span>
                                <span class="source-badge">${escapeHtml(p.year)}</span>
                            </div>
                            <h3 class="metro-display" style="font-size:1.3rem;margin-bottom:7px;">${escapeHtml(p.title)}</h3>
                            <p style="font-size:0.86rem;color:var(--text-secondary);line-height:1.54;">${escapeHtml(p.description)}</p>
                            <div class="tag-wrap">${(p.tech || []).map(tag => `<span class="tech-tag">${escapeHtml(tag)}</span>`).join("")}</div>
                        </div>
                        <div class="row-between divider-top" style="font-size:0.75rem;margin-top:13px;padding-top:11px;">
                            <span class="mono-sm" style="opacity:0.75;">${escapeHtml(p.category)}</span>
                            <span style="color:var(--accent-light);font-weight:600;">${escapeHtml(t("detailArrow"))}</span>
                        </div>
                    </article>`).join("")}
            </div>`;
    },

    games(c, crumb) {
        const en = isEn();
        crumb.textContent = t("crumbGames");
        const games = SITE_CONFIG.games || [];
        const cats = ["Tümü", ...new Set(games.map(g => g.cat))];
        const activeCat = state.gameCat || "Tümü";
        const searchPh = en ? `Search ${games.length} ${t("gamesSearchSuffix")}` : `${games.length} ${t("gamesSearchSuffix")}`;

        c.innerHTML = `
            <div class="row-between flex-wrap" style="gap:10px;margin-bottom:14px;">
                <div class="filter-row" style="margin-bottom:0;">
                    ${cats.map(cat => `<button type="button" class="filter-pill ${activeCat === cat ? "active" : ""}" onclick="state.gameCat='${escapeHtml(cat)}';renderSubpage()">${escapeHtml(gameCatLabel(cat))}</button>`).join("")}
                </div>
                <div style="flex:1;min-width:210px;max-width:300px;">
                    <input type="search" class="metro-input" placeholder="${escapeHtml(searchPh)}" value="${escapeHtml(state.gameSearch)}" oninput="state.gameSearch=this.value;renderGamesGridOnly()">
                </div>
            </div>
            <div class="three-col-grid" id="games-list-grid"></div>`;
        renderGamesGridOnly();
    },

    about(c, crumb) {
        const en = isEn();
        crumb.textContent = t("crumbAbout");
        const skills = en
            ? (SITE_CONFIG.skillsEn || DEFAULT_SITE_CONFIG.skillsEn || SITE_CONFIG.skills || [])
            : (SITE_CONFIG.skills || DEFAULT_SITE_CONFIG.skills || []);
        const cards = SITE_CONFIG.aboutCards || DEFAULT_SITE_CONFIG.aboutCards || [];
        const age = calculateAge(SITE_CONFIG.birthDate);
        const nick = SITE_CONFIG.aboutNickname || DEFAULT_SITE_CONFIG.aboutNickname || "NeonPeekr";
        const metaTpl = en
            ? (SITE_CONFIG.aboutMetaEn || DEFAULT_SITE_CONFIG.aboutMetaEn || "{{AGE}} y/o")
            : (SITE_CONFIG.aboutMetaTr || DEFAULT_SITE_CONFIG.aboutMetaTr || "{{AGE}} yaşında");
        const metaStr = metaTpl.replace(/\{\{AGE\}\}/g, String(age));
        const leadStr = en
            ? (SITE_CONFIG.aboutLeadEn || DEFAULT_SITE_CONFIG.aboutLeadEn || SITE_CONFIG.aboutLead || "")
            : (SITE_CONFIG.aboutLead || DEFAULT_SITE_CONFIG.aboutLead || "");

        c.innerHTML = `
            <div class="metro-panel row-center flex-wrap" style="margin-bottom:15px;gap:16px;">
                <div class="avatar-square" style="width:72px;height:72px;cursor:default;">${getAvatarMarkup()}</div>
                <div style="flex:1;min-width:220px;">
                    <h2 class="metro-display" style="font-size:1.9rem;">${escapeHtml(SITE_CONFIG.fullName)} <span style="font-size:1.05rem;opacity:0.68;">(${escapeHtml(nick)})</span></h2>
                    <div class="mono-sm" style="color:var(--accent-light);font-size:0.77rem;">@${escapeHtml(SITE_CONFIG.username)} · ${escapeHtml(metaStr)} · ${escapeHtml(SITE_CONFIG.district)}</div>
                    <p style="font-size:0.86rem;color:var(--text-secondary);margin-top:5px;">${escapeHtml(leadStr)}</p>
                </div>
            </div>
            <div class="two-col-grid">
                ${cards.map(card => `
                    <div class="metro-panel">
                        <h3 class="metro-section-head" style="font-size:1.32rem;">${escapeHtml(en ? (card.titleEn || card.title) : card.title)}</h3>
                        ${(card.items || []).map(it => `<div class="info-stripe"><strong>${escapeHtml(en ? (it.labelEn || it.label) : it.label)}</strong> ${escapeHtml(en ? (it.textEn || it.text) : it.text)}</div>`).join("")}
                    </div>`).join("")}
            </div>
            <div style="margin-top:20px;">
                <div class="metro-micro">${escapeHtml(t("aboutSkillsKicker"))}</div>
                <h3 class="metro-section-head" style="font-size:1.42rem;margin-top:2px;">${escapeHtml(t("aboutSkillsHead"))}</h3>
                <div class="three-col-grid">
                    ${skills.map(s => `<article class="skill-card"><h4>${escapeHtml(s.title)}</h4><p>${escapeHtml(s.desc)}</p></article>`).join("")}
                </div>
            </div>`;
    },

    setup(c, crumb) {
        const en = isEn();
        crumb.textContent = t("crumbSetup");
        const cards = SITE_CONFIG.setupCards || DEFAULT_SITE_CONFIG.setupCards || [];
        c.innerHTML = `
            <div class="two-col-grid">
                ${cards.map(card => `
                    <div class="metro-panel">
                        <div class="metro-micro">${escapeHtml(en ? (card.kickerEn || card.kicker) : card.kicker)}</div>
                        <h3 class="metro-section-head" style="font-size:1.34rem;">${escapeHtml(en ? (card.titleEn || card.title) : card.title)}</h3>
                        ${(card.items || []).map(it => `
                            <div class="info-stripe">
                                <strong>${escapeHtml(en ? (it.labelEn || it.label) : it.label)}</strong> ${escapeHtml(en ? (it.textEn || it.text) : it.text)}
                                ${it.image ? `
                                    <div style="margin-top:9px;border:1px solid var(--border-subtle);background:rgba(6,11,20,0.72);overflow:hidden;">
                                        <img src="${escapeHtml(it.image)}" alt="${escapeHtml(it.imageAlt || it.label)}" loading="lazy" style="width:100%;height:175px;object-fit:cover;display:block;"${it.imageFallback ? ` onerror="this.onerror=null;this.src='${escapeHtml(it.imageFallback)}'"` : ""}>
                                    </div>` : ""}
                            </div>`).join("")}
                    </div>`).join("")}
            </div>`;
    },

    hadis(c, crumb) {
        crumb.textContent = t("crumbHadis");
        const hadiths = getHadiths();
        const todayH = hadiths[state.todayHadithIdx % hadiths.length];
        const q = state.hadithSearch.trim().toLowerCase();
        const filtered = hadiths.filter(h => !q || `${h.id} ${h.title} ${h.text} ${h.source}`.toLowerCase().includes(q));
        c.innerHTML = `
            <div class="hadith-card today" style="margin-bottom:16px;">
                <div class="row-between flex-wrap" style="margin-bottom:6px;">
                    <span class="metro-micro" style="color:#ffffff;">★ ${escapeHtml(t("hadithOfDay"))} · ${escapeHtml(t("hadithWord"))} #${escapeHtml(todayH.id)} / ${hadiths.length}</span>
                    <span class="source-badge">${escapeHtml(todayH.source)}</span>
                </div>
                <h3 class="metro-display" style="font-size:1.42rem;margin-bottom:6px;">${escapeHtml(todayH.title)}</h3>
                <p style="font-size:0.98rem;line-height:1.66;">“${escapeHtml(todayH.text)}”</p>
            </div>
            <div style="margin-bottom:16px;">
                <input type="search" class="metro-input" placeholder="${escapeHtml(t("hadithSearchPh"))}" value="${escapeHtml(state.hadithSearch)}" oninput="state.hadithSearch=this.value;renderHadithGridOnly()">
            </div>
            <div class="two-col-grid" id="hadith-list-grid">
                ${filtered.map(h => `
                    <article class="hadith-card ${h.id === todayH.id ? "today" : ""}">
                        <div class="row-between" style="margin-bottom:6px;">
                            <span class="mono-sm" style="color:var(--accent-light);font-weight:600;">${escapeHtml(t("hadithWord"))} #${escapeHtml(h.id)}</span>
                            <span class="mono-sm" style="opacity:0.74;">${escapeHtml(h.source)}</span>
                        </div>
                        <h4 style="font-size:0.96rem;font-weight:600;margin-bottom:6px;">${escapeHtml(h.title)}</h4>
                        <p style="font-size:0.88rem;color:var(--text-secondary);line-height:1.58;">“${escapeHtml(h.text)}”</p>
                    </article>`).join("")}
            </div>`;
    },

    sysinfo(c, crumb) {
        const en = isEn();
        crumb.textContent = t("crumbSysinfo");
        const s = state.sysInfo;
        const renderTiles = arr => arr.map(item => `
            <article class="sys-metric-tile">
                <div class="sys-metric-label">${escapeHtml(item.label)}</div>
                <div class="sys-metric-val">${escapeHtml(item.val)}</div>
                <div class="sys-metric-sub">${item.rawSub ? item.sub : escapeHtml(item.sub)}</div>
            </article>`).join("");

        const netTiles = [
            { label: en ? "Public IP Address" : "Genel IP Adresi", val: s.ip, sub: `${s.ipVersion} · ${en ? "Source" : "Kaynak"}: ${s.ipSource}` },
            { label: en ? "ISP / Organization" : "İSS / Organizasyon", val: s.isp, sub: `ASN: ${s.asn}` },
            { label: en ? "Approx. Location" : "Tahmini Konum", val: `${s.city}, ${s.country}`, sub: `${s.timezone} (${s.utcOffset})` },
            { label: en ? "HTTP Ping / Latency" : "HTTP Ping / Gecikme", val: s.pingMs !== null ? `${s.pingMs} ms` : (en ? "Measuring..." : "Ölçülüyor..."), sub: s.online ? (en ? "Online" : "Çevrimiçi (Online)") : (en ? "Offline" : "Çevrimdışı (Offline)") },
            { label: en ? "Network Link" : "Ağ Bağlantısı", val: s.connType, sub: `Downlink: ${s.downlink} · RTT: ${s.rtt}` },
            { label: en ? "Browser Language" : "Tarayıcı Dili", val: s.language, sub: `${en ? "Cookies" : "Çerezler"}: ${navigator.cookieEnabled ? (en ? "Enabled" : "Etkin") : (en ? "Disabled" : "Kapalı")}` }
        ];
        const hwTiles = [
            { label: en ? "Operating System" : "İşletim Sistemi", val: s.os, sub: `${en ? "Arch / Platform" : "Mimari / Platform"}: ${s.arch}` },
            { label: en ? "Browser & Engine" : "Tarayıcı & Motor", val: s.browser, sub: `${en ? "Engine" : "Render Motoru"}: ${s.engine}` },
            { label: en ? "Graphics (GPU)" : "Ekran Kartı (GPU)", val: s.gpu, sub: "WebGL Renderer" },
            { label: en ? "CPU Logical Cores" : "CPU Mantıksal Çekirdek", val: s.cores, sub: `RAM: ${s.ram}` },
            { label: en ? "Screen & Viewport" : "Ekran & Görünüm Alanı", val: `${s.screenRes} / ${s.viewport}`, sub: `DPR: ${s.dpr} · ${s.colorDepth}` },
            { label: en ? "Battery & Live FPS" : "Pil & Canlı Kare Hızı", val: s.battery, sub: `<span id="sys-fps-val">${s.fps} FPS</span> (${en ? "Real-time" : "Gerçek Zamanlı"})`, rawSub: true }
        ];

        c.innerHTML = `
            <div class="row-between flex-wrap" style="gap:10px;margin-bottom:16px;">
                <div>
                    <div class="metro-micro">${en ? "Browser & Network Diagnostics" : "Tarayıcı & Ağ Tanılama"}</div>
                    <p style="font-size:0.84rem;color:var(--text-secondary);margin-top:2px;">${en ? "Computed locally in your browser; nothing is stored on any server." : "Tüm veriler yalnızca kendi tarayıcınızda anlık olarak hesaplanır; sunucuya kaydedilmez."}</p>
                </div>
                <div class="row-center flex-wrap">
                    <button type="button" class="metro-btn-primary" onclick="copyVisitorIp()">${escapeHtml(t("copyIpBtn"))}</button>
                    <button type="button" class="metro-flat-btn" onclick="copySystemReport()">${en ? "Copy System Report" : "Sistem Raporunu Kopyala"}</button>
                    <button type="button" class="metro-flat-btn" onclick="measureVisitorLatency(true)">${en ? "Measure Ping" : "Ping / Gecikme Ölç"}</button>
                    <button type="button" class="metro-flat-btn" onclick="detectClientHardwareAndBrowser();fetchVisitorIpInfo(true);measureVisitorLatency(false)">${escapeHtml(t("btnRefresh"))}</button>
                </div>
            </div>
            <h3 class="metro-section-head" style="font-size:1.34rem;">${en ? "network & ip address" : "ağ & ip adresi"}</h3>
            <div class="sys-grid">${renderTiles(netTiles)}</div>
            <h3 class="metro-section-head" style="font-size:1.34rem;">${en ? "hardware, os & browser" : "donanım, işletim sistemi & tarayıcı"}</h3>
            <div class="sys-grid">${renderTiles(hwTiles)}</div>`;
        startSysFpsMonitor();
    },

    toolkit(c, crumb) {
        const en = isEn();
        crumb.textContent = t("crumbToolkit");
        const tk = SITE_CONFIG.toolkit || DEFAULT_SITE_CONFIG.toolkit;
        const cats = ["Tümü", ...new Set(tk.apps.map(a => a.cat))];
        const activeCat = state.toolkitCat || "Tümü";
        if (!state.selectedToolkitIds) {
            state.selectedToolkitIds = new Set(tk.apps.filter(a => a.defaultChecked).map(a => a.id));
        }
        const selectedIds = state.selectedToolkitIds;

        const filteredApps = activeCat === "Tümü" ? tk.apps : tk.apps.filter(a => a.cat === activeCat);
        const wingetApps = tk.apps.filter(a => selectedIds.has(a.id) && a.winget);
        const downloadableApps = tk.apps.filter(a => selectedIds.has(a.id) && a.url);

        const wingetCmd = wingetApps.length
            ? `winget install --id ${wingetApps.map(a => a.winget).join(" --exact --silent --accept-package-agreements --accept-source-agreements; winget install --id ")} --exact --silent --accept-package-agreements --accept-source-agreements`
            : (en ? "Select at least one Winget-supported app..." : "En az bir Winget destekli program seçin...");

        c.innerHTML = `
            <h3 class="metro-section-head" style="font-size:1.36rem;">${en ? "windows iso & usb tools" : "windows iso & usb hazırlama"}</h3>
            <div class="two-col-grid" style="margin-bottom:22px;">
                ${tk.windowsIsos.map(iso => `
                    <article class="metro-panel" style="border-left:4px solid var(--accent);display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
                        <div>
                            <div class="row-between" style="margin-bottom:6px;">
                                <strong style="font-size:1.02rem;">${escapeHtml(iso.name)}</strong>
                                <span class="source-badge live">${escapeHtml(iso.badge)}</span>
                            </div>
                            <p style="font-size:0.82rem;color:var(--text-secondary);">${escapeHtml(iso.edition)}</p>
                        </div>
                        <div class="row-center flex-wrap">
                            <a href="${escapeHtml(iso.url)}" target="_blank" rel="noopener noreferrer" class="metro-btn-primary" style="padding:7px 14px;font-size:0.78rem;">${en ? "Download Page ↗" : "İndirme Sayfası ↗"}</a>
                            ${iso.directToolUrl ? `<a href="${escapeHtml(iso.directToolUrl)}" target="_blank" rel="noopener noreferrer" class="metro-flat-btn">${escapeHtml(iso.directToolLabel || (en ? "Direct Download" : "Doğrudan İndir"))} ⬇</a>` : ""}
                        </div>
                    </article>`).join("")}
            </div>

            <div class="row-between flex-wrap" style="margin-bottom:10px;">
                <h3 class="metro-section-head" style="font-size:1.36rem;margin-bottom:0;">${en ? "post-format one-click or individual install" : "formattan sonra tek tıkla veya ayrı ayrı kurulum"}</h3>
                <div class="row-center">
                    <button type="button" class="metro-flat-btn xs" onclick="toggleAllToolkitApps(true)">${en ? "Select All" : "Tümünü Seç"}</button>
                    <button type="button" class="metro-flat-btn xs" onclick="toggleAllToolkitApps(false)">${en ? "Clear" : "Temizle"}</button>
                </div>
            </div>

            <div class="metro-panel" style="margin-bottom:16px;border-left:4px solid #10b981;">
                <div class="row-between flex-wrap" style="margin-bottom:8px;gap:8px;">
                    <span class="metro-micro" style="color:var(--accent-light);">${en ? "Batch Action" : "Toplu İşlem"} (${wingetApps.length} Winget · ${downloadableApps.length} ${en ? "Direct Links" : "İndirme Linki"})</span>
                    <div class="row-center flex-wrap" style="gap:6px;">
                        <button type="button" class="metro-btn-primary" style="padding:6px 13px;font-size:0.77rem;" onclick="copyToolkitCommand()">${en ? "1. Copy PowerShell Command" : "1. PowerShell Komutunu Kopyala"}</button>
                        <button type="button" class="metro-flat-btn" style="padding:6px 12px;font-size:0.77rem;" onclick="downloadSelectedToolkitApps()">${en ? "2. Download Selected ⬇" : "2. Seçilileri Tarayıcıdan İndir ⬇"}</button>
                    </div>
                </div>
                <input type="text" id="toolkit-winget-box" class="metro-input mono-sm" readonly value="${escapeHtml(wingetCmd)}" onclick="this.select()">
            </div>

            <div class="filter-row">
                ${cats.map(cat => `<button type="button" class="filter-pill ${activeCat === cat ? "active" : ""}" onclick="state.toolkitCat='${escapeHtml(cat)}';renderSubpage()">${escapeHtml(en && cat === "Tümü" ? "All" : cat)}</button>`).join("")}
            </div>

            <div class="three-col-grid">
                ${filteredApps.map(app => {
                    const hasWinget = Boolean(app.winget);
                    const hasUrl = Boolean(app.url);
                    const checked = selectedIds.has(app.id);
                    return `
                        <article class="skill-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;border-top-color:${checked ? "var(--accent)" : "rgba(255,255,255,0.22)"};">
                            <label class="row-between" style="cursor:pointer;align-items:flex-start;">
                                <div class="min-w-0">
                                    <div style="font-weight:600;font-size:0.94rem;">${escapeHtml(app.name)}</div>
                                    <div class="mono-sm" style="color:var(--accent-light);">${escapeHtml(app.cat)} · ${hasWinget ? escapeHtml(app.winget) : (en ? "Manual" : "Tekil / Manuel")}</div>
                                    ${app.note && !hasUrl ? `<div style="font-size:0.71rem;color:#fcd34d;margin-top:3px;">${escapeHtml(app.note)}</div>` : ""}
                                </div>
                                <input type="checkbox" ${checked ? "checked" : ""} ${!hasWinget && !hasUrl ? "disabled" : ""} onchange="toggleToolkitApp('${escapeHtml(app.id)}')" style="width:17px;height:17px;accent-color:var(--accent);cursor:pointer;flex-shrink:0;margin-top:2px;">
                            </label>
                            <div class="row-between divider-top" style="padding-top:8px;margin-top:4px;">
                                <span style="font-size:0.72rem;color:var(--text-muted);">${hasWinget ? (checked ? (en ? "Included in batch" : "Toplu kuruluma dahil") : (en ? "Not selected" : "Seçili değil")) : (en ? "Direct link only" : "Sadece ayrı indirme")}</span>
                                ${hasUrl
                                    ? `<a href="${escapeHtml(app.url)}" target="_blank" rel="noopener noreferrer" class="metro-flat-btn xs">${en ? "Download ⬇" : "Ayrı İndir ⬇"}</a>`
                                    : `<span class="corner-badge" style="opacity:0.65;">${en ? "No Link" : "Link Bekliyor"}</span>`}
                            </div>
                        </article>`;
                }).join("")}
            </div>`;
    },

    android(c, crumb) {
        const en = isEn();
        const at = (k, fb) => getModuleText("androidTexts", k, fb);
        crumb.textContent = t("crumbAndroid");
        const am = SITE_CONFIG.androidModding || DEFAULT_SITE_CONFIG.androidModding;
        const cats = ["Tümü", ...new Set(am.commands.map(cmd => cmd.cat))];
        const activeCat = state.androidCmdCat || "Tümü";
        const archive = am.deviceArchive || [];

        c.innerHTML = `
            <div class="metro-panel row-between flex-wrap" style="margin-bottom:18px;border-left:4px solid #10b981;gap:12px;">
                <div class="min-w-0" style="flex:1;">
                    <div class="metro-micro" style="color:var(--accent-light);">${escapeHtml(at("webUsbTitle"))}</div>
                    <div id="webusb-status-text" style="font-size:0.88rem;color:var(--text-secondary);margin-top:3px;">
                        ${escapeHtml(state.webUsbInfo || at("webUsbDesc"))}
                    </div>
                </div>
                <button type="button" class="metro-btn-primary" style="padding:8px 14px;font-size:0.8rem;" onclick="inspectConnectedAndroidUsb()">${escapeHtml(at("scanUsbBtn"))}</button>
            </div>

            <h3 class="metro-section-head" style="font-size:1.36rem;">${escapeHtml(at("archiveHead"))}</h3>
            <div class="two-col-grid" style="margin-bottom:22px;">
                ${archive.map((dev, idx) => `
                    <article class="mod-archive-card">
                        <div>
                            <div class="row-between flex-wrap" style="margin-bottom:6px;">
                                <strong style="font-size:0.98rem;">${escapeHtml(dev.device)}</strong>
                                <span class="source-badge live">${escapeHtml(dev.codename)}</span>
                            </div>
                            <div class="mono-sm" style="color:var(--accent-light);margin-bottom:8px;">${escapeHtml(dev.rom)} · ${escapeHtml(dev.status)}</div>
                            <div class="tag-wrap" style="margin:0 0 9px;">${(dev.modules || []).map(m => `<span class="tech-tag">${escapeHtml(m)}</span>`).join("")}</div>
                            <ul class="mod-steps-list">
                                ${(dev.steps || []).map(st => `<li>${escapeHtml(st)}</li>`).join("")}
                            </ul>
                        </div>
                        ${dev.quickCmd ? `
                            <div class="divider-top" style="padding-top:9px;">
                                <div class="mono-sm" style="background:rgba(0,0,0,0.42);border:1px solid rgba(255,255,255,0.16);padding:6px 8px;color:var(--accent-light);word-break:break-all;margin-bottom:7px;">${escapeHtml(dev.quickCmd)}</div>
                                <div class="row-between">
                                    <span class="mono-sm" style="opacity:0.65;">${escapeHtml(at("quickSetupCmd"))}</span>
                                    <button type="button" class="metro-btn-primary" style="padding:5px 11px;font-size:0.74rem;" onclick="copyDeviceArchiveCmd(${idx})">${escapeHtml(at("copyCmdBtn"))}</button>
                                </div>
                            </div>` : ""}
                    </article>`).join("")}
            </div>

            <h3 class="metro-section-head" style="font-size:1.36rem;">${escapeHtml(at("toolsHead"))}</h3>
            <div class="two-col-grid" style="margin-bottom:22px;">
                ${am.tools.map(tool => `
                    <article class="metro-panel" style="border-left:4px solid var(--accent);display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
                        <div>
                            <div class="row-between" style="margin-bottom:5px;">
                                <strong style="font-size:0.98rem;">${escapeHtml(tool.name)}</strong>
                                <span class="source-badge live">${escapeHtml(tool.badge)}</span>
                            </div>
                            <p style="font-size:0.82rem;color:var(--text-secondary);">${escapeHtml(tool.desc)}</p>
                        </div>
                        <div class="row-between divider-top" style="padding-top:8px;">
                            <span class="mono-sm" style="color:var(--accent-light);">${escapeHtml(tool.cat)}</span>
                            <a href="${escapeHtml(tool.url)}" target="_blank" rel="noopener noreferrer" class="metro-flat-btn xs">${escapeHtml(at("downloadOpenBtn"))}</a>
                        </div>
                    </article>`).join("")}
            </div>

            <h3 class="metro-section-head" style="font-size:1.36rem;">${escapeHtml(at("builderHead"))}</h3>
            <div class="metro-panel" style="margin-bottom:14px;">
                <div class="metro-micro" style="margin-bottom:8px;">${escapeHtml(at("paramsTitle"))}</div>
                <div class="two-col-grid" style="gap:10px;">
                    <div>
                        <label class="mono-sm" style="opacity:0.78;">${escapeHtml(at("lblFile"))} ({{FILE}})</label>
                        <input type="text" class="metro-input mono-sm" style="margin-top:4px;" value="${escapeHtml(state.adbFile)}" oninput="state.adbFile=this.value;updateAndroidCmdGrid()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.78;">${escapeHtml(at("lblPkg"))} ({{PKG}})</label>
                        <input type="text" class="metro-input mono-sm" style="margin-top:4px;" value="${escapeHtml(state.adbPkg)}" oninput="state.adbPkg=this.value;updateAndroidCmdGrid()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.78;">${escapeHtml(at("lblRes"))} ({{RES}})</label>
                        <input type="text" class="metro-input mono-sm" style="margin-top:4px;" value="${escapeHtml(state.adbRes)}" oninput="state.adbRes=this.value;updateAndroidCmdGrid()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.78;">${escapeHtml(at("lblDpi"))} ({{DPI}})</label>
                        <input type="text" class="metro-input mono-sm" style="margin-top:4px;" value="${escapeHtml(state.adbDpi)}" oninput="state.adbDpi=this.value;updateAndroidCmdGrid()">
                    </div>
                </div>
            </div>

            <div class="filter-row">
                ${cats.map(cat => `<button type="button" class="filter-pill ${activeCat === cat ? "active" : ""}" onclick="state.androidCmdCat='${escapeHtml(cat)}';renderSubpage()">${escapeHtml(en && cat === "Tümü" ? at("allCat") : cat)}</button>`).join("")}
            </div>

            <div class="two-col-grid" id="android-cmd-grid"></div>`;
        updateAndroidCmdGrid();
    },

    evcharge(c, crumb) {
        const et = (k, fb) => getModuleText("evTexts", k, fb);
        crumb.textContent = t("crumbEv");
        const presets = SITE_CONFIG.evPresets || DEFAULT_SITE_CONFIG.evPresets;
        const cmp = SITE_CONFIG.evCompare || DEFAULT_SITE_CONFIG.evCompare;
        const routes = cmp.routes || [];

        c.innerHTML = `
            <div class="metro-micro" style="margin-bottom:8px;">${escapeHtml(et("presetsTitle"))}</div>
            <div class="filter-row">
                ${presets.map(pr => `<button type="button" class="filter-pill ${state.evPresetId === pr.id ? "active" : ""}" onclick="applyEvPreset('${escapeHtml(pr.id)}')">${escapeHtml(pr.name)}</button>`).join("")}
            </div>

            <div class="metro-panel" style="margin-bottom:18px;border-left:4px solid var(--accent);">
                <div class="two-col-grid" style="gap:12px;">
                    <div>
                        <label class="mono-sm" style="opacity:0.8;">${escapeHtml(et("lblCapacity"))}</label>
                        <input type="number" step="0.5" min="10" max="200" class="metro-input mono-sm" style="margin-top:4px;" value="${state.evCapacity}" oninput="state.evCapacity=parseFloat(this.value)||0;recalcEvCharge()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.8;">${escapeHtml(et("lblConsumption"))}</label>
                        <input type="number" step="0.1" min="8" max="40" class="metro-input mono-sm" style="margin-top:4px;" value="${state.evConsumption}" oninput="state.evConsumption=parseFloat(this.value)||1;recalcEvCharge()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.8;">${escapeHtml(et("lblSocStart"))}</label>
                        <input type="number" step="1" min="0" max="99" class="metro-input mono-sm" style="margin-top:4px;" value="${state.evSocStart}" oninput="state.evSocStart=Math.max(0,Math.min(99,parseFloat(this.value)||0));recalcEvCharge()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.8;">${escapeHtml(et("lblSocTarget"))}</label>
                        <input type="number" step="1" min="1" max="100" class="metro-input mono-sm" style="margin-top:4px;" value="${state.evSocTarget}" oninput="state.evSocTarget=Math.max(1,Math.min(100,parseFloat(this.value)||100));recalcEvCharge()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.8;">${escapeHtml(et("lblPower"))}</label>
                        <input type="number" step="0.1" min="1" max="350" class="metro-input mono-sm" style="margin-top:4px;" value="${state.evPowerKw}" oninput="state.evPowerKw=parseFloat(this.value)||1;recalcEvCharge()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.8;">${escapeHtml(et("lblTariff"))}</label>
                        <input type="number" step="0.05" min="0" max="50" class="metro-input mono-sm" style="margin-top:4px;" value="${state.evTariff}" oninput="state.evTariff=parseFloat(this.value)||0;recalcEvCharge()">
                    </div>
                </div>
            </div>

            <div class="sys-grid" id="ev-results-grid"></div>

            <h3 class="metro-section-head" style="font-size:1.36rem;margin-top:8px;">${escapeHtml(et("compareHead"))}</h3>
            <div class="filter-row">
                ${routes.map(r => `<button type="button" class="filter-pill ${Number(state.evTripKm) === Number(r.km) ? "active" : ""}" onclick="state.evTripKm=${Number(r.km)};renderSubpage()">${escapeHtml(r.label)}</button>`).join("")}
            </div>
            <div class="metro-panel" style="border-left:4px solid #10b981;">
                <div class="three-col-grid" style="gap:10px;">
                    <div>
                        <label class="mono-sm" style="opacity:0.8;">${escapeHtml(et("lblTripKm"))}</label>
                        <input type="number" step="10" min="10" max="5000" class="metro-input mono-sm" style="margin-top:4px;" value="${state.evTripKm}" oninput="state.evTripKm=Math.max(1,parseFloat(this.value)||0);recalcEvCompare()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.8;">${escapeHtml(et("lblIceL100"))}</label>
                        <input type="number" step="0.1" min="2" max="25" class="metro-input mono-sm" style="margin-top:4px;" value="${state.evIceL100}" oninput="state.evIceL100=Math.max(0.5,parseFloat(this.value)||0);recalcEvCompare()">
                    </div>
                    <div>
                        <label class="mono-sm" style="opacity:0.8;">${escapeHtml(et("lblFuelPrice"))}</label>
                        <input type="number" step="0.5" min="1" max="200" class="metro-input mono-sm" style="margin-top:4px;" value="${state.evFuelPrice}" oninput="state.evFuelPrice=Math.max(0,parseFloat(this.value)||0);recalcEvCompare()">
                    </div>
                </div>
            </div>
            <div class="ev-compare-wrap" id="ev-compare-slot"></div>`;
        recalcEvCharge();
    },

    contact(c, crumb) {
        const en = isEn();
        crumb.textContent = t("crumbContact");
        const intro = en
            ? (SITE_CONFIG.contactIntroEn || DEFAULT_SITE_CONFIG.contactIntroEn || SITE_CONFIG.contactIntro || "")
            : (SITE_CONFIG.contactIntro || DEFAULT_SITE_CONFIG.contactIntro || "");
        c.innerHTML = `
            <div class="metro-panel" style="margin-bottom:14px;border-left:4px solid var(--accent);">
                <p style="font-size:0.88rem;color:var(--text-secondary);">${escapeHtml(intro)}</p>
            </div>
            <div class="three-col-grid" id="contact-social-grid" style="margin-bottom:16px;"></div>
            <div class="row-center flex-wrap" style="margin-bottom:16px;">
                <button type="button" class="metro-flat-btn" onclick="copyText('${escapeHtml(SITE_CONFIG.email)}','${escapeHtml(t("contactEmailCopied"))}')">${escapeHtml(t("contactCopyEmail"))} (${escapeHtml(SITE_CONFIG.email)})</button>
                <button type="button" class="metro-flat-btn" onclick="copyText('@${escapeHtml(SITE_CONFIG.username)}','@${escapeHtml(SITE_CONFIG.username)} ${escapeHtml(t("contactCopied"))}')">@${escapeHtml(SITE_CONFIG.username)} ${escapeHtml(t("contactCopy"))}</button>
                <button type="button" class="metro-flat-btn" onclick="copyText('@nptechtr','@nptechtr ${escapeHtml(t("contactCopied"))}')">@nptechtr ${escapeHtml(t("contactCopy"))}</button>
            </div>
            <form class="metro-panel" onsubmit="event.preventDefault();this.reset();showToast('${escapeHtml(t("contactMsgSent"))}')">
                <h3 class="metro-section-head" style="font-size:1.34rem;">${escapeHtml(t("contactQuickMsgHead"))}</h3>
                <div class="two-col-grid" style="gap:10px;margin-bottom:10px;">
                    <input type="text" class="metro-input" required placeholder="${escapeHtml(t("contactNamePh"))}">
                    <input type="text" class="metro-input" required placeholder="${escapeHtml(t("contactEmailPh"))}">
                </div>
                <textarea rows="4" class="metro-textarea" required placeholder="${escapeHtml(t("contactMsgPh"))}" style="margin-bottom:12px;"></textarea>
                <button type="submit" class="metro-btn-primary">${escapeHtml(t("contactSendBtn"))}</button>
            </form>`;
        renderSocialTiles("contact-social-grid");
    }
};

function copyDeviceArchiveCmd(idx) {
    const dev = (SITE_CONFIG.androidModding?.deviceArchive || [])[idx];
    if (!dev?.quickCmd) return;
    copyText(dev.quickCmd, isEn() ? `Command copied for ${dev.codename}!` : `${dev.codename} kurulum komutu kopyalandı!`);
}

function renderGamesGridOnly() {
    const grid = $("games-list-grid");
    if (!grid) return;
    const games = SITE_CONFIG.games || [];
    const activeCat = state.gameCat || "Tümü";
    const q = (state.gameSearch || "").trim().toLowerCase();
    const list = games.filter(g =>
        (activeCat === "Tümü" || g.cat === activeCat) &&
        (!q || `${g.num} ${g.title} ${g.cat}`.toLowerCase().includes(q))
    );

    if (!list.length) {
        grid.innerHTML = `<div class="metro-panel" style="grid-column:1 / -1;"><p style="color:var(--text-secondary);">${escapeHtml(t("noGamesRes"))}</p></div>`;
        return;
    }

    grid.innerHTML = list.map(g => `
        <article class="game-card" onclick="openGameModal('${escapeHtml(g.id)}')" role="button" tabindex="0"
                 onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openGameModal('${escapeHtml(g.id)}');}">
            <div class="row-center" style="gap:10px;">
                <div class="game-card-icon" aria-hidden="true">${escapeHtml(g.icon || "🎮")}</div>
                <div class="min-w-0" style="flex:1;">
                    <div class="mono-sm" style="color:var(--accent-light);">#${escapeHtml(g.num || "00")} · ${escapeHtml(gameCatLabel(g.cat))}</div>
                    <div class="truncate" style="font-size:0.95rem;font-weight:600;margin-top:2px;">${escapeHtml(g.title)}</div>
                </div>
            </div>
            <div class="row-between divider-top" style="padding-top:8px;margin-top:2px;">
                <span class="mono-sm truncate" style="opacity:0.62;max-width:65%;">${escapeHtml(g.path)}</span>
                <span style="color:var(--accent-light);font-size:0.78rem;font-weight:600;">${escapeHtml(t("playGame"))}</span>
            </div>
        </article>`).join("");
}

function openGameModal(id) {
    const g = (SITE_CONFIG.games || []).find(item => item.id === id);
    if (!g) return;
    state.gameCinema = false;
    const box = $("metro-modal-body");
    box.classList.add("game-modal");
    box.classList.remove("cinema-mode");
    box.innerHTML = `
        <div class="row-between flex-wrap" style="margin-bottom:8px;gap:8px;">
            <div class="row-center min-w-0" style="gap:8px;">
                <span style="font-size:1.2rem;">${escapeHtml(g.icon || "🎮")}</span>
                <div class="min-w-0">
                    <div class="metro-micro" style="color:var(--accent-light);">#${escapeHtml(g.num || "00")} · ${escapeHtml(gameCatLabel(g.cat))}</div>
                    <h3 class="metro-display truncate" style="font-size:1.28rem;">${escapeHtml(g.title)}</h3>
                </div>
            </div>
            <div class="row-center flex-wrap" style="gap:6px;">
                <button type="button" class="metro-flat-btn xs" onclick="reloadGameFrame()">${escapeHtml(t("reload"))}</button>
                <button type="button" class="metro-flat-btn xs" id="game-cinema-btn" onclick="toggleGameCinemaMode()">⤢ ${escapeHtml(t("cinemaMode"))}</button>
                <button type="button" class="metro-flat-btn xs" onclick="toggleGameFullscreen()">⛶ ${escapeHtml(t("fullscreen"))}</button>
                <a href="${escapeHtml(g.path)}" target="_blank" rel="noopener noreferrer" class="metro-flat-btn xs">${escapeHtml(t("newTab"))}</a>
                <button type="button" class="win-circle-btn sm" onclick="closeMetroModal()" aria-label="Close">✕</button>
            </div>
        </div>
        <div class="game-stage-wrap" id="game-stage-wrap">
            <iframe id="game-stage-frame" class="game-stage-frame" src="${escapeHtml(g.path)}" title="${escapeHtml(g.title)}" allowfullscreen allow="autoplay; fullscreen; gamepad"></iframe>
        </div>`;
    $("metro-modal-backdrop").classList.remove("hidden");
}

function toggleGameCinemaMode() {
    state.gameCinema = !state.gameCinema;
    const box = $("metro-modal-body");
    box?.classList.toggle("cinema-mode", state.gameCinema);
    const btn = $("game-cinema-btn");
    if (btn) btn.textContent = state.gameCinema ? `⤡ ${t("normalSize")}` : `⤢ ${t("cinemaMode")}`;
}

function reloadGameFrame() {
    const f = $("game-stage-frame");
    if (f) f.src = f.src;
}

function toggleGameFullscreen() {
    const wrap = $("game-stage-wrap");
    if (!wrap) return;
    if (!document.fullscreenElement) {
        (wrap.requestFullscreen || wrap.webkitRequestFullscreen)?.call(wrap);
    } else {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    }
}

function applyEvPreset(id) {
    const presets = SITE_CONFIG.evPresets || DEFAULT_SITE_CONFIG.evPresets;
    const found = presets.find(p => p.id === id);
    if (!found) return;
    state.evPresetId = found.id;
    state.evCapacity = found.capacityKwh;
    state.evConsumption = found.consumption;
    state.evPowerKw = found.powerKw;
    state.evTariff = found.tariffTl;
    state.evEfficiency = found.efficiency || 92;
    renderSubpage();
}

function recalcEvCharge() {
    const grid = $("ev-results-grid");
    if (!grid) return;
    const en = isEn();

    const deltaPct = Math.max(0, state.evSocTarget - state.evSocStart);
    const netKwh = (state.evCapacity * deltaPct) / 100;
    const eff = (state.evEfficiency || 92) / 100;
    const gridKwh = eff > 0 ? netKwh / eff : netKwh;
    const hoursTotal = state.evPowerKw > 0 ? gridKwh / state.evPowerKw : 0;
    const h = Math.floor(hoursTotal);
    const m = Math.round((hoursTotal - h) * 60);

    const totalCost = gridKwh * state.evTariff;
    const gainedKm = state.evConsumption > 0 ? (netKwh / state.evConsumption) * 100 : 0;
    const fullRangeKm = state.evConsumption > 0 ? (state.evCapacity / state.evConsumption) * 100 : 0;
    const costPerKm = gainedKm > 0 ? totalCost / gainedKm : 0;

    const et = (k, fb) => getModuleText("evTexts", k, fb);
    const metrics = [
        { label: et("mChargeTime"), val: en ? `${h}h ${m}m` : `${h} sa ${m} dk`, sub: `${state.evSocStart}% → ${state.evSocTarget}% (+${deltaPct}%)` },
        { label: et("mTotalCost"), val: `${totalCost.toFixed(2)} TL`, sub: `${et("mFromGrid")}: ${gridKwh.toFixed(1)} kWh` },
        { label: et("mRangeGained"), val: `+${Math.round(gainedKm)} km`, sub: `${et("mFullRange")}: ~${Math.round(fullRangeKm)} km` },
        { label: et("mCostPerKm"), val: `${costPerKm.toFixed(2)} TL / km`, sub: `100 km: ${(costPerKm * 100).toFixed(1)} TL` },
        { label: et("mNetEnergy"), val: `${netKwh.toFixed(1)} kWh`, sub: `${et("mEfficiency")}: ${state.evEfficiency || 92}%` },
        { label: et("mPowerRate"), val: `${state.evPowerKw} kW`, sub: `${et("mUnitRate")}: ${state.evTariff.toFixed(2)} TL/kWh` }
    ];

    grid.innerHTML = metrics.map(item => `
        <article class="sys-metric-tile">
            <div class="sys-metric-label">${escapeHtml(item.label)}</div>
            <div class="sys-metric-val">${escapeHtml(item.val)}</div>
            <div class="sys-metric-sub">${escapeHtml(item.sub)}</div>
        </article>`).join("");

    recalcEvCompare();
}

function recalcEvCompare() {
    const slot = $("ev-compare-slot");
    if (!slot) return;
    const en = isEn();
    const cmp = SITE_CONFIG.evCompare || DEFAULT_SITE_CONFIG.evCompare;

    const km = Math.max(1, Number(state.evTripKm) || 320);
    const evNetKwh = (km / 100) * Math.max(1, state.evConsumption || 16.8);
    const eff = (state.evEfficiency || 92) / 100;
    const evGridKwh = eff > 0 ? evNetKwh / eff : evNetKwh;
    const fullRangeKm = state.evConsumption > 0 ? (state.evCapacity / state.evConsumption) * 100 : 450;
    const estStops = Math.max(0, Math.ceil((km / Math.max(100, fullRangeKm * 0.8)) - 1));

    const fmtDur = hrs => {
        const hh = Math.floor(hrs);
        const mm = Math.round((hrs - hh) * 60);
        return en ? `${hh}h ${mm}m` : `${hh} sa ${mm} dk`;
    };

    const iceLiters = (km / 100) * Math.max(0.5, state.evIceL100 || 5.8);
    const iceTotal = iceLiters * Math.max(0, state.evFuelPrice || 46.5);

    const et = (k, fb) => getModuleText("evTexts", k, fb);
    const rows = [
        {
            name: et("rowSolar"),
            energy: `${evGridKwh.toFixed(1)} kWh`,
            total: evGridKwh * (cmp.solarTariffTl ?? 0.45),
            time: fmtDur(evGridKwh / (cmp.solarKw || 6.6)),
            best: true
        },
        {
            name: et("rowHomeAc"),
            energy: `${evGridKwh.toFixed(1)} kWh`,
            total: evGridKwh * (cmp.homeAcTariffTl ?? 2.85),
            time: fmtDur(evGridKwh / (cmp.homeAcKw || 11)),
            best: false
        },
        {
            name: `${et("rowFastDc")} (${cmp.fastDcKw || 135} kW)`,
            energy: `${evGridKwh.toFixed(1)} kWh`,
            total: evGridKwh * (cmp.fastDcTariffTl ?? 9.90),
            time: `${fmtDur(evGridKwh / (cmp.fastDcKw || 135))} · ${estStops} ${et("stopsWord")}`,
            best: false
        },
        {
            name: `${et("rowIce")} (${state.evIceL100} L/100km)`,
            energy: `${iceLiters.toFixed(1)} L`,
            total: iceTotal,
            time: et("refuelTime"),
            best: false
        }
    ];

    const homeAcSaving = Math.max(0, iceTotal - rows[1].total);
    const solarSaving = Math.max(0, iceTotal - rows[0].total);

    slot.innerHTML = `
        <table class="ev-compare-table">
            <thead>
                <tr>
                    <th>${escapeHtml(et("colSource"))} (${km} km)</th>
                    <th>${escapeHtml(et("colEnergy"))}</th>
                    <th>${escapeHtml(et("colTotal"))}</th>
                    <th>${escapeHtml(et("colPerKm"))}</th>
                    <th>${escapeHtml(et("colTime"))}</th>
                </tr>
            </thead>
            <tbody>
                ${rows.map(r => `
                    <tr class="${r.best ? "ev-best-row" : ""}">
                        <td><strong>${escapeHtml(r.name)}</strong></td>
                        <td class="mono-sm">${escapeHtml(r.energy)}</td>
                        <td class="mono-cell">${r.total.toFixed(2)} TL</td>
                        <td class="mono-sm">${(r.total / km).toFixed(2)} TL</td>
                        <td class="mono-sm">${escapeHtml(r.time)}</td>
                    </tr>`).join("")}
            </tbody>
        </table>
        <div class="row-between flex-wrap" style="padding:10px 13px;background:rgba(16,185,129,0.12);border-top:1px solid rgba(255,255,255,0.12);font-size:0.8rem;">
            <span>${escapeHtml(et("savingHomeAc"))} <strong style="color:#6ee7b7;">+${homeAcSaving.toFixed(0)} TL</strong></span>
            <span>${escapeHtml(et("savingSolar"))} <strong style="color:#6ee7b7;">+${solarSaving.toFixed(0)} TL</strong></span>
        </div>`;
}

function updateAndroidCmdGrid() {
    const grid = $("android-cmd-grid");
    if (!grid) return;
    const en = isEn();
    const am = SITE_CONFIG.androidModding || DEFAULT_SITE_CONFIG.androidModding;
    const activeCat = state.androidCmdCat || "Tümü";
    const filteredCmds = activeCat === "Tümü" ? am.commands : am.commands.filter(cmd => cmd.cat === activeCat);
    const formatCmd = raw => raw
        .replace(/\{\{FILE\}\}/g, state.adbFile || "magisk_patched.img")
        .replace(/\{\{PKG\}\}/g, state.adbPkg || "com.miui.analytics")
        .replace(/\{\{RES\}\}/g, state.adbRes || "1920x1080")
        .replace(/\{\{DPI\}\}/g, state.adbDpi || "240");

    const at = (k, fb) => getModuleText("androidTexts", k, fb);
    grid.innerHTML = filteredCmds.map(item => {
        const finalCmd = formatCmd(item.cmd);
        return `
            <article class="skill-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
                <div>
                    <div class="row-between" style="margin-bottom:6px;">
                        <strong style="font-size:0.94rem;">${escapeHtml(item.title)}</strong>
                        <span class="corner-badge">${escapeHtml(item.cat)}</span>
                    </div>
                    <div class="mono-sm" style="background:rgba(0,0,0,0.42);border:1px solid rgba(255,255,255,0.18);padding:8px 10px;color:var(--accent-light);word-break:break-all;margin-bottom:7px;">
                        ${escapeHtml(finalCmd)}
                    </div>
                    <p style="font-size:0.8rem;color:var(--text-secondary);">${escapeHtml(item.note)}</p>
                </div>
                <div class="row-between divider-top" style="padding-top:8px;">
                    <span class="mono-sm" style="opacity:0.65;">${escapeHtml(at("terminalLabel"))}</span>
                    <button type="button" class="metro-btn-primary" style="padding:5px 12px;font-size:0.75rem;" onclick="copyText('${escapeHtml(finalCmd).replace(/'/g, "\\'")}','${escapeHtml(at("cmdCopiedToast"))}')">${escapeHtml(at("copyCmdBtn"))}</button>
                </div>
            </article>`;
    }).join("");
}

async function inspectConnectedAndroidUsb() {
    const at = (k, fb) => getModuleText("androidTexts", k, fb);
    if (!navigator.usb) {
        state.webUsbInfo = at("webUsbUnsupported");
        renderSubpage();
        return showToast(at("webUsbUnsupportedToast"));
    }
    try {
        const device = await navigator.usb.requestDevice({
            filters: [
                { classCode: 0xff, subclassCode: 0x42, protocolCode: 0x01 },
                { classCode: 0xff, subclassCode: 0x42, protocolCode: 0x03 }
            ]
        });
        const vid = device.vendorId.toString(16).padStart(4, "0").toUpperCase();
        const pid = device.productId.toString(16).padStart(4, "0").toUpperCase();
        state.webUsbInfo = `${at("detectedDevice")}: ${device.manufacturerName || "Android"} ${device.productName || "USB Device"} · VID: 0x${vid} / PID: 0x${pid}${device.serialNumber ? ` · S/N: ${device.serialNumber}` : ""}`;
        renderSubpage();
        showToast(at("webUsbOkToast"));
    } catch (err) {
        if (err?.name !== "NotFoundError") {
            showToast(at("webUsbErrToast"));
        }
    }
}

function toggleToolkitApp(id) {
    if (!state.selectedToolkitIds) return;
    state.selectedToolkitIds.has(id) ? state.selectedToolkitIds.delete(id) : state.selectedToolkitIds.add(id);
    renderSubpage();
}

function toggleAllToolkitApps(selectAll) {
    const apps = (SITE_CONFIG.toolkit || DEFAULT_SITE_CONFIG.toolkit).apps;
    state.selectedToolkitIds = selectAll ? new Set(apps.filter(a => a.winget || a.url).map(a => a.id)) : new Set();
    renderSubpage();
}

function copyToolkitCommand() {
    const val = $("toolkit-winget-box")?.value;
    if (!val || val.startsWith("En az") || val.startsWith("Select")) return showToast(isEn() ? "Select at least one Winget app first." : "Önce Winget destekli en az bir program işaretleyin.");
    copyText(val, isEn() ? "Winget command copied! Paste into PowerShell." : "Winget toplu kurulum komutu kopyalandı! PowerShell'e yapıştırıp Enter'a basın.");
}

function downloadSelectedToolkitApps() {
    const apps = (SITE_CONFIG.toolkit || DEFAULT_SITE_CONFIG.toolkit).apps;
    const targets = apps.filter(a => state.selectedToolkitIds?.has(a.id) && a.url);
    if (!targets.length) return showToast(isEn() ? "Select at least one app with a download link." : "İndirme linki olan en az bir program seçin.");
    showToast(isEn() ? `Opening ${targets.length} download links...` : `${targets.length} programın indirme bağlantısı açılıyor (pop-up izni gerekebilir)...`);
    targets.forEach((app, i) => {
        setTimeout(() => window.open(app.url, "_blank", "noopener,noreferrer"), i * 450);
    });
}

function renderHadithGridOnly() {
    const grid = $("hadith-list-grid");
    if (!grid) return;
    const hadiths = getHadiths();
    const todayH = hadiths[state.todayHadithIdx % hadiths.length];
    const q = state.hadithSearch.trim().toLowerCase();
    const filtered = hadiths.filter(h => !q || `${h.id} ${h.title} ${h.text} ${h.source}`.toLowerCase().includes(q));
    grid.innerHTML = filtered.map(h => `
        <article class="hadith-card ${h.id === todayH.id ? "today" : ""}">
            <div class="row-between" style="margin-bottom:6px;">
                <span class="mono-sm" style="color:var(--accent-light);font-weight:600;">${escapeHtml(t("hadithWord"))} #${escapeHtml(h.id)}</span>
                <span class="mono-sm" style="opacity:0.74;">${escapeHtml(h.source)}</span>
            </div>
            <h4 style="font-size:0.96rem;font-weight:600;margin-bottom:6px;">${escapeHtml(h.title)}</h4>
            <p style="font-size:0.88rem;color:var(--text-secondary);line-height:1.58;">“${escapeHtml(h.text)}”</p>
        </article>`).join("");
}

function renderSubpage() {
    const c = $("subpage-content"), crumb = $("breadcrumb-section");
    if (c && SUBPAGE_RENDERERS[state.view]) SUBPAGE_RENDERERS[state.view](c, crumb);
}

function openProjectModal(id) {
    const p = SITE_CONFIG.projects.find(item => item.id === id);
    if (!p) return;
    const box = $("metro-modal-body");
    box.classList.remove("game-modal", "cinema-mode");
    box.innerHTML = `
        <div class="row-between" style="align-items:flex-start;margin-bottom:12px;">
            <div>
                <div class="metro-micro" style="color:var(--accent-light);">${escapeHtml(p.category)} · ${escapeHtml(p.year)}</div>
                <h3 class="metro-display" style="font-size:1.65rem;margin-top:4px;">${escapeHtml(p.title)}</h3>
            </div>
            <button type="button" class="win-circle-btn sm" onclick="closeMetroModal()">✕</button>
        </div>
        <p style="font-size:0.93rem;line-height:1.68;color:rgba(255,255,255,0.88);margin-bottom:14px;">${escapeHtml(p.description)}</p>
        <div class="tag-wrap" style="margin-bottom:18px;">${(p.tech || []).map(tag => `<span class="tech-tag">${escapeHtml(tag)}</span>`).join("")}</div>
        <div class="row-between flex-wrap">
            ${p.link ? `<a href="${escapeHtml(p.link)}" target="_blank" rel="noopener noreferrer" class="metro-flat-btn">${escapeHtml(t("openLink"))}</a>` : "<span></span>"}
            <button type="button" class="metro-btn-primary" onclick="closeMetroModal()">${escapeHtml(t("closeBtn"))}</button>
        </div>`;
    $("metro-modal-backdrop").classList.remove("hidden");
}

/* (Ctrl+K Search Charm, Modal ve Charms Bar ui-shell.js içindedir) */

/* =====================================================================
   10. YÖNETİM PANELİ (ŞİFRE İPUCU YOKTUR · OYUNLAR, PROJE & FORMAT DAHİL)
   ===================================================================== */
function openAdminModal() {
    $("metro-modal-body")?.classList.remove("game-modal", "cinema-mode");
    $("metro-modal-backdrop").classList.remove("hidden");
    renderAdminModal();
}

function renderAdminModal() {
    const body = $("metro-modal-body");
    const en = isEn();
    if (!state.adminUnlocked) {
        body.innerHTML = `
            <div class="row-between" style="margin-bottom:14px;">
                <h3 style="font-size:1.42rem;font-weight:300;">⚙ ${en ? "Admin Login" : "Yönetici Girişi"}</h3>
                <button type="button" class="win-circle-btn sm" onclick="closeMetroModal()">✕</button>
            </div>
            <p style="font-size:0.84rem;color:rgba(255,255,255,0.78);margin-bottom:14px;">${en ? "Enter your authorized password to access the admin panel." : "Yönetim paneline erişmek için yetkili şifrenizi girin."}</p>
            <form onsubmit="handleAdminLogin(event)" class="row-center flex-wrap">
                <input type="password" id="admin-pin-input" class="metro-input" style="flex:1;min-width:190px;" placeholder="${en ? "Admin Password" : "Yönetici Şifresi"}" autocomplete="current-password" autofocus required>
                <button type="submit" class="metro-btn-primary">${en ? "Sign In" : "Giriş Yap"}</button>
            </form>`;
        return;
    }

    const tabs = [
        { id: "texts",    label: "Site Metinleri" },
        { id: "about",    label: "Hakkımda & Setup & Yetkinlikler" },
        { id: "hadith",   label: "40 Hadis" },
        { id: "live",     label: "Canlı Akış" },
        { id: "androidev", label: "Android & EV" },
        { id: "social",   label: `Sosyal & Steam (${SITE_CONFIG.socialTiles.length})` },
        { id: "blog",     label: `Blog (${SITE_CONFIG.blogPosts.length})` },
        { id: "news",     label: `Haberler (${(state.newsDoc?.items || window.NewsProvider?.cachedDoc?.items || []).length})` },
        { id: "projects", label: `Projeler (${SITE_CONFIG.projects.length})` },
        { id: "games",    label: `Oyunlar (${(SITE_CONFIG.games || []).length})` },
        { id: "toolkit",  label: `Format & ISO (${SITE_CONFIG.toolkit.apps.length})` },
        { id: "ai",       label: `AI Yanıtları (${(SITE_CONFIG.aiAssistant?.rules || []).length})` },
        { id: "export",   label: "Ayarlar" }
    ];

    let tabHtml = "";
    if (ADMIN_TEXT_TABS[state.adminTab]) {
        tabHtml = renderAdminTextTab(state.adminTab);
    } else if (state.adminTab === "social") {
        const steamItem = SITE_CONFIG.socialTiles.find(s => s.icon === "steam");
        const edit = SITE_CONFIG.socialTiles.find(s => s.id === state.adminEditSocialId);
        const iconOptions = Object.keys(SOCIAL_ICON_SVGS);

        tabHtml = `
            <form onsubmit="adminQuickSaveSteam(event)" style="padding:12px;background:rgba(27,40,56,0.65);border:1px solid rgba(255,255,255,0.2);margin-bottom:14px;">
                <div class="metro-micro" style="color:#66c0f4;margin-bottom:6px;">Hızlı Steam Hesabı Ayarı</div>
                <div class="row-center flex-wrap">
                    <input id="adm-steam-handle" class="metro-input" style="flex:1;min-width:140px;" placeholder="Steam Kullanıcı Adı" value="${escapeHtml(steamItem ? steamItem.handle : "@sabanefebenzil")}" required>
                    <input id="adm-steam-url" class="metro-input" style="flex:2;min-width:210px;" placeholder="https://steamcommunity.com/id/..." value="${escapeHtml(steamItem ? steamItem.url : "https://steamcommunity.com/id/sabanefebenzil")}" required>
                    <button type="submit" class="metro-btn-primary">Steam Kaydet</button>
                </div>
            </form>
            <form onsubmit="adminSaveSocialTile(event)" style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
                <div class="metro-micro">${edit ? "Sosyal Medya Kutucuğunu Düzenle" : "Yeni Sosyal Medya / Platform Kutucuğu Ekle"}</div>
                <div class="two-col-grid" style="gap:8px;">
                    <input id="as-name" class="metro-input" placeholder="Platform Adı" value="${escapeHtml(edit?.name || "")}" required>
                    <input id="as-handle" class="metro-input" placeholder="Kullanıcı Adı / Alt Yazı" value="${escapeHtml(edit?.handle || "")}" required>
                </div>
                <div style="display:grid;grid-template-columns:2fr 1fr 72px;gap:8px;">
                    <input id="as-url" class="metro-input" placeholder="Bağlantı URL (https://...)" value="${escapeHtml(edit?.url || "")}" required>
                    <select id="as-icon" class="metro-select">${iconOptions.map(ic => `<option value="${ic}" ${edit?.icon === ic ? "selected" : ""}>İkon: ${ic}</option>`).join("")}</select>
                    <input type="color" id="as-color" class="metro-input" style="padding:3px;height:40px;cursor:pointer;" value="${escapeHtml(edit?.color || "#0078D7")}" title="Marka Rengi">
                </div>
                <div class="row-center">
                    <button type="submit" class="metro-btn-primary">${edit ? "Kutucuğu Güncelle" : "Kutucuk Ekle"}</button>
                    ${edit ? `<button type="button" class="metro-flat-btn" onclick="state.adminEditSocialId=null;renderAdminModal()">İptal</button>` : ""}
                </div>
            </form>
            <div>${SITE_CONFIG.socialTiles.map((s, idx) => `
                <div class="admin-list-item">
                    <div class="row-center min-w-0" style="gap:9px;">
                        <span style="width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;background:${escapeHtml(s.color)};border:1px solid rgba(255,255,255,0.3);flex-shrink:0;">
                            <span style="width:15px;height:15px;display:block;">${getSocialIconSvg(s.icon)}</span>
                        </span>
                        <div class="min-w-0">
                            <div style="font-size:0.83rem;font-weight:600;">${escapeHtml(s.name)} <span class="mono-sm" style="opacity:0.7;">(${escapeHtml(s.handle)})</span></div>
                            <div class="truncate" style="font-size:0.7rem;opacity:0.68;max-width:340px;">${escapeHtml(s.url)}</div>
                        </div>
                    </div>
                    <div class="row-center" style="gap:5px;">
                        <button type="button" class="metro-flat-btn" onclick="adminMoveSocial(${idx},-1)" title="Yukarı Taşı">↑</button>
                        <button type="button" class="metro-flat-btn" onclick="adminMoveSocial(${idx},1)" title="Aşağı Taşı">↓</button>
                        <button type="button" class="metro-flat-btn" onclick="state.adminEditSocialId='${escapeHtml(s.id)}';renderAdminModal()">Düzenle</button>
                        <button type="button" class="metro-btn-danger" onclick="adminDeleteSocial('${escapeHtml(s.id)}')">Sil</button>
                    </div>
                </div>`).join("")}</div>`;
    } else if (state.adminTab === "blog") {
        const edit = SITE_CONFIG.blogPosts.find(b => b.id === state.adminEditBlogId);
        const cats = ["Makine & CAD", "Donanım", "Yazılım & ROM", "Genel & Otomotiv"];
        tabHtml = `
            <form onsubmit="adminSaveBlog(event)" style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
                <div class="row-between flex-wrap">
                    <div class="metro-micro">${edit ? "Blog Yazısını Düzenle" : "Yeni Blog Yazısı Ekle"}</div>
                    <a href="blog.html" target="_blank" rel="noopener noreferrer" class="metro-flat-btn xs">blog.html'de Önizle ↗</a>
                </div>
                <input id="ab-title" class="metro-input" required placeholder="Yazı Başlığı" value="${escapeHtml(edit?.title || "")}">
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">
                    <input id="ab-day" class="metro-input" placeholder="Gün (25)" value="${escapeHtml(edit?.day || "25")}" required>
                    <input id="ab-month" class="metro-input" placeholder="Ay (KAS)" value="${escapeHtml(edit?.month || "KAS")}" required>
                    <input id="ab-year" class="metro-input" placeholder="Yıl (2026)" value="${escapeHtml(edit?.year || "2026")}" required>
                    <select id="ab-cat" class="metro-select">${cats.map(c => `<option value="${c}" ${edit?.category === c ? "selected" : ""}>${c}</option>`).join("")}</select>
                </div>
                <div class="row-center flex-wrap">
                    <label class="metro-flat-btn" style="cursor:pointer;">📷 Kapak Fotoğrafı Seç<input type="file" accept="image/*" style="display:none;" onchange="handleImageUpload(event,'blog')"></label>
                    <input id="ab-image" class="metro-input" style="flex:1;min-width:180px;" placeholder="veya görsel URL (https://...)" value="${escapeHtml(edit?.image && !edit.image.startsWith("data:") ? edit.image : "")}">
                    <input id="ab-readtime" class="metro-input" style="width:130px;" placeholder="4 dk okuma" value="${escapeHtml(edit?.readTime || "4 dk okuma")}">
                </div>
                ${blogImageHelperHtml()}
                <input id="ab-excerpt" class="metro-input" required placeholder="Kısa özet" value="${escapeHtml(edit?.excerpt || "")}">
                <textarea id="ab-content" rows="14" spellcheck="false" style="min-height:260px;font-family:ui-monospace,Consolas,monospace;line-height:1.55;" class="metro-textarea" required placeholder="Tam içerik (paragraflar için boş satır, alt başlık için ###, kod bloğu için \`\`\`bash ... \`\`\` kullanın)">${escapeHtml(edit?.content || "")}</textarea>
                <div class="row-center">
                    <button type="submit" class="metro-btn-primary">${edit ? "Güncelle" : "Yazıyı Yayınla"}</button>
                    ${edit ? `<button type="button" class="metro-flat-btn" onclick="state.adminEditBlogId=null;state.uploadedBlogImage='';renderAdminModal()">İptal</button>` : ""}
                </div>
            </form>
            <div>${SITE_CONFIG.blogPosts.map(b => `
                <div class="admin-list-item">
                    <span style="font-size:0.82rem;"><strong>${escapeHtml(b.day)} ${escapeHtml(b.month)}</strong> · ${escapeHtml(b.title)}</span>
                    <div class="row-center" style="gap:6px;">
                        <a href="blog.html?post=${encodeURIComponent(b.id)}" target="_blank" rel="noopener noreferrer" class="metro-flat-btn">Aç ↗</a>
                        <button type="button" class="metro-flat-btn" onclick="state.adminEditBlogId='${escapeHtml(b.id)}';state.uploadedBlogImage='';renderAdminModal()">Düzenle</button>
                        <button type="button" class="metro-btn-danger" onclick="adminDeleteBlog('${escapeHtml(b.id)}')">Sil</button>
                    </div>
                </div>`).join("")}</div>`;
    } else if (state.adminTab === "projects") {
        const edit = SITE_CONFIG.projects.find(p => p.id === state.adminEditProjectId);
        const pCats = [
            { id: "muhendislik", label: "Mühendislik / CAD" },
            { id: "donanim", label: "Donanım / Android" },
            { id: "yazilim", label: "Yazılım / Sunucu" }
        ];
        tabHtml = `
            <form onsubmit="adminSaveProject(event)" style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
                <div class="metro-micro">${edit ? "Projeyi Düzenle" : "Yeni Proje Ekle"}</div>
                <div class="two-col-grid" style="gap:8px;">
                    <input id="ap-title" class="metro-input" required placeholder="Proje Başlığı" value="${escapeHtml(edit?.title || "")}">
                    <select id="ap-cat" class="metro-select">${pCats.map(c => `<option value="${c.id}" ${edit?.category === c.id ? "selected" : ""}>${c.label}</option>`).join("")}</select>
                </div>
                <div class="two-col-grid" style="gap:8px;">
                    <input id="ap-year" class="metro-input" required placeholder="Etiket / Yıl (ör. CAD & Tasarım)" value="${escapeHtml(edit?.year || "2026")}">
                    <input id="ap-link" class="metro-input" placeholder="Proje Bağlantısı (Opsiyonel https://...)" value="${escapeHtml(edit?.link || "")}">
                </div>
                <input id="ap-tech" class="metro-input" placeholder="Etiketler (virgülle ayır: SolidWorks, Python, Flask)" value="${escapeHtml((edit?.tech || []).join(", "))}">
                <textarea id="ap-desc" rows="3" class="metro-textarea" required placeholder="Proje açıklaması...">${escapeHtml(edit?.description || "")}</textarea>
                <div class="row-center">
                    <button type="submit" class="metro-btn-primary">${edit ? "Projeyi Güncelle" : "Proje Ekle"}</button>
                    ${edit ? `<button type="button" class="metro-flat-btn" onclick="state.adminEditProjectId=null;renderAdminModal()">İptal</button>` : ""}
                </div>
            </form>
            <div>${SITE_CONFIG.projects.map(p => `
                <div class="admin-list-item">
                    <div class="min-w-0">
                        <div style="font-size:0.83rem;font-weight:600;">${escapeHtml(p.title)} <span class="mono-sm" style="opacity:0.7;">(${escapeHtml(p.year)})</span></div>
                        <div class="truncate" style="font-size:0.71rem;opacity:0.7;max-width:420px;">${escapeHtml(p.description)}</div>
                    </div>
                    <div class="row-center" style="gap:6px;">
                        <button type="button" class="metro-flat-btn" onclick="state.adminEditProjectId='${escapeHtml(p.id)}';renderAdminModal()">Düzenle</button>
                        <button type="button" class="metro-btn-danger" onclick="adminDeleteProject('${escapeHtml(p.id)}')">Sil</button>
                    </div>
                </div>`).join("")}</div>`;
    } else if (state.adminTab === "games") {
        const games = SITE_CONFIG.games || [];
        const edit = games.find(g => g.id === state.adminEditGameId);
        const gCats = ["Arcade", "Bulmaca", "Strateji & Masa", "Hız & Refleks", "Kart & Şans"];
        tabHtml = `
            <form onsubmit="adminSaveGame(event)" style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
                <div class="metro-micro">${edit ? "Oyunu Düzenle" : "Yeni Oyun Ekle"}</div>
                <div style="display:grid;grid-template-columns:72px 1fr 1fr 72px;gap:8px;">
                    <input id="ag-num" class="metro-input" placeholder="No" value="${escapeHtml(edit?.num || String(games.length + 1).padStart(2, "0"))}" required>
                    <input id="ag-title" class="metro-input" placeholder="Oyun Adı" value="${escapeHtml(edit?.title || "")}" required>
                    <select id="ag-cat" class="metro-select">${gCats.map(c => `<option value="${c}" ${edit?.cat === c ? "selected" : ""}>${c}</option>`).join("")}</select>
                    <input id="ag-icon" class="metro-input" placeholder="🎮" value="${escapeHtml(edit?.icon || "🎮")}">
                </div>
                <input id="ag-path" class="metro-input mono-sm" placeholder="Dosya Yolu (ör. games/01-Candy-Crush-Game/index.html)" value="${escapeHtml(edit?.path || "")}" required>
                <div class="row-center">
                    <button type="submit" class="metro-btn-primary">${edit ? "Oyunu Güncelle" : "Oyun Ekle"}</button>
                    ${edit ? `<button type="button" class="metro-flat-btn" onclick="state.adminEditGameId=null;renderAdminModal()">İptal</button>` : ""}
                </div>
            </form>
            <div style="max-height:300px;overflow-y:auto;">${games.map(g => `
                <div class="admin-list-item">
                    <div class="min-w-0">
                        <div style="font-size:0.82rem;font-weight:600;">${escapeHtml(g.icon || "🎮")} #${escapeHtml(g.num)} ${escapeHtml(g.title)} <span class="mono-sm" style="opacity:0.68;">[${escapeHtml(g.cat)}]</span></div>
                        <div class="truncate mono-sm" style="opacity:0.65;max-width:420px;">${escapeHtml(g.path)}</div>
                    </div>
                    <div class="row-center" style="gap:6px;">
                        <button type="button" class="metro-flat-btn" onclick="state.adminEditGameId='${escapeHtml(g.id)}';renderAdminModal()">Düzenle</button>
                        <button type="button" class="metro-btn-danger" onclick="adminDeleteGame('${escapeHtml(g.id)}')">Sil</button>
                    </div>
                </div>`).join("")}</div>`;
    } else if (state.adminTab === "toolkit") {
        const edit = SITE_CONFIG.toolkit.apps.find(a => a.id === state.adminEditAppId);
        const appCats = ["Tarayıcı & Ağ", "Sistem & Ofis", "Araçlar", "Oyun & Yayın", "Donanım & Medya", "İletişim"];
        tabHtml = `
            <form onsubmit="adminSaveToolkitApp(event)" style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
                <div class="metro-micro">${edit ? "Programı Düzenle (ör. Microsoft Office Linki Ekle)" : "Format & ISO Arşivine Yeni Program Ekle"}</div>
                <div class="two-col-grid" style="gap:8px;">
                    <input id="atk-name" class="metro-input" required placeholder="Program Adı (ör. Microsoft Office)" value="${escapeHtml(edit?.name || "")}">
                    <select id="atk-cat" class="metro-select">${appCats.map(c => `<option value="${c}" ${edit?.cat === c ? "selected" : ""}>${c}</option>`).join("")}</select>
                </div>
                <div class="two-col-grid" style="gap:8px;">
                    <input id="atk-winget" class="metro-input" placeholder="Winget ID (opsiyonel, ör. Valve.Steam)" value="${escapeHtml(edit?.winget || "")}">
                    <input id="atk-url" class="metro-input" placeholder="Doğrudan İndirme URL (https://...)" value="${escapeHtml(edit?.url || "")}">
                </div>
                <label class="row-center" style="font-size:0.8rem;cursor:pointer;">
                    <input type="checkbox" id="atk-checked" ${edit?.defaultChecked ? "checked" : ""} style="width:16px;height:16px;accent-color:var(--accent);">
                    <span>Varsayılan olarak toplu kurulumda seçili gelsin</span>
                </label>
                <div class="row-center">
                    <button type="submit" class="metro-btn-primary">${edit ? "Programı Güncelle" : "Program Ekle"}</button>
                    ${edit ? `<button type="button" class="metro-flat-btn" onclick="state.adminEditAppId=null;renderAdminModal()">İptal</button>` : ""}
                </div>
            </form>
            <div>${SITE_CONFIG.toolkit.apps.map(a => `
                <div class="admin-list-item">
                    <div class="min-w-0">
                        <div style="font-size:0.83rem;font-weight:600;">${escapeHtml(a.name)} <span class="mono-sm" style="opacity:0.7;">[${escapeHtml(a.cat)}]</span></div>
                        <div class="truncate mono-sm" style="opacity:0.68;max-width:420px;">${a.winget ? `winget: ${escapeHtml(a.winget)}` : "Sadece URL"} · ${a.url ? escapeHtml(a.url) : "URL eklenmedi"}</div>
                    </div>
                    <div class="row-center" style="gap:6px;">
                        <button type="button" class="metro-flat-btn" onclick="state.adminEditAppId='${escapeHtml(a.id)}';renderAdminModal()">Düzenle</button>
                        <button type="button" class="metro-btn-danger" onclick="adminDeleteToolkitApp('${escapeHtml(a.id)}')">Sil</button>
                    </div>
                </div>`).join("")}</div>`;
    } else if (state.adminTab === "ai") {
        tabHtml = renderAdminAiTab();
    } else if (state.adminTab === "news") {
        tabHtml = renderAdminNewsTab();
    } else {
        tabHtml = `
            <form onsubmit="adminSaveGeneralSettings(event)" style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
                <div>
                    <label class="metro-micro">Profil Fotoğrafı (Dosya Seç veya URL)</label>
                    <div class="row-center" style="gap:6px;margin-top:4px;">
                        <label class="metro-flat-btn" style="cursor:pointer;white-space:nowrap;">📷 Seç<input type="file" accept="image/*" style="display:none;" onchange="handleImageUpload(event,'avatar')"></label>
                        <input id="adm-avatar" class="metro-input" value="${escapeHtml(SITE_CONFIG.avatarUrl && !SITE_CONFIG.avatarUrl.startsWith("data:") ? SITE_CONFIG.avatarUrl : "")}" placeholder="profil.jpg veya https://...">
                    </div>
                </div>
                <div class="two-col-grid" style="gap:8px;">
                    <div>
                        <label class="metro-micro">@nptechtr YouTube Kanal ID (Canlı RSS için Opsiyonel)</label>
                        <input id="adm-ytchid" class="metro-input" style="margin-top:4px;" value="${escapeHtml(SITE_CONFIG.nptechYoutube?.channelId || "")}" placeholder="UC...">
                    </div>
                    <div>
                        <label class="metro-micro">Yeni Yönetici Şifresi (Boş bırakılabilir)</label>
                        <input type="password" id="adm-newpin" class="metro-input" style="margin-top:4px;" placeholder="Yeni şifre...">
                    </div>
                </div>
                <button type="submit" class="metro-btn-primary">Ayarları Kaydet</button>
            </form>
            <div style="margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
                <div class="metro-micro" style="margin-bottom:7px;">YouTube Music Oynatma Listeleri</div>
                <form onsubmit="adminAddYtm(event)" class="two-col-grid" style="gap:8px;margin-bottom:10px;">
                    <input id="af-yt-name" class="metro-input" required placeholder="Sanatçı / Liste Adı">
                    <input id="af-yt-artist" class="metro-input" placeholder="Açıklama">
                    <input id="af-yt-id" class="metro-input" required placeholder="YouTube URL, Playlist ID veya Video ID" style="grid-column:1 / -1;">
                    <button type="submit" class="metro-btn-primary" style="grid-column:1 / -1;">YT Music Listesi Ekle</button>
                </form>
                ${SITE_CONFIG.youtubeMusic.playlists.map((pl, i) => `
                    <div class="admin-list-item">
                        <span style="font-size:0.81rem;">♪ <strong>${escapeHtml(pl.name)}</strong> — ${escapeHtml(pl.artist || "")}</span>
                        <button type="button" class="metro-btn-danger" onclick="adminDeleteYtm(${i})">Sil</button>
                    </div>`).join("")}
            </div>
            <div>
                ${ghSettingsPanelHtml()}
                <div class="metro-micro" style="margin:14px 0 6px;">Kalıcı Yayınlama &amp; Manuel Yedekleme</div>
                <p style="font-size:0.79rem;color:rgba(255,255,255,0.75);margin-bottom:10px;">İndirdiğiniz <strong>data.js</strong> dosyasını proje klasöründe değiştirmeniz yeterlidir; hem <strong>index.html</strong> hem <strong>blog.html</strong> kalıcı olarak güncellenir.</p>
                <div class="row-center flex-wrap">
                    <button type="button" class="metro-btn-primary gh-lock-btn" ${ghLockAttr()} onclick="ghManualPublish()">☁ Şimdi Yayınla</button>
                    <button type="button" class="metro-flat-btn" onclick="exportDataJs()">⬇ Güncel data.js İndir</button>
                    <button type="button" class="metro-flat-btn" onclick="downloadConfigJson()">⬇ config.json İndir</button>
                    <button type="button" class="metro-btn-danger" onclick="handleResetDefaults()">
                        ${state.confirmResetStep ? "⚠ Emin misin? Tekrar Tıkla (Sıfırla)" : "↺ Varsayılana Sıfırla"}
                    </button>
                </div>
            </div>`;
    }

    body.innerHTML = `
        <div class="row-between" style="margin-bottom:12px;">
            <h3 style="font-size:1.38rem;font-weight:300;">⚙ sabanefebenzil.dev — Yönetim Paneli</h3>
            <div class="row-center" style="gap:6px;">
                <button type="button" class="metro-flat-btn" onclick="state.adminUnlocked=false;closeMetroModal();showToast('Oturum kilitlendi.')">Kilitle</button>
                <button type="button" class="win-circle-btn sm" onclick="closeMetroModal()">✕</button>
            </div>
        </div>
        <div class="admin-tabs">
            ${tabs.map(tab => `<button type="button" class="admin-tab-btn ${state.adminTab === tab.id ? "active" : ""}" onclick="state.adminTab='${escapeHtml(tab.id)}';state.confirmResetStep=false;renderAdminModal()">${escapeHtml(tab.label)}</button>`).join("")}
        </div>
        <div>${tabHtml}</div>`;
}

function handleAdminLogin(e) {
    e.preventDefault();
    if (hashPin($("admin-pin-input").value.trim()) === getStoredPinHash()) {
        state.adminUnlocked = true;
        showToast(isEn() ? "Signed in to admin panel." : "Yönetim paneline giriş yapıldı.");
        renderAdminModal();
    } else {
        showToast(isEn() ? "Incorrect password." : "Hatalı şifre.");
    }
}

function syncAllViewsAfterEdit(msg) {
    ghScheduleAutoPublish();
    saveConfigToStorage();
    renderWhoamiAndBrand();
    renderYtmTile();
    loadGitHubTile();
    loadNptechVideosTile();
    renderAiHomeWidget();
    if (state.aiDrawerOpen) renderAiDrawer();
    liveTilesEngine.refreshAllContent();
    if (state.view !== "home") renderSubpage();
    renderAdminModal();
    if (msg) showToast(msg);
}

function adminQuickSaveSteam(e) {
    e.preventDefault();
    const handle = $("adm-steam-handle").value.trim(), url = $("adm-steam-url").value.trim();
    const existing = SITE_CONFIG.socialTiles.find(s => s.icon === "steam");
    if (existing) Object.assign(existing, { handle, url });
    else SITE_CONFIG.socialTiles.push({ id: "soc-steam-" + Date.now(), name: "Steam", handle, url, color: "#1B2838", icon: "steam" });
    syncAllViewsAfterEdit("Steam hesabı güncellendi.");
}

function adminSaveSocialTile(e) {
    e.preventDefault();
    const entry = {
        id: state.adminEditSocialId || ("soc-" + Date.now()),
        name: $("as-name").value.trim(), handle: $("as-handle").value.trim(),
        url: $("as-url").value.trim(), icon: $("as-icon").value, color: $("as-color").value || "#0078D7"
    };
    const idx = SITE_CONFIG.socialTiles.findIndex(s => s.id === entry.id);
    idx >= 0 ? (SITE_CONFIG.socialTiles[idx] = entry) : SITE_CONFIG.socialTiles.push(entry);
    state.adminEditSocialId = null;
    syncAllViewsAfterEdit("Sosyal medya kutucuğu kaydedildi.");
}

function adminMoveSocial(idx, delta) {
    const target = idx + delta, arr = SITE_CONFIG.socialTiles;
    if (target < 0 || target >= arr.length) return;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    syncAllViewsAfterEdit("Sıralama güncellendi.");
}

function adminDeleteSocial(id) {
    SITE_CONFIG.socialTiles = SITE_CONFIG.socialTiles.filter(s => s.id !== id);
    syncAllViewsAfterEdit("Sosyal medya kutucuğu silindi.");
}

function adminSaveProject(e) {
    e.preventDefault();
    const entry = {
        id: state.adminEditProjectId || ("p-" + Date.now()),
        title: $("ap-title").value.trim(),
        category: $("ap-cat").value,
        year: $("ap-year").value.trim(),
        link: $("ap-link").value.trim(),
        tech: $("ap-tech").value.split(",").map(s => s.trim()).filter(Boolean),
        description: $("ap-desc").value.trim()
    };
    const idx = SITE_CONFIG.projects.findIndex(p => p.id === entry.id);
    idx >= 0 ? (SITE_CONFIG.projects[idx] = entry) : SITE_CONFIG.projects.unshift(entry);
    state.adminEditProjectId = null;
    syncAllViewsAfterEdit("Proje kaydedildi.");
}

function adminDeleteProject(id) {
    SITE_CONFIG.projects = SITE_CONFIG.projects.filter(p => p.id !== id);
    syncAllViewsAfterEdit("Proje silindi.");
}

function adminSaveGame(e) {
    e.preventDefault();
    SITE_CONFIG.games = SITE_CONFIG.games || [];
    const entry = {
        id: state.adminEditGameId || ("g-" + Date.now()),
        num: $("ag-num").value.trim(),
        title: $("ag-title").value.trim(),
        cat: $("ag-cat").value,
        icon: $("ag-icon").value.trim() || "🎮",
        path: $("ag-path").value.trim()
    };
    const idx = SITE_CONFIG.games.findIndex(g => g.id === entry.id);
    idx >= 0 ? (SITE_CONFIG.games[idx] = entry) : SITE_CONFIG.games.push(entry);
    state.adminEditGameId = null;
    syncAllViewsAfterEdit("Oyun kaydedildi.");
}

function adminDeleteGame(id) {
    SITE_CONFIG.games = (SITE_CONFIG.games || []).filter(g => g.id !== id);
    syncAllViewsAfterEdit("Oyun silindi.");
}

function adminSaveToolkitApp(e) {
    e.preventDefault();
    const entry = {
        id: state.adminEditAppId || ("app-" + Date.now()),
        name: $("atk-name").value.trim(),
        cat: $("atk-cat").value,
        winget: $("atk-winget").value.trim(),
        url: $("atk-url").value.trim(),
        defaultChecked: $("atk-checked").checked
    };
    const idx = SITE_CONFIG.toolkit.apps.findIndex(a => a.id === entry.id);
    idx >= 0 ? (SITE_CONFIG.toolkit.apps[idx] = entry) : SITE_CONFIG.toolkit.apps.push(entry);
    state.adminEditAppId = null;
    state.selectedToolkitIds = null;
    syncAllViewsAfterEdit("Format & ISO programı kaydedildi.");
}

function adminDeleteToolkitApp(id) {
    SITE_CONFIG.toolkit.apps = SITE_CONFIG.toolkit.apps.filter(a => a.id !== id);
    state.selectedToolkitIds = null;
    syncAllViewsAfterEdit("Program silindi.");
}

function compressImage(file, maxW = 860, quality = 0.78) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = ev => {
            const img = new Image();
            img.onload = () => {
                const c = document.createElement("canvas");
                let w = img.width, h = img.height;
                if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
                c.width = w; c.height = h;
                c.getContext("2d").drawImage(img, 0, 0, w, h);
                resolve(c.toDataURL("image/jpeg", quality));
            };
            img.onerror = reject;
            img.src = ev.target.result;
        };
        r.onerror = reject;
        r.readAsDataURL(file);
    });
}

async function handleImageUpload(e, target) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
        if (target === "avatar") {
            SITE_CONFIG.avatarUrl = await compressImage(file, 480, 0.84);
            syncAllViewsAfterEdit("Profil fotoğrafı güncellendi.");
        } else {
            state.uploadedBlogImage = await compressBlogCover(file);
            showToast("Kapak fotoğrafı hazırlandı.");
        }
    } catch {
        showToast("Fotoğraf işlenemedi.");
    }
}

function adminSaveBlog(e) {
    e.preventDefault();
    const existing = SITE_CONFIG.blogPosts.find(b => b.id === state.adminEditBlogId);
    const entry = {
        id: state.adminEditBlogId || ("b-" + Date.now()),
        title: $("ab-title").value.trim(),
        day: $("ab-day").value.trim(),
        month: $("ab-month").value.trim().toUpperCase(),
        year: $("ab-year").value.trim(),
        category: $("ab-cat").value,
        readTime: $("ab-readtime").value.trim() || "4 dk okuma",
        image: state.uploadedBlogImage || $("ab-image").value.trim() || existing?.image || "",
        excerpt: $("ab-excerpt").value.trim(),
        content: $("ab-content").value.trim()
    };
    const idx = SITE_CONFIG.blogPosts.findIndex(b => b.id === entry.id);
    idx >= 0 ? (SITE_CONFIG.blogPosts[idx] = entry) : SITE_CONFIG.blogPosts.unshift(entry);
    state.adminEditBlogId = null;
    state.uploadedBlogImage = "";
    syncAllViewsAfterEdit("Blog yazısı kaydedildi.");
}

function adminDeleteBlog(id) {
    SITE_CONFIG.blogPosts = SITE_CONFIG.blogPosts.filter(b => b.id !== id);
    syncAllViewsAfterEdit("Blog yazısı silindi.");
}

function adminSaveGeneralSettings(e) {
    e.preventDefault();
    const avUrl = $("adm-avatar").value.trim();
    if (avUrl) SITE_CONFIG.avatarUrl = avUrl;
    if (SITE_CONFIG.nptechYoutube) {
        SITE_CONFIG.nptechYoutube.channelId = $("adm-ytchid").value.trim();
    }
    const newPin = $("adm-newpin").value.trim();
    if (newPin.length >= 4) {
        const hashed = hashPin(newPin);
        SITE_CONFIG.customPinHash = hashed;
        store.set("seb_admin_pin_hash", hashed);
        showToast("Yönetici şifresi güncellendi.");
    }
    syncAllViewsAfterEdit("Ayarlar kaydedildi.");
}

function adminAddYtm(e) {
    e.preventDefault();
    const name = $("af-yt-name").value.trim(), artist = $("af-yt-artist").value.trim(), raw = $("af-yt-id").value.trim();
    const listM = raw.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    const vidM = raw.match(/(?:[?&]v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
    const playlistId = listM ? listM[1] : (/^[a-zA-Z0-9_-]{14,}$/.test(raw) ? raw : "");
    const videoId = vidM ? vidM[1] : (!playlistId && /^[a-zA-Z0-9_-]{11}$/.test(raw) ? raw : "");
    if (!playlistId && !videoId) return showToast("Geçerli bir YouTube playlist/video ID veya URL girin.");
    SITE_CONFIG.youtubeMusic.playlists.push({
        id: "yt-" + Date.now(), name, artist, playlistId, videoId,
        url: playlistId ? `https://music.youtube.com/playlist?list=${playlistId}` : `https://music.youtube.com/watch?v=${videoId}`
    });
    syncAllViewsAfterEdit("YouTube Music listesi eklendi.");
}

function adminDeleteYtm(idx) {
    if (SITE_CONFIG.youtubeMusic.playlists.length <= 1) return showToast("En az 1 liste kalmalıdır.");
    SITE_CONFIG.youtubeMusic.playlists.splice(idx, 1);
    syncAllViewsAfterEdit("Oynatma listesi silindi.");
}

/* ---- 10b. Tek data.js üretici (indirme + GitHub commit aynı çıktıyı kullanır) ---- */
const DATA_JS_CONSTS = ["SOCIAL_ICON_SVGS", "DEFAULT_SITE_CONFIG", "FORTY_HADITHS", "VISUAL_THEMES", "METRO_ACCENTS"];

function buildDataJsSource() {
    delete SITE_CONFIG.xFeed;
    SITE_CONFIG.configVersion = Date.now();
    saveConfigToStorage();
    const source = [
        "/* =====================================================================",
        "   sabanefebenzil.dev — Ortak Veri Deposu (index.html & blog.html)",
        "   Admin Paneli üzerinden dışa aktarıldı.",
        "   ===================================================================== */\n",
        `const SOCIAL_ICON_SVGS = ${JSON.stringify(SOCIAL_ICON_SVGS, null, 4)};\n`,
        `const DEFAULT_SITE_CONFIG = ${JSON.stringify(SITE_CONFIG, null, 4)};\n`,
        `const FORTY_HADITHS = ${JSON.stringify(getHadiths(), null, 4)};\n`,
        `const VISUAL_THEMES = ${JSON.stringify(VISUAL_THEMES, null, 4)};\n`,
        `const METRO_ACCENTS = ${JSON.stringify(METRO_ACCENTS, null, 4)};\n`
    ].join("\n");
    DATA_JS_CONSTS.forEach(name => {
        if (!source.includes(`const ${name} = `)) throw new Error(`Eksik sabit: ${name}`);
    });
    const token = ghGetToken();
    if (token && source.includes(token)) throw new Error("Güvenlik: token içeriği tespit edildi, çıktı iptal edildi.");
    return source;
}

function exportDataJs() {
    try {
        downloadFile(buildDataJsSource(), "data.js", "application/javascript;charset=utf-8");
        showToast("Güncel data.js indirildi. Dosyayı proje klasöründe değiştirmeniz yeterlidir.");
    } catch (err) {
        showToast("data.js oluşturulurken hata oluştu: " + (err?.message || "bilinmeyen hata"));
    }
}

/* ---- 10c. GitHub Contents API otomatik yayın motoru (token yalnızca localStorage) ---- */
const GH_CFG_KEY = "seb_gh_publish_v1";
const GH_TOKEN_KEY = "seb_gh_token";
const GH_DEFAULTS = { owner: "sabanefebenzil", repo: "sabanefebenzil.github.io", branch: "main", path: "data.js", auto: false };
const BLOG_IMG_LIMIT = 150 * 1024;
let ghAutoTimer = null, ghPending = false;

function ghGetSettings() {
    let saved = {};
    try { saved = JSON.parse(store.get(GH_CFG_KEY, "{}")) || {}; } catch {}
    return { ...GH_DEFAULTS, ...saved, path: "data.js" };
}
const ghGetToken = () => String(store.get(GH_TOKEN_KEY, "") || "").trim();
const ghHasToken = () => Boolean(ghGetToken());
const ghLockAttr = () => (state.ghBusy ? "disabled" : "");

function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
}

function ghSetBusy(busy) {
    state.ghBusy = busy;
    $$(".gh-lock-btn").forEach(b => { b.disabled = busy; b.style.opacity = busy ? "0.55" : ""; });
    const st = $("gh-status");
    if (st && busy) st.textContent = "⏳ GitHub ile işlem yapılıyor, lütfen bekleyin...";
    if (!busy && ghPending) { ghPending = false; ghScheduleAutoPublish(); }
}

function ghStatus(msg) {
    const st = $("gh-status");
    if (st) st.textContent = msg;
}

function ghErrorMessage(status) {
    switch (status) {
        case 401: return "401 — Token geçersiz, süresi dolmuş veya iptal edilmiş. Yeni bir token oluşturup tekrar kaydedin.";
        case 403: return "403 — Token bu repoda yazma iznine sahip değil (Contents: Read and write gerekli) ya da GitHub istek limiti aşıldı.";
        case 404: return "404 — Repo, branch veya dosya bulunamadı ya da token bu repoya erişemiyor. Owner / Repo / Branch alanlarını ve token yetkisini kontrol edin.";
        case 409: return "409 — Çakışma: dosya siz işlem yaparken GitHub'da değişti (sha uyuşmazlığı). Birkaç saniye sonra tekrar deneyin.";
        case 422: return "422 — GitHub isteği reddetti (dosya zaten var veya içerik geçersiz).";
        default: return `GitHub hatası (HTTP ${status}). Daha sonra tekrar deneyin.`;
    }
}

function ghError(status, message) {
    const err = new Error(message);
    err.status = status;
    return err;
}

async function ghFetch(url, method = "GET", body = null) {
    const token = ghGetToken();
    if (!token) throw ghError(0, "Önce GitHub token'ını girip kaydedin (yalnızca bu tarayıcıda saklanır).");
    let res;
    try {
        res = await fetch(url, {
            method,
            headers: {
                "Accept": "application/vnd.github+json",
                "Authorization": `Bearer ${token}`,
                "X-GitHub-Api-Version": "2022-11-28",
                ...(body ? { "Content-Type": "application/json" } : {})
            },
            body: body ? JSON.stringify(body) : undefined,
            cache: "no-store"
        });
    } catch {
        throw ghError(0, "GitHub'a ulaşılamadı. İnternet bağlantınızı kontrol edin.");
    }
    if (!res.ok) throw ghError(res.status, ghErrorMessage(res.status));
    return res.json();
}

function ghContentsUrl(cfg, path, withRef) {
    const enc = s => String(s).split("/").map(encodeURIComponent).join("/");
    return `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${enc(path)}` +
        (withRef ? `?ref=${encodeURIComponent(cfg.branch)}` : "");
}

function ghSaveSettings(silent) {
    const val = id => ($(id)?.value || "").trim();
    const cfg = {
        owner: val("gh-owner") || GH_DEFAULTS.owner,
        repo: val("gh-repo") || GH_DEFAULTS.repo,
        branch: val("gh-branch") || GH_DEFAULTS.branch,
        path: "data.js",
        auto: Boolean($("gh-auto")?.checked)
    };
    if (!/^[\w.-]+$/.test(cfg.owner) || !/^[\w.-]+$/.test(cfg.repo) || !/^[\w./-]+$/.test(cfg.branch)) {
        showToast("Owner / Repo / Branch geçersiz karakter içeriyor.");
        return null;
    }
    store.set(GH_CFG_KEY, JSON.stringify(cfg));
    const tk = val("gh-token");
    if (tk) { store.set(GH_TOKEN_KEY, tk); $("gh-token").value = ""; }
    if (!silent) { showToast("GitHub yayın ayarları kaydedildi."); renderAdminModal(); }
    return cfg;
}

function ghToggleAuto(el) {
    if (el.checked && !ghHasToken() && !($("gh-token")?.value || "").trim()) {
        el.checked = false;
        return showToast("Otomatik yayın için önce token girip kaydedin.");
    }
    ghSaveSettings(true);
    showToast(el.checked ? "Otomatik yayın açıldı: her kayıttan sonra data.js GitHub'a gönderilir." : "Otomatik yayın kapatıldı.");
}

function ghClearToken() {
    store.del(GH_TOKEN_KEY);
    const cfg = ghGetSettings();
    store.set(GH_CFG_KEY, JSON.stringify({ ...cfg, auto: false }));
    clearTimeout(ghAutoTimer);
    showToast("Token temizlendi; otomatik yayın kapatıldı.");
    renderAdminModal();
}

async function ghTestConnection() {
    if (state.ghBusy) return;
    const cfg = ghSaveSettings(true);
    if (!cfg) return;
    ghSetBusy(true);
    try {
        const meta = await ghFetch(ghContentsUrl(cfg, cfg.path, true));
        if (!meta?.sha) throw ghError(404, ghErrorMessage(404));
        let canPush = true;
        try {
            const repo = await ghFetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`);
            if (repo?.permissions && repo.permissions.push === false) canPush = false;
        } catch {}
        ghStatus(canPush
            ? `✓ Bağlantı başarılı: ${cfg.owner}/${cfg.repo} · ${cfg.branch} · ${cfg.path} (sha ${meta.sha.slice(0, 7)})`
            : "⚠ Repoya erişildi fakat token'da yazma izni görünmüyor (Contents: Read and write gerekli).");
    } catch (err) {
        ghStatus("⚠ " + (err.message || "Bağlantı testi başarısız."));
    } finally {
        ghSetBusy(false);
    }
}

async function ghPublishDataJs() {
    if (state.ghBusy) { ghPending = true; return false; }
    const cfg = ghGetSettings();
    ghSetBusy(true);
    try {
        const content = utf8ToBase64(buildDataJsSource());
        let result = null;
        for (let attempt = 0; attempt < 2 && !result; attempt++) {
            const meta = await ghFetch(ghContentsUrl(cfg, cfg.path, true));
            if (!meta?.sha) throw ghError(404, ghErrorMessage(404));
            try {
                result = await ghFetch(ghContentsUrl(cfg, cfg.path, false), "PUT", {
                    message: `Admin Paneli: data.js güncellendi (${new Date().toISOString()})`,
                    content, sha: meta.sha, branch: cfg.branch
                });
            } catch (err) {
                if (err.status !== 409 || attempt === 1) throw err;
            }
        }
        const msg = `✓ data.js GitHub'a yayınlandı (${String(result?.commit?.sha || "").slice(0, 7)}). Sayfa 1-2 dk içinde güncellenir.`;
        showToast(msg);
        ghStatus(msg);
        return true;
    } catch (err) {
        const msg = "⚠ " + (err.message || "Yayın başarısız.");
        showToast(msg);
        ghStatus(msg);
        return false;
    } finally {
        ghSetBusy(false);
    }
}

function ghManualPublish() {
    if (state.ghBusy) return;
    if ($("gh-owner") && !ghSaveSettings(true)) return;
    if (!ghHasToken()) return showToast("Yayınlamak için önce GitHub token'ını girip kaydedin.");
    ghPublishDataJs();
}

function ghScheduleAutoPublish() {
    if (!ghGetSettings().auto || !ghHasToken()) return;
    clearTimeout(ghAutoTimer);
    ghAutoTimer = setTimeout(() => { ghPublishDataJs(); }, 1800);
}

async function ghUploadBlogCover() {
    if (state.ghBusy) return;
    if (!ghHasToken()) return showToast("Görsel yüklemek için GitHub token'ı gerekli.");
    const b64 = (state.uploadedBlogImage || "").split(",")[1];
    if (!b64) return showToast("Önce bir kapak fotoğrafı seçin.");
    const cfg = ghGetSettings();
    const path = `assets/blog/blog-${Date.now()}.jpg`;
    ghSetBusy(true);
    try {
        await ghFetch(ghContentsUrl(cfg, path, false), "PUT", {
            message: `Admin Paneli: blog kapak görseli (${path})`, content: b64, branch: cfg.branch
        });
        state.uploadedBlogImage = "";
        const inp = $("ab-image");
        if (inp) inp.value = path;
        showToast(`✓ Görsel yüklendi: ${path}. Yazıyı kaydedince göreli yol kullanılır (Pages yayını 1-2 dk sürebilir).`);
    } catch (err) {
        showToast("⚠ " + (err.message || "Görsel yüklenemedi."));
    } finally {
        ghSetBusy(false);
    }
}

async function compressBlogCover(file) {
    let out = "";
    for (const [w, q] of [[900, 0.78], [760, 0.66], [640, 0.56], [520, 0.5]]) {
        out = await compressImage(file, w, q);
        if (out.length * 0.75 <= BLOG_IMG_LIMIT) break;
    }
    const bytes = out.length * 0.75, kb = Math.round(bytes / 1024);
    const info = $("ab-img-size");
    if (info) info.textContent = `Hazırlanan kapak: ~${kb} KB`;
    if (bytes > BLOG_IMG_LIMIT) showToast(`⚠ Kapak ~${kb} KB; data.js çok şişer. Daha küçük görsel seçin veya token ile assets/blog/ altına yükleyin.`);
    return out;
}

function blogImageHelperHtml() {
    return `
        <div class="info-stripe" style="font-size:0.74rem;line-height:1.5;">
            ⚠ <strong>Kapak görseli:</strong> Dosya seçerseniz görsel Base64 olarak <strong>data.js</strong> içine gömülür; ~150 KB üstü sayfayı yavaşlatır (otomatik sıkıştırılır, 900px / JPEG).
            Daha hafif çözüm: URL girin ya da token aktifken aşağıdan <code>assets/blog/</code> altına yükleyin.
            <span id="ab-img-size" class="mono-sm" style="margin-left:6px;"></span>
            ${ghHasToken() ? `<div style="margin-top:6px;"><button type="button" class="metro-flat-btn gh-lock-btn" ${ghLockAttr()} onclick="ghUploadBlogCover()">☁ Seçili görseli assets/blog/ altına yükle</button></div>` : ""}
        </div>`;
}

function ghSettingsPanelHtml() {
    const c = ghGetSettings(), has = ghHasToken(), lock = ghLockAttr();
    const field = (id, label, value, extra = "") => `
        <div><label class="metro-micro" for="${id}">${label}</label>
        <input id="${id}" class="metro-input" style="margin-top:4px;" value="${escapeHtml(value)}" autocomplete="off" ${extra}></div>`;
    return `
        <div style="padding:12px;background:rgba(0,0,0,0.28);border:1px solid rgba(255,255,255,0.18);margin-bottom:6px;">
            <div class="metro-micro" style="margin-bottom:6px;">GitHub Otomatik Yayın (Contents API)</div>
            <p style="font-size:0.76rem;color:rgba(255,255,255,0.72);margin-bottom:8px;">Token yalnızca bu tarayıcının localStorage alanında saklanır; data.js, config.json veya repoya yazılmaz. Önerilen: yalnızca bu repo için fine-grained token · Contents: Read and write. Yayın motoru sadece <strong>data.js</strong> dosyasını günceller.</p>
            <div class="two-col-grid" style="gap:8px;">
                ${field("gh-owner", "Owner", c.owner)}
                ${field("gh-repo", "Repo", c.repo)}
                ${field("gh-branch", "Branch", c.branch)}
                ${field("gh-path", "Path", c.path, "readonly")}
            </div>
            <div style="margin-top:8px;">
                <label class="metro-micro" for="gh-token">Token</label>
                <input type="password" id="gh-token" class="metro-input" style="margin-top:4px;" autocomplete="new-password" placeholder="${has ? "Kayıtlı token var — değiştirmek için yenisini girin" : "github_pat_... veya ghp_..."}">
            </div>
            <label class="row-center" style="font-size:0.82rem;cursor:pointer;margin:10px 0;">
                <input type="checkbox" id="gh-auto" ${c.auto ? "checked" : ""} onchange="ghToggleAuto(this)" style="width:16px;height:16px;accent-color:var(--accent);">
                <span>Kaydettiğimde otomatik yayınla</span>
            </label>
            <div class="row-center flex-wrap">
                <button type="button" class="metro-btn-primary gh-lock-btn" ${lock} onclick="ghSaveSettings(false)">Ayarları Kaydet</button>
                <button type="button" class="metro-flat-btn gh-lock-btn" ${lock} onclick="ghTestConnection()">Bağlantıyı Test Et</button>
                <button type="button" class="metro-btn-danger gh-lock-btn" ${lock} onclick="ghClearToken()">Token'ı Temizle</button>
            </div>
            <div id="gh-status" class="mono-sm" style="margin-top:8px;opacity:0.9;min-height:1em;">${has ? "Token kayıtlı." : "Token girilmedi."}</div>
        </div>`;
}

/* ---- 10d. Tam metin editörü sekmeleri (Site Metinleri, Hakkımda, 40 Hadis, Canlı Akış, Android & EV) ---- */
const ADMIN_TEXT_TABS = {
    texts: "Site Metinleri",
    about: "Hakkımda, Setup & Yetkinlikler",
    hadith: "40 Hadis",
    live: "Canlı Akış",
    androidev: "Android & EV"
};
const adminFieldsCache = {};

function adminTextFields(tab) {
    const F = (path, label, kind = "text") => ({ path, label, kind });
    if (tab === "texts") return [
        F("fullName", "Ad Soyad"), F("monogram", "Monogram"),
        F("subtitle", "Alt Başlık (TR)"), F("subtitleEn", "Alt Başlık (EN)"),
        F("district", "Konum"), F("birthDate", "Doğum Tarihi (YYYY-AA-GG)"), F("email", "E-posta"),
        F("footerText", "Alt Bilgi (Footer)"),
        F("contactIntro", "İletişim Girişi (TR)", "area"), F("contactIntroEn", "İletişim Girişi (EN)", "area"),
        F("siteTexts.tr", "Arayüz Metinleri — TR (JSON)", "json"), F("siteTexts.en", "Arayüz Metinleri — EN (JSON)", "json")
    ];
    if (tab === "about") return [
        F("aboutNickname", "Takma Ad"), F("aboutMetaTr", "Meta Satırı (TR)"), F("aboutMetaEn", "Meta Satırı (EN)"),
        F("aboutLead", "Giriş Metni (TR)", "area"), F("aboutLeadEn", "Giriş Metni (EN)", "area"),
        F("bioParagraphs", "Biyografi Paragrafları — TR (JSON)", "json"), F("bioParagraphsEn", "Biyografi Paragrafları — EN (JSON)", "json"),
        F("aboutCards", "Hakkımda Kartları (JSON)", "json"),
        F("setupCards", "Setup Kartları (JSON)", "json"), F("setupLiveSlides", "Setup Canlı Kutucuk Slaytları (JSON)", "json"),
        F("skills", "Yetkinlikler — TR (JSON)", "json"), F("skillsEn", "Yetkinlikler — EN (JSON)", "json")
    ];
    if (tab === "hadith") return [{ path: "hadiths", label: "40 Hadis Listesi (JSON dizi)", kind: "json", get: () => getHadiths() }];
    if (tab === "live") return [
        F("nptechYoutube", "@nptechtr Kanal & Video Akışı (JSON)", "json"),
        F("xPosts", "X Paylaşımları (JSON)", "json"),
        F("weather", "Hava Durumu Ayarları (JSON)", "json")
    ];
    if (tab === "androidev") return Object.keys(SITE_CONFIG).filter(k => /^(android|ev)/i.test(k)).map(k => F(k, `${k} (JSON)`, "json"));
    return [];
}

const adminPathGet = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);

function adminPathSet(obj, path, val) {
    const keys = path.split(".");
    if (keys.some(k => k === "__proto__" || k === "constructor" || k === "prototype")) return;
    const last = keys.pop();
    const target = keys.reduce((o, k) => (o[k] == null || typeof o[k] !== "object" ? (o[k] = {}) : o[k]), obj);
    if (val === undefined) delete target[last]; else target[last] = val;
}

function renderAdminTextTab(tab) {
    const fields = adminTextFields(tab);
    adminFieldsCache[tab] = fields;
    const saveBtn = `<button type="button" class="metro-btn-primary gh-lock-btn" onclick="adminSaveTextTab('${escapeHtml(tab)}')">💾 Bu Sekmeyi Kaydet</button>`;
    if (!fields.length) return `<p class="metro-micro">Bu sekmede düzenlenecek alan bulunamadı.</p>`;
    return `
        <div class="row-between flex-wrap" style="margin-bottom:10px;">
            <div class="metro-micro">${escapeHtml(ADMIN_TEXT_TABS[tab])} — tüm metinler düzenlenebilir</div>
            ${saveBtn}
        </div>
        <p style="font-size:0.75rem;color:rgba(255,255,255,0.7);margin-bottom:10px;">JSON alanlarında geçerli JSON yazın; boş bırakılan JSON alanı silinir. Kayıt yapılmadan sekme değiştirilirse düzenlemeler kaybolur.</p>
        ${fields.map((f, i) => {
            const raw = f.get ? f.get() : adminPathGet(SITE_CONFIG, f.path);
            const v = f.kind === "json" ? (raw === undefined ? "" : JSON.stringify(raw, null, 2)) : String(raw ?? "");
            const id = `adt-${escapeHtml(tab)}-${i}`;
            const control = f.kind === "text"
                ? `<input id="${id}" class="metro-input" style="margin-top:4px;" value="${escapeHtml(v)}">`
                : `<textarea id="${id}" rows="${f.kind === "json" ? 12 : 4}" spellcheck="false" class="metro-textarea" style="margin-top:4px;${f.kind === "json" ? "font-family:ui-monospace,Consolas,monospace;font-size:0.76rem;line-height:1.5;" : ""}">${escapeHtml(v)}</textarea>`;
            return `<div style="margin-bottom:12px;"><label class="metro-micro" for="${id}">${escapeHtml(f.label)} <span class="mono-sm" style="opacity:0.55;">${escapeHtml(f.path)}</span></label>${control}</div>`;
        }).join("")}
        <div class="row-center">${saveBtn}</div>`;
}

function adminSaveTextTab(tab) {
    const fields = adminFieldsCache[tab] || [];
    const updates = [];
    for (let i = 0; i < fields.length; i++) {
        const f = fields[i], el = $(`adt-${tab}-${i}`);
        if (!el) continue;
        let val = f.kind === "text" ? el.value.trim() : el.value;
        if (f.kind === "json") {
            if (!val.trim()) val = undefined;
            else {
                try { val = JSON.parse(val); } catch (err) {
                    return showToast(`JSON hatası — ${f.label}: ${err.message}`);
                }
            }
            if (f.path === "hadiths" && (!Array.isArray(val) || !val.length)) return showToast("Hadis listesi boş olmayan bir JSON dizisi olmalı.");
        }
        updates.push([f, val]);
    }
    updates.forEach(([f, val]) => adminPathSet(SITE_CONFIG, f.path, val));
    try { applyLanguage(state.lang, false); } catch {}
    const hadiths = updates.find(([f]) => f.path === "hadiths");
    const extra = hadiths && hadiths[1].length !== 40 ? ` (uyarı: ${hadiths[1].length} hadis var, 40 bekleniyordu)` : "";
    syncAllViewsAfterEdit(`${ADMIN_TEXT_TABS[tab]} kaydedildi${extra}.`);
}

function openAdminBlogShortcut() {
    state.adminTab = "blog";
    openAdminModal();
    try { history.replaceState(null, "", location.pathname + location.search); } catch {}
}

function openAdminNewsShortcut() {
    state.adminTab = "news";
    openAdminModal();
    try { history.replaceState(null, "", location.pathname + location.search); } catch {}
}

function downloadConfigJson() {
    delete SITE_CONFIG.xFeed;
    downloadFile(JSON.stringify(SITE_CONFIG, null, 2), "config.json", "application/json");
    showToast("config.json yedeği indirildi.");
}

function handleResetDefaults() {
    if (!state.confirmResetStep) { state.confirmResetStep = true; return renderAdminModal(); }
    state.confirmResetStep = false;
    SITE_CONFIG = clone(DEFAULT_SITE_CONFIG);
    store.del("seb_metro_config_v1");
    syncAllViewsAfterEdit("Site ayarları varsayılana sıfırlandı.");
}

/* =====================================================================
   11. YATAY METRO START SCREEN GRUP & YUMUŞAK WHEEL KAYDIRMA MOTORU
   ===================================================================== */
const horizontalMetro = {
    grid: null,
    targetX: 0,
    rafId: null,
    bound: false,

    setupGroups() {
        const grid = document.querySelector("#home-view .hub-grid");
        if (!grid || grid.dataset.metroGrouped === "1") return;

        const sections = grid.querySelectorAll(":scope > section");
        if (sections.length < 2) return;

        const [leftSec, rightSec] = sections;
        const mkGroup = (modClass, label) => {
            const sec = document.createElement("section");
            sec.className = `metro-group metro-group--${modClass}`;
            sec.setAttribute("aria-label", label);
            return sec;
        };

        const whoamiBox = leftSec.querySelector("#whoami-bio-box");
        const whoamiHead = whoamiBox?.previousElementSibling;
        const aiHomeBox = leftSec.querySelector("#ai-home-box");
        const jumpGrid = leftSec.querySelector(".jump-grid");
        const jumpHead = jumpGrid?.previousElementSibling;
        const sysinfoTile = leftSec.querySelector(".sysinfo-wide-tile");
        const socialGrid = leftSec.querySelector("#home-social-grid");
        const socialHead = socialGrid?.previousElementSibling;
        const metaLine = leftSec.querySelector(".hub-meta-line");

        const topLiveRow = rightSec.querySelector(".top-live-row");
        const liveHead = topLiveRow?.previousElementSibling;
        const weatherTile = rightSec.querySelector("#weather-live-tile");
        const ytmTile = rightSec.querySelector(".tile-ytm");
        const feedsGrid = rightSec.querySelector(".live-tiles-grid");
        const nptechTile = rightSec.querySelector("#nptech-live-tile");

        const g1 = mkGroup("whoami", "Hakkımda");
        [whoamiHead, whoamiBox, aiHomeBox, metaLine].forEach(el => el && g1.appendChild(el));

        const g2 = mkGroup("jump", "Hızlı Erişim ve Sistem");
        [jumpHead, jumpGrid, sysinfoTile].forEach(el => el && g2.appendChild(el));

        const g3 = mkGroup("social", "Sosyal Ağlar ve Steam");
        [socialHead, socialGrid].forEach(el => el && g3.appendChild(el));

        const g4 = mkGroup("live", "Canlı Kutucuklar, Hava Durumu ve Müzik");
        [liveHead, topLiveRow, weatherTile, ytmTile].forEach(el => el && g4.appendChild(el));

        const g5 = mkGroup("feeds", "GitHub ve nptech Akışı");
        const feedsHead = document.createElement("div");
        feedsHead.className = "row-between";
        feedsHead.style.marginBottom = "11px";
        feedsHead.innerHTML = `<h2 class="metro-section-head" id="feeds-head-title" style="margin-bottom:0;">${escapeHtml(t("feedsHead"))}</h2><span class="metro-micro" id="feeds-sub-label">${escapeHtml(t("feedsSub"))}</span>`;
        g5.appendChild(feedsHead);
        if (feedsGrid) g5.appendChild(feedsGrid);
        if (nptechTile) g5.appendChild(nptechTile);

        grid.innerHTML = "";
        [g4, g1, g2, g3, g5].forEach(g => grid.appendChild(g));
        grid.dataset.metroGrouped = "1";
        this.grid = grid;
    },

    canScrollHorizontally() {
        return Boolean(
            this.grid &&
            state.view === "home" &&
            window.innerWidth > 980 &&
            !state.charmsOpen &&
            !state.aiDrawerOpen &&
            $("metro-modal-backdrop")?.classList.contains("hidden") &&
            this.grid.scrollWidth > this.grid.clientWidth + 4
        );
    },

    scrollByDelta(delta) {
        if (!this.grid) return;
        const maxScroll = Math.max(0, this.grid.scrollWidth - this.grid.clientWidth);

        if (state.lowEnd) {
            this.grid.scrollLeft = Math.max(0, Math.min(maxScroll, this.grid.scrollLeft + delta));
            this.targetX = this.grid.scrollLeft;
            return;
        }

        if (!this.rafId) this.targetX = this.grid.scrollLeft;
        this.targetX = Math.max(0, Math.min(maxScroll, this.targetX + delta));

        if (!this.rafId) {
            const animate = () => {
                if (!this.grid || state.lowEnd || state.view !== "home") {
                    this.rafId = null;
                    return;
                }
                const diff = this.targetX - this.grid.scrollLeft;
                if (Math.abs(diff) < 0.6) {
                    this.grid.scrollLeft = this.targetX;
                    this.rafId = null;
                    return;
                }
                this.grid.scrollLeft += diff * 0.16;
                this.rafId = requestAnimationFrame(animate);
            };
            this.rafId = requestAnimationFrame(animate);
        }
    },

    bindEvents() {
        if (this.bound) return;
        this.bound = true;

        window.addEventListener("wheel", e => {
            if (!this.canScrollHorizontally()) return;
            if (e.target.closest?.(".charms-pane, .metro-modal-box, .ai-drawer-box, textarea, select")) return;

            const factor = e.deltaMode === 1 ? 32 : (e.deltaMode === 2 ? window.innerWidth * 0.8 : 1);
            const rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
            if (!rawDelta) return;

            e.preventDefault();
            this.scrollByDelta(rawDelta * factor * 1.15);
        }, { passive: false });

        document.addEventListener("keydown", e => {
            if (!this.canScrollHorizontally()) return;
            const tag = document.activeElement?.tagName;
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

            if (e.key === "ArrowRight") {
                e.preventDefault();
                this.scrollByDelta(360);
            } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                this.scrollByDelta(-360);
            }
        });
    },

    init() {
        this.setupGroups();
        this.bindEvents();
        document.body.classList.toggle("metro-home-desktop", state.view === "home");
    }
};

/* =====================================================================
   11b. FAZ 9B: HİBRİT AI KUTUCUĞU (EŞLEŞTİRME, DUCK.AI & ADMIN)
   ===================================================================== */
function getAiConfig() {
    const def = DEFAULT_SITE_CONFIG.aiAssistant || {};
    const cur = SITE_CONFIG.aiAssistant || {};
    return {
        enabled: cur.enabled !== false,
        title: cur.title || def.title || "Hibrit AI Kutucuğu",
        placeholder: cur.placeholder || def.placeholder || "Bir soru sor...",
        duckUrl: cur.duckUrl || def.duckUrl || "https://duck.ai",
        minMatchScore: Math.max(1, Number(cur.minMatchScore ?? def.minMatchScore ?? 1) || 1),
        quickChips: Array.isArray(cur.quickChips) ? cur.quickChips : (def.quickChips || []),
        rules: Array.isArray(cur.rules) ? cur.rules : (def.rules || [])
    };
}

function normalizeAiText(str) {
    return String(str || "")
        .toLocaleLowerCase("tr-TR")
        .replace(/ı/g, "i")
        .replace(/ş/g, "s")
        .replace(/ğ/g, "g")
        .replace(/ü/g, "u")
        .replace(/ö/g, "o")
        .replace(/ç/g, "c")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\s]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function matchAiRule(query, cfg = getAiConfig()) {
    const qNorm = normalizeAiText(query);
    if (!qNorm) return null;
    const qTokens = new Set(qNorm.split(" ").filter(Boolean));
    const minScore = Math.max(1, Number(cfg.minMatchScore) || 1);
    let best = null;

    for (const rule of (cfg.rules || [])) {
        const kws = (Array.isArray(rule.keywords) ? rule.keywords : [])
            .map(normalizeAiText)
            .filter(Boolean);
        if (!kws.length) continue;

        const mode = rule.matchMode === "all" || rule.matchMode === "exact" ? rule.matchMode : "any";
        let matched = false;
        let score = 0;
        let isExact = 0;

        if (mode === "exact") {
            if (kws.some(kw => qNorm === kw)) {
                matched = true;
                isExact = 1;
                score = 100;
            }
        } else {
            let hits = 0;
            for (const kw of kws) {
                const hit = kw.includes(" ")
                    ? qNorm.includes(kw)
                    : (qTokens.has(kw) || (kw.length >= 3 && qNorm.includes(kw)));
                if (hit) hits++;
            }
            if (mode === "all") {
                matched = hits === kws.length && hits >= minScore;
                score = hits * 2;
            } else {
                matched = hits >= minScore;
                score = hits;
            }
        }

        if (!matched) continue;
        const priority = Number(rule.priority) || 0;
        if (
            !best ||
            isExact > best.isExact ||
            (isExact === best.isExact && priority > best.priority) ||
            (isExact === best.isExact && priority === best.priority && score > best.score)
        ) {
            best = { rule, score, priority, isExact, mode };
        }
    }
    return best;
}

function resolveAiPlaceholders(template) {
    const now = new Date();
    let timeStr = "";
    try {
        const tPart = istanbulTimeFmt.format(now);
        const dPart = (isEn() ? istanbulDateFmtEn : istanbulDateFmtTr).format(now);
        timeStr = `${tPart} · ${dPart}`;
    } catch {
        timeStr = now.toLocaleTimeString("tr-TR");
    }

    const temp = Math.round(state.weatherTemp);
    const feels = Math.round(state.weatherFeels);
    const hum = Math.round(state.weatherHumidity);
    const weatherStr = `${temp}°C, ${state.weatherDesc} (hissedilen ${feels}°C, nem %${hum})`;

    const hadiths = getHadiths();
    const h = hadiths[state.todayHadithIdx % hadiths.length];
    const hadithStr = h ? `${h.title} — “${h.text}” (${h.source})` : "";

    const post = (SITE_CONFIG.blogPosts || [])[0];
    const latestPostStr = post ? `${post.title} (${post.day} ${post.month} ${post.year} · ${post.category})` : "Henüz blog yazısı yok.";

    const pubBrief = window.NewsProvider ? window.NewsProvider.getPublishedItems(state.newsDoc)[0] : null;
    const xFirst = (SITE_CONFIG.xPosts || [])[0];
    const ytFirst = (SITE_CONFIG.nptechYoutube?.videos || [])[0];
    const latestNewsStr = pubBrief
        ? `${pubBrief.title} (${pubBrief.date})${pubBrief.highlights?.[0]?.title ? " — " + pubBrief.highlights[0].title : ""}`
        : (xFirst?.text || ytFirst?.title || "Güncel duyuru bulunmuyor.");

    const map = {
        WEATHER: weatherStr,
        HADITH: hadithStr,
        LATEST_POST: latestPostStr,
        LATEST_NEWS: latestNewsStr,
        TIME: timeStr
    };

    return String(template || "").replace(/\{\{(WEATHER|HADITH|LATEST_POST|LATEST_NEWS|TIME)\}\}/g, (_, key) => map[key] ?? "");
}

function fallbackCopyTextarea(text) {
    try {
        const ta = document.createElement("textarea");
        ta.value = String(text || "");
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0;";
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        const ok = document.execCommand("copy");
        ta.remove();
        return ok;
    } catch {
        return false;
    }
}

function copyAiTextSync(text) {
    const val = String(text || "");
    if (!val) return false;
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(val).catch(() => fallbackCopyTextarea(val));
        return true;
    }
    return fallbackCopyTextarea(val);
}

function renderAiHomeWidget() {
    const box = $("ai-home-box");
    if (!box) return;
    const cfg = getAiConfig();
    box.classList.toggle("hidden", !cfg.enabled);
    if (!cfg.enabled) return;

    if ($("ai-home-title")) $("ai-home-title").textContent = cfg.title;
    if ($("ai-home-input")) $("ai-home-input").placeholder = cfg.placeholder;
    if ($("ai-history-btn")) {
        const count = state.aiHistory.length;
        $("ai-history-btn").textContent = count ? `Geçmiş (${count})` : "Geçmiş";
    }

    const chipsHtml = (cfg.quickChips || []).slice(0, 4).map((ch, idx) =>
        `<button type="button" class="ai-chip-btn" onclick="askAiChip(${idx})">${escapeHtml(ch)}</button>`
    ).join("");
    if ($("ai-home-chips")) $("ai-home-chips").innerHTML = chipsHtml;
    if ($("ai-drawer-chips")) $("ai-drawer-chips").innerHTML = chipsHtml;
}

function openAiDrawer() {
    state.aiDrawerOpen = true;
    const bd = $("ai-drawer-backdrop");
    if (bd) {
        bd.classList.remove("hidden");
        bd.setAttribute("aria-hidden", "false");
    }
    renderAiDrawer();
    setTimeout(() => $("ai-drawer-input")?.focus(), 40);
}

function closeAiDrawer() {
    state.aiDrawerOpen = false;
    const bd = $("ai-drawer-backdrop");
    if (bd) {
        bd.classList.add("hidden");
        bd.setAttribute("aria-hidden", "true");
    }
}

function clearAiHistory() {
    state.aiHistory = [];
    renderAiHomeWidget();
    renderAiDrawer();
    showToast("AI konuşma geçmişi temizlendi.");
}

function renderAiDrawer() {
    const cfg = getAiConfig();
    if ($("ai-drawer-title")) $("ai-drawer-title").textContent = cfg.title;
    if ($("ai-drawer-input")) $("ai-drawer-input").placeholder = cfg.placeholder;
    const body = $("ai-drawer-body");
    if (!body) return;

    if (!state.aiHistory.length) {
        body.innerHTML = `
            <div class="ai-msg-bot">
                <div class="metro-micro" style="color:var(--accent-light);margin-bottom:5px;">Hazır · Sunucusuz Hibrit Motor</div>
                <p style="color:var(--text-secondary);">Site içi konular (hava durumu, 40 hadis, setup, 51 oyun, blog, araçlar) yerel kurallarla anında yanıtlanır. Eşleşme bulunmayan sorular panoya kopyalanır ve doğrudan Duck.ai'da açılır.</p>
            </div>`;
        return;
    }

    body.innerHTML = state.aiHistory.map((item, idx) => {
        const answerHtml = escapeHtml(item.answer).replace(/\n/g, "<br>");
        let actionBtn = "";
        if (item.matched && item.actionLabel && item.actionUrl) {
            const url = item.actionUrl.trim();
            if (url.startsWith("#")) {
                actionBtn = `<button type="button" class="metro-btn-primary" style="padding:5px 11px;font-size:0.74rem;" onclick="handleAiAction('${escapeHtml(url).replace(/'/g, "\\'")}')">${escapeHtml(item.actionLabel)}</button>`;
            } else {
                const ext = /^https?:\/\//i.test(url);
                actionBtn = `<a href="${escapeHtml(url)}" ${ext ? 'target="_blank" rel="noopener noreferrer"' : ""} class="metro-btn-primary" style="padding:5px 11px;font-size:0.74rem;display:inline-flex;align-items:center;" onclick="closeAiDrawer()">${escapeHtml(item.actionLabel)}</a>`;
            }
        }

        const buttonsHtml = item.matched
            ? `${actionBtn}
               <button type="button" class="metro-flat-btn xs" onclick="openAiInDuck(${idx})">Duck.ai'a Aktar ↗</button>
               <button type="button" class="metro-flat-btn xs" onclick="copyAiQuestion(${idx})">Tekrar Kopyala</button>`
            : `<button type="button" class="metro-btn-primary" style="padding:5px 11px;font-size:0.74rem;" onclick="openAiInDuck(${idx})">Duck.ai'da Aç ↗</button>
               <button type="button" class="metro-flat-btn xs" onclick="copyAiQuestion(${idx})">Tekrar Kopyala</button>`;

        return `
            <div class="ai-turn">
                <div class="ai-msg-user">${escapeHtml(item.question)}</div>
                <div class="ai-msg-bot ${item.matched ? "" : "is-fallback"}">
                    <div class="row-between" style="margin-bottom:5px;">
                        <span class="metro-micro" style="color:${item.matched ? "var(--accent-light)" : "#fbbf24"};">
                            ${item.matched ? escapeHtml(item.ruleTitle) : "Yerel Eşleşme Yok · Duck.ai"}
                        </span>
                        <span class="mono-sm" style="opacity:0.62;">${escapeHtml(item.time)}</span>
                    </div>
                    <div style="color:var(--text-secondary);">${answerHtml}</div>
                    <div class="ai-msg-actions">${buttonsHtml}</div>
                </div>
            </div>`;
    }).join("");

    body.scrollTop = body.scrollHeight;
}

function handleAiAction(url) {
    const target = String(url || "").replace(/^#/, "").trim().toLowerCase();
    closeAiDrawer();
    if (target === "blog") {
        window.location.href = "blog.html";
    } else if (target === "news") {
        window.location.href = "news.html";
    } else if (target === "home" || VALID_SUBPAGES.has(target)) {
        navigateTo(target);
    }
}

function openAiInDuck(idx) {
    const item = state.aiHistory[idx];
    const cfg = getAiConfig();
    if (item?.question) copyAiTextSync(item.question);
    const win = window.open(cfg.duckUrl, "_blank", "noopener,noreferrer");
    showToast(win
        ? "Soru panoya kopyalandı, Duck.ai yeni sekmede açıldı (Ctrl+V ile yapıştır)."
        : "Soru panoya kopyalandı. Tarayıcı popup'ı engellediyse Duck.ai'da Aç'a tekrar tıklayın.");
}

function copyAiQuestion(idx) {
    const item = state.aiHistory[idx];
    if (!item?.question) return;
    copyAiTextSync(item.question);
    showToast("Soru tekrar panoya kopyalandı.");
}

function askAiQuestion(rawQ) {
    const question = String(rawQ || "").trim();
    if (!question) return;

    const cfg = getAiConfig();
    const match = matchAiRule(question, cfg);
    const nowStr = new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

    if (match) {
        const answer = resolveAiPlaceholders(match.rule.answer);
        state.aiHistory.push({
            question,
            matched: true,
            ruleTitle: match.rule.title || "Yerel Yanıt",
            answer,
            actionLabel: match.rule.actionLabel || "",
            actionUrl: match.rule.actionUrl || "",
            time: nowStr
        });
    } else {
        copyAiTextSync(question);
        const win = window.open(cfg.duckUrl, "_blank", "noopener,noreferrer");
        state.aiHistory.push({
            question,
            matched: false,
            ruleTitle: "",
            answer: win
                ? "Bu soru için yerel bir kural bulunamadı. Sorun panoya kopyalandı ve Duck.ai yeni sekmede açıldı — oraya yapıştırıp (Ctrl+V) devam edebilirsin."
                : "Bu soru için yerel bir kural bulunamadı. Sorun panoya kopyalandı; tarayıcı yeni sekmeyi engellediyse aşağıdaki 'Duck.ai'da Aç' düğmesine tıkla.",
            actionLabel: "",
            actionUrl: "",
            time: nowStr
        });
        showToast(win ? "Soru kopyalandı ve Duck.ai açıldı." : "Soru panoya kopyalandı (Duck.ai'da Aç düğmesini kullanın).");
    }

    if (state.aiHistory.length > 24) state.aiHistory.shift();
    renderAiHomeWidget();
    openAiDrawer();
}

function handleAiSubmit(e, source) {
    e.preventDefault();
    const inp = $(source === "drawer" ? "ai-drawer-input" : "ai-home-input");
    const q = (inp?.value || "").trim();
    if (!q) return;
    if (inp) inp.value = "";
    askAiQuestion(q);
}

function askAiChip(idx) {
    const cfg = getAiConfig();
    const q = cfg.quickChips[idx];
    if (q) askAiQuestion(q);
}

function buildAiTestHtml(query) {
    const q = String(query || "").trim();
    if (!q) return `<span class="mono-sm" style="opacity:0.68;">Test etmek için yukarıya örnek bir soru yazın.</span>`;
    const cfg = getAiConfig();
    const qNorm = normalizeAiText(q);
    const match = matchAiRule(q, cfg);
    if (!match) {
        return `<div class="mono-sm" style="color:#fbbf24;">Eşleşme yok → Panoya kopyalanır ve ${escapeHtml(cfg.duckUrl)} açılır.</div>
                <div class="mono-sm" style="opacity:0.65;margin-top:3px;">Normalize: ${escapeHtml(qNorm || "(boş)")}</div>`;
    }
    const preview = escapeHtml(resolveAiPlaceholders(match.rule.answer)).replace(/\n/g, "<br>");
    return `<div class="mono-sm" style="color:#6ee7b7;">✓ Eşleşti: <strong>${escapeHtml(match.rule.title)}</strong> · Öncelik: ${match.priority} · Skor: ${match.score} · Mod: ${escapeHtml(match.mode)}</div>
            <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:5px;line-height:1.45;">${preview}</div>`;
}

function adminRunAiTest(query) {
    state.adminAiTestQuery = String(query || "");
    const out = $("adm-ai-test-result");
    if (out) out.innerHTML = buildAiTestHtml(state.adminAiTestQuery);
}

function renderAdminAiTab() {
    const cfg = getAiConfig();
    const rules = cfg.rules || [];
    const edit = rules.find(r => r.id === state.adminEditAiRuleId);
    const sortedRules = [...rules].sort((a, b) => (Number(b.priority) || 0) - (Number(a.priority) || 0));

    return `
        <div class="row-between flex-wrap" style="margin-bottom:10px;">
            <div class="metro-micro">Hibrit AI Kutucuğu — Yerel Kurallar &amp; Duck.ai Ayarları</div>
            <button type="button" class="metro-flat-btn xs gh-lock-btn" ${ghLockAttr()} onclick="ghManualPublish()">☁ data.js'i GitHub'a Yayınla</button>
        </div>

        <form onsubmit="adminSaveAiSettings(event)" style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
            <label class="row-center" style="font-size:0.8rem;cursor:pointer;">
                <input type="checkbox" id="aai-enabled" ${cfg.enabled ? "checked" : ""} style="width:16px;height:16px;accent-color:var(--accent);">
                <span>Ana sayfada Hibrit AI Kutucuğunu etkinleştir</span>
            </label>
            <div class="two-col-grid" style="gap:8px;">
                <input id="aai-title" class="metro-input" required placeholder="Başlık" value="${escapeHtml(cfg.title)}">
                <input id="aai-duck" class="metro-input" required placeholder="https://duck.ai" value="${escapeHtml(cfg.duckUrl)}">
            </div>
            <div style="display:grid;grid-template-columns:2fr 110px;gap:8px;">
                <input id="aai-placeholder" class="metro-input" placeholder="Giriş placeholder metni" value="${escapeHtml(cfg.placeholder)}">
                <input type="number" min="1" max="10" id="aai-minscore" class="metro-input" title="Minimum eşleşme skoru" value="${escapeHtml(String(cfg.minMatchScore))}">
            </div>
            <input id="aai-chips" class="metro-input" placeholder="Hızlı çipler (| veya satırla ayır: Kayseri'de hava nasıl? | Setup?)" value="${escapeHtml((cfg.quickChips || []).join(" | "))}">
            <div><button type="submit" class="metro-btn-primary">Genel AI Ayarlarını Kaydet</button></div>
        </form>

        <div class="ai-test-box">
            <div class="metro-micro" style="color:var(--accent-light);margin-bottom:6px;">Canlı Kuralı Test Et</div>
            <input id="adm-ai-test-input" class="metro-input" placeholder="Örnek soru yazın (ör. Kayseri'de bugün hava nasıl?)..." value="${escapeHtml(state.adminAiTestQuery || "")}" oninput="adminRunAiTest(this.value)">
            <div id="adm-ai-test-result" style="margin-top:8px;">${buildAiTestHtml(state.adminAiTestQuery || "")}</div>
        </div>

        <form onsubmit="adminSaveAiRule(event)" style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
            <div class="metro-micro">${edit ? "AI Kuralını Düzenle" : "Yeni AI Kuralı Ekle"}</div>
            <div style="display:grid;grid-template-columns:2fr 1fr 90px;gap:8px;">
                <input id="air-title" class="metro-input" required placeholder="Kural Başlığı" value="${escapeHtml(edit?.title || "")}">
                <select id="air-mode" class="metro-select">
                    <option value="any" ${(edit?.matchMode || "any") === "any" ? "selected" : ""}>Mod: any (herhangi)</option>
                    <option value="all" ${edit?.matchMode === "all" ? "selected" : ""}>Mod: all (tümü)</option>
                    <option value="exact" ${edit?.matchMode === "exact" ? "selected" : ""}>Mod: exact (tam)</option>
                </select>
                <input type="number" id="air-priority" class="metro-input" placeholder="Öncelik" title="Öncelik (yüksek olan kazanır)" value="${escapeHtml(String(edit?.priority ?? 80))}">
            </div>
            <input id="air-keywords" class="metro-input" required placeholder="Anahtar kelimeler (virgülle ayır: hava, sicaklik, kayseri)" value="${escapeHtml((edit?.keywords || []).join(", "))}">
            <textarea id="air-answer" rows="4" class="metro-textarea" required placeholder="Yanıt metni (Yer tutucular: {{WEATHER}}, {{HADITH}}, {{LATEST_POST}}, {{LATEST_NEWS}}, {{TIME}})">${escapeHtml(edit?.answer || "")}</textarea>
            <div class="two-col-grid" style="gap:8px;">
                <input id="air-action-label" class="metro-input" placeholder="Aksiyon Buton Metni (opsiyonel, ör. Setup →)" value="${escapeHtml(edit?.actionLabel || "")}">
                <input id="air-action-url" class="metro-input" placeholder="Aksiyon URL (opsiyonel, ör. #setup veya blog.html)" value="${escapeHtml(edit?.actionUrl || "")}">
            </div>
            <div class="row-center">
                <button type="submit" class="metro-btn-primary">${edit ? "Kuralı Güncelle" : "Kural Ekle"}</button>
                ${edit ? `<button type="button" class="metro-flat-btn" onclick="state.adminEditAiRuleId=null;renderAdminModal()">İptal</button>` : ""}
            </div>
        </form>

        <div style="max-height:290px;overflow-y:auto;">
            ${sortedRules.map(r => `
                <div class="admin-list-item">
                    <div class="min-w-0" style="flex:1;">
                        <div style="font-size:0.82rem;font-weight:600;">
                            ${escapeHtml(r.title)}
                            <span class="corner-badge" style="margin-left:4px;">P:${escapeHtml(String(r.priority ?? 0))}</span>
                            <span class="source-badge" style="margin-left:3px;">${escapeHtml(r.matchMode || "any")}</span>
                        </div>
                        <div class="truncate mono-sm" style="opacity:0.7;max-width:440px;margin-top:2px;">${escapeHtml((r.keywords || []).join(", "))}</div>
                    </div>
                    <div class="row-center" style="gap:5px;">
                        <button type="button" class="metro-flat-btn" onclick="adminShiftAiRulePriority('${escapeHtml(r.id)}',5)" title="Önceliği +5 artır">↑</button>
                        <button type="button" class="metro-flat-btn" onclick="adminShiftAiRulePriority('${escapeHtml(r.id)}',-5)" title="Önceliği -5 azalt">↓</button>
                        <button type="button" class="metro-flat-btn" onclick="state.adminEditAiRuleId='${escapeHtml(r.id)}';renderAdminModal()">Düzenle</button>
                        <button type="button" class="metro-btn-danger" onclick="adminDeleteAiRule('${escapeHtml(r.id)}')">Sil</button>
                    </div>
                </div>`).join("")}
        </div>`;
}

function adminSaveAiSettings(e) {
    e.preventDefault();
    SITE_CONFIG.aiAssistant = getAiConfig();
    SITE_CONFIG.aiAssistant.enabled = Boolean($("aai-enabled")?.checked);
    SITE_CONFIG.aiAssistant.title = ($("aai-title")?.value || "").trim() || "Hibrit AI Kutucuğu";
    SITE_CONFIG.aiAssistant.duckUrl = ($("aai-duck")?.value || "").trim() || "https://duck.ai";
    SITE_CONFIG.aiAssistant.placeholder = ($("aai-placeholder")?.value || "").trim() || "Bir soru sor...";
    SITE_CONFIG.aiAssistant.minMatchScore = Math.max(1, Number($("aai-minscore")?.value) || 1);
    SITE_CONFIG.aiAssistant.quickChips = ($("aai-chips")?.value || "")
        .split(/\||\n/)
        .map(s => s.trim())
        .filter(Boolean)
        .slice(0, 6);
    syncAllViewsAfterEdit("Hibrit AI ayarları kaydedildi.");
}

function adminSaveAiRule(e) {
    e.preventDefault();
    SITE_CONFIG.aiAssistant = getAiConfig();
    const keywords = ($("air-keywords")?.value || "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);
    if (!keywords.length) return showToast("En az bir anahtar kelime girin.");

    const entry = {
        id: state.adminEditAiRuleId || ("ai-" + Date.now()),
        title: ($("air-title")?.value || "").trim(),
        keywords,
        matchMode: $("air-mode")?.value || "any",
        priority: Number($("air-priority")?.value) || 0,
        answer: ($("air-answer")?.value || "").trim(),
        actionLabel: ($("air-action-label")?.value || "").trim(),
        actionUrl: ($("air-action-url")?.value || "").trim()
    };
    const rules = SITE_CONFIG.aiAssistant.rules;
    const idx = rules.findIndex(r => r.id === entry.id);
    idx >= 0 ? (rules[idx] = entry) : rules.unshift(entry);
    state.adminEditAiRuleId = null;
    syncAllViewsAfterEdit("AI kuralı kaydedildi.");
}

function adminDeleteAiRule(id) {
    SITE_CONFIG.aiAssistant = getAiConfig();
    SITE_CONFIG.aiAssistant.rules = SITE_CONFIG.aiAssistant.rules.filter(r => r.id !== id);
    if (state.adminEditAiRuleId === id) state.adminEditAiRuleId = null;
    syncAllViewsAfterEdit("AI kuralı silindi.");
}

function adminShiftAiRulePriority(id, delta) {
    SITE_CONFIG.aiAssistant = getAiConfig();
    const rule = SITE_CONFIG.aiAssistant.rules.find(r => r.id === id);
    if (!rule) return;
    rule.priority = (Number(rule.priority) || 0) + delta;
    syncAllViewsAfterEdit(`Kural önceliği güncellendi (${rule.priority}).`);
}

/* =====================================================================
   11c. FAZ 9C: ADMİN HABERLER SEKMESİ & PASİF OTOMASYON / SUNUCU PANELİ
   (Veriler data.js yerine yalnızca ayrı news.json üzerinde yönetilir)
   ===================================================================== */
function getTodayTrIso() {
    try {
        const p = Object.fromEntries(istanbulPartsFmt.formatToParts(new Date()).map(x => [x.type, x.value]));
        if (p.year && p.month && p.day) return `${p.year}-${p.month}-${p.day}`;
    } catch {}
    return new Date().toISOString().slice(0, 10);
}

function ensureAdminNewsDoc() {
    if (!state.newsDoc) {
        if (window.NewsProvider?.cachedDoc) {
            state.newsDoc = clone(window.NewsProvider.cachedDoc);
        } else if (window.NewsProvider) {
            state.newsDoc = window.NewsProvider.createEmptyDoc();
            loadHomeNewsBriefTile().then(() => {
                if (state.adminUnlocked && state.adminTab === "news") renderAdminModal();
            });
        } else {
            state.newsDoc = { schemaVersion: 2, mode: "manual", categories: [], ingestion: {}, items: [] };
        }
    }
    return state.newsDoc;
}

function createDefaultNewsForm(categories) {
    const cats = (categories && categories.length) ? categories : (window.DEFAULT_NEWS_CATEGORIES || ["Savunma Sanayii"]);
    const today = getTodayTrIso();
    return {
        id: "",
        date: today,
        title: "",
        readTime: "3 dk okuma",
        status: "draft",
        source: "manual",
        locked: true, // Varsayılan true (sunucu ezmesin)
        pinned: false,
        audioUrl: "",
        tags: "",
        highlights: [
            { category: cats[0], title: "", summary: "", url: "" }
        ],
        deepDive: ""
    };
}

function syncAdminNewsDraftFromDom() {
    if (!$("an-title")) return;
    const doc = ensureAdminNewsDoc();
    const cats = doc.categories || window.DEFAULT_NEWS_CATEGORIES || ["Savunma Sanayii"];
    const cur = state.adminNewsDraftForm || createDefaultNewsForm(cats);
    cur.title = $("an-title")?.value ?? cur.title;
    cur.date = $("an-date")?.value ?? cur.date;
    cur.status = $("an-status")?.value ?? cur.status;
    cur.readTime = $("an-readtime")?.value ?? cur.readTime;
    cur.audioUrl = $("an-audio")?.value ?? cur.audioUrl;
    cur.tags = $("an-tags")?.value ?? cur.tags;
    cur.locked = Boolean($("an-locked")?.checked);
    cur.pinned = Boolean($("an-pinned")?.checked);
    cur.deepDive = $("an-deepdive")?.value ?? cur.deepDive;

    const hlRows = $$("[data-an-hl-idx]");
    if (hlRows.length) {
        cur.highlights = Array.from(hlRows).map(row => {
            const idx = row.getAttribute("data-an-hl-idx");
            return {
                category: $(`an-hl-cat-${idx}`)?.value || cats[0],
                title: $(`an-hl-title-${idx}`)?.value || "",
                summary: $(`an-hl-sum-${idx}`)?.value || "",
                url: $(`an-hl-url-${idx}`)?.value || ""
            };
        });
    }
    state.adminNewsDraftForm = cur;
}

function adminStartEditNews(id) {
    const doc = ensureAdminNewsDoc();
    const item = (doc.items || []).find(it => it.id === id);
    if (!item) return;
    state.adminEditNewsId = item.id;
    const cats = doc.categories || window.DEFAULT_NEWS_CATEGORIES || ["Savunma Sanayii"];
    state.adminNewsDraftForm = {
        id: item.id,
        date: item.date || getTodayTrIso(),
        title: item.title || "",
        readTime: item.readTime || "3 dk okuma",
        status: item.status || "draft",
        source: item.source || "manual",
        locked: typeof item.locked === "boolean" ? item.locked : true,
        pinned: Boolean(item.pinned),
        audioUrl: item.audioUrl || "",
        tags: (item.tags || []).join(", "),
        highlights: (item.highlights && item.highlights.length)
            ? clone(item.highlights)
            : [{ category: cats[0], title: "", summary: "", url: "" }],
        deepDive: item.deepDive || ""
    };
    renderAdminModal();
}

function adminResetNewsForm() {
    const doc = ensureAdminNewsDoc();
    state.adminEditNewsId = null;
    state.adminNewsDraftForm = createDefaultNewsForm(doc.categories);
    renderAdminModal();
}

function adminAddNewsHighlightRow() {
    syncAdminNewsDraftFromDom();
    const doc = ensureAdminNewsDoc();
    const cats = doc.categories || window.DEFAULT_NEWS_CATEGORIES || ["Savunma Sanayii"];
    if (!state.adminNewsDraftForm) state.adminNewsDraftForm = createDefaultNewsForm(cats);
    state.adminNewsDraftForm.highlights.push({ category: cats[0], title: "", summary: "", url: "" });
    renderAdminModal();
}

function adminRemoveNewsHighlightRow(idx) {
    syncAdminNewsDraftFromDom();
    const list = state.adminNewsDraftForm?.highlights;
    if (!Array.isArray(list)) return;
    if (list.length <= 1) {
        list[0] = { category: list[0]?.category || "Savunma Sanayii", title: "", summary: "", url: "" };
    } else {
        list.splice(idx, 1);
    }
    renderAdminModal();
}

function adminToggleNewsSubpanel(which) {
    syncAdminNewsDraftFromDom();
    if (which === "raw") state.adminNewsRawOpen = !state.adminNewsRawOpen;
    if (which === "server") state.adminNewsServerOpen = !state.adminNewsServerOpen;
    renderAdminModal();
}

function adminParseRawBriefingToForm() {
    syncAdminNewsDraftFromDom();
    const raw = ($("an-raw-paste")?.value || "").trim();
    if (!raw) return showToast("Önce ayrıştırılacak ham brifing metnini yapıştırın.");
    if (typeof window.parseRawBriefing !== "function") return showToast("Ayrıştırıcı modülü (news.js) bulunamadı.");

    const doc = ensureAdminNewsDoc();
    const cur = state.adminNewsDraftForm || createDefaultNewsForm(doc.categories);
    const parsed = window.parseRawBriefing(raw, {
        categories: doc.categories,
        date: cur.date || getTodayTrIso(),
        status: cur.status || "draft",
        id: state.adminEditNewsId || undefined
    });

    state.adminNewsDraftForm = {
        id: state.adminEditNewsId || parsed.id,
        date: parsed.date,
        title: parsed.title,
        readTime: parsed.readTime,
        status: cur.status || "draft",
        source: "manual",
        locked: true,
        pinned: Boolean(cur.pinned),
        audioUrl: cur.audioUrl || "",
        tags: (parsed.tags || []).join(", "),
        highlights: parsed.highlights.length
            ? parsed.highlights
            : [{ category: (doc.categories || [])[0] || "Savunma Sanayii", title: "", summary: "", url: "" }],
        deepDive: parsed.deepDive || ""
    };
    state.adminNewsRawOpen = false;
    renderAdminModal();
    showToast(`Ayrıştırıldı: ${parsed.highlights.length} özet maddesi forma dolduruldu. Kontrol edip kaydedin.`);
}

function commitNewsDocLocally(nextDoc, toastMsg) {
    const norm = window.normalizeNewsDoc ? window.normalizeNewsDoc(nextDoc) : nextDoc;
    state.newsDoc = norm;
    window.NewsProvider?.saveLocalOverride(norm);
    renderHomeNewsBriefTile();
    renderAdminModal();
    if (toastMsg) showToast(toastMsg);
}

function adminSaveNewsItem(e) {
    e.preventDefault();
    syncAdminNewsDraftFromDom();
    const doc = ensureAdminNewsDoc();
    const f = state.adminNewsDraftForm;
    if (!f || !f.title.trim()) return showToast("Brifing başlığı zorunludur.");

    const existing = (doc.items || []).find(it => it.id === state.adminEditNewsId);
    const nowIso = new Date().toISOString();
    const cleanHighlights = (f.highlights || [])
        .filter(h => String(h.title || "").trim() || String(h.summary || "").trim())
        .map(h => ({
            category: h.category,
            title: String(h.title || "").trim(),
            summary: String(h.summary || "").trim(),
            url: String(h.url || "").trim()
        }));

    const itemId = state.adminEditNewsId || (f.id && !(doc.items || []).some(x => x.id === f.id)
        ? f.id
        : `brief-${f.date || getTodayTrIso()}-${String(Date.now()).slice(-4)}`);

    const nextSource = existing?.source === "server" ? "mixed" : (existing?.source || "manual");
    const normItem = window.normalizeNewsItem({
        id: itemId,
        date: f.date || getTodayTrIso(),
        title: f.title.trim(),
        readTime: f.readTime.trim(),
        status: f.status,
        source: nextSource,
        locked: Boolean(f.locked),
        pinned: Boolean(f.pinned),
        generatedAt: existing?.generatedAt || null,
        updatedAt: nowIso,
        audioUrl: f.audioUrl.trim(),
        tags: f.tags.split(",").map(s => s.trim()).filter(Boolean),
        highlights: cleanHighlights,
        deepDive: f.deepDive.trim()
    }, doc.categories);

    const nextItems = [...(doc.items || [])];
    const idx = nextItems.findIndex(it => it.id === normItem.id);
    if (idx >= 0) nextItems[idx] = normItem;
    else nextItems.unshift(normItem);

    state.adminEditNewsId = null;
    state.adminNewsDraftForm = createDefaultNewsForm(doc.categories);

    commitNewsDocLocally(Object.assign({}, doc, {
        updatedAt: nowIso,
        lastManualEditAt: nowIso,
        items: nextItems
    }), `Brifing kaydedildi (${normItem.status === "published" ? "Yayında" : (normItem.status === "archived" ? "Arşiv" : "Taslak")}). Kalıcı yayın için news.json commit edin.`);
}

function adminQuickToggleNewsStatus(id) {
    const doc = ensureAdminNewsDoc();
    const nowIso = new Date().toISOString();
    const nextItems = (doc.items || []).map(it => {
        if (it.id !== id) return it;
        const nextSt = it.status === "published" ? "draft" : "published";
        return Object.assign({}, it, { status: nextSt, updatedAt: nowIso });
    });
    commitNewsDocLocally(Object.assign({}, doc, {
        updatedAt: nowIso,
        lastManualEditAt: nowIso,
        items: nextItems
    }), "Brifing yayın durumu güncellendi.");
}

function adminDeleteNewsItem(id) {
    const doc = ensureAdminNewsDoc();
    const nowIso = new Date().toISOString();
    const nextItems = (doc.items || []).filter(it => it.id !== id);
    if (state.adminEditNewsId === id) {
        state.adminEditNewsId = null;
        state.adminNewsDraftForm = createDefaultNewsForm(doc.categories);
    }
    commitNewsDocLocally(Object.assign({}, doc, {
        updatedAt: nowIso,
        lastManualEditAt: nowIso,
        items: nextItems
    }), "Brifing kaydı silindi.");
}

function exportNewsJson() {
    try {
        const doc = ensureAdminNewsDoc();
        const jsonStr = window.NewsProvider
            ? window.NewsProvider.buildCleanJsonString(doc)
            : (JSON.stringify(doc, null, 2) + "\n");
        downloadFile(jsonStr, "news.json", "application/json;charset=utf-8");
        showToast("Güncel news.json indirildi.");
    } catch (err) {
        showToast("news.json dışa aktarılamadı: " + (err?.message || "hata"));
    }
}

function importNewsJsonFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
        try {
            const parsed = JSON.parse(String(ev.target?.result || "{}"));
            const norm = window.normalizeNewsDoc ? window.normalizeNewsDoc(parsed) : parsed;
            if (!Array.isArray(norm.items)) throw new Error("Geçersiz items[] alanı");
            norm.updatedAt = new Date().toISOString();
            state.adminEditNewsId = null;
            state.adminNewsDraftForm = createDefaultNewsForm(norm.categories);
            commitNewsDocLocally(norm, `news.json içe aktarıldı (${norm.items.length} kayıt, schemaVersion: ${norm.schemaVersion}).`);
        } catch (err) {
            showToast("Geçersiz news.json dosyası: " + (err?.message || "JSON okunamadı"));
        } finally {
            e.target.value = "";
        }
    };
    reader.readAsText(file, "utf-8");
}

async function ghPublishNewsJson() {
    if (state.ghBusy) return;
    if (!ghHasToken()) return showToast("news.json yayınlamak için önce Ayarlar sekmesinden GitHub token kaydedin.");
    const cfg = ghGetSettings();
    const doc = ensureAdminNewsDoc();
    ghSetBusy(true);
    try {
        const cleanJson = window.NewsProvider
            ? window.NewsProvider.buildCleanJsonString(doc)
            : (JSON.stringify(doc, null, 2) + "\n");
        const content = utf8ToBase64(cleanJson);
        let result = null;

        for (let attempt = 0; attempt < 2 && !result; attempt++) {
            let existingSha = null;
            try {
                const meta = await ghFetch(ghContentsUrl(cfg, "news.json", true));
                existingSha = meta?.sha || null;
            } catch (err) {
                if (err.status !== 404) throw err;
            }

            try {
                const payload = {
                    message: `Admin Paneli: news.json güncellendi (${new Date().toISOString()})`,
                    content,
                    branch: cfg.branch
                };
                if (existingSha) payload.sha = existingSha;
                result = await ghFetch(ghContentsUrl(cfg, "news.json", false), "PUT", payload);
            } catch (err) {
                if (err.status !== 409 || attempt === 1) throw err;
            }
        }

        const shaShort = String(result?.commit?.sha || "").slice(0, 7);
        showToast(`✓ Yalnızca news.json GitHub'a commit edildi (${shaShort}).`);
    } catch (err) {
        showToast("⚠ news.json yayınlanamadı: " + (err?.message || "bilinmeyen hata"));
    } finally {
        ghSetBusy(false);
    }
}

function readNewsServerInputs() {
    const mode = $("an-srv-mode")?.value || "manual";
    const apiBaseUrl = ($("an-srv-base")?.value || "").trim().replace(/\/+$/, "");
    const statusEndpoint = ($("an-srv-health")?.value || "").trim();
    const requestTimeoutMs = Math.max(500, Math.min(20000, Number($("an-srv-timeout")?.value) || 4000));
    const enabled = Boolean($("an-srv-enabled")?.checked);
    const preferServerOverStatic = Boolean($("an-srv-prefer")?.checked);
    const fallbackToStatic = $("an-srv-fallback") ? Boolean($("an-srv-fallback").checked) : true;
    const typedKey = ($("an-srv-key")?.value || "").trim();
    if (typedKey) {
        window.NewsProvider?.setServerKey(typedKey);
        if ($("an-srv-key")) $("an-srv-key").value = "";
    }
    return { mode, ingestion: { enabled, apiBaseUrl, statusEndpoint, preferServerOverStatic, requestTimeoutMs, fallbackToStatic } };
}

function adminSaveNewsAutomation(e) {
    e.preventDefault();
    syncAdminNewsDraftFromDom();
    const doc = ensureAdminNewsDoc();
    const { mode, ingestion } = readNewsServerInputs();
    const nowIso = new Date().toISOString();
    state.newsServerStatus = `✓ Otomasyon ayarları kaydedildi (kip: ${mode}, aktif: ${ingestion.enabled ? "evet" : "pasif"}).`;
    commitNewsDocLocally(Object.assign({}, doc, {
        mode,
        ingestion,
        updatedAt: nowIso,
        lastManualEditAt: nowIso
    }), "Otomasyon & Sunucu ayarları kaydedildi (anahtar yalnızca localStorage'da tutuldu).");
}

function adminClearNewsServerKey() {
    syncAdminNewsDraftFromDom();
    window.NewsProvider?.setServerKey("");
    state.newsServerStatus = "Sunucu anahtarı bu tarayıcının localStorage alanından silindi.";
    renderAdminModal();
    showToast("Sunucu anahtarı temizlendi.");
}

async function adminTestNewsServer() {
    syncAdminNewsDraftFromDom();
    const { ingestion } = readNewsServerInputs();
    if (!ingestion.apiBaseUrl) return showToast("Test için önce API Base URL girin.");
    state.newsServerStatus = "⏳ Sunucu bağlantısı test ediliyor...";
    renderAdminModal();
    try {
        const res = await window.NewsProvider.testServerConnection(ingestion);
        const srvVer = res.payload?.schemaVersion ? ` · schemaVersion: ${res.payload.schemaVersion}` : "";
        state.newsServerStatus = `✓ Bağlantı başarılı (${res.latencyMs} ms) · ${res.url}${srvVer}`;
        showToast(`Sunucu yanıt verdi (${res.latencyMs} ms).`);
    } catch (err) {
        const msg = err?.name === "AbortError" ? `Zaman aşımı (${ingestion.requestTimeoutMs} ms)` : (err?.message || "Ulaşılamadı");
        state.newsServerStatus = `⚠ Bağlantı başarısız: ${msg}`;
        showToast("Sunucu testi başarısız: " + msg);
    }
    renderAdminModal();
}

async function adminPullNewsFromServer() {
    syncAdminNewsDraftFromDom();
    const doc = ensureAdminNewsDoc();
    const { mode, ingestion } = readNewsServerInputs();
    if (!ingestion.apiBaseUrl) return showToast("Çekmek için önce API Base URL girin.");
    state.newsServerStatus = "⏳ Sunucudan güncel brifingler çekiliyor...";
    renderAdminModal();
    try {
        const { doc: mergedDoc, stats } = await window.NewsProvider.pullFromServerIntoDoc(
            Object.assign({}, doc, { mode, ingestion }),
            ingestion
        );
        state.newsServerStatus = `✓ Senkronize edildi: +${stats.added} yeni, ${stats.updated} güncellendi, ${stats.skippedLocked} kilitli manuel kayıt korundu.`;
        commitNewsDocLocally(mergedDoc, `Sunucudan çekildi (+${stats.added} yeni, ${stats.updated} güncel, ${stats.skippedLocked} kilitli korundu).`);
    } catch (err) {
        const msg = err?.name === "AbortError" ? `Zaman aşımı (${ingestion.requestTimeoutMs} ms)` : (err?.message || "Çekilemedi");
        state.newsServerStatus = `⚠ Çekme hatası: ${msg}`;
        renderAdminModal();
        showToast("Sunucudan çekilemedi: " + msg);
    }
}

function renderAdminNewsTab() {
    const doc = ensureAdminNewsDoc();
    const cats = (doc.categories && doc.categories.length) ? doc.categories : (window.DEFAULT_NEWS_CATEGORIES || ["Savunma Sanayii"]);
    if (!state.adminNewsDraftForm) {
        state.adminNewsDraftForm = createDefaultNewsForm(cats);
    }
    const f = state.adminNewsDraftForm;
    const isEditing = Boolean(state.adminEditNewsId);
    const ing = doc.ingestion || {};
    const hasSrvKey = Boolean(window.NewsProvider?.getServerKey());
    const lockAttr = ghLockAttr();

    const statusBadgeHtml = st => {
        if (st === "published") return `<span class="source-badge live">YAYINDA</span>`;
        if (st === "archived") return `<span class="corner-badge" style="opacity:0.7;">ARŞİV</span>`;
        return `<span class="corner-badge" style="color:#fcd34d;border-color:rgba(252,211,77,0.5);">TASLAK</span>`;
    };

    return `
        <div class="row-between flex-wrap" style="gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,0.14);">
            <div>
                <div class="metro-micro">Günlük Haberler &amp; Brifing Merkezi (schemaVersion: 2 · Ayrı news.json)</div>
                <div class="mono-sm" style="opacity:0.72;margin-top:2px;">Kip: <strong>${escapeHtml(doc.mode)}</strong> · Son güncelleme: ${escapeHtml((doc.updatedAt || "").slice(0, 19).replace("T", " "))}</div>
            </div>
            <div class="row-center flex-wrap" style="gap:6px;">
                <button type="button" class="metro-btn-primary gh-lock-btn" style="padding:6px 12px;font-size:0.76rem;" ${lockAttr} onclick="ghPublishNewsJson()">☁ Yalnızca news.json Commit Et</button>
                <button type="button" class="metro-flat-btn" onclick="exportNewsJson()">⬇ news.json İndir</button>
                <label class="metro-flat-btn" style="cursor:pointer;">📂 İçe Aktar<input type="file" accept=".json,application/json" style="display:none;" onchange="importNewsJsonFile(event)"></label>
                <a href="news.html" target="_blank" rel="noopener noreferrer" class="metro-flat-btn xs">news.html ↗</a>
            </div>
        </div>

        <div class="row-center flex-wrap" style="gap:7px;margin-bottom:12px;">
            <button type="button" class="metro-flat-btn ${state.adminNewsRawOpen ? "active-flag" : ""}" onclick="adminToggleNewsSubpanel('raw')">
                📋 Ham Brifing Yapıştır &amp; Otomatik Ayrıştır ${state.adminNewsRawOpen ? "▴" : "▾"}
            </button>
            <button type="button" class="metro-flat-btn ${state.adminNewsServerOpen ? "active-flag" : ""}" onclick="adminToggleNewsSubpanel('server')">
                🖥 Otomasyon &amp; Sunucu (${escapeHtml(doc.mode)}) ${state.adminNewsServerOpen ? "▴" : "▾"}
            </button>
        </div>

        ${state.adminNewsRawOpen ? `
            <div class="admin-subpanel">
                <div class="metro-micro" style="color:var(--accent-light);margin-bottom:6px;">Ham Brifing Yapıştır &amp; Otomatik Ayrıştır</div>
                <p style="font-size:0.75rem;color:rgba(255,255,255,0.74);margin-bottom:8px;">Kategori başlıkları (<code>## Savunma Sanayii</code>, <code>## Yapay Zekâ</code> vb.), madde işaretleri (<code>- Başlık: Özet</code>) ve <code>## Derinlemesine Analiz</code> bölümleri otomatik ayrıştırılıp aşağıdaki forma doldurulur.</p>
                <textarea id="an-raw-paste" rows="7" class="metro-textarea mono-sm" placeholder="# Günlük Teknoloji & Gündem Brifingi&#10;Tarih: ${escapeHtml(getTodayTrIso())}&#10;&#10;## Savunma Sanayii&#10;- **Örnek Başlık:** Kısa teknik özet cümlesi.&#10;&#10;## Derinlemesine Analiz&#10;Analiz paragrafı..."></textarea>
                <div class="row-center" style="margin-top:8px;">
                    <button type="button" class="metro-btn-primary" style="padding:6px 13px;font-size:0.78rem;" onclick="adminParseRawBriefingToForm()">⚡ Otomatik Ayrıştır &amp; Forma Doldur</button>
                </div>
            </div>` : ""}

        ${state.adminNewsServerOpen ? `
            <form onsubmit="adminSaveNewsAutomation(event)" class="admin-subpanel">
                <div class="row-between flex-wrap" style="margin-bottom:6px;">
                    <span class="metro-micro" style="color:var(--accent-light);">Otomasyon &amp; Sunucu (Oracle Cloud Ubuntu · Pasif Hazırlık)</span>
                    <span class="corner-badge">${ing.enabled ? "Aktif" : "Pasif"}</span>
                </div>
                <p style="font-size:0.74rem;color:rgba(255,255,255,0.72);margin-bottom:9px;">Opsiyonel sunucu anahtarı yalnızca bu tarayıcının <code>localStorage</code> alanında tutulur; <code>news.json</code> veya <code>data.js</code> içine kesinlikle yazılmaz. <code>locked: true</code> manuel kayıtlar sunucu çekiminde korunur.</p>
                <div class="two-col-grid" style="gap:8px;margin-bottom:8px;">
                    <div>
                        <label class="metro-micro" for="an-srv-mode">Çalışma Kipi (mode)</label>
                        <select id="an-srv-mode" class="metro-select" style="margin-top:4px;">
                            <option value="manual" ${doc.mode === "manual" ? "selected" : ""}>manual (Elle Yönetim — Varsayılan)</option>
                            <option value="server-push" ${doc.mode === "server-push" ? "selected" : ""}>server-push (Oracle Cron → GitHub Push)</option>
                            <option value="server-pull" ${doc.mode === "server-pull" ? "selected" : ""}>server-pull (İstemci API'den Çeker + Statik Yedek)</option>
                        </select>
                    </div>
                    <div>
                        <label class="metro-micro" for="an-srv-timeout">Zaman Aşımı (ms)</label>
                        <input type="number" id="an-srv-timeout" min="500" max="20000" step="250" class="metro-input" style="margin-top:4px;" value="${escapeHtml(String(ing.requestTimeoutMs || 4000))}">
                    </div>
                    <div>
                        <label class="metro-micro" for="an-srv-base">API Base URL</label>
                        <input id="an-srv-base" class="metro-input" style="margin-top:4px;" placeholder="https://news-api.sabanefebenzil.dev" value="${escapeHtml(ing.apiBaseUrl || "")}">
                    </div>
                    <div>
                        <label class="metro-micro" for="an-srv-health">Status / Health Endpoint</label>
                        <input id="an-srv-health" class="metro-input" style="margin-top:4px;" placeholder="/health" value="${escapeHtml(ing.statusEndpoint || "")}">
                    </div>
                </div>
                <div style="margin-bottom:8px;">
                    <label class="metro-micro" for="an-srv-key">Opsiyonel Sunucu Okuma Anahtarı (Yalnızca localStorage)</label>
                    <div class="row-center flex-wrap" style="gap:6px;margin-top:4px;">
                        <input type="password" id="an-srv-key" class="metro-input" style="flex:1;min-width:200px;" autocomplete="new-password" placeholder="${hasSrvKey ? "Kayıtlı sunucu anahtarı var — değiştirmek için yenisini girin" : "Opsiyonel Bearer / X-News-Key..."}">
                        ${hasSrvKey ? `<button type="button" class="metro-btn-danger" onclick="adminClearNewsServerKey()">Anahtarı Temizle</button>` : ""}
                    </div>
                </div>
                <div class="row-center flex-wrap" style="gap:14px;margin-bottom:10px;font-size:0.78rem;">
                    <label class="row-center" style="cursor:pointer;"><input type="checkbox" id="an-srv-enabled" ${ing.enabled ? "checked" : ""} style="width:15px;height:15px;accent-color:var(--accent);"><span>Otomasyon etkin (enabled)</span></label>
                    <label class="row-center" style="cursor:pointer;"><input type="checkbox" id="an-srv-prefer" ${ing.preferServerOverStatic ? "checked" : ""} style="width:15px;height:15px;accent-color:var(--accent);"><span>Kilitsiz kayıtta sunucuyu tercih et</span></label>
                    <label class="row-center" style="cursor:pointer;"><input type="checkbox" id="an-srv-fallback" ${ing.fallbackToStatic !== false ? "checked" : ""} style="width:15px;height:15px;accent-color:var(--accent);"><span>Hata/timeoutta statik news.json'a düş</span></label>
                </div>
                <div class="row-center flex-wrap" style="gap:7px;">
                    <button type="submit" class="metro-btn-primary" style="padding:6px 13px;font-size:0.78rem;">💾 Otomasyon Ayarlarını Kaydet</button>
                    <button type="button" class="metro-flat-btn" onclick="adminTestNewsServer()">🔌 Sunucu Bağlantısını Test Et</button>
                    <button type="button" class="metro-flat-btn" onclick="adminPullNewsFromServer()">⬇ Sunucudan Şimdi Çek (mergeNewsItems)</button>
                </div>
                ${state.newsServerStatus ? `<div id="an-server-status" class="mono-sm" style="margin-top:8px;color:var(--accent-light);">${escapeHtml(state.newsServerStatus)}</div>` : ""}
            </form>` : ""}

        <form onsubmit="adminSaveNewsItem(event)" style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,0.14);">
            <div class="row-between flex-wrap">
                <div class="metro-micro">${isEditing ? `Brifingi Düzenle (${escapeHtml(state.adminEditNewsId)})` : "Yeni Günlük Brifing Oluştur"}</div>
                ${isEditing ? `<button type="button" class="metro-flat-btn xs" onclick="adminResetNewsForm()">+ Yeni Kayıt Formuna Dön</button>` : ""}
            </div>

            <div style="display:grid;grid-template-columns:2fr 135px 135px 120px;gap:8px;">
                <input id="an-title" class="metro-input" required placeholder="Brifing Başlığı (ör. Günlük Teknoloji & Savunma Brifingi)" value="${escapeHtml(f.title)}">
                <input type="date" id="an-date" class="metro-input" required value="${escapeHtml(f.date)}">
                <select id="an-status" class="metro-select">
                    <option value="draft" ${f.status === "draft" ? "selected" : ""}>Durum: draft (Taslak)</option>
                    <option value="published" ${f.status === "published" ? "selected" : ""}>Durum: published (Yayında)</option>
                    <option value="archived" ${f.status === "archived" ? "selected" : ""}>Durum: archived (Arşiv)</option>
                </select>
                <input id="an-readtime" class="metro-input" placeholder="3 dk okuma" value="${escapeHtml(f.readTime)}">
            </div>

            <div class="two-col-grid" style="gap:8px;">
                <input id="an-tags" class="metro-input" placeholder="Etiketler (virgülle ayır: Savunma, Yapay Zekâ, EV)" value="${escapeHtml(f.tags)}">
                <input id="an-audio" class="metro-input" placeholder="Opsiyonel Ses Özeti URL (https://...mp3)" value="${escapeHtml(f.audioUrl)}">
            </div>

            <div class="row-center flex-wrap" style="gap:16px;font-size:0.8rem;">
                <label class="row-center" style="cursor:pointer;">
                    <input type="checkbox" id="an-locked" ${f.locked ? "checked" : ""} style="width:16px;height:16px;accent-color:var(--accent);">
                    <span>🔒 <strong>Kilitli (locked: true)</strong> — Sunucu otomasyonu bu kaydı ezmesin</span>
                </label>
                <label class="row-center" style="cursor:pointer;">
                    <input type="checkbox" id="an-pinned" ${f.pinned ? "checked" : ""} style="width:16px;height:16px;accent-color:var(--accent);">
                    <span>📌 Üstte Sabitle (pinned)</span>
                </label>
            </div>

            <div style="margin-top:4px;">
                <div class="row-between" style="margin-bottom:6px;">
                    <span class="metro-micro">Günün Özeti Başlıkları (highlights[])</span>
                    <button type="button" class="metro-flat-btn xs" onclick="adminAddNewsHighlightRow()">+ Başlık Satırı Ekle</button>
                </div>
                ${(f.highlights || []).map((hl, idx) => `
                    <div class="admin-hl-row" data-an-hl-idx="${idx}">
                        <select id="an-hl-cat-${idx}" class="metro-select" style="padding:7px 8px;font-size:0.77rem;">
                            ${cats.map(c => `<option value="${escapeHtml(c)}" ${hl.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
                        </select>
                        <input id="an-hl-title-${idx}" class="metro-input" style="padding:7px 9px;font-size:0.8rem;" placeholder="Madde başlığı" value="${escapeHtml(hl.title || "")}">
                        <input id="an-hl-sum-${idx}" class="metro-input" style="padding:7px 9px;font-size:0.8rem;" placeholder="Kısa özet açıklaması" value="${escapeHtml(hl.summary || "")}">
                        <input id="an-hl-url-${idx}" class="metro-input" style="padding:7px 9px;font-size:0.76rem;" placeholder="Kaynak URL (ops.)" value="${escapeHtml(hl.url || "")}">
                        <button type="button" class="metro-btn-danger" style="padding:6px 0;text-align:center;" title="Satırı Sil" onclick="adminRemoveNewsHighlightRow(${idx})">✕</button>
                    </div>`).join("")}
            </div>

            <div>
                <label class="metro-micro" for="an-deepdive">Derinlemesine Analiz (deepDive — ### Alt Başlık ve Paragraf Destekli)</label>
                <textarea id="an-deepdive" rows="6" class="metro-textarea" style="margin-top:4px;font-family:ui-monospace,Consolas,monospace;font-size:0.81rem;line-height:1.5;" placeholder="### Günün Teknik Değerlendirmesi&#10;&#10;Detaylı analiz metni...">${escapeHtml(f.deepDive)}</textarea>
            </div>

            <div class="row-center flex-wrap" style="gap:8px;">
                <button type="submit" class="metro-btn-primary">${isEditing ? "Brifingi Güncelle" : "Brifingi Kaydet"}</button>
                ${isEditing ? `<button type="button" class="metro-flat-btn" onclick="adminResetNewsForm()">İptal</button>` : ""}
            </div>
        </form>

        <div style="max-height:280px;overflow-y:auto;">
            ${(doc.items || []).map(it => `
                <div class="admin-list-item">
                    <div class="min-w-0" style="flex:1;">
                        <div class="row-center flex-wrap" style="gap:5px;font-size:0.83rem;font-weight:600;">
                            ${statusBadgeHtml(it.status)}
                            <span class="mono-sm" style="color:var(--accent-light);">${escapeHtml(it.date)}</span>
                            <span>${escapeHtml(it.title)}</span>
                            ${it.locked ? `<span class="corner-badge" title="Kilitli: Sunucu ezemez">🔒</span>` : ""}
                            ${it.pinned ? `<span class="corner-badge" title="Sabitlenmiş">📌</span>` : ""}
                            <span class="corner-badge">${escapeHtml(it.source)}</span>
                        </div>
                        <div class="mono-sm truncate" style="opacity:0.68;margin-top:2px;">${(it.highlights || []).length} özet başlığı · ${escapeHtml(it.readTime || "")} · id: ${escapeHtml(it.id)}</div>
                    </div>
                    <div class="row-center flex-wrap" style="gap:5px;">
                        <button type="button" class="metro-flat-btn xs" onclick="adminQuickToggleNewsStatus('${escapeHtml(it.id).replace(/'/g, "\\'")}')">${it.status === "published" ? "Taslağa Al" : "Yayınla"}</button>
                        <button type="button" class="metro-flat-btn" onclick="adminStartEditNews('${escapeHtml(it.id).replace(/'/g, "\\'")}')">Düzenle</button>
                        <button type="button" class="metro-btn-danger" onclick="adminDeleteNewsItem('${escapeHtml(it.id).replace(/'/g, "\\'")}')">Sil</button>
                    </div>
                </div>`).join("")}
        </div>`;
}

/* =====================================================================
   12. BAŞLATMA (DOMContentLoaded)
   ===================================================================== */
function syncRouteFromHash() {
    const hash = window.location.hash.replace(/^#/, "").trim().toLowerCase();
    if (hash === "admin-blog") {
        openAdminBlogShortcut();
    } else if (hash === "admin-news") {
        openAdminNewsShortcut();
    } else if (hash === "blog") {
        window.location.href = "blog.html";
    } else if (hash === "news") {
        window.location.href = "news.html";
    } else if (VALID_SUBPAGES.has(hash)) {
        navigateTo(hash, false);
    } else if (!hash && state.view !== "home") {
        navigateTo("home", false);
    }
}

function initApp() {
    loadConfigFromStorage();
    state.weatherTemp = SITE_CONFIG.weather.fallbackTemp;
    state.weatherFeels = SITE_CONFIG.weather.fallbackTemp - 2;
    const hadithsLen = getHadiths().length;
    state.todayHadithIdx = state.hadithIdx = (getIstanbulDayOfYear() - 1) % hadithsLen;

    const cmp = SITE_CONFIG.evCompare || {};
    state.evTripKm = cmp.defaultDistanceKm ?? 320;
    state.evIceL100 = cmp.iceConsumptionPer100 ?? 5.8;
    state.evFuelPrice = cmp.fuelPriceTl ?? 46.50;

    horizontalMetro.init();

    SEB_SHELL.init({
        mode: "spa",
        getConfig: () => SITE_CONFIG,
        onNavigate: navigateTo,
        onAdmin: openAdminModal,
        onLangChange: handleShellLangChange,
        onThemeChange: handleShellThemeChange,
        onAccentChange: hex => { state.accentHex = hex; },
        onLowEndChange: handleShellLowEndChange,
        onCharmsChange: open => { state.charmsOpen = open; },
        onVisibilityChange: hidden => {
            if (hidden) liveTilesEngine.stop();
            else if (!state.lowEnd) liveTilesEngine.start();
        },
        onResize: () => {
            state.sysInfo.viewport = `${innerWidth} × ${innerHeight} px`;
            if (state.view === "sysinfo") renderSubpage();
        },
        onModalClose: () => {
            state.gameCinema = false;
            state.confirmResetStep = false;
        },
        onEscape: () => {
            if (state.aiDrawerOpen) { closeAiDrawer(); return; }
            if (state.view !== "home") handleBackAction();
        }
    });

    renderAiHomeWidget();
    liveTilesEngine.init();
    bindMetroTilt();
    syncRouteFromHash();

    fetchKayseriWeather(false);
    loadHomeNewsBriefTile();
    detectClientHardwareAndBrowser();
    fetchVisitorIpInfo(false);
    measureVisitorLatency(false);

    window.addEventListener("hashchange", syncRouteFromHash);
    window.addEventListener("online", () => { state.sysInfo.online = true; if (state.view === "sysinfo") renderSubpage(); });
    window.addEventListener("offline", () => { state.sysInfo.online = false; if (state.view === "sysinfo") renderSubpage(); });

    setInterval(updateLiveClock, 1000);
}

document.addEventListener("DOMContentLoaded", initApp);