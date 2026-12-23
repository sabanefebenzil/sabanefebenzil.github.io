/* =====================================================================
   sabanefebenzil.dev — Ortak UI Kabuğu (ui-shell.js)
   Üst Bar, Büyüyen Pivot Sekmeleri, Windows 8 Charms Bar (Alt+C),
   6 Görsel Tema, Low-End Modu, seb_tile_density Senkronizasyonu,
   dt Yavaşlatılmış Canvas Motoru, Ctrl+K Search Charm ve
   window.SEB_SHELL Tek Satırlık Kayıt Arayüzü
   ===================================================================== */

(function () {
    "use strict";

    const $ = id => document.getElementById(id);
    const $$ = (sel, root = document) => root.querySelectorAll(sel);

    const store = {
        get(k, fallback = null) {
            try {
                const v = localStorage.getItem(k);
                return v !== null ? v : fallback;
            } catch {
                return fallback;
            }
        },
        set(k, v) { try { localStorage.setItem(k, v); } catch {} },
        del(k) { try { localStorage.removeItem(k); } catch {} }
    };

    const escapeHtml = str => String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const TILE_DENSITIES = ["auto", "compact", "standard", "large"];
    const DENSITY_LABELS = {
        tr: { title: "Kutucuk Yoğunluğu", auto: "Otomatik", compact: "Kompakt", standard: "Standart", large: "Geniş", desc: "Masaüstü Start Screen kutucuk boyutu.", toast: "Yoğunluk:" },
        en: { title: "Tile Density", auto: "Auto", compact: "Compact", standard: "Standard", large: "Large", desc: "Desktop Start Screen tile size.", toast: "Density:" }
    };

    const GAME_CAT_EN = {
        "Tümü": "All",
        "Arcade": "Arcade",
        "Bulmaca": "Puzzle",
        "Strateji & Masa": "Strategy & Board",
        "Hız & Refleks": "Speed & Reflex",
        "Kart & Şans": "Card & Chance"
    };

    const shellState = {
        lang: "tr",
        theme: "harmony",
        accentHex: "#0078D7",
        lowEnd: false,
        highContrast: false,
        favBarOpen: false,
        favTools: [],
        density: "auto",
        charmsOpen: false,
        charmTab: "theme",
        searchQuery: "",
        activePivot: null,
        aeroSounds: false,
        droplets: false,
        lockScreenEnabled: false,
        customThemeActive: false,
        customTheme: null,
        terminalOpen: false,
        bsodOpen: false,
        initialized: false
    };

    let shellOpts = {
        mode: "page",            // "spa" (index.html) | "page" (blog.html ve yeni bağımsız sayfalar)
        activePage: null,        // ör. "blog", "news", "games", "tools", "now", "cv"
        subpageVeil: false,
        getConfig: null,
        onNavigate: null,        // SPA görünüm geçişi (index.html)
        onAdmin: null,           // Alt+A ve Charms Admin düğmesi (index.html)
        onLangChange: null,
        onThemeChange: null,
        onAccentChange: null,
        onLowEndChange: null,
        onDensityChange: null,
        onCharmsChange: null,
        onVisibilityChange: null,
        onStorageConfig: null,
        onResize: null,
        onModalClose: null,
        onEscape: null
    };

    function getConfig() {
        if (typeof shellOpts.getConfig === "function") {
            const c = shellOpts.getConfig();
            if (c) return c;
        }
        if (typeof window.SITE_CONFIG !== "undefined" && window.SITE_CONFIG) return window.SITE_CONFIG;
        if (typeof DEFAULT_SITE_CONFIG !== "undefined") return DEFAULT_SITE_CONFIG;
        return {};
    }

    function getHadithsList() {
        const cfg = getConfig();
        if (Array.isArray(cfg.hadiths) && cfg.hadiths.length) return cfg.hadiths;
        return typeof FORTY_HADITHS !== "undefined" ? FORTY_HADITHS : [];
    }

    function t(key, fallback) {
        const lang = shellState.lang === "en" ? "en" : "tr";
        const cfg = getConfig();
        const cfgTexts = cfg.siteTexts || {};
        const defTexts = (typeof DEFAULT_SITE_CONFIG !== "undefined" ? DEFAULT_SITE_CONFIG.siteTexts : null) || {};
        return cfgTexts[lang]?.[key]
            ?? defTexts[lang]?.[key]
            ?? cfgTexts.tr?.[key]
            ?? defTexts.tr?.[key]
            ?? fallback
            ?? key;
    }

    const isEn = () => shellState.lang === "en";
    const gameCatLabel = cat => isEn() ? (GAME_CAT_EN[cat] || cat) : cat;

    /* =================================================================
       TOAST & PANO YARDIMCILARI
       ================================================================= */
    function showToast(msg) {
        const stack = $("metro-toast-stack");
        if (!stack) return;
        const toast = document.createElement("div");
        toast.className = "metro-toast";
        toast.innerHTML = `<span>${escapeHtml(msg)}</span><button type="button" style="background:none;border:none;color:rgba(255,255,255,0.68);cursor:pointer;font-size:0.7rem;">${escapeHtml(t("close", "Kapat"))}</button>`;
        const close = () => toast.remove();
        toast.querySelector("button").addEventListener("click", close);
        stack.appendChild(toast);
        setTimeout(close, 3600);
    }

    function copyText(text, label) {
        try {
            if (navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(text).then(() => showToast(label || `${t("copiedPrefix", "Kopyalandı:")} ${text}`));
                return;
            }
            const ta = document.createElement("textarea");
            ta.value = text;
            ta.style.cssText = "position:fixed;left:-9999px;";
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand("copy");
            ta.remove();
            showToast(ok ? (label || `${t("copiedPrefix", "Kopyalandı:")} ${text}`) : t("copyFail", "Kopyalanamadı."));
        } catch {
            showToast(t("copyFail", "Kopyalanamadı."));
        }
    }

    /* =================================================================
       HTML5 CANVAS MOTORU (SANİYE TABANLI dt & YAVAŞLATILMIŞ)
       ================================================================= */
    const canvasEngine = {
        canvas: null, ctx: null, w: 0, h: 0, t: 0, elapsed: 0, lastTime: 0, rafId: null, orbs: [], particles: [], boundVis: false,
        palettes: {
            harmony:  { rib: ["rgba(145,236,255,0.28)", "rgba(255,255,255,0.22)", "rgba(72,219,251,0.24)"], orb: ["rgba(186,242,255,0.26)", "rgba(255,255,255,0.22)", "rgba(76,204,255,0.22)"] },
            aurora:   { rib: ["rgba(0,242,176,0.30)", "rgba(0,198,255,0.26)", "rgba(74,222,128,0.22)"], orb: ["rgba(52,211,153,0.22)", "rgba(56,189,248,0.22)", "rgba(167,243,208,0.18)"] },
            meadow:   { rib: ["rgba(255,255,255,0.28)", "rgba(134,239,172,0.28)", "rgba(186,230,253,0.24)"], orb: ["rgba(255,255,255,0.26)", "rgba(167,243,208,0.24)", "rgba(186,230,253,0.22)"] },
            twilight: { rib: ["rgba(192,132,252,0.24)", "rgba(96,165,250,0.22)", "rgba(232,121,249,0.20)"], orb: ["rgba(216,180,254,0.20)", "rgba(147,197,253,0.20)", "rgba(255,255,255,0.16)"] }
        },

        init() {
            this.canvas = $("theme-canvas");
            if (!this.canvas) return;
            this.ctx = this.canvas.getContext("2d", { alpha: true });
            this.resize();
            if (!this.boundVis) {
                this.boundVis = true;
                document.addEventListener("visibilitychange", () => {
                    if (document.hidden) this.stop();
                    else if (!shellState.lowEnd) this.start();
                    shellOpts.onVisibilityChange?.(document.hidden);
                });
            }
            if (!this.orbs.length) {
                this.orbs = Array.from({ length: 12 }, (_, i) => ({
                    x: Math.random(), y: Math.random(), r: 24 + Math.random() * 54,
                    vx: (Math.random() - 0.5) * 0.00018, vy: -0.00007 - Math.random() * 0.00014, cIdx: i % 3
                }));
            }
            if (!this.particles.length) {
                this.particles = Array.from({ length: 32 }, () => ({
                    x: Math.random(), y: Math.random(), r: 1.1 + Math.random() * 2.1,
                    vx: (Math.random() - 0.5) * 0.006, vy: -0.008 - Math.random() * 0.012,
                    phase: Math.random() * Math.PI * 2
                }));
            }
        },

        resize() {
            if (!this.canvas || !this.ctx) return;
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            this.w = window.innerWidth;
            this.h = window.innerHeight;
            this.canvas.width = Math.floor(this.w * dpr);
            this.canvas.height = Math.floor(this.h * dpr);
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        },

        start() {
            if (this.rafId || shellState.lowEnd || document.hidden || !this.ctx) return;
            this.lastTime = 0;
            const tick = now => {
                if (shellState.lowEnd || document.hidden) { this.rafId = null; return; }
                const dt = this.lastTime ? Math.min(Math.max((now - this.lastTime) / 1000, 0), 0.05) : 0.016;
                this.lastTime = now;
                this.elapsed += dt;
                this.t += dt * 60;
                this.draw(dt);
                this.rafId = requestAnimationFrame(tick);
            };
            this.rafId = requestAnimationFrame(tick);
        },

        stop() {
            if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
            this.ctx?.clearRect(0, 0, this.w, this.h);
        },

        draw(dt = 0.016) {
            const { ctx, w, h, t: tm, elapsed: sec } = this;
            const th = shellState.theme;
            ctx.clearRect(0, 0, w, h);

            if (th === "gothic" || th === "lale") {
                for (const p of this.particles) {
                    const sway = Math.sin(sec * 0.4 + p.phase) * 0.004;
                    p.x += (p.vx + sway) * dt;
                    if (p.x < -0.04) p.x = 1.04;
                    else if (p.x > 1.04) p.x = -0.04;

                    p.y += p.vy * dt;
                    if (p.y < -0.04) { p.y = 1.04; p.x = Math.random(); }
                }
                if (th === "gothic") {
                    for (let i = 0; i < 2; i++) {
                        const cx = w * (0.3 + i * 0.4), my = h * (0.4 + i * 0.28) + Math.sin(sec * 0.15 + i) * 28;
                        const g = ctx.createRadialGradient(cx, my, 20, cx, my, w * 0.45);
                        g.addColorStop(0, "rgba(122, 18, 32, 0.16)");
                        g.addColorStop(1, "rgba(11, 9, 12, 0)");
                        ctx.fillStyle = g;
                        ctx.fillRect(0, 0, w, h);
                    }
                    for (const p of this.particles) {
                        const a = 0.20 + 0.45 * (0.5 + 0.5 * Math.sin(sec * 0.7 + p.phase));
                        ctx.fillStyle = p.r > 2.2 ? `rgba(194,42,60,${a.toFixed(2)})` : `rgba(218,206,190,${(a * 0.55).toFixed(2)})`;
                        ctx.beginPath();
                        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
                        ctx.fill();
                    }
                } else {
                    const g = ctx.createRadialGradient(w * 0.78, h * 0.18, 10, w * 0.78, h * 0.18, Math.max(w, h) * 0.55);
                    g.addColorStop(0, "rgba(212, 175, 55, 0.14)");
                    g.addColorStop(1, "rgba(11, 37, 56, 0)");
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, w, h);
                    for (const p of this.particles) {
                        const a = 0.20 + 0.48 * (0.5 + 0.5 * Math.sin(sec * 0.65 + p.phase));
                        const px = p.x * w, py = p.y * h;
                        ctx.fillStyle = `rgba(232,198,92,${a.toFixed(2)})`;
                        ctx.beginPath();
                        ctx.moveTo(px, py - p.r * 1.4); ctx.lineTo(px + p.r, py);
                        ctx.lineTo(px, py + p.r * 1.4); ctx.lineTo(px - p.r, py);
                        ctx.closePath();
                        ctx.fill();
                    }
                }
                return;
            }

            const pal = this.palettes[th] || this.palettes.harmony;
            const step = dt * 60;
            ctx.save();
            ctx.globalCompositeOperation = "screen";

            pal.rib.forEach((col, idx) => {
                const yB = h * (0.28 + idx * 0.18), amp = 74 + idx * 16, thick = 104 + idx * 20;
                const cp1 = yB + Math.sin(tm * 0.0055 + idx * 1.4) * amp;
                const cp2 = yB + Math.cos(tm * 0.005 + idx * 1.9) * amp;
                const g = ctx.createLinearGradient(0, yB - thick, 0, yB + thick);
                g.addColorStop(0, "rgba(255,255,255,0)");
                g.addColorStop(0.5, col);
                g.addColorStop(1, "rgba(255,255,255,0)");
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.moveTo(-40, yB);
                ctx.bezierCurveTo(w * 0.33, cp1, w * 0.66, cp2, w + 40, yB);
                ctx.lineTo(w + 40, yB + thick);
                ctx.bezierCurveTo(w * 0.66, cp2 + thick * 0.85, w * 0.33, cp1 + thick, -40, yB + thick * 0.8);
                ctx.closePath();
                ctx.fill();
            });

            for (const o of this.orbs) {
                o.x += o.vx * step; o.y += o.vy * step;
                if (o.y < -0.14) { o.y = 1.14; o.x = Math.random(); }
                if (o.x < -0.14) o.x = 1.14; else if (o.x > 1.14) o.x = -0.14;
                const ox = o.x * w, oy = o.y * h;
                const og = ctx.createRadialGradient(ox - o.r * 0.25, oy - o.r * 0.25, 2, ox, oy, o.r);
                og.addColorStop(0, "rgba(255,255,255,0.34)");
                og.addColorStop(0.5, pal.orb[o.cIdx]);
                og.addColorStop(1, "rgba(255,255,255,0)");
                ctx.fillStyle = og;
                ctx.beginPath();
                ctx.arc(ox, oy, o.r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    };

    /* =================================================================
       ORTAK ARKA PLAN, CHARMS BAR & MODAL İSKELETİ ENJEKSİYONU
       ================================================================= */
    const LALE_SVG_HTML = `<svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="iznik-lale-pattern" width="120" height="120" patternUnits="userSpaceOnUse"><path d="M60 12 L108 60 L60 108 L12 60 Z" fill="none" stroke="rgba(212,175,55,0.16)" stroke-width="1"/><circle cx="60" cy="60" r="36" fill="none" stroke="rgba(248,241,225,0.08)" stroke-width="1"/><path d="M60 32 C54 42 48 50 51 62 C53 69 57 73 60 75 C63 73 67 69 69 62 C72 50 66 42 60 32 Z" fill="rgba(140,28,36,0.22)" stroke="rgba(212,175,55,0.34)" stroke-width="1"/><path d="M60 39 C57 48 56 58 60 72 C64 58 63 48 60 39 Z" fill="rgba(212,175,55,0.16)"/><path d="M60 75 L60 92 M60 84 C52 80 47 73 45 66 M60 84 C68 80 73 73 75 66" fill="none" stroke="rgba(212,175,55,0.28)" stroke-width="1.1"/><path d="M0 0 L10 0 L0 10 Z M120 0 L110 0 L120 10 Z M0 120 L10 120 L0 110 Z M120 120 L110 120 L120 110 Z" fill="rgba(212,175,55,0.18)"/></pattern></defs><rect width="100%" height="100%" fill="url(#iznik-lale-pattern)"/></svg>`;

    function ensureChrome() {
        const body = document.body;
        if (!body) return;
        const appShell = $("app-shell");

        if (!$("bg-static")) {
            const frag = document.createDocumentFragment();
            const bg = document.createElement("div");
            bg.id = "bg-static";
            bg.setAttribute("aria-hidden", "true");
            frag.appendChild(bg);

            const cvs = document.createElement("canvas");
            cvs.id = "theme-canvas";
            cvs.setAttribute("aria-hidden", "true");
            frag.appendChild(cvs);

            const lale = document.createElement("div");
            lale.id = "lale-svg-overlay";
            lale.setAttribute("aria-hidden", "true");
            lale.innerHTML = LALE_SVG_HTML;
            frag.appendChild(lale);

            const sheen = document.createElement("div");
            sheen.className = "aero-sheen";
            sheen.setAttribute("aria-hidden", "true");
            frag.appendChild(sheen);

            const droplets = document.createElement("div");
            droplets.id = "aero-droplets-overlay";
            droplets.setAttribute("aria-hidden", "true");
            frag.appendChild(droplets);

            const veil = document.createElement("div");
            veil.id = "subpage-veil";
            if (shellOpts.subpageVeil) veil.classList.add("active");
            veil.setAttribute("aria-hidden", "true");
            frag.appendChild(veil);

            const toastStack = document.createElement("div");
            toastStack.id = "metro-toast-stack";
            toastStack.setAttribute("aria-live", "polite");
            toastStack.setAttribute("aria-atomic", "true");
            frag.appendChild(toastStack);

            body.insertBefore(frag, appShell || body.firstChild);
        } else if (shellOpts.subpageVeil) {
            $("subpage-veil")?.classList.add("active");
        }

        if (!$("charms-backdrop")) {
            const bd = document.createElement("div");
            bd.id = "charms-backdrop";
            bd.addEventListener("click", closeCharms);
            body.appendChild(bd);
        }

        if (!$("charms-drawer")) {
            const hasAdmin = typeof shellOpts.onAdmin === "function";
            const drawer = document.createElement("aside");
            drawer.id = "charms-drawer";
            drawer.setAttribute("aria-label", "Charms Bar");
            drawer.setAttribute("aria-hidden", "true");
            drawer.innerHTML = `
                <div class="charms-rail">
                    <button type="button" class="charm-rail-btn active" data-charm="theme" onclick="switchCharmTab('theme')"><span>🎨</span><span data-i18n="charmTheme">${escapeHtml(t("charmTheme", "Tema"))}</span></button>
                    <button type="button" class="charm-rail-btn" data-charm="perf" onclick="switchCharmTab('perf')"><span>⚡</span><span data-i18n="charmPerf">${escapeHtml(t("charmPerf", "Hız"))}</span></button>
                    <button type="button" class="charm-rail-btn" data-charm="nav" onclick="switchCharmTab('nav')"><span>⊞</span><span data-i18n="charmNav">${escapeHtml(t("charmNav", "Gezin"))}</span></button>
                    ${hasAdmin ? `<button type="button" class="charm-rail-btn" data-charm="admin" onclick="SEB_SHELL._triggerAdmin()"><span>⚙</span><span data-i18n="charmAdmin">${escapeHtml(t("charmAdmin", "Admin"))}</span></button>` : ""}
                </div>
                <div class="charms-pane">
                    <div class="row-between" style="margin-bottom:16px;">
                        <h2 class="metro-display" id="charms-title" style="font-size:1.52rem;">${escapeHtml(t("titleTheme", "Tema & Vurgu"))}</h2>
                        <button type="button" class="win-circle-btn sm" onclick="closeCharms()" aria-label="Kapat">✕</button>
                    </div>
                    <div id="charms-body" style="flex:1;"></div>
                </div>`;
            body.appendChild(drawer);
        }

        if (!$("metro-modal-backdrop")) {
            const mb = document.createElement("div");
            mb.id = "metro-modal-backdrop";
            mb.className = "metro-modal-backdrop hidden";
            mb.addEventListener("click", e => { if (e.target === mb) closeModal(); });
            mb.innerHTML = `<div class="metro-modal-box" id="metro-modal-body" role="dialog" aria-modal="true"></div>`;
            body.appendChild(mb);
        }
    }

    /* =================================================================
       ÜST BAR (TOP QUICK BAR) ORTAK OLUŞTURMA & SENKRONİZASYON
       ================================================================= */
    function renderTopBars() {
        const themeObj = (typeof VISUAL_THEMES !== "undefined" ? VISUAL_THEMES.find(x => x.id === shellState.theme) : null) || { short: "Harmony" };
        const lowLbl = shellState.lowEnd ? t("lowOn", "⚡ Düşük Güç") : t("lowOff", "⚡ Standart");
        const langLbl = isEn() ? "🌐 EN" : "🌐 TR";

        $$("[data-shell-topbar]").forEach(bar => {
            if (bar.dataset.shellBound === "1") return;
            bar.dataset.shellBound = "1";
            const kind = bar.getAttribute("data-shell-topbar") || "page";
            const showCharmsKbd = kind !== "subpage";

            const frag = document.createElement("template");
            frag.innerHTML = `
                <button type="button" class="metro-bar-btn" onclick="openSearchCharm()" title="Ctrl+K">
                    <span data-i18n="topSearch">${escapeHtml(t("topSearch", "Ara"))}</span><span class="kbd-chip">Ctrl+K</span>
                </button>
                <button type="button" class="metro-bar-btn" onclick="cycleTheme()" title="Tema değiştir">
                    <span data-shell-role="theme-label">${escapeHtml(themeObj.short)}</span>
                </button>
                <button type="button" class="metro-bar-btn${shellState.lowEnd ? " active-flag" : ""}" data-shell-role="lowend-btn" onclick="toggleLowEndMode()" title="Performans modu">
                    <span data-shell-role="lowend-label">${escapeHtml(lowLbl)}</span>
                </button>
                <button type="button" class="metro-bar-btn" onclick="toggleLanguage()" title="Dil değiştir / Switch language">
                    <span data-shell-role="lang-label">${escapeHtml(langLbl)}</span>
                </button>
                <button type="button" class="metro-bar-btn" onclick="openCharms('theme')" title="Charms Bar (Alt+C)">
                    <span data-i18n="charmsBtn">${escapeHtml(t("charmsBtn", "Charms"))}</span>${showCharmsKbd ? `<span class="kbd-chip">Alt+C</span>` : ""}
                </button>`;
            bar.appendChild(frag.content);
        });
        syncTopBarLabels();
    }

    function syncTopBarLabels() {
        const themeObj = (typeof VISUAL_THEMES !== "undefined" ? VISUAL_THEMES.find(x => x.id === shellState.theme) : null) || { short: "Harmony" };
        const lowLbl = shellState.lowEnd ? t("lowOn", "⚡ Düşük Güç") : t("lowOff", "⚡ Standart");
        const langLbl = isEn() ? "🌐 EN" : "🌐 TR";

        $$('[data-shell-role="theme-label"]').forEach(el => { el.textContent = themeObj.short; });
        $$('[data-shell-role="lowend-label"]').forEach(el => { el.textContent = lowLbl; });
        $$('[data-shell-role="lowend-btn"]').forEach(el => el.classList.toggle("active-flag", shellState.lowEnd));
        $$('[data-shell-role="lang-label"]').forEach(el => { el.textContent = langLbl; });

        // Geriye dönük ID uyumluluğu
        ["theme-pill-text", "sub-theme-label", "blog-theme-label"].forEach(id => { if ($(id)) $(id).textContent = themeObj.short; });
        ["lowend-pill-text", "sub-lowend-label", "blog-lowend-label"].forEach(id => { if ($(id)) $(id).textContent = lowLbl; });
        ["lowend-top-btn", "blog-lowend-btn"].forEach(id => { $(id)?.classList.toggle("active-flag", shellState.lowEnd); });
        ["lang-pill-text", "sub-lang-label", "blog-lang-label"].forEach(id => { if ($(id)) $(id).textContent = langLbl; });
    }

    function isBlogPostPublic(post) {
        if (!post || post.draft === true) return false;
        if (post.publishAt) {
            const ts = Date.parse(post.publishAt);
            if (!Number.isNaN(ts) && ts > Date.now()) return false;
        }
        return true;
    }

    /* =================================================================
       PIVOT SEKMELERİ KAYIT DEFTERİ (TEK SATIRDA YENİ SAYFA EKLEME)
       ================================================================= */
    const pivotRegistry = [
        { id: "home",     view: "home",     href: "index.html",         label: "ana sayfa",     labelEn: "home",          inPivot: true },
        { id: "blog",     href: "blog.html",          i18n: "navBlog",     label: "blog",          labelEn: "blog",          inPivot: true, count: () => (getConfig().blogPosts || []).filter(isBlogPostPublic).length },
        { id: "news",     href: "news.html",                               label: "haberler",      labelEn: "news",          inPivot: true, count: () => (window.NewsProvider?.cachedDoc ? window.NewsProvider.getPublishedItems().length : null) },
        { id: "tools",    href: "tools.html",                              label: "araçlar",       labelEn: "tools",         inPivot: true, count: () => 44 },
        { id: "games",    href: "games.html",         i18n: "navGames",    label: "oyunlar",       labelEn: "games",         inPivot: true, count: () => (getConfig().games || []).length },
        { id: "about",    view: "about",    href: "index.html#about",    i18n: "navAbout",    label: "hakkımda", labelEn: "about", inPivot: true },
        { id: "projects", view: "projects", href: "index.html#projects", i18n: "navProjects", label: "projeler", labelEn: "projects", count: () => (getConfig().projects || []).length },
        { id: "releases", view: "releases", href: "index.html#releases", i18n: "navReleases", label: "sürümler", labelEn: "releases", count: () => (getConfig().githubReleases || []).length, visible: () => (getConfig().githubReleases || []).length > 0 },
        { id: "now",      href: "now.html",           i18n: "navNow",      label: "now",           labelEn: "now" },
        { id: "cv",       href: "cv.html",            i18n: "navCv",       label: "cv",            labelEn: "cv" },
        { id: "setup",    view: "setup",    href: "index.html#setup",    i18n: "navSetup",    label: "setup",    labelEn: "setup" },
        { id: "hadis",    view: "hadis",    href: "index.html#hadis",    i18n: "navHadis",    label: "40 hadis", labelEn: "40 hadiths" },
        { id: "sysinfo",  view: "sysinfo",  href: "index.html#sysinfo",  i18n: "navSysinfo",  label: "sistem & ip", labelEn: "system & ip" },
        { id: "toolkit",  view: "toolkit",  href: "index.html#toolkit",  i18n: "navToolkit",  label: "format & iso", labelEn: "format & iso" },
        { id: "android",  view: "android",  href: "index.html#android",  i18n: "navAndroid",  label: "android & adb", labelEn: "android & adb" },
        { id: "evcharge", view: "evcharge", href: "index.html#evcharge", i18n: "navEv",       label: "ev şarj",  labelEn: "ev charge" },
        { id: "hwtest",   view: "hwtest",   href: "index.html#hwtest",                        label: "donanım lab", labelEn: "hw lab" },
        { id: "cadlab",   view: "cadlab",   href: "index.html#cadlab",                        label: "atölye & cad", labelEn: "workshop & cad" },
        { id: "contact",  view: "contact",  href: "index.html#contact",  i18n: "navContact",  label: "iletişim", labelEn: "contact" }
    ];

    function resolvePivotLabel(item) {
        if (item.i18n) {
            const fallback = isEn() ? (item.labelEn || item.label) : item.label;
            return t(item.i18n, fallback);
        }
        return isEn() ? (item.labelEn || item.label || item.id) : (item.label || item.id);
    }

    function registerPivot(item) {
        if (!item || !item.id) return;
        const entry = Object.assign({ href: `${item.id}.html`, label: item.id }, item);
        const existingIdx = pivotRegistry.findIndex(p => p.id === entry.id);
        if (existingIdx >= 0) {
            pivotRegistry[existingIdx] = Object.assign({}, pivotRegistry[existingIdx], entry);
        } else if (entry.before) {
            const idx = pivotRegistry.findIndex(p => p.id === entry.before);
            idx >= 0 ? pivotRegistry.splice(idx, 0, entry) : pivotRegistry.push(entry);
        } else if (entry.after) {
            const idx = pivotRegistry.findIndex(p => p.id === entry.after);
            idx >= 0 ? pivotRegistry.splice(idx + 1, 0, entry) : pivotRegistry.push(entry);
        } else {
            pivotRegistry.push(entry);
        }
        if (shellState.initialized) {
            renderPivotBar();
            if (shellState.charmsOpen && shellState.charmTab === "nav") renderCharmsPane();
        }
    }

    function renderPivotBar() {
        const bar = $("pivot-bar");
        if (!bar) return;
        const isSpa = shellOpts.mode === "spa" && typeof shellOpts.onNavigate === "function";
        const activeId = shellState.activePivot ?? shellOpts.activePage;

        bar.innerHTML = pivotRegistry
            .filter(item => item.inPivot === true && (typeof item.visible !== "function" || item.visible()))
            .map(item => {
            const label = resolvePivotLabel(item);
            const active = activeId === item.id;
            const i18nAttr = item.i18n ? ` data-i18n="${escapeHtml(item.i18n)}"` : "";
            const cls = `pivot-tab${active ? " active" : ""}`;
            const curAttr = active ? ' aria-current="page"' : "";

            if (isSpa && item.view) {
                return `<button type="button" class="${cls}" data-pivot="${escapeHtml(item.id)}"${i18nAttr}${curAttr} onclick="SEB_SHELL._navigateView('${escapeHtml(item.view)}')">${escapeHtml(label)}</button>`;
            }
            return `<a href="${escapeHtml(item.href)}" class="${cls}" data-pivot="${escapeHtml(item.id)}"${i18nAttr}${curAttr}>${escapeHtml(label)}</a>`;
        }).join("");
    }

    function setActivePivot(id, scroll = true) {
        shellState.activePivot = id;
        $$("#pivot-bar .pivot-tab").forEach(el => {
            const isAct = el.dataset.pivot === id;
            el.classList.toggle("active", isAct);
            if (isAct) el.setAttribute("aria-current", "page");
            else el.removeAttribute("aria-current");
        });
        if (scroll) {
            const activeTab = document.querySelector("#pivot-bar .pivot-tab.active");
            activeTab?.scrollIntoView({ behavior: shellState.lowEnd ? "auto" : "smooth", inline: "center", block: "nearest" });
        }
    }

    /* =================================================================
       TEMA, VURGU RENGİ, LOW-END, YOĞUNLUK (seb_tile_density) & DİL
       ================================================================= */
    function updateUiScale() {
        const root = document.documentElement;
        const hdr = document.querySelector("#home-view .hub-header");
        const hh = hdr ? Math.min(hdr.offsetHeight || 0, 120) : 64;
        const h = window.innerHeight || 780;
        const scale = Math.min(1, Math.max(0.74, (h - hh) / 780));
        root.style.setProperty("--ui-scale", scale.toFixed(3));
        const desktop = window.innerWidth > 980;
        const compact = document.body.getAttribute("data-density") === "compact";
        document.body.classList.toggle("adv-collapse", desktop && (h <= 780 || compact));
    }

    let uiScaleRaf = 0;
    function scheduleUiScale() {
        if (uiScaleRaf) return;
        uiScaleRaf = requestAnimationFrame(() => { uiScaleRaf = 0; updateUiScale(); });
    }

    function applyDensity(value, notify = true) {
        const d = TILE_DENSITIES.includes(value) ? value : "auto";
        shellState.density = d;
        document.body.setAttribute("data-density", d);
        updateUiScale();
        store.set("seb_tile_density", d);
        shellOpts.onDensityChange?.(d);
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) {
            const L = DENSITY_LABELS[shellState.lang] || DENSITY_LABELS.tr;
            showToast(`${L.toast} ${L[d]}`);
        }
    }

    function densityPickerHtml() {
        const L = DENSITY_LABELS[shellState.lang] || DENSITY_LABELS.tr;
        const cur = document.body.getAttribute("data-density") || "auto";
        return `<div class="metro-micro" style="margin:16px 0 8px;">${escapeHtml(L.title)}</div>
            <p style="font-size:0.76rem;color:rgba(255,255,255,0.72);margin-bottom:8px;">${escapeHtml(L.desc)}</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            ${TILE_DENSITIES.map(k => `<button type="button" class="wp-choice-btn ${cur === k ? "active" : ""}" style="justify-content:center;" onclick="applyDensity('${escapeHtml(k)}')">${escapeHtml(L[k])}</button>`).join("")}
            </div>`;
    }

    function applyTheme(id, notify = true) {
        if (shellState.customThemeActive) clearCustomThemeCss(false);
        const themes = typeof VISUAL_THEMES !== "undefined" ? VISUAL_THEMES : [{ id: "harmony", short: "Harmony", name: "Harmony" }];
        const found = themes.find(x => x.id === id) || themes[0];
        shellState.theme = found.id;
        document.body.setAttribute("data-theme", found.id);
        syncTopBarLabels();
        store.set("seb_visual_theme", found.id);
        shellOpts.onThemeChange?.(found.id, found);
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) showToast(`${t("toastTheme", "Tema:")} ${found.name}`);
    }

    function cycleTheme() {
        const themes = typeof VISUAL_THEMES !== "undefined" ? VISUAL_THEMES : [];
        if (!themes.length) return;
        const idx = themes.findIndex(x => x.id === shellState.theme);
        applyTheme(themes[(idx + 1) % themes.length].id, true);
    }

    function applyAccent(hex, notify = true) {
        const accents = typeof METRO_ACCENTS !== "undefined" ? METRO_ACCENTS : [{ hex: "#0078D7", rgb: "0, 120, 215", light: "#64beff", name: "Metro Mavi" }];
        const found = accents.find(c => c.hex.toLowerCase() === String(hex).toLowerCase()) || accents[0];
        shellState.accentHex = found.hex;
        const rootStyle = document.documentElement.style;
        rootStyle.setProperty("--accent", found.hex);
        rootStyle.setProperty("--accent-rgb", found.rgb);
        rootStyle.setProperty("--accent-light", found.light);
        store.set("seb_metro_accent", found.hex);
        shellOpts.onAccentChange?.(found.hex, found);
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) showToast(`${t("toastAccent", "Vurgu:")} ${found.name}`);
    }

    function setLowEndMode(enabled, notify = true) {
        shellState.lowEnd = Boolean(enabled);
        document.body.classList.toggle("low-end", shellState.lowEnd);
        if (shellState.lowEnd) {
            canvasEngine.stop();
            $$("[data-metro-tilt]").forEach(el => { el.style.transform = ""; });
        } else {
            canvasEngine.start();
        }
        syncTopBarLabels();
        store.set("seb_low_end_mode", shellState.lowEnd ? "1" : "0");
        shellOpts.onLowEndChange?.(shellState.lowEnd);
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) showToast(shellState.lowEnd ? t("toastLowOn", "Düşük performans modu açık.") : t("toastLowOff", "Standart mod açık."));
    }

    const toggleLowEndMode = () => setLowEndMode(!shellState.lowEnd, true);

    function setHighContrast(enabled, notify = true) {
        shellState.highContrast = Boolean(enabled);
        document.body.classList.toggle("high-contrast", shellState.highContrast);
        store.set("seb_high_contrast", shellState.highContrast ? "1" : "0");
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) {
            showToast(shellState.highContrast
                ? (isEn() ? "High Contrast enabled (Gothic & Lale Devri)." : "Yüksek Kontrast açıldı (Gotik & Lale Devri).")
                : (isEn() ? "High Contrast disabled." : "Yüksek Kontrast kapatıldı."));
        }
    }

    const toggleHighContrast = () => setHighContrast(!shellState.highContrast, true);

    /* =================================================================
       İSTEĞE BAĞLI FAVORİ ARAÇLAR ÇUBUĞU (localStorage)
       ================================================================= */
    const FAV_TOOLS_CATALOG = [
        { id: "toolkit",   icon: "⬇",  tr: "Format & ISO",  en: "Format & ISO",  href: "index.html#toolkit",  view: "toolkit" },
        { id: "android",   icon: "📱", tr: "Android ADB",   en: "Android ADB",   href: "index.html#android",  view: "android" },
        { id: "evcharge",  icon: "⚡", tr: "EV Şarj",       en: "EV Charge",     href: "index.html#evcharge", view: "evcharge" },
        { id: "sysinfo",   icon: "🌐", tr: "Sistem & IP",   en: "System & IP",   href: "index.html#sysinfo",  view: "sysinfo" },
        { id: "hwtest",    icon: "🖥", tr: "Donanım Lab",   en: "HW Lab",        href: "index.html#hwtest",   view: "hwtest" },
        { id: "cadlab",    icon: "📐", tr: "Atölye & CAD",  en: "CAD Lab",       href: "index.html#cadlab",   view: "cadlab" },
        { id: "pdf-edit",  icon: "📑", tr: "PDF Araçları",  en: "PDF Tools",     href: "tools.html?tool=pdf-edit" },
        { id: "json-pdf",  icon: "🧾", tr: "JSON Doğrula",  en: "JSON Tool",     href: "tools.html?tool=json-pdf" },
        { id: "img-batch", icon: "🗜", tr: "Görsel Sıkıştır", en: "Image Compress", href: "tools.html?tool=img-batch" },
        { id: "qr-barcode",icon: "🏁", tr: "QR & Barkod",   en: "QR & Barcode",  href: "tools.html?tool=qr-barcode" },
        { id: "diff-checker", icon: "⚖", tr: "Diff Checker", en: "Diff Checker", href: "tools.html?tool=diff-checker" },
        { id: "games",     icon: "🎮", tr: "51 Oyun",       en: "51 Games",      href: "games.html" }
    ];
    const DEFAULT_FAV_TOOLS = ["toolkit", "android", "evcharge", "pdf-edit", "json-pdf"];

    function loadFavTools() {
        try {
            const raw = store.get("seb_fav_tools");
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    const valid = parsed.filter(id => FAV_TOOLS_CATALOG.some(item => item.id === id));
                    shellState.favTools = valid;
                    return;
                }
            }
        } catch {}
        shellState.favTools = DEFAULT_FAV_TOOLS.slice();
    }

    function saveFavTools() {
        store.set("seb_fav_tools", JSON.stringify(shellState.favTools));
    }

    function setFavBarOpen(enabled, notify = true) {
        shellState.favBarOpen = Boolean(enabled);
        store.set("seb_fav_bar_enabled", shellState.favBarOpen ? "1" : "0");
        renderFavToolsBar();
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) {
            showToast(shellState.favBarOpen
                ? (isEn() ? "Favorite Tools bar shown." : "Favori Araçlar çubuğu açıldı.")
                : (isEn() ? "Favorite Tools bar hidden." : "Favori Araçlar çubuğu gizlendi."));
        }
    }

    const toggleFavBar = () => setFavBarOpen(!shellState.favBarOpen, true);

    function toggleFavTool(id) {
        if (!FAV_TOOLS_CATALOG.some(item => item.id === id)) return;
        const idx = shellState.favTools.indexOf(id);
        if (idx >= 0) shellState.favTools.splice(idx, 1);
        else shellState.favTools.push(id);
        saveFavTools();
        renderFavToolsBar();
        if (shellState.charmsOpen) renderCharmsPane();
    }

    function renderFavToolsBar() {
        const appShell = $("app-shell");
        if (!appShell) return;
        let bar = $("seb-fav-tools-bar");
        if (!shellState.favBarOpen) {
            if (bar) bar.classList.add("hidden");
            return;
        }
        if (!bar) {
            bar = document.createElement("nav");
            bar.id = "seb-fav-tools-bar";
            bar.className = "fav-tools-bar";
            bar.setAttribute("aria-label", isEn() ? "Favorite Tools" : "Favori Araçlar");
            appShell.insertBefore(bar, appShell.firstChild);
        }
        bar.classList.remove("hidden");
        const isSpa = shellOpts.mode === "spa" && typeof shellOpts.onNavigate === "function";
        const items = shellState.favTools
            .map(id => FAV_TOOLS_CATALOG.find(item => item.id === id))
            .filter(Boolean);

        const chips = items.length
            ? items.map(item => {
                const label = isEn() ? item.en : item.tr;
                if (isSpa && item.view) {
                    return `<button type="button" class="fav-tool-chip" onclick="SEB_SHELL._navigateView('${escapeHtml(item.view)}')"><span>${escapeHtml(item.icon)}</span><span>${escapeHtml(label)}</span></button>`;
                }
                return `<a href="${escapeHtml(item.href)}" class="fav-tool-chip"><span>${escapeHtml(item.icon)}</span><span>${escapeHtml(label)}</span></a>`;
            }).join("")
            : `<span class="mono-sm" style="opacity:0.75;">${escapeHtml(isEn() ? "Pin tools from Charms → Nav." : "Charms → Gezin sekmesinden araç sabitleyin.")}</span>`;

        bar.innerHTML = `
            <div class="fav-tools-inner">
                <span class="metro-micro fav-tools-label">★ ${escapeHtml(isEn() ? "FAVORITES" : "FAVORİ ARAÇLAR")}</span>
                <div class="fav-tools-list">${chips}</div>
                <div class="row-center" style="gap:5px;flex-shrink:0;">
                    <button type="button" class="metro-flat-btn xs" onclick="openCharms('nav')" title="${escapeHtml(isEn() ? "Customize favorites" : "Favorileri düzenle")}">✎</button>
                    <button type="button" class="metro-flat-btn xs" onclick="toggleFavBar()" aria-label="${escapeHtml(isEn() ? "Hide favorite bar" : "Favori çubuğunu gizle")}">✕</button>
                </div>
            </div>`;
    }

    /* =================================================================
       MODALLARDA KLAVYE ODAK KİLİDİ (FOCUS TRAP) + ESC ODAK DÖNÜŞÜ
       ================================================================= */
    const FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusTrap = {
        stack: [],
        observed: new WeakSet(),

        isVisible(el) {
            if (!el || !el.isConnected) return false;
            if (el.classList.contains("hidden")) return false;
            if (el.id === "charms-drawer" && !el.classList.contains("open")) return false;
            if (el.getAttribute("aria-hidden") === "true" && el.id !== "metro-modal-backdrop") return false;
            const style = window.getComputedStyle(el);
            return style.display !== "none" && style.visibility !== "hidden";
        },

        getFocusables(container) {
            return Array.from(container.querySelectorAll(FOCUSABLE_SEL)).filter(el => {
                if (el.offsetParent === null && window.getComputedStyle(el).position !== "fixed") return false;
                return !el.closest(".hidden");
            });
        },

        activate(container) {
            if (!container) return;
            const existing = this.stack.find(entry => entry.el === container);
            if (existing) return;
            const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            this.stack.push({ el: container, prev });
            requestAnimationFrame(() => {
                if (!this.isVisible(container)) return;
                if (container.contains(document.activeElement)) return;
                const list = this.getFocusables(container);
                if (list.length) list[0].focus();
                else {
                    if (!container.hasAttribute("tabindex")) container.setAttribute("tabindex", "-1");
                    container.focus();
                }
            });
        },

        deactivate(container) {
            const idx = this.stack.findIndex(entry => entry.el === container);
            if (idx < 0) return;
            const [removed] = this.stack.splice(idx, 1);
            if (this.stack.length === 0 && removed?.prev && removed.prev.isConnected) {
                try { removed.prev.focus(); } catch {}
            }
        },

        syncContainer(container) {
            if (!container) return;
            if (this.isVisible(container)) this.activate(container);
            else this.deactivate(container);
        },

        handleTab(e) {
            if (e.key !== "Tab" || !this.stack.length) return;
            const top = this.stack[this.stack.length - 1];
            if (!top || !this.isVisible(top.el)) {
                this.stack.pop();
                return;
            }
            const list = this.getFocusables(top.el);
            if (!list.length) { e.preventDefault(); return; }
            const first = list[0];
            const last = list[list.length - 1];
            const active = document.activeElement;
            if (e.shiftKey) {
                if (active === first || !top.el.contains(active)) {
                    e.preventDefault();
                    last.focus();
                }
            } else {
                if (active === last || !top.el.contains(active)) {
                    e.preventDefault();
                    first.focus();
                }
            }
        },

        observeKnownModals() {
            const ids = ["metro-modal-backdrop", "charms-drawer", "ai-drawer-backdrop", "blog-reader-overlay", "blog-lightbox", "game-player-overlay"];
            const attach = el => {
                if (!el || this.observed.has(el)) return;
                this.observed.add(el);
                if (typeof MutationObserver !== "undefined") {
                    new MutationObserver(() => this.syncContainer(el)).observe(el, {
                        attributes: true,
                        attributeFilter: ["class", "aria-hidden", "style"]
                    });
                }
            };
            ids.forEach(id => attach($(id)));
        }
    };

    /* =================================================================
       OPSİYONEL ANALİTİK (BOŞKEN SIFIR HARİCİ İSTEK)
       ================================================================= */
    function initAnalytics() {
        const cfg = getConfig().analytics || {};
        const cfToken = String(cfg.cloudflareToken || "").trim();
        const gcCode = String(cfg.goatcounterCode || "").trim();
        if (!cfToken && !gcCode) return;

        if (cfToken && !document.querySelector('script[data-seb-analytics="cf"]')) {
            const s = document.createElement("script");
            s.defer = true;
            s.src = "https://static.cloudflareinsights.com/beacon.min.js";
            s.setAttribute("data-cf-beacon", JSON.stringify({ token: cfToken }));
            s.setAttribute("data-seb-analytics", "cf");
            document.head.appendChild(s);
        }
        if (gcCode && /^[a-z0-9-]+$/i.test(gcCode) && !document.querySelector('script[data-seb-analytics="gc"]')) {
            const s = document.createElement("script");
            s.async = true;
            s.src = "https://gc.zgo.at/count.js";
            s.setAttribute("data-goatcounter", `https://${gcCode}.goatcounter.com/count`);
            s.setAttribute("data-seb-analytics", "gc");
            document.head.appendChild(s);
        }
    }

    function applyLanguage(lang, notify = true) {
        shellState.lang = lang === "en" ? "en" : "tr";
        document.documentElement.lang = shellState.lang;
        store.set("seb_site_lang", shellState.lang);

        $$("[data-i18n]").forEach(el => {
            const key = el.getAttribute("data-i18n");
            if (key) el.textContent = t(key, el.textContent);
        });

        renderPivotBar();
        syncTopBarLabels();
        renderFavToolsBar();
        shellOpts.onLangChange?.(shellState.lang);
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) showToast(t("toastLang", "Dil güncellendi."));
    }

    const toggleLanguage = () => applyLanguage(shellState.lang === "tr" ? "en" : "tr", true);

    /* =================================================================
       WINDOWS 8 CHARMS BAR (ALT+C)
       ================================================================= */
    function setCharmsOpen(open, tab) {
        shellState.charmsOpen = Boolean(open);
        if (tab) shellState.charmTab = tab;
        $("charms-backdrop")?.classList.toggle("open", shellState.charmsOpen);
        $("charms-drawer")?.classList.toggle("open", shellState.charmsOpen);
        $("charms-drawer")?.setAttribute("aria-hidden", String(!shellState.charmsOpen));
        focusTrap.syncContainer($("charms-drawer"));
        shellOpts.onCharmsChange?.(shellState.charmsOpen);
        if (shellState.charmsOpen) renderCharmsPane();
    }

    const openCharms = (tab = "theme") => setCharmsOpen(true, tab);
    const closeCharms = () => setCharmsOpen(false);
    const switchCharmTab = tab => { shellState.charmTab = tab; renderCharmsPane(); };

    function renderCharmsPane() {
        $$(".charm-rail-btn").forEach(b => b.classList.toggle("active", b.dataset.charm === shellState.charmTab));
        const tEl = $("charms-title"), bEl = $("charms-body");
        if (!bEl) return;

        if (shellState.charmTab === "theme") {
            const themes = typeof VISUAL_THEMES !== "undefined" ? VISUAL_THEMES : [];
            const accents = typeof METRO_ACCENTS !== "undefined" ? METRO_ACCENTS : [];
            if (tEl) tEl.textContent = t("titleTheme", "Tema & Vurgu");
            bEl.innerHTML = `
                <div class="metro-micro" style="margin-bottom:8px;">${escapeHtml(t("visualThemes", "Görsel Temalar"))}</div>
                ${themes.map(th => `
                    <button type="button" class="wp-choice-btn ${shellState.theme === th.id ? "active" : ""}" onclick="applyTheme('${escapeHtml(th.id)}')">
                        <div class="wp-preview-chip" style="background:${escapeHtml(th.preview)};"></div>
                        <div>
                            <div style="font-size:0.83rem;font-weight:600;color:#fff;">${escapeHtml(th.name)}</div>
                            <div style="font-size:0.7rem;color:rgba(255,255,255,0.68);">${escapeHtml(th.desc)}</div>
                        </div>
                    </button>`).join("")}
                <div class="metro-micro" style="margin:14px 0 8px;">${escapeHtml(isEn() ? "Custom Theme & Glass" : "Özel Tema & Cam Efekti")}</div>
                <button type="button" class="wp-choice-btn ${shellState.customThemeActive ? "active" : ""}" style="justify-content:space-between;" onclick="openCustomThemeMaker()">
                    <div>
                        <div style="font-size:0.83rem;font-weight:600;color:#fff;">🎨 ${escapeHtml(isEn() ? "Custom Theme Maker" : "Özel Tema Oluşturucu")}</div>
                        <div style="font-size:0.7rem;color:rgba(255,255,255,0.72);">${escapeHtml(isEn() ? "Gradient, opacity, blur, accent & JSON" : "Gradyan, saydamlık, bulanıklık, vurgu & JSON")}</div>
                    </div>
                    <span class="source-badge">${escapeHtml(shellState.customThemeActive ? (isEn() ? "ACTIVE" : "AKTİF") : "→")}</span>
                </button>
                <button type="button" class="wp-choice-btn ${shellState.droplets ? "active" : ""}" style="justify-content:space-between;" onclick="toggleDroplets()" aria-pressed="${shellState.droplets ? "true" : "false"}">
                    <div>
                        <div style="font-size:0.83rem;font-weight:600;color:#fff;">💧 ${escapeHtml(isEn() ? "Aero Glass Droplets" : "Cam / Su Damlası Katmanı")}</div>
                        <div style="font-size:0.7rem;color:rgba(255,255,255,0.72);">${escapeHtml(isEn() ? "Subtle Frutiger Aero water droplets overlay" : "Hafif Frutiger Aero su damlası dokusu")}</div>
                    </div>
                    <span class="source-badge">${escapeHtml(shellState.droplets ? (isEn() ? "ON" : "AÇIK") : (isEn() ? "OFF" : "KAPALI"))}</span>
                </button>
                <div class="metro-micro" style="margin:14px 0 8px;">${escapeHtml(isEn() ? "Accessibility (Gothic & Lale Devri)" : "Erişilebilirlik (Gotik & Lale Devri)")}</div>
                <button type="button" class="wp-choice-btn ${shellState.highContrast ? "active" : ""}" style="justify-content:space-between;" onclick="toggleHighContrast()" aria-pressed="${shellState.highContrast ? "true" : "false"}">
                    <div>
                        <div style="font-size:0.83rem;font-weight:600;color:#fff;">◐ ${escapeHtml(isEn() ? "High Contrast Mode" : "Yüksek Kontrast Modu")}</div>
                        <div style="font-size:0.7rem;color:rgba(255,255,255,0.72);">${escapeHtml(isEn() ? "Boosts legibility in Gothic & Lale Devri themes" : "Gotik ve Lale Devri temalarında okunabilirliği artırır")}</div>
                    </div>
                    <span class="source-badge">${escapeHtml(shellState.highContrast ? (isEn() ? "ON" : "AÇIK") : (isEn() ? "OFF" : "KAPALI"))}</span>
                </button>
                <div class="metro-micro" style="margin:14px 0 8px;">${escapeHtml(t("metroAccent", "Vurgu Rengi"))}</div>
                <div class="accent-grid">
                    ${accents.map(c => `
                        <button type="button" class="accent-btn ${shellState.accentHex.toLowerCase() === c.hex.toLowerCase() ? "active" : ""}" style="background:${escapeHtml(c.hex)};" onclick="applyAccent('${escapeHtml(c.hex)}')">
                            <span>${escapeHtml(c.name)}</span><span>${shellState.accentHex.toLowerCase() === c.hex.toLowerCase() ? "✓" : ""}</span>
                        </button>`).join("")}
                </div>`;
            return;
        }

        if (shellState.charmTab === "perf") {
            if (tEl) tEl.textContent = t("titlePerf", "Performans");
            const descKey = shellOpts.mode === "spa" ? "perfDesc" : "perfDescBlog";
            bEl.innerHTML = `
                <p style="font-size:0.83rem;color:rgba(255,255,255,0.82);margin-bottom:14px;">${escapeHtml(t(descKey, t("perfDesc", "")))}</p>
                <button type="button" class="metro-btn-primary" style="width:100%;margin-bottom:14px;" onclick="toggleLowEndMode()">
                    ${escapeHtml(shellState.lowEnd ? t("perfBtnOff", "Standart Moda Geç") : t("perfBtnOn", "Düşük Performans Modunu Aç"))}
                </button>
                <div class="info-stripe" style="font-size:0.78rem;"><strong>${escapeHtml(t("perfStatus", "Durum:"))}</strong> ${escapeHtml(shellState.lowEnd ? t("perfStateLow", "Düşük Güç") : t("perfStateStd", "Standart"))}</div>${densityPickerHtml()}
                <div class="metro-micro" style="margin:16px 0 8px;">${escapeHtml(isEn() ? "Windows 8 Experience" : "Windows 8 Deneyimi")}</div>
                <button type="button" class="wp-choice-btn ${shellState.aeroSounds && !shellState.lowEnd ? "active" : ""}" style="justify-content:space-between;" onclick="toggleAeroSounds()" aria-pressed="${shellState.aeroSounds ? "true" : "false"}">
                    <div>
                        <div style="font-size:0.82rem;font-weight:600;color:#fff;">🔊 ${escapeHtml(isEn() ? "Aero Click Sounds" : "Aero Tıklama Sesleri")}</div>
                        <div style="font-size:0.7rem;color:rgba(255,255,255,0.7);">${escapeHtml(shellState.lowEnd ? (isEn() ? "Auto-muted in Low-End mode" : "Low-End modunda otomatik kapalı") : (isEn() ? "Subtle Web Audio feedback (default off)" : "Hafif Web Audio geri bildirimi (varsayılan kapalı)"))}</div>
                    </div>
                    <span class="source-badge">${escapeHtml(shellState.aeroSounds && !shellState.lowEnd ? (isEn() ? "ON" : "AÇIK") : (isEn() ? "OFF" : "KAPALI"))}</span>
                </button>
                <button type="button" class="wp-choice-btn ${shellState.lockScreenEnabled ? "active" : ""}" style="justify-content:space-between;" onclick="toggleLockScreenSetting()" aria-pressed="${shellState.lockScreenEnabled ? "true" : "false"}">
                    <div>
                        <div style="font-size:0.82rem;font-weight:600;color:#fff;">🔒 ${escapeHtml(isEn() ? "Win8 Lock Screen on Load" : "Win8 Kilit Ekranı (Açılışta)")}</div>
                        <div style="font-size:0.7rem;color:rgba(255,255,255,0.7);">${escapeHtml(isEn() ? "Swipe-up lock screen with clock" : "Yukarı kaydırmalı saatli kilit ekranı")}</div>
                    </div>
                    <span class="source-badge">${escapeHtml(shellState.lockScreenEnabled ? (isEn() ? "ON" : "AÇIK") : (isEn() ? "OFF" : "KAPALI"))}</span>
                </button>
                <div class="row-center" style="gap:6px;margin-top:6px;">
                    <button type="button" class="metro-flat-btn xs" style="flex:1;" onclick="closeCharms();openWin8LockScreen()">🔒 ${escapeHtml(isEn() ? "Lock Now" : "Şimdi Kilitle")}</button>
                    <button type="button" class="metro-flat-btn xs" style="flex:1;" onclick="closeCharms();openTerminal()">⌨ ${escapeHtml(isEn() ? "Terminal (Alt+T)" : "Terminal (Alt+T)")}</button>
                    <button type="button" class="metro-flat-btn xs" style="flex:1;" onclick="closeCharms();openShortcutsModal()">? ${escapeHtml(isEn() ? "Shortcuts" : "Kısayollar")}</button>
                </div>`;
            return;
        }

        if (tEl) tEl.textContent = t("titleNav", "Gezinme");
        const isSpa = shellOpts.mode === "spa" && typeof shellOpts.onNavigate === "function";
        const homeBtn = isSpa
            ? `<button type="button" class="wp-choice-btn" style="justify-content:space-between;" onclick="SEB_SHELL._navigateView('home');closeCharms()"><span style="font-size:0.85rem;font-weight:600;text-transform:capitalize;">${escapeHtml(t("homeHub", "Ana Sayfa"))}</span><span>→</span></button>`
            : `<a href="index.html" class="wp-choice-btn" style="justify-content:space-between;"><span style="font-size:0.85rem;font-weight:600;text-transform:capitalize;">${escapeHtml(t("homeHub", "Ana Sayfa"))}</span><span>→</span></a>`;

        const itemsHtml = pivotRegistry
            .filter(item => item.id !== "home" && (typeof item.visible !== "function" || item.visible()))
            .map(item => {
            const base = resolvePivotLabel(item);
            const cnt = typeof item.count === "function" ? item.count() : null;
            const label = cnt !== null && cnt !== undefined ? `${base} (${cnt})` : base;
            if (isSpa && item.view) {
                return `<button type="button" class="wp-choice-btn" style="justify-content:space-between;" onclick="SEB_SHELL._navigateView('${escapeHtml(item.view)}');closeCharms()"><span style="font-size:0.85rem;font-weight:600;text-transform:capitalize;">${escapeHtml(label)}</span><span>→</span></button>`;
            }
            return `<a href="${escapeHtml(item.href)}" class="wp-choice-btn" style="justify-content:space-between;"><span style="font-size:0.85rem;font-weight:600;text-transform:capitalize;">${escapeHtml(label)}</span><span>→</span></a>`;
        }).join("");

        const ambientBtn = `<button type="button" class="wp-choice-btn" style="justify-content:space-between;border-left:3px solid var(--accent-light);" onclick="SEB_SHELL._openAmbient()"><span style="font-size:0.85rem;font-weight:600;">🕒 ${escapeHtml(isEn() ? "Ambient Desk Clock" : "Ambient Masa Saati")}</span><span class="kbd-chip">#ambient</span></button>`;

        const adminBtn = typeof shellOpts.onAdmin === "function"
            ? `<button type="button" class="metro-btn-primary" style="width:100%;margin-top:10px;" onclick="SEB_SHELL._triggerAdmin()">${escapeHtml(t("adminBtn", "⚙ Yönetim Paneli"))}</button>`
            : "";

        const favSection = `
            <div class="metro-micro" style="margin:14px 0 7px;">★ ${escapeHtml(isEn() ? "Favorite Tools Bar" : "Favori Araçlar Çubuğu")}</div>
            <button type="button" class="wp-choice-btn ${shellState.favBarOpen ? "active" : ""}" style="justify-content:space-between;" onclick="toggleFavBar()" aria-pressed="${shellState.favBarOpen ? "true" : "false"}">
                <span style="font-size:0.82rem;font-weight:600;">${escapeHtml(isEn() ? "Show Top Favorites Bar" : "Üstte Favori Çubuğunu Göster")}</span>
                <span class="source-badge">${escapeHtml(shellState.favBarOpen ? (isEn() ? "ON" : "AÇIK") : (isEn() ? "OFF" : "KAPALI"))}</span>
            </button>
            <div class="fav-picker-grid">
                ${FAV_TOOLS_CATALOG.map(item => {
                    const pinned = shellState.favTools.includes(item.id);
                    const lbl = isEn() ? item.en : item.tr;
                    return `<button type="button" class="fav-pick-btn${pinned ? " active" : ""}" onclick="toggleFavTool('${escapeHtml(item.id)}')" aria-pressed="${pinned ? "true" : "false"}">${escapeHtml(item.icon)} ${escapeHtml(lbl)}</button>`;
                }).join("")}
            </div>`;

        bEl.innerHTML = homeBtn + ambientBtn + favSection + `<div class="metro-micro" style="margin:14px 0 7px;">${escapeHtml(isEn() ? "Sections" : "Bölümler")}</div>` + itemsHtml + adminBtn;
    }

    /* =================================================================
       MODAL & CTRL+K SEARCH CHARM (KAYITLI ARAMA KAYNAKLARI)
       ================================================================= */
    function closeModal() {
        const mb = $("metro-modal-backdrop");
        mb?.classList.add("hidden");
        const box = $("metro-modal-body");
        if (box) {
            box.classList.remove("game-modal", "cinema-mode");
            box.innerHTML = "";
        }
        focusTrap.deactivate(mb);
        shellOpts.onModalClose?.();
    }

    const searchSources = [];
    let lastSearchHits = [];

    function registerSearchSource(source) {
        if (!source || !source.id || typeof source.search !== "function") return;
        const idx = searchSources.findIndex(s => s.id === source.id);
        if (idx >= 0) searchSources[idx] = source;
        else searchSources.push(source);
    }

    function registerDefaultSearchSources() {
        const goView = (view, navOpts) => {
            closeModal();
            if (shellOpts.mode === "spa" && typeof shellOpts.onNavigate === "function") {
                shellOpts.onNavigate(view, true, navOpts);
            } else {
                window.location.href = `index.html#${view}`;
            }
        };

        registerSearchSource({
            id: "smart-commands",
            search(q) {
                const norm = s => String(s || "")
                    .toLocaleLowerCase("tr-TR")
                    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u")
                    .replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
                    .trim();
                const qn = norm(q);
                if (!qn) return [];
                const cmds = [
                    { keys: ["tema lale", "theme lale", "lale devri"], badge: "Komut", title: "🎨 Tema: Lale Devri (Osmanlı)", sub: "applyTheme('lale')", run: () => { closeModal(); applyTheme("lale", true); } },
                    { keys: ["tema harmony", "theme harmony"], badge: "Komut", title: "🎨 Tema: Harmony (Win7 Mavi)", sub: "applyTheme('harmony')", run: () => { closeModal(); applyTheme("harmony", true); } },
                    { keys: ["tema aurora", "theme aurora"], badge: "Komut", title: "🎨 Tema: Aurora (Zümrüt)", sub: "applyTheme('aurora')", run: () => { closeModal(); applyTheme("aurora", true); } },
                    { keys: ["tema meadow", "theme meadow"], badge: "Komut", title: "🎨 Tema: Meadow (Doğa)", sub: "applyTheme('meadow')", run: () => { closeModal(); applyTheme("meadow", true); } },
                    { keys: ["tema twilight", "theme twilight"], badge: "Komut", title: "🎨 Tema: Twilight (Akşam Aero)", sub: "applyTheme('twilight')", run: () => { closeModal(); applyTheme("twilight", true); } },
                    { keys: ["tema gotik", "tema gothic", "theme gothic"], badge: "Komut", title: "🎨 Tema: Gotik (Blackletter)", sub: "applyTheme('gothic')", run: () => { closeModal(); applyTheme("gothic", true); } },
                    { keys: ["ozel tema", "custom theme", "tema olustur"], badge: "Komut", title: "🎨 Özel Tema Oluşturucu (Custom Theme Maker)", sub: "Gradyan, saydamlık, bulanıklık, JSON", run: () => { closeModal(); openCustomThemeMaker(); } },
                    { keys: ["yogunluk kompakt", "density compact", "kompakt"], badge: "Komut", title: "⊞ Yoğunluk: Kompakt", sub: "applyDensity('compact')", run: () => { closeModal(); applyDensity("compact", true); } },
                    { keys: ["yogunluk otomatik", "density auto"], badge: "Komut", title: "⊞ Yoğunluk: Otomatik", sub: "applyDensity('auto')", run: () => { closeModal(); applyDensity("auto", true); } },
                    { keys: ["yogunluk standart", "density standard"], badge: "Komut", title: "⊞ Yoğunluk: Standart", sub: "applyDensity('standard')", run: () => { closeModal(); applyDensity("standard", true); } },
                    { keys: ["yogunluk genis", "density large"], badge: "Komut", title: "⊞ Yoğunluk: Geniş", sub: "applyDensity('large')", run: () => { closeModal(); applyDensity("large", true); } },
                    {
                        keys: ["oyun rastgele", "random game", "rastgele oyun"],
                        badge: "Komut",
                        title: "🎲 Rastgele Oyun Başlat",
                        sub: "51 tarayıcı oyunundan rastgele birini aç",
                        run: () => {
                            closeModal();
                            const games = getConfig().games || [];
                            if (!games.length) { window.location.href = "games.html"; return; }
                            const pick = games[Math.floor(Math.random() * games.length)];
                            if (typeof window.openGamesHubPlayer === "function") window.openGamesHubPlayer(pick.id);
                            else if (typeof window.openGameModal === "function") window.openGameModal(pick.id);
                            else window.location.href = `games.html?play=${encodeURIComponent(pick.id)}`;
                        }
                    },
                    { keys: ["git haberler", "go news", "haberler"], badge: "Komut", title: "📰 Git: Günlük Haberler (news.html)", sub: "Günlük Brifing Merkezi", run: () => { closeModal(); window.location.href = "news.html"; } },
                    { keys: ["git araclar", "go tools", "araclar"], badge: "Komut", title: "🧰 Git: Tarayıcı Araçları (tools.html)", sub: "44 istemci tarafı araç", run: () => { closeModal(); window.location.href = "tools.html"; } },
                    { keys: ["ambient", "masa saati"], badge: "Komut", title: "🕒 Ambient Masa Saati (#ambient)", sub: "Tam ekran saat & Pomodoro", run: () => { closeModal(); api._openAmbient(); } },
                    { keys: ["lowend", "low-end", "dusuk guc", "performans"], badge: "Komut", title: "⚡ Low-End Performans Modunu Aç/Kapa", sub: shellState.lowEnd ? "Şu an AÇIK → Standart moda geç" : "Şu an KAPALI → Düşük güç modunu aç", run: () => { closeModal(); toggleLowEndMode(); } },
                    { keys: ["terminal", "konsol", "cmd", "alt+t"], badge: "Komut", title: "⌨ İnteraktif Terminal Aç (Alt+T / ~)", sub: "help, neofetch, ls, open, theme, density", run: () => { closeModal(); openTerminal(); } },
                    { keys: ["kilit", "lock", "lockscreen"], badge: "Komut", title: "🔒 Windows 8 Kilit Ekranını Aç", sub: "Yukarı kaydırmalı kilit ekranı", run: () => { closeModal(); openWin8LockScreen(); } },
                    { keys: ["kisayol", "shortcuts", "yardim"], badge: "Komut", title: "⌨ Klavye Kısayol Kılavuzu (?)", sub: "Tüm klavye kısayollarını görüntüle", run: () => { closeModal(); openShortcutsModal(); } }
                ];
                return cmds
                    .filter(c => c.keys.some(k => k.includes(qn) || qn.includes(k)))
                    .map(c => ({ badge: c.badge, title: c.title, sub: c.sub, onSelect: c.run }));
            }
        });

        registerSearchSource({
            id: "games",
            search(q) {
                const qTr = q.toLocaleLowerCase("tr-TR");
                const games = getConfig().games || [];
                const out = [];
                if ("minecraft nether overworld örs ors anvil büyü buyu koordinat".includes(qTr) || qTr.includes("minecraft") || qTr.includes("nether") || qTr.includes("anvil") || qTr.includes("örs")) {
                    out.push({
                        badge: "Minecraft",
                        title: isEn() ? "⛏️ Minecraft Helpers (Nether & Anvil)" : "⛏️ Minecraft Yardımcıları (Nether & Örs)",
                        sub: isEn() ? "Overworld ↔ Nether (÷8/×8) & Anvil XP Optimizer" : "Overworld ↔ Nether (÷8/×8) & Örs Büyü Sırası",
                        onSelect: () => {
                            closeModal();
                            if (typeof window.openGamesHubTab === "function") window.openGamesHubTab("minecraft");
                            else window.location.href = "games.html?tab=minecraft";
                        }
                    });
                }
                for (const g of games) {
                    const cat = g.category || g.cat || "Arcade";
                    const hay = `${g.num} ${g.id} ${g.title} ${cat} ${gameCatLabel(cat)}`.toLocaleLowerCase("tr-TR");
                    if (hay.includes(qTr)) {
                        out.push({
                            badge: isEn() ? "Game" : "Oyun",
                            title: `${g.icon || "🎮"} ${g.title}`,
                            sub: `#${g.num} · ${gameCatLabel(cat)}`,
                            onSelect: () => {
                                closeModal();
                                if (typeof window.openGamesHubPlayer === "function") window.openGamesHubPlayer(g.id);
                                else window.location.href = `games.html?play=${encodeURIComponent(g.id)}`;
                            }
                        });
                    }
                }
                return out;
            }
        });

        registerSearchSource({
            id: "blog",
            search(q) {
                const posts = (getConfig().blogPosts || []).filter(isBlogPostPublic);
                const out = [];
                for (const b of posts) {
                    if (`${b.title} ${b.excerpt} ${b.category} ${b.seriesId || ""}`.toLowerCase().includes(q)) {
                        out.push({
                            badge: "Blog",
                            title: b.title,
                            sub: `${b.day} ${b.month} ${b.year} · ${b.category}`,
                            onSelect: () => {
                                closeModal();
                                if (typeof window.openArticle === "function") window.openArticle(b.id, true);
                                else window.location.href = `blog.html?post=${encodeURIComponent(b.id)}`;
                            }
                        });
                    }
                }
                return out;
            }
        });

        registerSearchSource({
            id: "ambient",
            search(q) {
                const qTr = q.toLocaleLowerCase("tr-TR");
                if ("ambient masa saati desk clock pomodoro oled ekran".includes(qTr) || qTr.includes("ambient") || qTr.includes("pomodoro") || qTr.includes("saat")) {
                    return [{
                        badge: "Ambient",
                        title: isEn() ? "🕒 Ambient Desk Clock Mode (#ambient)" : "🕒 Ambient Masa Saati Modu (#ambient)",
                        sub: isEn() ? "Fullscreen Clock · Kayseri Weather · Pomodoro · Daily Headlines" : "Tam Ekran Saat · Kayseri Hava · Pomodoro · Günün Başlıkları",
                        onSelect: () => {
                            closeModal();
                            api._openAmbient();
                        }
                    }];
                }
                return [];
            }
        });

        registerSearchSource({
            id: "news",
            search(q) {
                const items = shellLazyNewsItems || [];
                const out = [];
                for (const n of items) {
                    const hl = (n.highlights || []).map(h => `${h.category || ""} ${h.title || ""} ${h.summary || ""}`).join(" ");
                    const hay = `${n.date || ""} ${n.title || ""} ${(n.tags || []).join(" ")} ${hl} ${n.deepDive || ""}`.toLocaleLowerCase("tr-TR");
                    if (hay.includes(q.toLocaleLowerCase("tr-TR"))) {
                        out.push({
                            badge: isEn() ? "Briefing" : "Haber",
                            title: n.title,
                            sub: `${n.date}${n.highlights?.[0]?.title ? " · " + n.highlights[0].title : ""}`,
                            onSelect: () => {
                                closeModal();
                                window.location.href = `news.html?id=${encodeURIComponent(n.id)}`;
                            }
                        });
                    }
                }
                return out;
            }
        });

        registerSearchSource({
            id: "projects",
            search(q) {
                const list = getConfig().projects || [];
                const out = [];
                for (const p of list) {
                    if (`${p.title} ${p.description} ${(p.tech || []).join(" ")}`.toLowerCase().includes(q)) {
                        out.push({
                            badge: isEn() ? "Project" : "Proje",
                            title: p.title,
                            sub: p.year,
                            onSelect: () => {
                                closeModal();
                                if (shellOpts.mode === "spa" && typeof shellOpts.onNavigate === "function") {
                                    shellOpts.onNavigate("projects");
                                    if (typeof window.openProjectModal === "function") window.openProjectModal(p.id);
                                } else {
                                    window.location.href = "index.html#projects";
                                }
                            }
                        });
                    }
                }
                return out;
            }
        });

        registerSearchSource({
            id: "toolkit",
            search(q) {
                const apps = getConfig().toolkit?.apps || [];
                const out = [];
                for (const a of apps) {
                    if (`${a.name} ${a.cat} ${a.winget}`.toLowerCase().includes(q)) {
                        out.push({
                            badge: "Format & ISO",
                            title: a.name,
                            sub: `${a.cat}${a.winget ? " · " + a.winget : ""}`,
                            onSelect: () => goView("toolkit", { toolkitCat: "Tümü" })
                        });
                    }
                }
                return out;
            }
        });

        registerSearchSource({
            id: "android",
            search(q) {
                const cmds = getConfig().androidModding?.commands || [];
                const out = [];
                for (const cmd of cmds) {
                    if (`${cmd.title} ${cmd.cmd} ${cmd.note}`.toLowerCase().includes(q)) {
                        out.push({
                            badge: "ADB / Fastboot",
                            title: cmd.title,
                            sub: cmd.cmd,
                            onSelect: () => goView("android")
                        });
                    }
                }
                return out;
            }
        });

        registerSearchSource({
            id: "lab",
            search(q) {
                const qTr = q.toLocaleLowerCase("tr-TR");
                const out = [];
                const hwHay = "donanım donanim hwtest ekran piksel ölü olu hz ghosting klavye nkro fare mouse polling çift cift ses audio stereo frekans gamepad kol drift titreşim titresim";
                if (hwHay.includes(qTr) || qTr.includes("hwtest") || qTr.includes("piksel") || qTr.includes("polling") || qTr.includes("gamepad") || qTr.includes("nkro")) {
                    out.push({
                        badge: isEn() ? "HW Lab" : "Donanım Lab",
                        title: isEn() ? "🖥 Hardware Test Lab (#hwtest)" : "🖥 Donanım Test Laboratuvarı (#hwtest)",
                        sub: isEn() ? "Display Pixel/Hz/Ghosting · Keyboard NKRO · Mouse Polling · Audio & Gamepad" : "Ekran Piksel/Hz/Ghosting · Klavye NKRO · Fare Polling · Ses & Gamepad",
                        onSelect: () => goView("hwtest")
                    });
                }
                const cadHay = "atölye atolye cadlab sac metal s235 304 316 paslanmaz alüminyum aluminyum büküm bukum kalıp kalip k-faktörü kesim maliyet metrik vida matkap m3 m24 dxf stl 3d";
                if (cadHay.includes(qTr) || qTr.includes("cad") || qTr.includes("dxf") || qTr.includes("stl") || qTr.includes("sac") || qTr.includes("matkap") || qTr.includes("büküm")) {
                    out.push({
                        badge: isEn() ? "CAD Lab" : "Atölye & CAD",
                        title: isEn() ? "📐 Workshop, Sheet Metal & CAD (#cadlab)" : "📐 Atölye, Sac Metal & CAD (#cadlab)",
                        sub: isEn() ? "Plate Weight · V-Die/K-Factor · Cut Cost · M3-M24 Table · DXF/STL Viewer" : "Sac Ağırlığı · V-Kalıp/K-Faktörü · Kesim Maliyeti · M3-M24 · DXF/STL",
                        onSelect: () => goView("cadlab")
                    });
                }
                return out;
            }
        });

        registerSearchSource({
            id: "tools",
            search(q) {
                const qTr = q.toLocaleLowerCase("tr-TR");
                const catalog = [
                    { id: "html-pdf",      icon: "📄", tr: "HTML → PDF",                  en: "HTML → PDF",                  kw: "html pdf print html2pdf jspdf sandbox vektörel belge" },
                    { id: "json-pdf",      icon: "🧾", tr: "JSON Doğrulayıcı & PDF",      en: "JSON Validator & PDF",        kw: "json dogrula bicimlendir format minify pdf jspdf" },
                    { id: "md-pdf",        icon: "📝", tr: "Markdown → PDF",              en: "Markdown → PDF",              kw: "markdown md marked pdf html2pdf onizleme" },
                    { id: "pdf-edit",      icon: "📑", tr: "PDF Birleştir / Böl / Döndür", en: "PDF Merge / Split / Rotate", kw: "pdf birlestir bol sil dondur pdflib sayfa merge split rotate" },
                    { id: "pdf-extract",   icon: "🔍", tr: "PDF → PNG/JPG & Metin / OCR", en: "PDF → Image & Text / OCR",    kw: "pdf png jpg metin ocr tesseract turkce pdfjs" },
                    { id: "sheet-convert", icon: "📊", tr: "Excel/CSV ↔ JSON/HTML/MD",    en: "Excel/CSV ↔ JSON/HTML/MD",    kw: "excel xlsx xls csv json html markdown tablo sheetjs" },
                    { id: "csv-chart",     icon: "📈", tr: "CSV → Grafik PNG",            en: "CSV → Chart PNG",             kw: "csv grafik chart chartjs cizgi sutun bar line png" },
                    { id: "img-to-pdf",    icon: "🖼", tr: "Çoklu Görsel → Tek PDF",      en: "Multi-Image → Single PDF",    kw: "gorsel resim foto coklu pdf jspdf" },
                    { id: "img-batch",     icon: "🗜", tr: "Toplu Görsel Sıkıştırıcı",    en: "Batch Image Compressor",      kw: "gorsel sikistir boyut format webp jpg png canvas toplu" },
                    { id: "favicon-gen",   icon: "⭐", tr: "Favicon.ico + PNG Seti",      en: "Favicon.ico + PNG Set",       kw: "favicon ico logo png apple touch manifest zip" },
                    { id: "svg-tool",      icon: "✒", tr: "SVG ↔ PNG / JSX & Temizle",   en: "SVG ↔ PNG / JSX & Cleaner",   kw: "svg png jsx react temizle vektor" },
                    { id: "exif-clean",    icon: "🧭", tr: "EXIF / GPS Oku & Temizle",    en: "EXIF / GPS Reader & Stripper", kw: "exif gps konum metadata temizle canvas kamera" },
                    { id: "zip-tool",      icon: "📦", tr: "Toplu .zip Paketle & Listele", en: "Batch .zip Pack & Inspect",  kw: "zip arsiv paketle listele cikar jszip" },
                    { id: "qr-barcode",    icon: "🏁", tr: "QR Kod & Barkod (EAN/128)",   en: "QR Code & Barcode",           kw: "qr kod barkod barcode ean13 code128 jsbarcode png svg" },
                    { id: "latex-render",  icon: "∑",  tr: "LaTeX → PNG / SVG",           en: "LaTeX → PNG / SVG",           kw: "latex katex matematik formul denklem png svg" },
                    { id: "tr-text",       icon: "🇹🇷", tr: "Türkçe tr-TR Metin Temizleyici", en: "Turkish tr-TR Text Cleaner", kw: "turkce tr-tr metin temizle tekrar slug kelime okuma suresi buyuk kucuk harf" },
                    { id: "diff-checker",  icon: "⚖",  tr: "Yan Yana Renkli Diff Checker", en: "Side-by-Side Diff Checker",  kw: "diff karsilastir fark yan yana renkli kod" },
                    { id: "ip-cidr",       icon: "🌐", tr: "IP / CIDR Subnet Hesaplayıcı", en: "IP / CIDR Subnet Calculator", kw: "ip cidr subnet ag maske broadcast host ikili network" },
                    { id: "chmod-calc",    icon: "🛡", tr: "Linux chmod İzin Hesaplayıcı", en: "Linux chmod Calculator",     kw: "linux chmod izin 0755 rwx oktal sembolik permission" },
                    { id: "cron-explain",  icon: "⏰", tr: "Cron İfade Türkçe Açıklayıcı", en: "5-Field Cron Explainer",     kw: "cron zamanlayici schedule ifade acikla" },
                    { id: "unix-time",     icon: "🕒", tr: "Unix Timestamp ↔ Tarih",       en: "Unix Timestamp ↔ Date",      kw: "unix timestamp epoch tarih utc iso saniye milisaniye" },
                    { id: "base64-utf8",   icon: "🔤", tr: "Base64 Encode / Decode (UTF-8)", en: "Base64 Encode / Decode (UTF-8)", kw: "base64 encode decode utf8 url-safe dosya" },
                    { id: "sha256-hash",   icon: "#️⃣", tr: "SHA-256 Hash (Metin / Dosya)", en: "SHA-256 Hash (Text / File)", kw: "sha256 sha512 hash ozet checksum web crypto" },
                    { id: "jwt-decode",    icon: "🪪", tr: "Yerel JWT Decode",             en: "Local JWT Decoder",          kw: "jwt token header payload base64url decode" },
                    { id: "url-codec",     icon: "🔗", tr: "URL Encode / Decode & Query",  en: "URL Encode / Decode & Query", kw: "url encode decode query parametre querystring" },
                    { id: "regex-tester",  icon: "🔎", tr: "Canlı RegEx Test Alanı",       en: "Live RegEx Tester",          kw: "regex regexp duzenli ifade test eslesme replace" },
                    { id: "pass-gen",      icon: "🔑", tr: "Kriptografik Şifre Üretici",   en: "Cryptographic Password Generator", kw: "sifre parola password uretici entropi kripto" },
                    { id: "aes-vault",     icon: "🔐", tr: "Şifreli Not / Dosya Kasası (.enc)", en: "Encrypted Note / File Vault (.enc)", kw: "aes gcm pbkdf2 sifreli kasa enc not dosya" },
                    { id: "aero-glass",    icon: "💧", tr: "Frutiger Aero Cam & Gradyan",  en: "Frutiger Aero Glass & Gradient", kw: "frutiger aero cam glassmorphism backdrop filter css gradyan" },
                    { id: "pomodoro-timer", icon: "🍅", tr: "Pomodoro Çalışma Sayacı",     en: "Pomodoro Focus Timer",       kw: "pomodoro odak sayac timer mola calisma" },
                    { id: "mfg-calc",      icon: "⚙",  tr: "Freze/Torna Devir-İlerleme & ISO Geçme", en: "Speed/Feed & ISO Fits", kw: "freze torna cnc devir ilerleme vc vf iso h7 g6 tolerans gecme imalat" },
                    { id: "beam-calc",     icon: "📐", tr: "Basit Kiriş Sehim & Emniyet Katsayısı", en: "Beam Deflection & SF", kw: "kiris sehim mukavemet statik egilme gerilme emniyet katsayisi" },
                    { id: "inj-calc",      icon: "🏭", tr: "Plastik Enjeksiyon Gramaj & Kapama", en: "Injection Weight & Clamp", kw: "plastik enjeksiyon gramaj tonaj kapama kuvveti kalip" },
                    { id: "matrix-calc",   icon: "🧮", tr: "2x2 & 3x3 Matris İşlemcisi",   en: "2x2 & 3x3 Matrix Calc",      kw: "matris determinant ters transpoz ozdeger lineer cebir" },
                    { id: "complex-calc",  icon: "ℂ",  tr: "Karmaşık Sayı (Kartezyen ↔ Kutupsal)", en: "Complex Number Lab", kw: "karmasik sayi complex kartezyen kutupsal fazor" },
                    { id: "error-calc",    icon: "σ",  tr: "Hata & Belirsizlik Analizi",   en: "Error & Uncertainty Analysis", kw: "hata belirsizlik ortalama standart sapma lab istatistik" },
                    { id: "unit-conv",     icon: "⇄",  tr: "Mühendislik Birim Çevirici",   en: "Engineering Unit Converter", kw: "birim cevirici nm lbf mpa bar psi kw hp mm inc" },
                    { id: "llm-vram",      icon: "🧠", tr: "Yerel LLM VRAM Hesaplayıcı",   en: "Local LLM VRAM Calculator",  kw: "llm vram gpu arc b580 quantize q4 fp16 kv cache yapay zeka ai" },
                    { id: "profile-cut",   icon: "📏", tr: "Profil Ağırlık & 1D Boy Kesim (FFD)", en: "Metal Weight & 1D Cut", kw: "profil agirlik kutu boru lama kosebent mil 1d boy kesim fire ffd" },
                    { id: "filament-calc", icon: "🧵", tr: "3D Baskı Filament Gramaj & Maliyet", en: "3D Print Filament Calc", kw: "3d baski filament stl pla petg abs gramaj maliyet" },
                    { id: "solar-size",    icon: "☀",  tr: "Çatı Solar Panel & Batarya Boyutlandırma", en: "Roof Solar & Battery", kw: "solar gunes panel batarya cati kwh enerji" },
                    { id: "tire-compare",  icon: "🛞", tr: "Lastik Ebadı Karşılaştırıcı",  en: "Tire Size Comparator",       kw: "lastik ebat jant cap farki hiz sapmasi otomotiv" },
                    { id: "fuel-compare",  icon: "⛽", tr: "AC / Solar / DC / Benzin / Dizel / LPG", en: "100 km Energy Cost", kw: "yakit maliyet benzin dizel lpg ac dc solar 100 km" },
                    { id: "ev-trip",       icon: "🔋", tr: "EV Kış/Hız Menzil & Şarj Molası", en: "EV Range & Charging Stops", kw: "ev menzil togg t10f kis hiz sarj molasi elektrikli arac" }
                ];
                const out = [];
                for (const item of catalog) {
                    const hay = `${item.id} ${item.tr} ${item.en} ${item.kw} araçlar araclar tools`.toLocaleLowerCase("tr-TR");
                    if (hay.includes(qTr)) {
                        out.push({
                            badge: isEn() ? "Tools" : "Araçlar",
                            title: `${item.icon} ${isEn() ? item.en : item.tr}`,
                            sub: `tools.html?tool=${item.id}`,
                            onSelect: () => {
                                closeModal();
                                if (typeof window.openToolById === "function") window.openToolById(item.id);
                                else window.location.href = `tools.html?tool=${encodeURIComponent(item.id)}`;
                            }
                        });
                    }
                }
                return out;
            }
        });

        registerSearchSource({
            id: "releases-indie",
            search(q) {
                const qTr = q.toLocaleLowerCase("tr-TR");
                const out = [];
                const rels = getConfig().githubReleases || [];
                if (rels.length) {
                    for (const r of rels) {
                        const hay = `${r.title} ${r.repo} ${r.platform || ""} ${r.summary || ""} release sürüm exe apk`.toLocaleLowerCase("tr-TR");
                        if (hay.includes(qTr)) {
                            out.push({
                                badge: isEn() ? "Release" : "Sürüm",
                                title: `📦 ${r.title}`,
                                sub: `${r.repo} · ${r.platform || "GitHub Release"}`,
                                onSelect: () => goView("releases")
                            });
                        }
                    }
                }
                if ("now indie web til yer imleri bookmarks 88x31 changelog medya raf".includes(qTr) || qTr.includes("now") || qTr.includes("til") || qTr.includes("changelog")) {
                    out.push({
                        badge: "Indie Web",
                        title: isEn() ? "🧭 /now, TIL & Indie Web Shelf" : "🧭 /now, TIL & Indie Web Rafı",
                        sub: "now.html · /now, TIL, Bookmarks, 88x31, Changelog",
                        onSelect: () => { closeModal(); window.location.href = "now.html"; }
                    });
                }
                if ("cv özgeçmiş ozgecmis resume pdf yazdır yazdir".includes(qTr) || qTr.includes("cv") || qTr.includes("resume") || qTr.includes("özgeçmiş")) {
                    out.push({
                        badge: "CV / PDF",
                        title: isEn() ? "📄 Printable Resume (CV — A4 PDF)" : "📄 Yazdırılabilir Özgeçmiş (CV — A4 PDF)",
                        sub: "cv.html · Metro UI & @media print A4",
                        onSelect: () => { closeModal(); window.location.href = "cv.html"; }
                    });
                }
                return out;
            }
        });

        registerSearchSource({
            id: "hadis",
            search(q) {
                const out = [];
                for (const h of getHadithsList()) {
                    if (`${h.id} ${h.title} ${h.text} ${h.source}`.toLowerCase().includes(q)) {
                        out.push({
                            badge: `${t("hadithWord", "Hadis")} #${h.id}`,
                            title: h.title,
                            sub: h.text.slice(0, 95) + "…",
                            onSelect: () => goView("hadis", { hadithSearch: q })
                        });
                    }
                }
                return out;
            }
        });
    }

    let shellLazyNewsItems = null;
    let shellLazyNewsLoading = false;

    function ensureShellNewsSearchCache() {
        if (window.NewsProvider || shellLazyNewsItems !== null || shellLazyNewsLoading) return;
        shellLazyNewsLoading = true;
        fetch("news.json", { cache: "no-store" })
            .then(r => (r.ok ? r.json() : null))
            .then(doc => {
                const rawItems = Array.isArray(doc?.items) ? doc.items : [];
                shellLazyNewsItems = rawItems.filter(it => {
                    const st = it?.status || (typeof it?.draft === "boolean" ? (it.draft ? "draft" : "published") : "draft");
                    return st === "published";
                });
                if (shellState.searchQuery && $("global-search-results")) renderSearchResults();
            })
            .catch(() => { shellLazyNewsItems = []; })
            .finally(() => { shellLazyNewsLoading = false; });
    }

    function openSearchCharm() {
        closeCharms();
        ensureChrome();
        ensureShellNewsSearchCache();
        const box = $("metro-modal-body");
        if (!box) return;
        box.classList.remove("game-modal", "cinema-mode");
        const mb = $("metro-modal-backdrop");
        mb?.classList.remove("hidden");
        focusTrap.activate(mb);
        box.innerHTML = `
            <div class="row-between" style="margin-bottom:12px;">
                <div class="row-center">
                    <span class="metro-micro" style="color:var(--accent-light);">Windows 8 Search Charm</span>
                    <span class="kbd-chip">Ctrl+K</span>
                </div>
                <button type="button" class="win-circle-btn sm" onclick="closeMetroModal()">✕</button>
            </div>
            <input type="search" id="global-search-input" class="metro-input" placeholder="${escapeHtml(t("searchPlaceholder", "Ara veya komut yaz: tema lale, yogunluk kompakt, oyun rastgele, lowend..."))}" value="${escapeHtml(shellState.searchQuery)}" oninput="SEB_SHELL._onSearchInput(this.value)" onkeydown="if(event.key==='Enter'&&SEB_SHELL._hasSearchHits()){event.preventDefault();SEB_SHELL._pickSearchHit(0);}" autofocus>
            <div class="mono-sm" style="opacity:0.65;margin-top:6px;">${escapeHtml(isEn() ? "Smart commands: tema lale · yogunluk kompakt · oyun rastgele · git haberler · git araclar · ambient · lowend" : "Akıllı komutlar: tema lale · yogunluk kompakt · oyun rastgele · git haberler · git araclar · ambient · lowend")}</div>
            <div id="global-search-results" style="margin-top:12px;"></div>`;
        renderSearchResults();
        setTimeout(() => $("global-search-input")?.focus(), 20);
    }

    function renderSearchResults() {
        const slot = $("global-search-results");
        if (!slot) return;
        const q = (shellState.searchQuery || "").trim().toLowerCase();

        if (!q) {
            const jumps = [
                { icon: "📰", label: isEn() ? "news & briefing" : "günlük haberler", view: "news" },
                { icon: "🧰", label: isEn() ? "tools (17)" : "araçlar (17)", view: "tools" },
                { icon: "🎮", label: `${t("navGames", "oyunlar")} (${(getConfig().games || []).length})`, view: "games" },
                { icon: "⬇",  label: t("navToolkit", "format & iso"), view: "toolkit" },
                { icon: "📱", label: t("navAndroid", "android & adb"), view: "android" },
                { icon: "⚡", label: t("navEv", "ev şarj"), view: "evcharge" },
                { icon: "🖥", label: isEn() ? "hardware lab" : "donanım lab", view: "hwtest" },
                { icon: "📐", label: isEn() ? "workshop & cad" : "atölye & cad", view: "cadlab" }
            ];
            slot.innerHTML = `
                <div class="metro-micro" style="margin-bottom:8px;">${escapeHtml(t("quickJumps", "Hızlı Erişim"))}</div>
                <div class="two-col-grid" style="gap:8px;">
                    ${jumps.map(j => `<button type="button" class="wp-choice-btn" onclick="SEB_SHELL._quickJump('${escapeHtml(j.view)}')"><span>${j.icon} ${escapeHtml(j.label)}</span></button>`).join("")}
                </div>`;
            return;
        }

        const hits = [];
        const ctx = { lang: shellState.lang, isEn: isEn(), config: getConfig(), closeModal };
        for (const src of searchSources) {
            try {
                const res = src.search(q, ctx);
                if (Array.isArray(res) && res.length) hits.push(...res);
            } catch {}
        }

        if (!hits.length) {
            lastSearchHits = [];
            slot.innerHTML = `<p style="font-size:0.86rem;color:var(--text-muted);padding:10px 0;">“${escapeHtml(shellState.searchQuery)}” ${escapeHtml(t("noSearchRes", "için sonuç bulunamadı."))}</p>`;
            return;
        }

        lastSearchHits = hits.slice(0, 14);
        slot.innerHTML = `<div class="metro-micro" style="margin-bottom:8px;">${hits.length} ${escapeHtml(t("resultsFound", "sonuç bulundu"))}</div>` +
            lastSearchHits.map((item, idx) => `
                <button type="button" class="wp-choice-btn" style="justify-content:space-between;" onclick="SEB_SHELL._pickSearchHit(${idx})">
                    <div class="min-w-0" style="flex:1;">
                        <div style="font-size:0.86rem;font-weight:600;color:#fff;">${escapeHtml(item.title)}</div>
                        <div class="truncate" style="font-size:0.73rem;color:rgba(255,255,255,0.72);">${escapeHtml(item.sub || "")}</div>
                    </div>
                    <span class="source-badge" style="flex-shrink:0;">${escapeHtml(item.badge || "")}</span>
                </button>`).join("");
    }

    function pickSearchHit(idx) {
        const hit = lastSearchHits[idx];
        if (!hit) return;
        if (typeof hit.onSelect === "function") {
            hit.onSelect();
            return;
        }
        if (hit.href) {
            closeModal();
            if (hit.external) window.open(hit.href, "_blank", "noopener,noreferrer");
            else window.location.href = hit.href;
        }
    }

    /* =================================================================
       GLOBAL OLAYLAR (KLAVYE, STORAGE, RESIZE) & BAŞLATMA
       ================================================================= */
    let eventsBound = false;

    function bindGlobalEvents() {
        if (eventsBound) return;
        eventsBound = true;

        window.addEventListener("resize", scheduleUiScale);
        if (typeof ResizeObserver !== "undefined") {
            const hdr = document.querySelector("#home-view .hub-header");
            if (hdr) new ResizeObserver(scheduleUiScale).observe(hdr);
        }

        let resizeTimer;
        window.addEventListener("resize", () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                canvasEngine.resize();
                shellOpts.onResize?.();
            }, 150);
        }, { passive: true });

        window.addEventListener("storage", e => {
            if (e.key === "seb_site_lang" && e.newValue) applyLanguage(e.newValue, false);
            if (e.key === "seb_visual_theme" && e.newValue) applyTheme(e.newValue, false);
            if (e.key === "seb_metro_accent" && e.newValue) applyAccent(e.newValue, false);
            if (e.key === "seb_low_end_mode" && e.newValue !== null) setLowEndMode(e.newValue === "1", false);
            if (e.key === "seb_high_contrast" && e.newValue !== null) setHighContrast(e.newValue === "1", false);
            if (e.key === "seb_fav_bar_enabled" && e.newValue !== null) setFavBarOpen(e.newValue === "1", false);
            if (e.key === "seb_fav_tools") { loadFavTools(); renderFavToolsBar(); }
            if (e.key === "seb_tile_density" && e.newValue) applyDensity(e.newValue, false);
            if (e.key === "seb_metro_config_v1") shellOpts.onStorageConfig?.();
        });

        document.addEventListener("keydown", e => {
            if (shellState.bsodOpen) {
                e.preventDefault();
                closeFakeBsod();
                return;
            }
            focusTrap.handleTab(e);
            const key = e.key.toLowerCase();
            const typing = isTypingTarget(e.target);

            if (!typing && !e.ctrlKey && !e.altKey && !e.metaKey) {
                trackKonamiKey(e.key);
            }

            if ((e.ctrlKey || e.metaKey) && key === "k") {
                e.preventDefault();
                openSearchCharm();
            } else if (e.altKey && key === "c") {
                e.preventDefault();
                shellState.charmsOpen ? closeCharms() : openCharms("theme");
            } else if (e.altKey && key === "t") {
                e.preventDefault();
                shellState.terminalOpen ? closeTerminal() : openTerminal();
            } else if (e.altKey && key === "a" && typeof shellOpts.onAdmin === "function") {
                e.preventDefault();
                shellOpts.onAdmin();
            } else if (!typing && !e.ctrlKey && !e.altKey && !e.metaKey && (e.key === "~" || e.key === "`")) {
                e.preventDefault();
                shellState.terminalOpen ? closeTerminal() : openTerminal();
            } else if (!typing && !e.ctrlKey && !e.altKey && !e.metaKey && e.key === "?") {
                e.preventDefault();
                openShortcutsModal();
            } else if (e.key === "Escape") {
                if (shellState.terminalOpen) { closeTerminal(); return; }
                const mb = $("metro-modal-backdrop");
                if (mb && !mb.classList.contains("hidden")) closeModal();
                else if (shellState.charmsOpen) closeCharms();
                else shellOpts.onEscape?.();
            }
        });

        document.addEventListener("click", e => {
            if (!shellState.aeroSounds || shellState.lowEnd) return;
            const target = e.target?.closest?.("button, a, .metro-tile, .pivot-tab, .wp-choice-btn, .filter-pill");
            if (target) playAeroClick();
        }, { passive: true });
    }

    function init(options = {}) {
        shellOpts = Object.assign({}, shellOpts, options);
        const cfg = getConfig();

        shellState.lang = store.get("seb_site_lang", "tr") === "en" ? "en" : "tr";
        shellState.theme = store.get("seb_visual_theme", cfg.defaultTheme || "harmony");
        shellState.accentHex = store.get("seb_metro_accent", cfg.defaultAccent || "#0078D7");
        if (shellOpts.activePage) shellState.activePivot = shellOpts.activePage;

        ensureChrome();
        renderTopBars();
        renderPivotBar();
        canvasEngine.init();

        applyTheme(shellState.theme, false);
        applyAccent(shellState.accentHex, false);
        applyDensity(store.get("seb_tile_density", "auto"), false);

        const savedLow = store.get("seb_low_end_mode");
        const autoLow = matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
            (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
            (navigator.deviceMemory && navigator.deviceMemory <= 4);
        setLowEndMode(savedLow === "1" || savedLow === "0" ? savedLow === "1" : Boolean(autoLow), false);
        setHighContrast(store.get("seb_high_contrast") === "1", false);
        setAeroSounds(store.get("seb_aero_sounds") === "1", false);
        setDroplets(store.get("seb_droplets_enabled") === "1", false);
        shellState.lockScreenEnabled = store.get("seb_lockscreen_enabled") === "1";
        loadSavedCustomTheme();
        loadFavTools();
        setFavBarOpen(store.get("seb_fav_bar_enabled") === "1", false);

        applyLanguage(shellState.lang, false);
        focusTrap.observeKnownModals();
        initAnalytics();
        initPwaServiceWorker();
        if (shellState.lockScreenEnabled && !sessionStorage.getItem("seb_lock_dismissed")) {
            openWin8LockScreen();
        }
        bindGlobalEvents();
        shellState.initialized = true;
        return window.SEB_SHELL;
    }

    /* =================================================================
       TARAYICI İÇİ "SESLİ DİNLE" MİNİ OYNATICISI (WEB SPEECH API)
       ================================================================= */
    const ttsEngine = {
        sections: [],
        idx: 0,
        rate: Number(store.get("seb_tts_rate", "1")) || 1,
        voiceUri: store.get("seb_tts_voice", "") || "",
        playing: false,
        paused: false,
        mountId: null,
        voicesLoaded: false,

        isSupported() {
            return typeof window !== "undefined" &&
                "speechSynthesis" in window &&
                typeof window.SpeechSynthesisUtterance !== "undefined";
        },

        getVoices() {
            if (!this.isSupported()) return [];
            const all = window.speechSynthesis.getVoices() || [];
            const trVoices = all.filter(v => /^tr\b/i.test(v.lang || ""));
            const otherVoices = all.filter(v => !/^tr\b/i.test(v.lang || ""));
            return [...trVoices, ...otherVoices];
        },

        pickVoice() {
            const list = this.getVoices();
            if (!list.length) return null;
            if (this.voiceUri) {
                const saved = list.find(v => v.voiceURI === this.voiceUri);
                if (saved) return saved;
            }
            const trExact = list.find(v => /^tr[-_]TR$/i.test(v.lang || ""));
            const trAny = list.find(v => /^tr\b/i.test(v.lang || ""));
            return trExact || trAny || list[0];
        },

        mount(mountId, sections) {
            this.stop(false);
            this.mountId = mountId;
            this.sections = (Array.isArray(sections) ? sections : [])
                .map(s => ({
                    label: String(s?.label || "").trim(),
                    text: String(s?.text || "").replace(/\s+/g, " ").trim()
                }))
                .filter(s => s.text.length > 0);
            this.idx = 0;

            if (this.isSupported() && !this.voicesLoaded) {
                this.voicesLoaded = true;
                try {
                    window.speechSynthesis.getVoices();
                    window.speechSynthesis.addEventListener?.("voiceschanged", () => this.render());
                } catch {}
            }
            this.render();
        },

        render() {
            if (!this.mountId) return;
            const host = $(this.mountId);
            if (!host) return;
            if (!this.isSupported() || !this.sections.length) {
                host.innerHTML = "";
                host.classList.add("hidden");
                return;
            }
            host.classList.remove("hidden");
            const en = isEn();
            const voices = this.getVoices();
            const activeVoice = this.pickVoice();
            const curSec = this.sections[this.idx] || this.sections[0];
            const rates = [0.8, 1, 1.2, 1.5];

            const voiceOpts = voices.length
                ? voices.slice(0, 24).map(v => {
                    const sel = activeVoice && v.voiceURI === activeVoice.voiceURI ? "selected" : "";
                    return `<option value="${escapeHtml(v.voiceURI)}" ${sel}>${escapeHtml(v.name)} (${escapeHtml(v.lang)})</option>`;
                }).join("")
                : `<option value="">${escapeHtml(en ? "Default (tr-TR)" : "Varsayılan (tr-TR)")}</option>`;

            const playLbl = this.playing && !this.paused
                ? (en ? "⏸ Pause" : "⏸ Duraklat")
                : (this.paused ? (en ? "▶ Resume" : "▶ Devam") : (en ? "▶ Listen" : "▶ Sesli Dinle"));

            host.innerHTML = `
                <div class="tts-mini-bar" role="region" aria-label="${escapeHtml(en ? "Read Aloud Player" : "Sesli Dinle Oynatıcısı")}">
                    <div class="tts-mini-top">
                        <div class="row-center" style="gap:6px;flex-wrap:wrap;">
                            <span class="metro-micro" style="color:var(--accent-light);">🔊 ${escapeHtml(en ? "LISTEN" : "SESLİ DİNLE")}</span>
                            <button type="button" class="metro-btn-primary tts-btn" onclick="SEB_SHELL.tts.togglePlay()">${escapeHtml(playLbl)}</button>
                            <button type="button" class="metro-flat-btn xs" onclick="SEB_SHELL.tts.stop(true)" ${!this.playing && !this.paused ? "disabled" : ""}>⏹ ${escapeHtml(en ? "Stop" : "Durdur")}</button>
                            <button type="button" class="metro-flat-btn xs" onclick="SEB_SHELL.tts.step(-1)" ${this.idx <= 0 ? "disabled" : ""} title="${escapeHtml(en ? "Previous section" : "Önceki bölüm")}">⏮</button>
                            <button type="button" class="metro-flat-btn xs" onclick="SEB_SHELL.tts.step(1)" ${this.idx >= this.sections.length - 1 ? "disabled" : ""} title="${escapeHtml(en ? "Next section" : "Sonraki bölüm")}">⏭</button>
                        </div>
                        <div class="row-center" style="gap:6px;flex-wrap:wrap;">
                            <select class="metro-select tts-select" aria-label="${escapeHtml(en ? "Speed" : "Okuma hızı")}" onchange="SEB_SHELL.tts.setRate(this.value)">
                                ${rates.map(r => `<option value="${r}" ${Math.abs(this.rate - r) < 0.05 ? "selected" : ""}>${r.toFixed(1)}x</option>`).join("")}
                            </select>
                            <select class="metro-select tts-select tts-voice-select" aria-label="${escapeHtml(en ? "Voice" : "Ses seçimi")}" onchange="SEB_SHELL.tts.setVoice(this.value)">
                                ${voiceOpts}
                            </select>
                        </div>
                    </div>
                    <div class="tts-mini-meta mono-sm">
                        <span>${escapeHtml(en ? "Section" : "Bölüm")} ${this.idx + 1}/${this.sections.length}${curSec?.label ? " · " + escapeHtml(curSec.label) : ""}</span>
                        <span style="opacity:0.75;">${this.playing ? (this.paused ? (en ? "Paused" : "Duraklatıldı") : (en ? "Reading..." : "Okunuyor...")) : (en ? "Ready" : "Hazır")}</span>
                    </div>
                </div>`;
        },

        speakCurrent() {
            if (!this.isSupported() || !this.sections.length) return;
            try { window.speechSynthesis.cancel(); } catch {}
            const sec = this.sections[this.idx];
            if (!sec) { this.stop(true); return; }

            const utter = new SpeechSynthesisUtterance(sec.text);
            const voice = this.pickVoice();
            if (voice) utter.voice = voice;
            utter.lang = voice?.lang || "tr-TR";
            utter.rate = Math.min(1.5, Math.max(0.8, Number(this.rate) || 1));

            const myIdx = this.idx;
            utter.onend = () => {
                if (!this.playing || this.idx !== myIdx) return;
                if (this.idx + 1 < this.sections.length) {
                    this.idx++;
                    this.speakCurrent();
                } else {
                    this.playing = false;
                    this.paused = false;
                    this.idx = 0;
                    this.render();
                }
            };
            utter.onerror = () => {
                this.playing = false;
                this.paused = false;
                this.render();
            };

            this.playing = true;
            this.paused = false;
            window.speechSynthesis.speak(utter);
            this.render();
        },

        togglePlay() {
            if (!this.isSupported() || !this.sections.length) return;
            if (this.playing && !this.paused) {
                try { window.speechSynthesis.pause(); } catch {}
                this.paused = true;
                this.render();
            } else if (this.playing && this.paused) {
                try { window.speechSynthesis.resume(); } catch {}
                this.paused = false;
                this.render();
            } else {
                this.speakCurrent();
            }
        },

        stop(rerender = true) {
            this.playing = false;
            this.paused = false;
            if (this.isSupported()) {
                try { window.speechSynthesis.cancel(); } catch {}
            }
            if (rerender) this.render();
        },

        step(delta) {
            if (!this.sections.length) return;
            const next = Math.max(0, Math.min(this.sections.length - 1, this.idx + Number(delta || 0)));
            if (next === this.idx) return;
            this.idx = next;
            if (this.playing) this.speakCurrent();
            else this.render();
        },

        setRate(val) {
            const num = Math.min(1.5, Math.max(0.8, Number(val) || 1));
            this.rate = num;
            store.set("seb_tts_rate", String(num));
            if (this.playing && !this.paused) this.speakCurrent();
            else this.render();
        },

        setVoice(uri) {
            this.voiceUri = String(uri || "");
            store.set("seb_tts_voice", this.voiceUri);
            if (this.playing && !this.paused) this.speakCurrent();
            else this.render();
        }
    };

    window.addEventListener("beforeunload", () => ttsEngine.stop(false));

    /* =================================================================
       FAZ 6 + 12B: TERMİNAL (Alt+T / ~), KONAMİ BSOD, KISAYOLLAR (?),
       AERO SES, SU DAMLASI, WIN8 KİLİT EKRANI, ÖZEL TEMA & PWA SW
       ================================================================= */
    function isTypingTarget(el) {
        if (!el) return false;
        const tag = (el.tagName || "").toUpperCase();
        return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(el.isContentEditable);
    }

    // --- Web Audio Aero Tıklama Sesleri (Varsayılan Kapalı, Low-End'de Otomatik Kapalı) ---
    let aeroAudioCtx = null;
    function playAeroClick() {
        if (!shellState.aeroSounds || shellState.lowEnd) return;
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!aeroAudioCtx) aeroAudioCtx = new Ctx();
            if (aeroAudioCtx.state === "suspended") aeroAudioCtx.resume().catch(() => {});
            const now = aeroAudioCtx.currentTime;
            const osc = aeroAudioCtx.createOscillator();
            const gain = aeroAudioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(920, now);
            osc.frequency.exponentialRampToValueAtTime(480, now + 0.032);
            gain.gain.setValueAtTime(0.045, now);
            gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.036);
            osc.connect(gain);
            gain.connect(aeroAudioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.04);
        } catch {}
    }

    function setAeroSounds(enabled, notify = true) {
        shellState.aeroSounds = Boolean(enabled);
        store.set("seb_aero_sounds", shellState.aeroSounds ? "1" : "0");
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) {
            if (shellState.lowEnd && shellState.aeroSounds) {
                showToast(isEn() ? "Aero sounds saved, but auto-muted in Low-End mode." : "Aero sesleri kaydedildi ancak Low-End modunda otomatik kapalı.");
            } else {
                showToast(shellState.aeroSounds
                    ? (isEn() ? "Aero click sounds enabled." : "Aero tıklama sesleri açıldı.")
                    : (isEn() ? "Aero click sounds disabled." : "Aero tıklama sesleri kapatıldı."));
            }
        }
    }
    const toggleAeroSounds = () => setAeroSounds(!shellState.aeroSounds, true);

    // --- Cam / Su Damlası Katmanı ---
    function setDroplets(enabled, notify = true) {
        shellState.droplets = Boolean(enabled);
        document.body.classList.toggle("aero-droplets-on", shellState.droplets);
        store.set("seb_droplets_enabled", shellState.droplets ? "1" : "0");
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) {
            showToast(shellState.droplets
                ? (isEn() ? "Aero glass droplets enabled." : "Cam / su damlası katmanı açıldı.")
                : (isEn() ? "Aero glass droplets disabled." : "Cam / su damlası katmanı kapatıldı."));
        }
    }
    const toggleDroplets = () => setDroplets(!shellState.droplets, true);

    // --- İsteğe Bağlı Yukarı Kaydırmalı Windows 8 Kilit Ekranı ---
    function toggleLockScreenSetting() {
        shellState.lockScreenEnabled = !shellState.lockScreenEnabled;
        store.set("seb_lockscreen_enabled", shellState.lockScreenEnabled ? "1" : "0");
        if (!shellState.lockScreenEnabled) sessionStorage.removeItem("seb_lock_dismissed");
        if (shellState.charmsOpen) renderCharmsPane();
        showToast(shellState.lockScreenEnabled
            ? (isEn() ? "Win8 Lock Screen enabled on load." : "Açılışta Win8 Kilit Ekranı açıldı.")
            : (isEn() ? "Win8 Lock Screen disabled." : "Açılışta Win8 Kilit Ekranı kapatıldı."));
    }

    let lockClockTimer = null;
    function updateLockScreenClock() {
        const hmEl = $("win8-lock-hm"), dateEl = $("win8-lock-date"), wEl = $("win8-lock-weather");
        if (!hmEl) return;
        const now = new Date();
        try {
            hmEl.textContent = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
            const dStr = new Intl.DateTimeFormat(isEn() ? "en-US" : "tr-TR", { timeZone: "Europe/Istanbul", weekday: "long", day: "numeric", month: "long" }).format(now);
            if (dateEl) dateEl.textContent = dStr.charAt(0).toUpperCase() + dStr.slice(1);
        } catch {
            hmEl.textContent = now.toTimeString().slice(0, 5);
        }
        if (wEl) {
            const pill = $("weather-pill-text")?.textContent;
            wEl.textContent = pill || (isEn() ? "Kayseri · Metro Shell" : "Kayseri · Metro Kabuğu");
        }
    }

    function openWin8LockScreen() {
        if ($("win8-lockscreen")) return;
        const el = document.createElement("div");
        el.id = "win8-lockscreen";
        el.className = "win8-lockscreen";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-modal", "true");
        el.setAttribute("aria-label", isEn() ? "Windows 8 Lock Screen" : "Windows 8 Kilit Ekranı");
        el.innerHTML = `
            <div class="win8-lock-bg"></div>
            <div class="win8-lock-content">
                <div class="win8-lock-top">
                    <span class="source-badge">sabanefebenzil.dev</span>
                    <span class="mono-sm" style="opacity:0.78;">Windows 8 Metro Lock</span>
                </div>
                <div class="win8-lock-bottom">
                    <div class="win8-lock-hm" id="win8-lock-hm">--:--</div>
                    <div class="win8-lock-date" id="win8-lock-date"></div>
                    <div class="win8-lock-meta">
                        <span id="win8-lock-weather">Kayseri</span>
                        <span>·</span>
                        <span>${escapeHtml(isEn() ? "Swipe up, click, or press Space to unlock" : "Kilidi açmak için yukarı kaydır, tıkla veya Boşluk'a bas")}</span>
                    </div>
                </div>
                <div class="win8-lock-hint" aria-hidden="true">⌃</div>
            </div>`;
        document.body.appendChild(el);
        updateLockScreenClock();
        clearInterval(lockClockTimer);
        lockClockTimer = setInterval(updateLockScreenClock, 1000);

        let startY = null, dragging = false;
        const dismiss = () => closeWin8LockScreen();
        el.addEventListener("pointerdown", e => { startY = e.clientY; dragging = true; el.style.transition = "none"; });
        el.addEventListener("pointermove", e => {
            if (!dragging || startY === null) return;
            const dy = e.clientY - startY;
            if (dy < 0) el.style.transform = `translateY(${dy}px)`;
        });
        el.addEventListener("pointerup", e => {
            if (!dragging) return;
            const dy = e.clientY - (startY ?? e.clientY);
            dragging = false; startY = null;
            el.style.transition = "";
            if (dy < -70 || Math.abs(dy) < 10) dismiss();
            else el.style.transform = "";
        });
        const onKey = e => {
            if (!$("win8-lockscreen")) { document.removeEventListener("keydown", onKey); return; }
            if (e.key === " " || e.key === "Enter" || e.key === "ArrowUp" || e.key === "Escape") {
                e.preventDefault();
                document.removeEventListener("keydown", onKey);
                dismiss();
            }
        };
        document.addEventListener("keydown", onKey);
    }

    function closeWin8LockScreen() {
        const el = $("win8-lockscreen");
        clearInterval(lockClockTimer);
        try { sessionStorage.setItem("seb_lock_dismissed", "1"); } catch {}
        if (!el) return;
        if (shellState.lowEnd) { el.remove(); return; }
        el.classList.add("unlocking");
        setTimeout(() => el.remove(), 380);
    }

    // --- Konami Kodu (↑ ↑ ↓ ↓ ← → ← → B A) → Sahte Windows 8 BSOD ---
    const KONAMI_SEQ = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
    let konamiIdx = 0;
    let bsodTimer = null;

    function trackKonamiKey(rawKey) {
        const k = String(rawKey || "").toLowerCase();
        if (k === KONAMI_SEQ[konamiIdx]) {
            konamiIdx++;
            if (konamiIdx === KONAMI_SEQ.length) {
                konamiIdx = 0;
                openFakeBsod();
            }
        } else {
            konamiIdx = k === KONAMI_SEQ[0] ? 1 : 0;
        }
    }

    function openFakeBsod() {
        if ($("win8-bsod")) return;
        shellState.bsodOpen = true;
        const el = document.createElement("div");
        el.id = "win8-bsod";
        el.className = "win8-bsod";
        el.setAttribute("role", "alertdialog");
        el.setAttribute("aria-modal", "true");
        el.innerHTML = `
            <div class="win8-bsod-inner">
                <div class="win8-bsod-face">:(</div>
                <p class="win8-bsod-msg">${escapeHtml(isEn()
                    ? "Your Metro UI ran into too much Frutiger Aero nostalgia and needs to chill for a second. We're just collecting some Tame Impala vibes, and then we'll resume."
                    : "Metro arayüzünüz aşırı dozda Frutiger Aero ve Windows 8 nostaljisi ile karşılaştı. Kayseri hava verileri ve Tame Impala ritimleri toplanıyor, hemen ardından devam edebilirsiniz.")}</p>
                <div class="win8-bsod-pct"><span id="win8-bsod-num">0</span>% ${escapeHtml(isEn() ? "complete" : "tamamlandı")}</div>
                <div class="win8-bsod-foot">
                    <div class="win8-bsod-qr" aria-hidden="true"></div>
                    <div class="win8-bsod-codes">
                        <div>${escapeHtml(isEn() ? "For more information about this Easter Egg, press any key or click anywhere." : "Bu esprili ekranı kapatmak için herhangi bir tuşa basın veya ekrana tıklayın.")}</div>
                        <div style="margin-top:8px;opacity:0.88;">Stop code: <strong>METRO_KONAMI_OVERCLOCK_0x8B580</strong></div>
                        <div style="opacity:0.76;">What failed: <code>frutiger_aero_gloss.sys</code></div>
                    </div>
                </div>
            </div>`;
        el.addEventListener("click", closeFakeBsod);
        document.body.appendChild(el);
        let pct = 0;
        clearInterval(bsodTimer);
        bsodTimer = setInterval(() => {
            pct = Math.min(100, pct + Math.floor(7 + Math.random() * 14));
            if ($("win8-bsod-num")) $("win8-bsod-num").textContent = String(pct);
            if (pct >= 100) clearInterval(bsodTimer);
        }, 420);
    }

    function closeFakeBsod() {
        shellState.bsodOpen = false;
        clearInterval(bsodTimer);
        $("win8-bsod")?.remove();
    }

    // --- İnteraktif Terminal (Alt+T veya input dışındayken ~) ---
    const termHistory = [];
    let termHistIdx = -1;

    function openTerminal() {
        closeCharms();
        let wrap = $("seb-terminal-backdrop");
        if (!wrap) {
            wrap = document.createElement("div");
            wrap.id = "seb-terminal-backdrop";
            wrap.className = "seb-terminal-backdrop";
            wrap.addEventListener("click", e => { if (e.target === wrap) closeTerminal(); });
            wrap.innerHTML = `
                <div class="seb-terminal-win" role="dialog" aria-modal="true" aria-label="Metro Terminal">
                    <div class="seb-terminal-bar">
                        <div class="row-center" style="gap:8px;">
                            <span class="mono-sm" style="color:var(--accent-light);font-weight:700;">C:\\sabanefebenzil.dev&gt;</span>
                            <span class="corner-badge">Alt+T / ~</span>
                        </div>
                        <button type="button" class="win-circle-btn sm" onclick="closeTerminal()" aria-label="Kapat">✕</button>
                    </div>
                    <div class="seb-terminal-out" id="seb-terminal-out"></div>
                    <form class="seb-terminal-form" id="seb-terminal-form">
                        <span class="seb-terminal-prompt">seb@metro:~$</span>
                        <input type="text" id="seb-terminal-input" class="seb-terminal-input" autocomplete="off" spellcheck="false" placeholder="help, whoami, neofetch, ls, open <bölüm>, theme <ad>, density <mod>, clear, exit">
                    </form>
                </div>`;
            document.body.appendChild(wrap);
            $("seb-terminal-form").addEventListener("submit", e => {
                e.preventDefault();
                const inp = $("seb-terminal-input");
                const val = (inp?.value || "").trim();
                if (inp) inp.value = "";
                if (!val) return;
                termHistory.push(val);
                if (termHistory.length > 40) termHistory.shift();
                termHistIdx = termHistory.length;
                runTerminalCmd(val);
            });
            $("seb-terminal-input").addEventListener("keydown", e => {
                if (e.key === "ArrowUp") {
                    e.preventDefault();
                    if (!termHistory.length) return;
                    termHistIdx = Math.max(0, termHistIdx - 1);
                    e.target.value = termHistory[termHistIdx] || "";
                } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    if (!termHistory.length) return;
                    termHistIdx = Math.min(termHistory.length, termHistIdx + 1);
                    e.target.value = termHistory[termHistIdx] || "";
                }
            });
            termPrint("sabanefebenzil.dev Metro Shell [v6.12B] — 'help' yazarak komutları görün.", "term-muted");
        }
        wrap.classList.remove("hidden");
        shellState.terminalOpen = true;
        setTimeout(() => $("seb-terminal-input")?.focus(), 20);
    }

    function closeTerminal() {
        $("seb-terminal-backdrop")?.classList.add("hidden");
        shellState.terminalOpen = false;
    }

    function termPrint(text, cls = "") {
        const out = $("seb-terminal-out");
        if (!out) return;
        const line = document.createElement("div");
        line.className = `term-line ${cls}`.trim();
        line.textContent = text;
        out.appendChild(line);
        out.scrollTop = out.scrollHeight;
    }

    function runTerminalCmd(raw) {
        termPrint(`seb@metro:~$ ${raw}`, "term-cmd");
        const parts = raw.trim().split(/\s+/);
        const cmd = (parts[0] || "").toLowerCase();
        const arg = parts.slice(1).join(" ").trim().toLowerCase();
        const cfg = getConfig();

        if (cmd === "help") {
            [
                "Kullanılabilir komutlar:",
                "  help              Bu yardım listesini gösterir",
                "  whoami            Kullanıcı ve sistem profili",
                "  neofetch          ASCII Metro sistem özeti",
                "  ls                Tüm bölüm ve sayfaları listeler",
                "  open <bölüm>      Bölüme git (ör. open haberler, open evcharge, open tools)",
                "  theme <ad>        Tema değiştir (harmony, aurora, meadow, twilight, gothic, lale)",
                "  density <mod>     Yoğunluk (auto, compact, standard, large)",
                "  clear             Ekranı temizle",
                "  exit              Terminali kapat"
            ].forEach(l => termPrint(l));
            return;
        }
        if (cmd === "whoami") {
            termPrint(`${cfg.fullName || "Şaban Efe Benzil"} (@${cfg.username || "sabanefebenzil"})`);
            termPrint(`${cfg.subtitle || "Makine Mühendisliği Öğrencisi, 3D CAD, Donanım Modifikasyonu & @nptechtr"}`);
            termPrint(`Konum: ${cfg.district || "Kayseri, TR"} · Dil: ${shellState.lang.toUpperCase()}`);
            return;
        }
        if (cmd === "neofetch") {
            const art = [
                "  ██████╗  ██████╗    seb@sabanefebenzil.dev",
                "  ██╔══██╗ ██╔══██╗   ----------------------",
                `  ██████╔╝ ██████╔╝   Tema     : ${shellState.customThemeActive ? "Custom" : shellState.theme}`,
                `  ██╔══██╗ ██╔══██╗   Yoğunluk : ${shellState.density}`,
                `  ██████╔╝ ██████╔╝   Low-End  : ${shellState.lowEnd ? "AÇIK" : "KAPALI"}`,
                `  ╚═════╝  ╚═════╝    Ekran    : ${window.innerWidth}x${window.innerHeight} (${window.devicePixelRatio || 1}x)`,
                `                      Dil      : ${shellState.lang.toUpperCase()} · Oyunlar: ${(cfg.games || []).length}`,
                `                      Shell    : Windows 8 Metro UI & Frutiger Aero`
            ];
            art.forEach(l => termPrint(l, "term-accent"));
            return;
        }
        if (cmd === "ls") {
            const list = ["home", ...pivotRegistry.map(p => p.id), "ambient"];
            termPrint(list.join("   "), "term-accent");
            return;
        }
        if (cmd === "open") {
            if (!arg) { termPrint("Kullanım: open <bölüm> (ör. open blog, open haberler, open evcharge)", "term-warn"); return; }
            const alias = {
                anasayfa: "home", baslat: "home",
                haber: "news", haberler: "news",
                arac: "tools", araclar: "tools",
                oyun: "games", oyunlar: "games",
                proje: "projects", projeler: "projects",
                surum: "releases", surumler: "releases",
                hakkimda: "about", hadisler: "hadis",
                sistem: "sysinfo", ip: "sysinfo",
                format: "toolkit", iso: "toolkit",
                adb: "android", ev: "evcharge", sarj: "evcharge",
                donanim: "hwtest", cad: "cadlab", atolye: "cadlab",
                iletisim: "contact"
            };
            const normArg = arg.replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c");
            const target = alias[normArg] || normArg;
            if (target === "ambient") { closeTerminal(); api._openAmbient(); return; }
            if (target === "blog") { closeTerminal(); window.location.href = "blog.html"; return; }
            if (target === "home" || pivotRegistry.some(p => p.id === target)) {
                termPrint(`Açılıyor: ${target}...`, "term-ok");
                closeTerminal();
                api._navigateView(target);
                return;
            }
            termPrint(`Bilinmeyen bölüm: '${arg}'. 'ls' yazarak listeyi görün.`, "term-err");
            return;
        }
        if (cmd === "theme") {
            const tMap = { gotik: "gothic", osmanli: "lale", laledevri: "lale", win7: "harmony" };
            const tNorm = arg.replace(/\s+/g, "").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s");
            const target = tMap[tNorm] || tNorm;
            const themes = typeof VISUAL_THEMES !== "undefined" ? VISUAL_THEMES : [];
            if (target === "custom" || target === "ozel") { closeTerminal(); openCustomThemeMaker(); return; }
            if (themes.some(x => x.id === target)) {
                applyTheme(target, true);
                termPrint(`Tema uygulandı: ${target}`, "term-ok");
            } else {
                termPrint("Geçerli temalar: harmony, aurora, meadow, twilight, gothic, lale, custom", "term-warn");
            }
            return;
        }
        if (cmd === "density") {
            const dMap = { otomatik: "auto", kompakt: "compact", standart: "standard", genis: "large" };
            const dNorm = arg.replace(/ı/g, "i").replace(/ş/g, "s");
            const target = dMap[dNorm] || dNorm;
            if (TILE_DENSITIES.includes(target)) {
                applyDensity(target, true);
                termPrint(`Yoğunluk ayarlandı: ${target}`, "term-ok");
            } else {
                termPrint("Geçerli yoğunluklar: auto, compact, standard, large", "term-warn");
            }
            return;
        }
        if (cmd === "clear") {
            if ($("seb-terminal-out")) $("seb-terminal-out").innerHTML = "";
            return;
        }
        if (cmd === "exit" || cmd === "quit") {
            closeTerminal();
            return;
        }
        termPrint(`Komut bulunamadı: '${cmd}'. 'help' yazın.`, "term-err");
    }

    // --- ? Klavye Kısayol Kılavuzu Modalı ---
    function openShortcutsModal() {
        closeCharms();
        ensureChrome();
        const box = $("metro-modal-body");
        if (!box) return;
        box.classList.remove("game-modal", "cinema-mode");
        const mb = $("metro-modal-backdrop");
        mb?.classList.remove("hidden");
        focusTrap.activate(mb);
        const en = isEn();
        const rows = [
            ["Ctrl + K", en ? "Search Charm & Smart Commands (tema lale, oyun rastgele, lowend...)" : "Arama & Akıllı Komutlar (tema lale, yogunluk kompakt, oyun rastgele, lowend...)"],
            ["Alt + C", en ? "Toggle Windows 8 Charms Bar" : "Windows 8 Charms Bar'ı aç / kapat"],
            ["Alt + T / ~", en ? "Open Interactive Metro Terminal" : "İnteraktif Metro Terminalini aç / kapat"],
            ["?", en ? "Open this Keyboard Shortcuts Guide" : "Bu Klavye Kısayol Kılavuzunu aç"],
            ["Alt + A", en ? "Admin Panel (Home page)" : "Yönetim Paneli (Ana sayfa)"],
            ["Esc", en ? "Close modal / terminal / charms or go back" : "Modal / terminal / charms kapat veya geri dön"],
            ["↑ ↑ ↓ ↓ ← → ← → B A", en ? "Konami Easter Egg (Win8 BSOD — any key closes)" : "Konami Kodu (Esprili Win8 BSOD — tek tuşla kapanır)"]
        ];
        box.innerHTML = `
            <div class="row-between" style="margin-bottom:14px;">
                <div>
                    <div class="metro-micro" style="color:var(--accent-light);">${escapeHtml(en ? "Keyboard Shortcuts" : "Klavye Kısayol Kılavuzu")}</div>
                    <h3 class="metro-display" style="font-size:1.5rem;margin-top:2px;">${escapeHtml(en ? "Quick Navigation & Commands" : "Hızlı Gezinme & Komutlar")}</h3>
                </div>
                <button type="button" class="win-circle-btn sm" onclick="closeMetroModal()" aria-label="Kapat">✕</button>
            </div>
            <div class="shortcuts-list">
                ${rows.map(([k, desc]) => `
                    <div class="shortcut-row">
                        <span class="kbd-chip shortcut-kbd">${escapeHtml(k)}</span>
                        <span class="shortcut-desc">${escapeHtml(desc)}</span>
                    </div>`).join("")}
            </div>
            <div class="row-between flex-wrap divider-top" style="margin-top:14px;padding-top:10px;">
                <span class="mono-sm" style="opacity:0.72;">${escapeHtml(en ? "Tip: '?' and '~' are ignored while typing in inputs." : "İpucu: '?' ve '~' metin alanlarına yazarken tetiklenmez.")}</span>
                <button type="button" class="metro-btn-primary" style="padding:6px 14px;font-size:0.78rem;" onclick="closeMetroModal();openTerminal()">⌨ Terminal</button>
            </div>`;
    }

    // --- Özel Tema Oluşturucu (Custom Theme Maker — CSS Doğrulamalı JSON Dışa/İçe Aktarım) ---
    const CUSTOM_THEME_KEY = "seb_custom_theme_v1";
    const CUSTOM_THEME_ACTIVE_KEY = "seb_custom_theme_active";
    const DEFAULT_CUSTOM_THEME = { c1: "#091b38", c2: "#0f4c64", angle: 135, opacity: 0.62, blur: 14, accent: "#0078D7" };

    function isValidHex6(v) { return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v.trim()); }
    function hexToRgbTuple(hex) {
        const h = hex.replace("#", "");
        return `${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}`;
    }
    function lightenHex(hex) {
        const h = hex.replace("#", "");
        const ch = i => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) + (255 - parseInt(h.slice(i, i + 2), 16)) * 0.42));
        return `#${[ch(0), ch(2), ch(4)].map(n => n.toString(16).padStart(2, "0")).join("")}`;
    }

    function validateCustomThemeObj(raw) {
        if (!raw || typeof raw !== "object") return null;
        if (!isValidHex6(raw.c1) || !isValidHex6(raw.c2) || !isValidHex6(raw.accent)) return null;
        const angle = Number(raw.angle);
        const opacity = Number(raw.opacity);
        const blur = Number(raw.blur);
        if (!Number.isFinite(angle) || angle < 0 || angle > 360) return null;
        if (!Number.isFinite(opacity) || opacity < 0.15 || opacity > 0.98) return null;
        if (!Number.isFinite(blur) || blur < 0 || blur > 32) return null;
        return {
            c1: raw.c1.trim(),
            c2: raw.c2.trim(),
            angle: Math.round(angle),
            opacity: Number(opacity.toFixed(2)),
            blur: Math.round(blur),
            accent: raw.accent.trim()
        };
    }

    function applyCustomTheme(cfg, notify = true) {
        const valid = validateCustomThemeObj(cfg);
        if (!valid) { if (notify) showToast("Geçersiz özel tema CSS değerleri reddedildi."); return false; }
        shellState.customTheme = valid;
        shellState.customThemeActive = true;
        const root = document.documentElement.style;
        root.setProperty("--custom-bg-gradient", `linear-gradient(${valid.angle}deg, ${valid.c1} 0%, ${valid.c2} 100%)`);
        root.setProperty("--panel-bg", `rgba(8, 16, 32, ${valid.opacity})`);
        root.setProperty("--glass-blur", `blur(${valid.blur}px)`);
        root.setProperty("--accent", valid.accent);
        root.setProperty("--accent-rgb", hexToRgbTuple(valid.accent));
        root.setProperty("--accent-light", lightenHex(valid.accent));
        document.body.classList.add("custom-theme-active");
        store.set(CUSTOM_THEME_KEY, JSON.stringify(valid));
        store.set(CUSTOM_THEME_ACTIVE_KEY, "1");
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) showToast(isEn() ? "Custom theme applied & saved." : "Özel tema uygulandı ve kaydedildi.");
        return true;
    }

    function clearCustomThemeCss(notify = true) {
        shellState.customThemeActive = false;
        const root = document.documentElement.style;
        root.removeProperty("--custom-bg-gradient");
        root.removeProperty("--panel-bg");
        root.removeProperty("--glass-blur");
        document.body.classList.remove("custom-theme-active");
        store.set(CUSTOM_THEME_ACTIVE_KEY, "0");
        applyAccent(shellState.accentHex, false);
        if (shellState.charmsOpen) renderCharmsPane();
        if (notify) showToast(isEn() ? "Returned to built-in theme." : "Yerleşik temaya dönüldü.");
    }

    function loadSavedCustomTheme() {
        try {
            const raw = store.get(CUSTOM_THEME_KEY);
            if (raw) {
                const parsed = validateCustomThemeObj(JSON.parse(raw));
                if (parsed) shellState.customTheme = parsed;
            }
            if (store.get(CUSTOM_THEME_ACTIVE_KEY) === "1" && shellState.customTheme) {
                applyCustomTheme(shellState.customTheme, false);
            }
        } catch {}
    }

    function openCustomThemeMaker() {
        closeCharms();
        ensureChrome();
        const box = $("metro-modal-body");
        if (!box) return;
        box.classList.remove("game-modal", "cinema-mode");
        const mb = $("metro-modal-backdrop");
        mb?.classList.remove("hidden");
        focusTrap.activate(mb);
        const cur = shellState.customTheme || DEFAULT_CUSTOM_THEME;
        const en = isEn();
        box.innerHTML = `
            <div class="row-between" style="margin-bottom:12px;">
                <div>
                    <div class="metro-micro" style="color:var(--accent-light);">${escapeHtml(en ? "Custom Theme Maker" : "Özel Tema Oluşturucu")}</div>
                    <h3 class="metro-display" style="font-size:1.45rem;margin-top:2px;">${escapeHtml(en ? "Gradient, Glass & Accent Studio" : "Gradyan, Cam & Vurgu Stüdyosu")}</h3>
                </div>
                <button type="button" class="win-circle-btn sm" onclick="closeMetroModal()" aria-label="Kapat">✕</button>
            </div>
            <div class="two-col-grid" style="gap:10px;margin-bottom:12px;">
                <label class="ctm-field"><span class="metro-micro">${escapeHtml(en ? "Gradient Color 1" : "Gradyan Rengi 1")}</span><input type="color" id="ctm-c1" value="${escapeHtml(cur.c1)}" oninput="SEB_SHELL._previewCustomTheme()"></label>
                <label class="ctm-field"><span class="metro-micro">${escapeHtml(en ? "Gradient Color 2" : "Gradyan Rengi 2")}</span><input type="color" id="ctm-c2" value="${escapeHtml(cur.c2)}" oninput="SEB_SHELL._previewCustomTheme()"></label>
                <label class="ctm-field"><span class="metro-micro">${escapeHtml(en ? "Accent Color" : "Vurgu Rengi")}</span><input type="color" id="ctm-accent" value="${escapeHtml(cur.accent)}" oninput="SEB_SHELL._previewCustomTheme()"></label>
                <label class="ctm-field"><span class="metro-micro">${escapeHtml(en ? "Angle" : "Açı")}: <strong id="ctm-angle-val">${cur.angle}°</strong></span><input type="range" id="ctm-angle" min="0" max="360" value="${cur.angle}" oninput="SEB_SHELL._previewCustomTheme()"></label>
                <label class="ctm-field"><span class="metro-micro">${escapeHtml(en ? "Glass Opacity" : "Cam Saydamlığı")}: <strong id="ctm-op-val">${Math.round(cur.opacity * 100)}%</strong></span><input type="range" id="ctm-opacity" min="15" max="95" value="${Math.round(cur.opacity * 100)}" oninput="SEB_SHELL._previewCustomTheme()"></label>
                <label class="ctm-field"><span class="metro-micro">${escapeHtml(en ? "Glass Blur" : "Bulanıklık")}: <strong id="ctm-blur-val">${cur.blur}px</strong></span><input type="range" id="ctm-blur" min="0" max="28" value="${cur.blur}" oninput="SEB_SHELL._previewCustomTheme()"></label>
            </div>
            <div class="row-center flex-wrap" style="gap:7px;margin-bottom:12px;">
                <button type="button" class="metro-btn-primary" onclick="SEB_SHELL._saveCustomThemeFromForm()">💾 ${escapeHtml(en ? "Apply & Save" : "Uygula & Kaydet")}</button>
                <button type="button" class="metro-flat-btn" onclick="SEB_SHELL._revertBuiltInTheme()">↩ ${escapeHtml(en ? "Back to Built-in Theme" : "Yerleşik Temaya Dön")}</button>
                <button type="button" class="metro-flat-btn xs" onclick="SEB_SHELL._exportCustomThemeJson()">⬇ JSON Dışa Aktar</button>
                <label class="metro-flat-btn xs" style="cursor:pointer;">📂 JSON İçe Aktar<input type="file" accept=".json,application/json" style="display:none;" onchange="SEB_SHELL._importCustomThemeJson(event)"></label>
            </div>
            <div class="mono-sm" style="opacity:0.72;">${escapeHtml(en ? "All 6 built-in themes remain untouched. Imported JSON is strictly validated against safe CSS ranges." : "6 yerleşik tema korunur. İçe aktarılan JSON dosyaları güvenli CSS değer aralıklarına göre doğrulanır.")}</div>`;
    }

    function readCustomThemeForm() {
        const c1 = $("ctm-c1")?.value || DEFAULT_CUSTOM_THEME.c1;
        const c2 = $("ctm-c2")?.value || DEFAULT_CUSTOM_THEME.c2;
        const accent = $("ctm-accent")?.value || DEFAULT_CUSTOM_THEME.accent;
        const angle = Number($("ctm-angle")?.value ?? 135);
        const opacity = Number($("ctm-opacity")?.value ?? 62) / 100;
        const blur = Number($("ctm-blur")?.value ?? 14);
        if ($("ctm-angle-val")) $("ctm-angle-val").textContent = `${angle}°`;
        if ($("ctm-op-val")) $("ctm-op-val").textContent = `${Math.round(opacity * 100)}%`;
        if ($("ctm-blur-val")) $("ctm-blur-val").textContent = `${blur}px`;
        return { c1, c2, angle, opacity, blur, accent };
    }

    function exportCustomThemeJson() {
        const cfg = validateCustomThemeObj(readCustomThemeForm()) || shellState.customTheme || DEFAULT_CUSTOM_THEME;
        const blob = new Blob([JSON.stringify({ schema: "seb-custom-theme-v1", ...cfg }, null, 2)], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement("a"), { href: url, download: "sabanefebenzil-custom-theme.json" });
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast(isEn() ? "Custom theme JSON downloaded." : "Özel tema JSON indirildi.");
    }

    function importCustomThemeJson(e) {
        const file = e.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            try {
                const parsed = JSON.parse(String(ev.target?.result || "{}"));
                const valid = validateCustomThemeObj(parsed);
                if (!valid) throw new Error("Invalid CSS values");
                applyCustomTheme(valid, true);
                openCustomThemeMaker();
            } catch {
                showToast(isEn() ? "Invalid theme JSON (CSS validation failed)." : "Geçersiz tema JSON'u (CSS doğrulaması başarısız).");
            } finally {
                e.target.value = "";
            }
        };
        reader.readAsText(file, "utf-8");
    }

    // --- PWA Service Worker Kaydı & "Güncelleme hazır — Yenile" Bildirimi ---
    function showPwaUpdateBanner(reg) {
        if ($("pwa-update-banner")) return;
        const banner = document.createElement("div");
        banner.id = "pwa-update-banner";
        banner.className = "pwa-update-banner";
        banner.setAttribute("role", "status");
        banner.innerHTML = `
            <span>✨ ${escapeHtml(isEn() ? "Update ready — Refresh" : "Güncelleme hazır — Yenile")}</span>
            <button type="button" class="metro-btn-primary" style="padding:4px 11px;font-size:0.74rem;" id="pwa-update-btn">${escapeHtml(isEn() ? "Refresh" : "Yenile")}</button>
            <button type="button" class="metro-flat-btn xs" onclick="this.parentElement.remove()" aria-label="Kapat">✕</button>`;
        document.body.appendChild(banner);
        $("pwa-update-btn")?.addEventListener("click", () => {
            if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
            else window.location.reload();
        });
    }

    function initPwaServiceWorker() {
        if (!("serviceWorker" in navigator)) return;
        if (!/^https?:$/i.test(window.location.protocol)) return;
        let refreshing = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
            if (refreshing) return;
            refreshing = true;
            window.location.reload();
        });
        window.addEventListener("load", () => {
            navigator.serviceWorker.register("sw.js").then(reg => {
                if (reg.waiting) showPwaUpdateBanner(reg);
                reg.addEventListener("updatefound", () => {
                    const nw = reg.installing;
                    if (!nw) return;
                    nw.addEventListener("statechange", () => {
                        if (nw.state === "installed" && navigator.serviceWorker.controller) {
                            showPwaUpdateBanner(reg);
                        }
                    });
                });
            }).catch(() => {});
        });
    }

    registerDefaultSearchSources();

    const api = {
        init,
        isBlogPostPublic,
        tts: ttsEngine,
        registerPivot,
        registerSearchSource,
        getPivots: () => pivotRegistry.slice(),
        renderPivotBar,
        setActivePivot,
        applyTheme,
        cycleTheme,
        applyAccent,
        setLowEndMode,
        toggleLowEndMode,
        setHighContrast,
        toggleHighContrast,
        setAeroSounds,
        toggleAeroSounds,
        setDroplets,
        toggleDroplets,
        toggleLockScreenSetting,
        openWin8LockScreen,
        closeWin8LockScreen,
        openTerminal,
        closeTerminal,
        openShortcutsModal,
        openCustomThemeMaker,
        applyCustomTheme,
        clearCustomThemeCss,
        setFavBarOpen,
        toggleFavBar,
        toggleFavTool,
        applyDensity,
        densityPickerHtml,
        updateUiScale,
        applyLanguage,
        toggleLanguage,
        openCharms,
        closeCharms,
        switchCharmTab,
        renderCharmsPane,
        openSearchCharm,
        renderSearchResults,
        closeModal,
        canvas: canvasEngine,
        state: shellState,
        store,
        escapeHtml,
        showToast,
        copyText,
        t,
        _navigateView(view) {
            if (view === "news") { window.location.href = "news.html"; return; }
            if (view === "games") { window.location.href = "games.html"; return; }
            if (view === "tools") { window.location.href = "tools.html"; return; }
            if (view === "now") { window.location.href = "now.html"; return; }
            if (view === "cv") { window.location.href = "cv.html"; return; }
            if (typeof shellOpts.onNavigate === "function") shellOpts.onNavigate(view);
            else window.location.href = view === "home" ? "index.html" : `index.html#${view}`;
        },
        _triggerAdmin() {
            closeCharms();
            shellOpts.onAdmin?.();
        },
        _openAmbient() {
            closeCharms();
            if (typeof window.openAmbientClock === "function") {
                window.openAmbientClock(true);
            } else {
                window.location.href = "index.html#ambient";
            }
        },
        _onSearchInput(val) {
            shellState.searchQuery = val;
            if (typeof window.state === "object" && window.state) window.state.searchQuery = val;
            renderSearchResults();
        },
        _hasSearchHits: () => lastSearchHits.length > 0,
        _pickSearchHit: pickSearchHit,
        _previewCustomTheme() { applyCustomTheme(readCustomThemeForm(), false); },
        _saveCustomThemeFromForm() { applyCustomTheme(readCustomThemeForm(), true); closeModal(); },
        _revertBuiltInTheme() { clearCustomThemeCss(true); closeModal(); },
        _exportCustomThemeJson: exportCustomThemeJson,
        _importCustomThemeJson: importCustomThemeJson,
        _quickJump(view) {
            closeModal();
            api._navigateView(view);
        }
    };

    window.SEB_SHELL = api;

    // Mevcut HTML onclick ve script çağrıları için global kısayollar
    window.openCharms = openCharms;
    window.closeCharms = closeCharms;
    window.switchCharmTab = switchCharmTab;
    window.renderCharmsPane = renderCharmsPane;
    window.openSearchCharm = openSearchCharm;
    window.renderSearchResults = renderSearchResults;
    window.closeMetroModal = closeModal;
    window.applyTheme = applyTheme;
    window.cycleTheme = cycleTheme;
    window.applyAccent = applyAccent;
    window.setLowEndMode = setLowEndMode;
    window.toggleLowEndMode = toggleLowEndMode;
    window.setHighContrast = setHighContrast;
    window.toggleHighContrast = toggleHighContrast;
    window.toggleAeroSounds = toggleAeroSounds;
    window.toggleDroplets = toggleDroplets;
    window.toggleLockScreenSetting = toggleLockScreenSetting;
    window.openWin8LockScreen = openWin8LockScreen;
    window.openTerminal = openTerminal;
    window.closeTerminal = closeTerminal;
    window.openShortcutsModal = openShortcutsModal;
    window.openCustomThemeMaker = openCustomThemeMaker;
    window.toggleFavBar = toggleFavBar;
    window.toggleFavTool = toggleFavTool;
    window.applyDensity = applyDensity;
    window.densityPickerHtml = densityPickerHtml;
    window.applyLanguage = applyLanguage;
    window.toggleLanguage = toggleLanguage;
    window.showToast = showToast;
    window.copyText = copyText;
    window.escapeHtml = escapeHtml;
})();
