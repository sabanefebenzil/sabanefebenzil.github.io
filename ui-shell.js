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
        density: "auto",
        charmsOpen: false,
        charmTab: "theme",
        searchQuery: "",
        activePivot: null,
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

            const veil = document.createElement("div");
            veil.id = "subpage-veil";
            if (shellOpts.subpageVeil) veil.classList.add("active");
            veil.setAttribute("aria-hidden", "true");
            frag.appendChild(veil);

            const handle = document.createElement("button");
            handle.type = "button";
            handle.className = "charms-handle";
            handle.title = "Windows 8 Charms Bar (Alt+C)";
            handle.setAttribute("aria-label", "Charms Bar Aç");
            handle.setAttribute("data-i18n", "charmsHandle");
            handle.textContent = t("charmsHandle", "CHARMS");
            handle.addEventListener("click", () => openCharms("theme"));
            frag.appendChild(handle);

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

    /* =================================================================
       PIVOT SEKMELERİ KAYIT DEFTERİ (TEK SATIRDA YENİ SAYFA EKLEME)
       ================================================================= */
    const pivotRegistry = [
        { id: "blog",     href: "blog.html",          i18n: "navBlog",     label: "blog",          labelEn: "blog",          count: () => (getConfig().blogPosts || []).length },
        { id: "news",     href: "news.html",                               label: "haberler",      labelEn: "news",          count: () => (window.NewsProvider?.cachedDoc ? window.NewsProvider.getPublishedItems().length : null) },
        { id: "projects", view: "projects", href: "index.html#projects", i18n: "navProjects", label: "projeler", labelEn: "projects", count: () => (getConfig().projects || []).length },
        { id: "games",    href: "games.html",         i18n: "navGames",    label: "oyunlar",       labelEn: "games",         count: () => (getConfig().games || []).length },
        { id: "about",    view: "about",    href: "index.html#about",    i18n: "navAbout",    label: "hakkımda", labelEn: "about" },
        { id: "setup",    view: "setup",    href: "index.html#setup",    i18n: "navSetup",    label: "setup",    labelEn: "setup" },
        { id: "hadis",    view: "hadis",    href: "index.html#hadis",    i18n: "navHadis",    label: "40 hadis", labelEn: "40 hadiths" },
        { id: "sysinfo",  view: "sysinfo",  href: "index.html#sysinfo",  i18n: "navSysinfo",  label: "sistem & ip", labelEn: "system & ip" },
        { id: "toolkit",  view: "toolkit",  href: "index.html#toolkit",  i18n: "navToolkit",  label: "format & iso", labelEn: "format & iso" },
        { id: "android",  view: "android",  href: "index.html#android",  i18n: "navAndroid",  label: "android & adb", labelEn: "android & adb" },
        { id: "evcharge", view: "evcharge", href: "index.html#evcharge", i18n: "navEv",       label: "ev şarj",  labelEn: "ev charge" },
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

        bar.innerHTML = pivotRegistry.map(item => {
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
                <div class="info-stripe" style="font-size:0.78rem;"><strong>${escapeHtml(t("perfStatus", "Durum:"))}</strong> ${escapeHtml(shellState.lowEnd ? t("perfStateLow", "Düşük Güç") : t("perfStateStd", "Standart"))}</div>${densityPickerHtml()}`;
            return;
        }

        if (tEl) tEl.textContent = t("titleNav", "Gezinme");
        const isSpa = shellOpts.mode === "spa" && typeof shellOpts.onNavigate === "function";
        const homeBtn = isSpa
            ? `<button type="button" class="wp-choice-btn" style="justify-content:space-between;" onclick="SEB_SHELL._navigateView('home');closeCharms()"><span style="font-size:0.85rem;font-weight:600;text-transform:capitalize;">${escapeHtml(t("homeHub", "Ana Sayfa"))}</span><span>→</span></button>`
            : `<a href="index.html" class="wp-choice-btn" style="justify-content:space-between;"><span style="font-size:0.85rem;font-weight:600;text-transform:capitalize;">${escapeHtml(t("homeHub", "Ana Sayfa"))}</span><span>→</span></a>`;

        const itemsHtml = pivotRegistry.map(item => {
            const base = resolvePivotLabel(item);
            const cnt = typeof item.count === "function" ? item.count() : null;
            const label = cnt !== null && cnt !== undefined ? `${base} (${cnt})` : base;
            if (isSpa && item.view) {
                return `<button type="button" class="wp-choice-btn" style="justify-content:space-between;" onclick="SEB_SHELL._navigateView('${escapeHtml(item.view)}');closeCharms()"><span style="font-size:0.85rem;font-weight:600;text-transform:capitalize;">${escapeHtml(label)}</span><span>→</span></button>`;
            }
            return `<a href="${escapeHtml(item.href)}" class="wp-choice-btn" style="justify-content:space-between;"><span style="font-size:0.85rem;font-weight:600;text-transform:capitalize;">${escapeHtml(label)}</span><span>→</span></a>`;
        }).join("");

        const adminBtn = typeof shellOpts.onAdmin === "function"
            ? `<button type="button" class="metro-btn-primary" style="width:100%;margin-top:10px;" onclick="SEB_SHELL._triggerAdmin()">${escapeHtml(t("adminBtn", "⚙ Yönetim Paneli"))}</button>`
            : "";

        bEl.innerHTML = homeBtn + itemsHtml + adminBtn;
    }

    /* =================================================================
       MODAL & CTRL+K SEARCH CHARM (KAYITLI ARAMA KAYNAKLARI)
       ================================================================= */
    function closeModal() {
        $("metro-modal-backdrop")?.classList.add("hidden");
        const box = $("metro-modal-body");
        if (box) {
            box.classList.remove("game-modal", "cinema-mode");
            box.innerHTML = "";
        }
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
                const posts = getConfig().blogPosts || [];
                const out = [];
                for (const b of posts) {
                    if (`${b.title} ${b.excerpt} ${b.category}`.toLowerCase().includes(q)) {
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
        $("metro-modal-backdrop")?.classList.remove("hidden");
        box.innerHTML = `
            <div class="row-between" style="margin-bottom:12px;">
                <div class="row-center">
                    <span class="metro-micro" style="color:var(--accent-light);">Windows 8 Search Charm</span>
                    <span class="kbd-chip">Ctrl+K</span>
                </div>
                <button type="button" class="win-circle-btn sm" onclick="closeMetroModal()">✕</button>
            </div>
            <input type="search" id="global-search-input" class="metro-input" placeholder="${escapeHtml(t("searchPlaceholder", "Ara..."))}" value="${escapeHtml(shellState.searchQuery)}" oninput="SEB_SHELL._onSearchInput(this.value)" autofocus>
            <div id="global-search-results" style="margin-top:14px;"></div>`;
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
                { icon: "🎮", label: `${t("navGames", "oyunlar")} (${(getConfig().games || []).length})`, view: "games" },
                { icon: "⬇",  label: t("navToolkit", "format & iso"), view: "toolkit" },
                { icon: "📱", label: t("navAndroid", "android & adb"), view: "android" },
                { icon: "⚡", label: t("navEv", "ev şarj"), view: "evcharge" }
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
            if (e.key === "seb_tile_density" && e.newValue) applyDensity(e.newValue, false);
            if (e.key === "seb_metro_config_v1") shellOpts.onStorageConfig?.();
        });

        document.addEventListener("keydown", e => {
            const key = e.key.toLowerCase();
            if ((e.ctrlKey || e.metaKey) && key === "k") {
                e.preventDefault();
                openSearchCharm();
            } else if (e.altKey && key === "c") {
                e.preventDefault();
                shellState.charmsOpen ? closeCharms() : openCharms("theme");
            } else if (e.altKey && key === "a" && typeof shellOpts.onAdmin === "function") {
                e.preventDefault();
                shellOpts.onAdmin();
            } else if (e.key === "Escape") {
                const mb = $("metro-modal-backdrop");
                if (mb && !mb.classList.contains("hidden")) closeModal();
                else if (shellState.charmsOpen) closeCharms();
                else shellOpts.onEscape?.();
            }
        });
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

        applyLanguage(shellState.lang, false);
        bindGlobalEvents();
        shellState.initialized = true;
        return window.SEB_SHELL;
    }

    registerDefaultSearchSources();

    const api = {
        init,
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
            if (typeof shellOpts.onNavigate === "function") shellOpts.onNavigate(view);
            else window.location.href = view === "home" ? "index.html" : `index.html#${view}`;
        },
        _triggerAdmin() {
            closeCharms();
            shellOpts.onAdmin?.();
        },
        _onSearchInput(val) {
            shellState.searchQuery = val;
            if (typeof window.state === "object" && window.state) window.state.searchQuery = val;
            renderSearchResults();
        },
        _pickSearchHit: pickSearchHit,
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
    window.applyDensity = applyDensity;
    window.densityPickerHtml = densityPickerHtml;
    window.applyLanguage = applyLanguage;
    window.toggleLanguage = toggleLanguage;
    window.showToast = showToast;
    window.copyText = copyText;
    window.escapeHtml = escapeHtml;
})();
