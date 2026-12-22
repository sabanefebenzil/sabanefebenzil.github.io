/* =====================================================================
   sabanefebenzil.dev — Faz 9C: Günlük Haberler & Brifing Motoru (news.js)
   schemaVersion: 2 Normalizasyonu, NewsProvider.load() (AbortController
   timeout + statik news.json fallback), mergeNewsItems() (locked: true
   koruması), archiveIndex Lazy-Load, Ham Brifing Ayrıştırıcı, Ctrl+K Arama
   ve news.html Arayüz Yöneticisi
   ===================================================================== */

(function () {
    "use strict";

    const DEFAULT_NEWS_CATEGORIES = [
        "Savunma Sanayii",
        "Elektrikli Araçlar & Otomotiv",
        "Yapay Zekâ",
        "PC Donanım & Teknoloji",
        "Dünya Gündemi"
    ];

    const NEWS_CAT_EN = {
        "Tümü": "All",
        "Savunma Sanayii": "Defense Industry",
        "Elektrikli Araçlar & Otomotiv": "EVs & Automotive",
        "Yapay Zekâ": "Artificial Intelligence",
        "PC Donanım & Teknoloji": "PC Hardware & Tech",
        "Dünya Gündemi": "World Affairs"
    };

    const VALID_MODES = ["manual", "server-push", "server-pull"];
    const VALID_STATUSES = ["published", "draft", "archived"];
    const VALID_SOURCES = ["manual", "server", "mixed"];

    const NEWS_LOCAL_DOC_KEY = "seb_news_local_v2";
    const NEWS_READ_KEY = "seb_news_read_v1";
    const NEWS_SERVER_KEY_STORAGE = "seb_news_server_key";

    const esc = str => (window.SEB_SHELL?.escapeHtml || window.escapeHtml || (s => String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")))(str);

    const getStore = () => window.SEB_SHELL?.store || {
        get(k, fb = null) { try { const v = localStorage.getItem(k); return v !== null ? v : fb; } catch { return fb; } },
        set(k, v) { try { localStorage.setItem(k, v); } catch {} },
        del(k) { try { localStorage.removeItem(k); } catch {} }
    };

    function getIstanbulTodayIso() {
        try {
            const parts = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Europe/Istanbul",
                year: "numeric",
                month: "2-digit",
                day: "2-digit"
            }).formatToParts(new Date());
            const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
            if (map.year && map.month && map.day) return `${map.year}-${map.month}-${map.day}`;
        } catch {}
        return new Date().toISOString().slice(0, 10);
    }

    function estimateReadTime(item) {
        const parts = [
            item?.title || "",
            item?.deepDive || "",
            ...(Array.isArray(item?.highlights) ? item.highlights.map(h => `${h?.title || ""} ${h?.summary || ""}`) : [])
        ].join(" ").trim();
        const words = parts ? parts.split(/\s+/).length : 0;
        const mins = Math.max(1, Math.ceil(words / 180));
        return `${mins} dk okuma`;
    }

    function matchCategoryName(rawCat, categories = DEFAULT_NEWS_CATEGORIES) {
        const s = String(rawCat || "").trim();
        if (!s) return categories[0] || DEFAULT_NEWS_CATEGORIES[0];
        const exact = categories.find(c => c.toLocaleLowerCase("tr-TR") === s.toLocaleLowerCase("tr-TR"));
        if (exact) return exact;

        const norm = s.toLocaleLowerCase("tr-TR")
            .replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g")
            .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
            .replace(/â/g, "a");

        if (/savunma|iha|siha|radar|fuze|aselsan|roketsan|tai|tusas|baykar|askeri/.test(norm)) return "Savunma Sanayii";
        if (/elektrikli|otomotiv|arac|batarya|sarj|togg|ev\b|otonom/.test(norm)) return "Elektrikli Araçlar & Otomotiv";
        if (/yapay|zeka|\bai\b|llm|model|ajan|neural|openai|gemini|claude/.test(norm)) return "Yapay Zekâ";
        if (/donanim|\bpc\b|gpu|cpu|islemci|ekran karti|ram|anakart|teknoloji|linux|windows|android/.test(norm)) return "PC Donanım & Teknoloji";
        if (/dunya|kuresel|global|ekonomi|enerji|jeopolitik|gundem/.test(norm)) return "Dünya Gündemi";
        return s;
    }

    function normalizeHighlight(raw, categories = DEFAULT_NEWS_CATEGORIES) {
        if (!raw) return null;
        if (typeof raw === "string") {
            const line = raw.trim();
            if (!line) return null;
            const urlMatch = line.match(/https?:\/\/[^\s)]+/i);
            const cleanLine = urlMatch ? line.replace(urlMatch[0], "").trim() : line;
            const sepMatch = cleanLine.match(/^([^:—–-]{4,95})\s*(?:—|–|-|:)\s*(.+)$/);
            const title = (sepMatch ? sepMatch[1] : cleanLine).trim();
            const summary = (sepMatch ? sepMatch[2] : "").trim();
            return {
                category: matchCategoryName(title, categories),
                title,
                summary,
                url: urlMatch ? urlMatch[0] : ""
            };
        }
        if (typeof raw !== "object") return null;
        const title = String(raw.title ?? raw.headline ?? "").trim();
        const summary = String(raw.summary ?? raw.text ?? raw.description ?? "").trim();
        if (!title && !summary) return null;
        return {
            category: matchCategoryName(raw.category || title, categories),
            title: title || summary.slice(0, 90),
            summary: title ? summary : "",
            url: String(raw.url ?? raw.sourceUrl ?? raw.link ?? "").trim()
        };
    }

    function normalizeNewsItem(raw, categories = DEFAULT_NEWS_CATEGORIES) {
        const obj = raw && typeof raw === "object" ? raw : {};
        const nowIso = new Date().toISOString();
        const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(obj.date || "").trim())
            ? String(obj.date).trim()
            : (String(obj.date || "").trim().slice(0, 10) || getIstanbulTodayIso());

        // Eski boolean `draft` alanını `status` alanına normalize et
        let status = VALID_STATUSES.includes(obj.status) ? obj.status : "";
        if (!status) {
            if (typeof obj.draft === "boolean") {
                status = obj.draft ? "draft" : "published";
            } else {
                status = "draft";
            }
        }

        const source = VALID_SOURCES.includes(obj.source) ? obj.source : "manual";
        const locked = typeof obj.locked === "boolean" ? obj.locked : (source === "manual");
        const pinned = Boolean(obj.pinned);
        const generatedAt = obj.generatedAt ? String(obj.generatedAt) : null;
        const updatedAt = String(obj.updatedAt || obj.generatedAt || nowIso);

        let deepDive = "";
        if (typeof obj.deepDive === "string") {
            deepDive = obj.deepDive.trim();
        } else if (obj.deepDive && typeof obj.deepDive === "object") {
            const dTitle = String(obj.deepDive.title || obj.deepDive.heading || "").trim();
            const dBody = String(obj.deepDive.content || obj.deepDive.body || obj.deepDive.text || "").trim();
            deepDive = dTitle ? `### ${dTitle}\n\n${dBody}`.trim() : dBody;
        }

        const highlights = (Array.isArray(obj.highlights) ? obj.highlights : [])
            .map(h => normalizeHighlight(h, categories))
            .filter(Boolean);

        const tags = (Array.isArray(obj.tags) ? obj.tags : String(obj.tags || "").split(","))
            .map(x => String(x || "").trim())
            .filter(Boolean)
            .slice(0, 14);

        const id = String(obj.id || `brief-${dateStr}`).trim();
        const title = String(obj.title || `Günlük Brifing — ${dateStr}`).trim();
        const item = {
            id,
            date: dateStr,
            title,
            readTime: String(obj.readTime || "").trim() || estimateReadTime({ title, highlights, deepDive }),
            status,
            source,
            locked,
            pinned,
            generatedAt,
            updatedAt,
            audioUrl: String(obj.audioUrl || "").trim(),
            tags,
            highlights,
            deepDive
        };
        return item;
    }

    function sortNewsItems(items) {
        return [...items].sort((a, b) => {
            if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
            const dCmp = String(b.date || "").localeCompare(String(a.date || ""));
            if (dCmp !== 0) return dCmp;
            return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
        });
    }

    function normalizeNewsDoc(raw) {
        const obj = raw && typeof raw === "object" ? raw : {};
        const nowIso = new Date().toISOString();

        const rawCats = Array.isArray(obj.categories) ? obj.categories.map(c => String(c || "").trim()).filter(Boolean) : [];
        const categories = [...DEFAULT_NEWS_CATEGORIES];
        for (const c of rawCats) {
            if (!categories.includes(c)) categories.push(c);
        }

        const ing = obj.ingestion && typeof obj.ingestion === "object" ? obj.ingestion : {};
        const timeoutNum = Number(ing.requestTimeoutMs);
        const ingestion = {
            enabled: Boolean(ing.enabled),
            apiBaseUrl: String(ing.apiBaseUrl || "").trim().replace(/\/+$/, ""),
            statusEndpoint: String(ing.statusEndpoint || "").trim(),
            preferServerOverStatic: Boolean(ing.preferServerOverStatic),
            requestTimeoutMs: Number.isFinite(timeoutNum) && timeoutNum >= 500 ? Math.min(timeoutNum, 20000) : 4000,
            fallbackToStatic: ing.fallbackToStatic !== false
        };

        const archiveIndex = (Array.isArray(obj.archiveIndex) ? obj.archiveIndex : [])
            .filter(a => a && typeof a === "object" && String(a.url || "").trim())
            .map((a, idx) => ({
                id: String(a.id || `arch-${idx + 1}`).trim(),
                label: String(a.label || a.id || `Arşiv #${idx + 1}`).trim(),
                url: String(a.url).trim(),
                count: Number.isFinite(Number(a.count)) ? Number(a.count) : null
            }));

        const rawItems = Array.isArray(obj.items) ? obj.items : [];
        const seenIds = new Set();
        const items = [];
        for (const it of rawItems) {
            const norm = normalizeNewsItem(it, categories);
            if (!seenIds.has(norm.id)) {
                seenIds.add(norm.id);
                items.push(norm);
            }
        }

        return {
            schemaVersion: 2,
            mode: VALID_MODES.includes(obj.mode) ? obj.mode : "manual",
            updatedAt: String(obj.updatedAt || nowIso),
            lastManualEditAt: obj.lastManualEditAt ? String(obj.lastManualEditAt) : String(obj.updatedAt || nowIso),
            lastServerSyncAt: obj.lastServerSyncAt ? String(obj.lastServerSyncAt) : null,
            archiveIndex,
            categories,
            ingestion,
            items: sortNewsItems(items)
        };
    }

    /* =================================================================
       mergeNewsItems() — locked: true manuel kayıt source: "server" ile ezilmez
       ================================================================= */
    function mergeNewsItemsWithStats(existingItems = [], incomingItems = [], opts = {}) {
        const categories = opts.categories || DEFAULT_NEWS_CATEGORIES;
        const preferServer = Boolean(opts.preferServerOverStatic);
        const map = new Map();

        for (const raw of (Array.isArray(existingItems) ? existingItems : [])) {
            const item = normalizeNewsItem(raw, categories);
            map.set(item.id, item);
        }

        let added = 0;
        let updated = 0;
        let skippedLocked = 0;

        for (const rawInc of (Array.isArray(incomingItems) ? incomingItems : [])) {
            const inc = normalizeNewsItem(rawInc, categories);
            const cur = map.get(inc.id);

            if (!cur) {
                // Aynı tarihte kilitli manuel ana brifing varsa ve gelen kayıt server kaynaklı aynı gün kimliğiyse de koru
                const sameDayLockedManual = inc.source === "server" && Array.from(map.values()).some(
                    x => x.locked === true && x.source === "manual" && x.id === inc.id
                );
                if (sameDayLockedManual) {
                    skippedLocked++;
                    continue;
                }
                map.set(inc.id, inc);
                added++;
                continue;
            }

            // KURAL: locked: true olan kayıt source: "server" tarafından kesinlikle ezilmez
            if (cur.locked === true && inc.source === "server") {
                skippedLocked++;
                continue;
            }

            const incTime = Date.parse(inc.updatedAt || "") || 0;
            const curTime = Date.parse(cur.updatedAt || "") || 0;
            const shouldReplace = opts.forceIncoming || preferServer || incTime >= curTime;

            if (shouldReplace) {
                const nextSource = (cur.source === "manual" && inc.source === "server") ? "mixed" : inc.source;
                map.set(inc.id, Object.assign({}, inc, { source: nextSource }));
                updated++;
            }
        }

        return {
            items: sortNewsItems(Array.from(map.values())),
            added,
            updated,
            skippedLocked
        };
    }

    function mergeNewsItems(existingItems = [], incomingItems = [], opts = {}) {
        return mergeNewsItemsWithStats(existingItems, incomingItems, opts).items;
    }

    /* =================================================================
       HAM BRİFİNG OTOMATİK AYRIŞTIRICI (Admin Paneli Yapıştır & Ayrıştır)
       ================================================================= */
    function parseRawBriefing(rawText, opts = {}) {
        const categories = opts.categories || DEFAULT_NEWS_CATEGORIES;
        const lines = String(rawText || "").replace(/\r\n/g, "\n").split("\n");
        let detectedDate = opts.date || getIstanbulTodayIso();
        let detectedTitle = "";
        let activeCategory = categories[0];
        let inDeepDive = false;
        const highlights = [];
        const deepDiveLines = [];
        const detectedTags = new Set();

        for (let i = 0; i < lines.length; i++) {
            const rawLine = lines[i];
            const trimmed = rawLine.trim();
            if (!trimmed) {
                if (inDeepDive && deepDiveLines.length) deepDiveLines.push("");
                continue;
            }

            const dateMeta = trimmed.match(/^(?:tarih|date)\s*:\s*(\d{4}-\d{2}-\d{2})/i) || trimmed.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
            if (dateMeta && i < 5) {
                detectedDate = dateMeta[1];
                if (/^(?:tarih|date)\s*:/i.test(trimmed)) continue;
            }

            const titleMeta = trimmed.match(/^(?:başlık|baslik|title)\s*:\s*(.+)$/i);
            if (titleMeta && !detectedTitle) {
                detectedTitle = titleMeta[1].trim();
                continue;
            }

            const tagMeta = trimmed.match(/^(?:etiketler|tags)\s*:\s*(.+)$/i);
            if (tagMeta) {
                tagMeta[1].split(/[,|]/).map(s => s.trim()).filter(Boolean).forEach(t => detectedTags.add(t));
                continue;
            }

            if (/^#\s+/.test(trimmed) && !detectedTitle) {
                detectedTitle = trimmed.replace(/^#\s+/, "").trim();
                continue;
            }

            const headingMatch = trimmed.match(/^#{2,4}\s+(.+)$/) || trimmed.match(/^\*\*(.+?)\*\*\s*:?$/);
            if (headingMatch) {
                const hText = headingMatch[1].trim().replace(/:$/, "");
                if (/derinlemesine|analiz|deep\s*dive|değerlendirme|degerlendirme/i.test(hText)) {
                    inDeepDive = true;
                    deepDiveLines.push(`### ${hText}`);
                    continue;
                }
                if (/günün özeti|gunun ozeti|öne çıkanlar|one cikanlar|highlights/i.test(hText)) {
                    inDeepDive = false;
                    continue;
                }
                const matchedCat = matchCategoryName(hText, categories);
                if (categories.includes(matchedCat)) {
                    inDeepDive = false;
                    activeCategory = matchedCat;
                    detectedTags.add(matchedCat);
                    continue;
                }
                if (inDeepDive) {
                    deepDiveLines.push(`### ${hText}`);
                    continue;
                }
            }

            if (inDeepDive) {
                deepDiveLines.push(trimmed);
                continue;
            }

            const bulletMatch = trimmed.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
            if (bulletMatch) {
                let body = bulletMatch[1].trim();
                let url = "";
                const urlM = body.match(/https?:\/\/[^\s)]+/i);
                if (urlM) {
                    url = urlM[0];
                    body = body.replace(urlM[0], "").replace(/\(\s*\)|\[\s*\]/g, "").trim();
                }

                let itemCat = activeCategory;
                const bracketCat = body.match(/^\[([^\]]+)\]\s*(.+)$/);
                if (bracketCat) {
                    itemCat = matchCategoryName(bracketCat[1], categories);
                    body = bracketCat[2].trim();
                }

                let hTitle = "";
                let hSummary = "";
                const boldSplit = body.match(/^\*\*(.+?)\*\*\s*(?:[:—–-]\s*)?(.*)$/);
                if (boldSplit) {
                    hTitle = boldSplit[1].trim().replace(/:$/, "");
                    hSummary = boldSplit[2].trim();
                } else {
                    const sepSplit = body.match(/^([^:—–]{4,100})\s*(?:—|–|:|\s-\s)\s*(.+)$/);
                    if (sepSplit) {
                        const maybeCat = matchCategoryName(sepSplit[1], categories);
                        if (categories.includes(maybeCat) && sepSplit[1].length <= 34 && sepSplit[2].includes(":")) {
                            itemCat = maybeCat;
                            const inner = sepSplit[2].match(/^([^:—–]{4,95})\s*(?:—|–|:)\s*(.+)$/);
                            hTitle = inner ? inner[1].trim() : sepSplit[2].trim();
                            hSummary = inner ? inner[2].trim() : "";
                        } else {
                            hTitle = sepSplit[1].trim();
                            hSummary = sepSplit[2].trim();
                        }
                    } else {
                        hTitle = body.slice(0, 110);
                        hSummary = body.length > 110 ? body : "";
                    }
                }

                if (!bracketCat) {
                    const inferred = matchCategoryName(`${hTitle} ${hSummary}`, categories);
                    if (categories.includes(inferred) && activeCategory === categories[0] && inferred !== categories[0]) {
                        itemCat = inferred;
                    }
                }

                detectedTags.add(itemCat);
                highlights.push({
                    category: itemCat,
                    title: hTitle || "Gündem Başlığı",
                    summary: hSummary,
                    url
                });
                continue;
            }

            // Uzun düz paragrafları derinlemesine analize yönlendir
            if (trimmed.length > 85 || highlights.length >= 2) {
                deepDiveLines.push(trimmed);
            } else if (!detectedTitle) {
                detectedTitle = trimmed;
            } else {
                highlights.push({
                    category: matchCategoryName(trimmed, categories),
                    title: trimmed,
                    summary: "",
                    url: ""
                });
            }
        }

        if (!detectedTitle) {
            detectedTitle = `Günlük Brifing — ${detectedDate}`;
        }

        const deepDive = deepDiveLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
        return normalizeNewsItem({
            id: opts.id || `brief-${detectedDate}`,
            date: detectedDate,
            title: detectedTitle,
            status: opts.status || "draft",
            source: "manual",
            locked: true,
            pinned: false,
            tags: Array.from(detectedTags).slice(0, 6),
            highlights,
            deepDive
        }, categories);
    }

    /* =================================================================
       NewsProvider — Statik news.json + AbortController Server-Pull + Arşiv
       ================================================================= */
    async function fetchWithTimeout(url, timeoutMs = 4000, headers = {}) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const res = await fetch(url, {
                method: "GET",
                headers: Object.assign({ "Accept": "application/json" }, headers),
                signal: controller.signal,
                cache: "no-store"
            });
            if (!res.ok) {
                const err = new Error(`HTTP ${res.status}`);
                err.status = res.status;
                throw err;
            }
            return await res.json();
        } finally {
            clearTimeout(timer);
        }
    }

    function getServerAuthHeaders() {
        const key = String(getStore().get(NEWS_SERVER_KEY_STORAGE, "") || "").trim();
        if (!key) return {};
        return {
            "Authorization": `Bearer ${key}`,
            "X-News-Key": key
        };
    }

    const NewsProvider = {
        cachedDoc: null,
        lastSourceInfo: { origin: "static", fallbackUsed: false, error: null },
        loadedArchives: new Set(),

        createEmptyDoc() {
            return normalizeNewsDoc({
                schemaVersion: 2,
                mode: "manual",
                categories: DEFAULT_NEWS_CATEGORIES,
                items: []
            });
        },

        getLocalOverride() {
            const raw = getStore().get(NEWS_LOCAL_DOC_KEY, "");
            if (!raw) return null;
            try {
                const parsed = JSON.parse(raw);
                return parsed && typeof parsed === "object" ? normalizeNewsDoc(parsed) : null;
            } catch {
                return null;
            }
        },

        saveLocalOverride(doc) {
            const norm = normalizeNewsDoc(doc);
            this.cachedDoc = norm;
            getStore().set(NEWS_LOCAL_DOC_KEY, JSON.stringify(norm));
            return norm;
        },

        clearLocalOverride() {
            getStore().del(NEWS_LOCAL_DOC_KEY);
        },

        getServerKey() {
            return String(getStore().get(NEWS_SERVER_KEY_STORAGE, "") || "").trim();
        },

        setServerKey(key) {
            const clean = String(key || "").trim();
            if (clean) getStore().set(NEWS_SERVER_KEY_STORAGE, clean);
            else getStore().del(NEWS_SERVER_KEY_STORAGE);
        },

        buildCleanJsonString(doc) {
            const norm = normalizeNewsDoc(doc || this.cachedDoc || this.createEmptyDoc());
            const jsonStr = JSON.stringify(norm, null, 2) + "\n";
            const ghTk = String(getStore().get("seb_gh_token", "") || "").trim();
            const srvKey = this.getServerKey();
            if ((ghTk && jsonStr.includes(ghTk)) || (srvKey && jsonStr.includes(srvKey))) {
                throw new Error("Güvenlik engeli: gizli anahtar news.json çıktısına yazılamaz.");
            }
            return jsonStr;
        },

        async fetchStatic(path = "news.json") {
            const raw = await fetchWithTimeout(path, 6000);
            return normalizeNewsDoc(raw);
        },

        async load(opts = {}) {
            let staticDoc = null;
            try {
                staticDoc = await this.fetchStatic(opts.staticPath || "news.json");
            } catch (err) {
                staticDoc = this.createEmptyDoc();
                this.lastSourceInfo = { origin: "empty-fallback", fallbackUsed: true, error: err?.message || "news.json okunamadı" };
            }

            let baseDoc = staticDoc;
            if (!opts.ignoreLocalOverride) {
                const localDoc = this.getLocalOverride();
                if (localDoc) {
                    const locTime = Date.parse(localDoc.updatedAt || "") || 0;
                    const stTime = Date.parse(staticDoc.updatedAt || "") || 0;
                    if (locTime >= stTime) {
                        baseDoc = localDoc;
                    }
                }
            }

            const ing = baseDoc.ingestion || {};
            const apiBase = String(ing.apiBaseUrl || "").trim().replace(/\/+$/, "");
            const shouldTryServerPull = Boolean(apiBase) && (
                baseDoc.mode === "server-pull" ||
                Boolean(opts.forceServerPull)
            );

            if (!shouldTryServerPull) {
                this.cachedDoc = baseDoc;
                this.lastSourceInfo = { origin: "static", fallbackUsed: false, error: null };
                return baseDoc;
            }

            const timeoutMs = Number(ing.requestTimeoutMs) || 4000;
            try {
                const serverRaw = await fetchWithTimeout(`${apiBase}/news`, timeoutMs, getServerAuthHeaders());
                const serverItems = Array.isArray(serverRaw)
                    ? serverRaw
                    : (Array.isArray(serverRaw?.items) ? serverRaw.items : null);
                if (!serverItems) throw new Error("Geçersiz sunucu şeması");

                const merged = mergeNewsItemsWithStats(baseDoc.items, serverItems, {
                    categories: baseDoc.categories,
                    preferServerOverStatic: Boolean(ing.preferServerOverStatic)
                });

                const outDoc = normalizeNewsDoc(Object.assign({}, baseDoc, {
                    lastServerSyncAt: serverRaw?.updatedAt || new Date().toISOString(),
                    items: merged.items
                }));
                this.cachedDoc = outDoc;
                this.lastSourceInfo = {
                    origin: "server-pull",
                    fallbackUsed: false,
                    error: null,
                    stats: merged
                };
                return outDoc;
            } catch (err) {
                if (ing.fallbackToStatic === false && !opts.allowFallbackOverride) {
                    throw err;
                }
                this.cachedDoc = baseDoc;
                this.lastSourceInfo = {
                    origin: "static-fallback",
                    fallbackUsed: true,
                    error: err?.name === "AbortError" ? `Zaman aşımı (${timeoutMs} ms)` : (err?.message || "Sunucu hatası")
                };
                return baseDoc;
            }
        },

        async testServerConnection(customCfg = null) {
            const doc = this.cachedDoc || this.createEmptyDoc();
            const apiBase = String((customCfg?.apiBaseUrl ?? doc.ingestion?.apiBaseUrl) || "").trim().replace(/\/+$/, "");
            if (!apiBase) throw new Error("Önce API Base URL girin.");
            const epRaw = String((customCfg?.statusEndpoint ?? doc.ingestion?.statusEndpoint) || "/health").trim() || "/health";
            const endpoint = epRaw.startsWith("/") ? epRaw : `/${epRaw}`;
            const timeoutMs = Number(customCfg?.requestTimeoutMs ?? doc.ingestion?.requestTimeoutMs) || 4000;
            const t0 = performance.now();
            const payload = await fetchWithTimeout(`${apiBase}${endpoint}`, timeoutMs, getServerAuthHeaders());
            const latencyMs = Math.max(1, Math.round(performance.now() - t0));
            return { ok: true, latencyMs, url: `${apiBase}${endpoint}`, payload };
        },

        async pullFromServerIntoDoc(targetDoc, customCfg = null) {
            const doc = normalizeNewsDoc(targetDoc || this.cachedDoc || this.createEmptyDoc());
            const apiBase = String((customCfg?.apiBaseUrl ?? doc.ingestion?.apiBaseUrl) || "").trim().replace(/\/+$/, "");
            if (!apiBase) throw new Error("Önce API Base URL girin.");
            const timeoutMs = Number(customCfg?.requestTimeoutMs ?? doc.ingestion?.requestTimeoutMs) || 4000;
            const payload = await fetchWithTimeout(`${apiBase}/news`, timeoutMs, getServerAuthHeaders());
            const incoming = Array.isArray(payload) ? payload : (Array.isArray(payload?.items) ? payload.items : null);
            if (!incoming) throw new Error("Sunucu yanıtında items[] dizisi bulunamadı.");

            const stats = mergeNewsItemsWithStats(doc.items, incoming, {
                categories: doc.categories,
                preferServerOverStatic: Boolean(customCfg?.preferServerOverStatic ?? doc.ingestion?.preferServerOverStatic)
            });

            const nowIso = new Date().toISOString();
            const nextDoc = normalizeNewsDoc(Object.assign({}, doc, {
                updatedAt: nowIso,
                lastServerSyncAt: nowIso,
                items: stats.items
            }));
            this.cachedDoc = nextDoc;
            return { doc: nextDoc, stats };
        },

        async loadArchiveChunk(entry) {
            if (!entry || !entry.url) throw new Error("Geçersiz arşiv paketi.");
            const doc = this.cachedDoc || await this.load();
            const payload = await fetchWithTimeout(entry.url, 6000);
            const incoming = Array.isArray(payload) ? payload : (Array.isArray(payload?.items) ? payload.items : []);
            const mergedItems = mergeNewsItems(doc.items, incoming, { categories: doc.categories });
            this.loadedArchives.add(entry.id || entry.url);
            this.cachedDoc = normalizeNewsDoc(Object.assign({}, doc, { items: mergedItems }));
            return this.cachedDoc;
        },

        getPublishedItems(doc = this.cachedDoc) {
            const list = doc?.items || [];
            // KURAL: status !== "published" ziyaretçilere gizlenir
            return list.filter(it => it.status === "published");
        }
    };

    /* =================================================================
       CTRL+K SEARCH CHARM KAYDI (Yalnızca published haberleri arar)
       ================================================================= */
    function registerNewsSearchInShell() {
        if (!window.SEB_SHELL?.registerSearchSource) return;
        window.SEB_SHELL.registerSearchSource({
            id: "news",
            search(q, ctx) {
                const published = NewsProvider.getPublishedItems();
                if (!published.length) return [];
                const en = Boolean(ctx?.isEn);
                const out = [];
                for (const item of published) {
                    const hlText = (item.highlights || []).map(h => `${h.category} ${h.title} ${h.summary}`).join(" ");
                    const hay = `${item.date} ${item.title} ${(item.tags || []).join(" ")} ${hlText} ${item.deepDive || ""}`.toLocaleLowerCase("tr-TR");
                    if (hay.includes(q.toLocaleLowerCase("tr-TR"))) {
                        const topHl = item.highlights?.[0]?.title || "";
                        out.push({
                            badge: en ? "Briefing" : "Haber",
                            title: item.title,
                            sub: `${item.date}${topHl ? " · " + topHl : ""}`,
                            onSelect: () => {
                                ctx?.closeModal?.();
                                if (document.getElementById("news-page-root") && typeof window.selectNewsBriefing === "function") {
                                    window.selectNewsBriefing(item.id, true);
                                } else {
                                    window.location.href = `news.html?id=${encodeURIComponent(item.id)}`;
                                }
                            }
                        });
                    }
                }
                return out;
            }
        });
    }

    /* =================================================================
       news.html SAYFA ARAYÜZÜ (Yalnızca #news-page-root varsa çalışır)
       ================================================================= */
    const pageState = {
        category: "Tümü",
        dateFilter: "all",
        search: "",
        activeId: null,
        readIds: new Set(),
        loadingArchiveId: null
    };

    function loadReadIds() {
        try {
            const arr = JSON.parse(getStore().get(NEWS_READ_KEY, "[]"));
            if (Array.isArray(arr)) pageState.readIds = new Set(arr.map(String));
        } catch {}
    }

    function saveReadIds() {
        getStore().set(NEWS_READ_KEY, JSON.stringify(Array.from(pageState.readIds)));
    }

    function isPageEn() {
        return window.SEB_SHELL?.state?.lang === "en";
    }

    function catDisplay(cat) {
        return isPageEn() ? (NEWS_CAT_EN[cat] || cat) : cat;
    }

    function formatDateHuman(dateStr) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ""))) return String(dateStr || "");
        try {
            const [y, m, d] = dateStr.split("-").map(Number);
            const dt = new Date(Date.UTC(y, m - 1, d, 9, 0, 0));
            return new Intl.DateTimeFormat(isPageEn() ? "en-US" : "tr-TR", {
                timeZone: "UTC",
                day: "numeric",
                month: "long",
                year: "numeric"
            }).format(dt);
        } catch {
            return dateStr;
        }
    }

    function renderDeepDiveHtml(rawText) {
        const text = String(rawText || "").trim();
        if (!text) {
            return `<p style="opacity:0.74;">${esc(isPageEn() ? "No deep-dive note attached to this briefing." : "Bu brifing için ek derinlemesine analiz notu bulunmuyor.")}</p>`;
        }
        const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/);
        return blocks.map(block => {
            const lines = block.split("\n").map(l => l.trim()).filter(Boolean);
            if (!lines.length) return "";
            if (lines.length === 1 && /^#{2,4}\s+/.test(lines[0])) {
                return `<h3>${esc(lines[0].replace(/^#{2,4}\s+/, ""))}</h3>`;
            }
            let headHtml = "";
            let rest = lines;
            if (/^#{2,4}\s+/.test(lines[0])) {
                headHtml = `<h3>${esc(lines[0].replace(/^#{2,4}\s+/, ""))}</h3>`;
                rest = lines.slice(1);
            }
            if (rest.length && rest.every(l => /^(?:[-*•]|\d+[.)])\s+/.test(l))) {
                const liHtml = rest.map(l => `<li>${esc(l.replace(/^(?:[-*•]|\d+[.)])\s+/, ""))}</li>`).join("");
                return `${headHtml}<ul>${liHtml}</ul>`;
            }
            return `${headHtml}<p>${rest.map(esc).join("<br>")}</p>`;
        }).join("");
    }

    function getFilteredPublishedItems() {
        const doc = NewsProvider.cachedDoc || NewsProvider.createEmptyDoc();
        const published = NewsProvider.getPublishedItems(doc);
        const cat = pageState.category;
        const df = pageState.dateFilter;
        const q = pageState.search.trim().toLocaleLowerCase("tr-TR");

        return published.filter(item => {
            if (df !== "all" && item.date !== df) return false;
            if (cat !== "Tümü") {
                const hasCat = (item.highlights || []).some(h => h.category === cat) ||
                    (item.tags || []).some(t => t.toLocaleLowerCase("tr-TR") === cat.toLocaleLowerCase("tr-TR"));
                if (!hasCat) return false;
            }
            if (q) {
                const hlStr = (item.highlights || []).map(h => `${h.category} ${h.title} ${h.summary}`).join(" ");
                const hay = `${item.date} ${item.title} ${(item.tags || []).join(" ")} ${hlStr} ${item.deepDive || ""}`.toLocaleLowerCase("tr-TR");
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function syncNewsToolbar() {
        const doc = NewsProvider.cachedDoc || NewsProvider.createEmptyDoc();
        const en = isPageEn();
        const published = NewsProvider.getPublishedItems(doc);

        const kicker = document.getElementById("news-center-kicker");
        if (kicker) kicker.textContent = en ? "DAILY BRIEFING CENTER" : "GÜNLÜK BRİFİNG MERKEZİ";

        const srcBadge = document.getElementById("news-source-badge");
        if (srcBadge) {
            const origin = NewsProvider.lastSourceInfo.origin;
            srcBadge.textContent = origin === "server-pull"
                ? (en ? "Live Server" : "Canlı Sunucu")
                : (origin === "static-fallback" ? (en ? "Static Fallback" : "news.json Yedek") : `news.json · ${doc.mode}`);
            srcBadge.classList.toggle("live", origin === "server-pull");
        }

        const metaEl = document.getElementById("news-sync-meta");
        if (metaEl) {
            metaEl.textContent = en
                ? `${published.length} published`
                : `${published.length} yayında`;
        }

        const searchInput = document.getElementById("news-search-input");
        if (searchInput) {
            searchInput.placeholder = en ? "Search briefings, headlines, or analysis..." : "Brifing, başlık veya analiz ara...";
        }

        // Tarih arşivi açılır listesi
        const dateSel = document.getElementById("news-date-select");
        if (dateSel) {
            const uniqueDates = Array.from(new Set(published.map(i => i.date))).sort((a, b) => b.localeCompare(a));
            if (pageState.dateFilter !== "all" && !uniqueDates.includes(pageState.dateFilter)) {
                pageState.dateFilter = "all";
            }
            dateSel.innerHTML = `<option value="all">${esc(en ? "All Dates (Archive)" : "Tüm Tarihler (Arşiv)")}</option>` +
                uniqueDates.map(d => `<option value="${esc(d)}" ${pageState.dateFilter === d ? "selected" : ""}>${esc(d)} · ${esc(formatDateHuman(d))}</option>`).join("");
        }

        // Kategori filtreleri
        const catWrap = document.getElementById("news-category-filters");
        if (catWrap) {
            const cats = ["Tümü", ...(doc.categories || DEFAULT_NEWS_CATEGORIES)];
            catWrap.innerHTML = cats.map(c =>
                `<button type="button" class="filter-pill ${pageState.category === c ? "active" : ""}" onclick="setNewsCategoryFilter('${esc(c).replace(/'/g, "\\'")}')">${esc(catDisplay(c))}</button>`
            ).join("");
        }

        // archiveIndex lazy-load paketleri
        const archBox = document.getElementById("news-archive-chunks");
        if (archBox) {
            const archives = doc.archiveIndex || [];
            if (!archives.length) {
                archBox.classList.add("hidden");
                archBox.innerHTML = "";
            } else {
                archBox.classList.remove("hidden");
                archBox.innerHTML = `<span class="metro-micro">${esc(en ? "Archive Packages:" : "Arşiv Paketleri:")}</span>` +
                    archives.map((a, idx) => {
                        const loaded = NewsProvider.loadedArchives.has(a.id || a.url);
                        const busy = pageState.loadingArchiveId === (a.id || a.url);
                        const cntStr = a.count !== null ? ` (${a.count})` : "";
                        return `<button type="button" class="metro-flat-btn xs ${loaded ? "active-flag" : ""}" ${loaded || busy ? "disabled" : ""} onclick="lazyLoadNewsArchive(${idx})">
                            ${esc(loaded ? "✓ " : (busy ? "⏳ " : "📦 "))}${esc(a.label)}${esc(cntStr)}
                        </button>`;
                    }).join("");
            }
        }
    }

    function renderNewsPageContent() {
        const area = document.getElementById("news-content-area");
        if (!area) return;
        const en = isPageEn();
        const doc = NewsProvider.cachedDoc || NewsProvider.createEmptyDoc();
        const allPublished = NewsProvider.getPublishedItems(doc);
        const filtered = getFilteredPublishedItems();

        if (!allPublished.length) {
            area.innerHTML = `
                <article class="metro-panel news-empty-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:6px;">${esc(en ? "NO PUBLISHED BRIEFING YET" : "HENÜZ YAYINLANMIŞ BRİFİNG YOK")}</div>
                    <h2 class="metro-display" style="font-size:1.65rem;margin-bottom:8px;">${esc(en ? "Daily Briefing Center is Ready" : "Günlük Haberler & Brifing Merkezi Hazır")}</h2>
                    <p style="font-size:0.9rem;color:var(--text-secondary);max-width:700px;margin-bottom:14px;">
                        ${esc(en
                            ? "Draft and template records are hidden from public view. Publish your first daily briefing from Admin Panel (Alt+A → Haberler) or connect the Oracle Cloud Ubuntu ingestion service."
                            : "Taslak (draft) ve arşiv (archived) durumundaki şablon kayıtlar ziyaretçilere gösterilmez. İlk günlük brifingi Admin Paneli (Alt+A → Haberler) üzerinden yayınlayabilir veya Oracle Cloud otomasyon servisini bağlayabilirsiniz.")}
                    </p>
                    <div class="row-center flex-wrap" style="gap:8px;">
                        <a href="index.html#admin-news" class="metro-btn-primary" style="display:inline-flex;align-items:center;">✎ ${esc(en ? "Open News Admin" : "Haber Yönetimini Aç")}</a>
                        <a href="index.html" class="metro-flat-btn">${esc(en ? "← Back to Home" : "← Ana Sayfaya Dön")}</a>
                    </div>
                </article>`;
            return;
        }

        if (!filtered.length) {
            area.innerHTML = `
                <article class="metro-panel news-empty-box">
                    <p style="font-size:0.92rem;color:var(--text-secondary);margin-bottom:10px;">
                        ${esc(en ? "No published briefings matched your active filter or search query." : "Seçili kategori, tarih veya arama kriterine uygun yayınlanmış brifing bulunamadı.")}
                    </p>
                    <button type="button" class="metro-flat-btn" onclick="resetNewsFilters()">${esc(en ? "Clear Filters" : "Filtreleri Temizle")}</button>
                </article>`;
            return;
        }

        if (!pageState.activeId || !filtered.some(it => it.id === pageState.activeId)) {
            pageState.activeId = filtered[0].id;
        }
        const active = filtered.find(it => it.id === pageState.activeId) || filtered[0];
        const isRead = pageState.readIds.has(active.id);

        const visibleHighlights = (active.highlights || []);
        const highlightsHtml = visibleHighlights.length
            ? visibleHighlights.map(h => {
                const isCatMatch = pageState.category !== "Tümü" && h.category === pageState.category;
                return `
                    <article class="news-highlight-card ${isCatMatch ? "cat-match" : ""}">
                        <div class="row-between flex-wrap" style="gap:6px;">
                            <span class="news-cat-chip">${esc(catDisplay(h.category))}</span>
                            ${h.url ? `<a href="${esc(h.url)}" target="_blank" rel="noopener noreferrer" class="metro-flat-btn xs">${esc(en ? "Source ↗" : "Kaynak ↗")}</a>` : ""}
                        </div>
                        <h4 class="news-highlight-title">${esc(h.title)}</h4>
                        ${h.summary ? `<p class="news-highlight-summary">${esc(h.summary)}</p>` : ""}
                    </article>`;
            }).join("")
            : `<p style="font-size:0.86rem;color:var(--text-muted);">${esc(en ? "No summary bullets listed." : "Özet maddesi eklenmemiş.")}</p>`;

        const sidebarHtml = filtered.map(it => {
            const readFlag = pageState.readIds.has(it.id);
            const isAct = it.id === active.id;
            return `
                <button type="button" class="news-archive-item ${isAct ? "active" : ""} ${readFlag ? "is-read" : ""}" onclick="selectNewsBriefing('${esc(it.id).replace(/'/g, "\\'")}', true)">
                    <div class="row-between" style="width:100%;">
                        <span class="mono-sm" style="color:var(--accent-light);">${esc(it.date)}${it.pinned ? " · 📌" : ""}</span>
                        ${readFlag ? `<span class="news-read-pill">${esc(en ? "Read" : "Okundu")}</span>` : `<span class="mono-sm" style="opacity:0.65;">${esc(it.readTime)}</span>`}
                    </div>
                    <div class="news-archive-title">${esc(it.title)}</div>
                    <div class="mono-sm truncate" style="opacity:0.7;width:100%;">${esc((it.highlights || []).length)} ${esc(en ? "items" : "başlık")}</div>
                </button>`;
        }).join("");

        area.innerHTML = `
            <div class="news-layout">
                <aside class="news-sidebar" aria-label="${esc(en ? "Date Archive" : "Tarih Arşivi")}">
                    <div class="row-between" style="margin-bottom:9px;">
                        <span class="metro-micro">${esc(en ? "DATE ARCHIVE" : "TARİH ARŞİVİ")}</span>
                        <span class="mono-sm" style="opacity:0.72;">${filtered.length}</span>
                    </div>
                    ${sidebarHtml}
                </aside>

                <article class="news-detail-shell">
                    <div class="row-between flex-wrap" style="gap:8px;">
                        <div class="row-center flex-wrap" style="gap:7px;">
                            <span class="source-badge live">${esc(formatDateHuman(active.date))}</span>
                            <span class="corner-badge">${esc(active.readTime)}</span>
                            ${active.pinned ? `<span class="corner-badge">📌 ${esc(en ? "Pinned" : "Sabit")}</span>` : ""}
                            ${isRead ? `<span class="news-read-pill">✓ ${esc(en ? "Read" : "Okundu")}</span>` : ""}
                        </div>
                        <div class="row-center flex-wrap" style="gap:6px;">
                            <button type="button" class="metro-flat-btn" onclick="copyActiveBriefingSummary()">📋 ${esc(en ? "Copy Summary" : "Özeti Kopyala")}</button>
                            <button type="button" class="${isRead ? "metro-flat-btn" : "metro-btn-primary"}" style="padding:6px 12px;font-size:0.76rem;" onclick="toggleNewsReadState('${esc(active.id).replace(/'/g, "\\'")}')">
                                ${esc(isRead ? (en ? "↺ Mark Unread" : "↺ Okunmadı Yap") : (en ? "✓ Mark as Read" : "✓ Okundu İşaretle"))}
                            </button>
                        </div>
                    </div>

                    <h1 class="metro-display news-detail-title">${esc(active.title)}</h1>

                    ${(active.tags || []).length ? `<div class="tag-wrap" style="margin-top:6px;">${active.tags.map(tg => `<span class="tech-tag">${esc(tg)}</span>`).join("")}</div>` : ""}

                    ${active.audioUrl ? `
                        <div class="news-audio-bar">
                            <div class="metro-micro" style="color:var(--accent-light);">🔊 ${esc(en ? "AUDIO BRIEFING" : "SESLİ BRİFİNG ÖZETİ")}</div>
                            <audio controls preload="none" src="${esc(active.audioUrl)}"></audio>
                        </div>` : ""}

                    <div id="news-tts-slot" class="hidden" style="margin-top:12px;"></div>

                    <section class="news-section-block" aria-label="${esc(en ? "Daily Summary" : "Günün Özeti")}">
                        <div class="row-between flex-wrap">
                            <h2 class="metro-section-head" style="font-size:1.38rem;margin-bottom:0;">${esc(en ? "daily summary" : "günün özeti")}</h2>
                            <span class="mono-sm" style="opacity:0.72;">${visibleHighlights.length} ${esc(en ? "headlines" : "madde")}</span>
                        </div>
                        <div class="news-highlights-list">${highlightsHtml}</div>
                    </section>

                    <section class="news-section-block" aria-label="${esc(en ? "Deep Dive Analysis" : "Derinlemesine Analiz")}">
                        <h2 class="metro-section-head" style="font-size:1.38rem;margin-bottom:6px;">${esc(en ? "deep-dive analysis" : "derinlemesine analiz")}</h2>
                        <div class="news-deepdive-prose">${renderDeepDiveHtml(active.deepDive)}</div>
                    </section>
                </article>
            </div>`;

        if (window.SEB_SHELL?.tts) {
            const ttsSections = [{
                label: en ? "Headline" : "Başlık",
                text: `${active.title}. ${formatDateHuman(active.date)}.`
            }];
            (active.highlights || []).forEach((h, i) => {
                ttsSections.push({
                    label: `${catDisplay(h.category)} #${i + 1}`,
                    text: `${catDisplay(h.category)}. ${h.title}. ${h.summary || ""}`
                });
            });
            const ddClean = String(active.deepDive || "").replace(/\r\n/g, "\n").trim();
            if (ddClean) {
                ddClean.split(/\n{2,}/).forEach((blk, idx) => {
                    const plain = blk.replace(/^#{2,4}\s+/gm, "").replace(/^[-*•]\s+/gm, "").trim();
                    if (plain) {
                        ttsSections.push({
                            label: (en ? "Analysis " : "Analiz ") + (idx + 1),
                            text: plain
                        });
                    }
                });
            }
            window.SEB_SHELL.tts.mount("news-tts-slot", ttsSections);
        }
    }

    function renderNewsAll() {
        syncNewsToolbar();
        renderNewsPageContent();
    }

    function selectNewsBriefing(id, updateUrl = false) {
        window.SEB_SHELL?.tts?.stop(false);
        pageState.activeId = id;
        if (updateUrl && history.replaceState) {
            const url = new URL(window.location.href);
            url.searchParams.set("id", id);
            history.replaceState(null, "", url.pathname + url.search);
        }
        renderNewsPageContent();
    }

    function setNewsCategoryFilter(cat) {
        pageState.category = cat || "Tümü";
        renderNewsAll();
    }

    function resetNewsFilters() {
        pageState.category = "Tümü";
        pageState.dateFilter = "all";
        pageState.search = "";
        const inp = document.getElementById("news-search-input");
        if (inp) inp.value = "";
        renderNewsAll();
    }

    function toggleNewsReadState(id) {
        if (!id) return;
        const en = isPageEn();
        if (pageState.readIds.has(id)) {
            pageState.readIds.delete(id);
            window.showToast?.(en ? "Marked as unread." : "Okunmadı olarak işaretlendi.");
        } else {
            pageState.readIds.add(id);
            window.showToast?.(en ? "Marked as read." : "Okundu olarak işaretlendi.");
        }
        saveReadIds();
        renderNewsPageContent();
    }

    function copyActiveBriefingSummary() {
        const filtered = getFilteredPublishedItems();
        const active = filtered.find(it => it.id === pageState.activeId) || filtered[0];
        if (!active) return;
        const en = isPageEn();
        const lines = [
            `${active.title} (${active.date})`,
            "—".repeat(36),
            ...(active.highlights || []).map(h => `• [${catDisplay(h.category)}] ${h.title}${h.summary ? ": " + h.summary : ""}`),
            "",
            `sabanefebenzil.dev/news.html?id=${encodeURIComponent(active.id)}`
        ];
        window.copyText?.(lines.join("\n"), en ? "Briefing summary copied to clipboard." : "Günün özeti panoya kopyalandı.");
    }

    async function lazyLoadNewsArchive(idx) {
        const doc = NewsProvider.cachedDoc;
        const entry = doc?.archiveIndex?.[idx];
        if (!entry) return;
        pageState.loadingArchiveId = entry.id || entry.url;
        syncNewsToolbar();
        try {
            await NewsProvider.loadArchiveChunk(entry);
            window.showToast?.(isPageEn() ? `Archive loaded: ${entry.label}` : `Arşiv yüklendi: ${entry.label}`);
        } catch (err) {
            window.showToast?.((isPageEn() ? "Archive load failed: " : "Arşiv yüklenemedi: ") + (err?.message || ""));
        } finally {
            pageState.loadingArchiveId = null;
            renderNewsAll();
        }
    }

    function handleNewsBack() {
        window.location.href = "index.html";
    }

    async function initNewsStandalonePage() {
        const root = document.getElementById("news-page-root");
        if (!root) return;

        loadReadIds();
        const params = new URLSearchParams(window.location.search);
        const qId = params.get("id");
        if (qId) pageState.activeId = qId;

        window.SEB_SHELL?.init({
            mode: "page",
            activePage: "news",
            subpageVeil: true,
            onLangChange: () => {
                document.title = isPageEn()
                    ? "Daily News & Briefing Center — sabanefebenzil.dev"
                    : "Günlük Haberler & Brifing Merkezi — sabanefebenzil.dev";
                const bc = document.getElementById("news-breadcrumb");
                if (bc) bc.textContent = isPageEn() ? "NEWS" : "HABERLER";
                renderNewsAll();
            },
            onEscape: handleNewsBack
        });

        document.getElementById("news-search-input")?.addEventListener("input", e => {
            pageState.search = e.target.value || "";
            renderNewsPageContent();
        });

        document.getElementById("news-date-select")?.addEventListener("change", e => {
            pageState.dateFilter = e.target.value || "all";
            renderNewsPageContent();
        });

        await NewsProvider.load();
        registerNewsSearchInShell();
        renderNewsAll();
    }

    // Global dışa aktarımlar (index.html, app.js ve news.html ortak kullanımı)
    window.DEFAULT_NEWS_CATEGORIES = DEFAULT_NEWS_CATEGORIES;
    window.NEWS_CAT_EN = NEWS_CAT_EN;
    window.normalizeNewsItem = normalizeNewsItem;
    window.normalizeNewsDoc = normalizeNewsDoc;
    window.mergeNewsItems = mergeNewsItems;
    window.mergeNewsItemsWithStats = mergeNewsItemsWithStats;
    window.parseRawBriefing = parseRawBriefing;
    window.NewsProvider = NewsProvider;
    window.registerNewsSearchInShell = registerNewsSearchInShell;

    // news.html etkileşim işleyicileri
    window.handleNewsBack = handleNewsBack;
    window.selectNewsBriefing = selectNewsBriefing;
    window.setNewsCategoryFilter = setNewsCategoryFilter;
    window.resetNewsFilters = resetNewsFilters;
    window.toggleNewsReadState = toggleNewsReadState;
    window.copyActiveBriefingSummary = copyActiveBriefingSummary;
    window.lazyLoadNewsArchive = lazyLoadNewsArchive;

    registerNewsSearchInShell();

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initNewsStandalonePage);
    } else {
        initNewsStandalonePage();
    }
})();
