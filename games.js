/* =====================================================================
   sabanefebenzil.dev — Xbox Games Hub Metro Arcade & Minecraft Tools
   Bağımsız games.html mantığı (games.js) — 51 oyun salt-okunur indeks
   ===================================================================== */

(function () {
    "use strict";

    const $ = id => document.getElementById(id);
    const $$ = (sel, root = document) => root.querySelectorAll(sel);

    const escapeHtml = str => (window.SEB_SHELL?.escapeHtml
        ? window.SEB_SHELL.escapeHtml(str)
        : String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;"));

    const toast = msg => (window.SEB_SHELL?.showToast ? window.SEB_SHELL.showToast(msg) : null);
    const copyStr = (txt, lbl) => (window.SEB_SHELL?.copyText ? window.SEB_SHELL.copyText(txt, lbl) : null);

    /* =================================================================
       LOCALSTORAGE ANAHTARLARI & GÜVENLİ JSON ERİŞİMİ
       ================================================================= */
    const LS_KEYS = {
        FAVS: "seb_games_favorites_v1",
        RECENT: "seb_games_recent_v1",
        STATS: "seb_games_stats_v1",
        TOUCH: "seb_games_touchpad_v1",
        DPAD: "seb_games_dpad_mode_v1",
        PORTALS: "seb_mc_portals_v1"
    };

    function readJson(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            return parsed !== null && parsed !== undefined ? parsed : fallback;
        } catch {
            return fallback;
        }
    }

    function writeJson(key, val) {
        try {
            localStorage.setItem(key, JSON.stringify(val));
        } catch {}
    }

    /* =================================================================
       51 OYUN SALT-OKUNUR İNDEKSİ (id, title, category, path)
       ================================================================= */
    const FALLBACK_GAMES = [
        { id: "g-01", num: "01", title: "Candy Crush Game", category: "Bulmaca", icon: "🍬", path: "games/01-Candy-Crush-Game/index.html" },
        { id: "g-02", num: "02", title: "Pac-Man Game", category: "Arcade", icon: "🟡", path: "games/02-Pac-Man-Game/index.html" },
        { id: "g-03", num: "03", title: "Chess Game", category: "Strateji & Masa", icon: "♟️", path: "games/03-Chess-Game/index.html" },
        { id: "g-04", num: "04", title: "Doodle Jump Game", category: "Arcade", icon: "🦘", path: "games/04-Doodle-Jump-Game/index.html" },
        { id: "g-05", num: "05", title: "Solitaire Game", category: "Kart & Şans", icon: "🃏", path: "games/05-Solitaire-Game/index.html" },
        { id: "g-06", num: "06", title: "Sudoku Game", category: "Bulmaca", icon: "🔢", path: "games/06-Sudoku-Game/index.html" },
        { id: "g-07", num: "07", title: "Crossy Road Game", category: "Arcade", icon: "🐔", path: "games/07-Crossy-Road-Game/index.html" },
        { id: "g-08", num: "08", title: "Rock Paper Scissors Game", category: "Kart & Şans", icon: "✊", path: "games/08-Rock-Paper-Scissors-Game/index.html" },
        { id: "g-09", num: "09", title: "Flappy Bird Game", category: "Arcade", icon: "🐦", path: "games/09-Flappy-Bird-Game/index.html" },
        { id: "g-10", num: "10", title: "2048 Game", category: "Bulmaca", icon: "🔲", path: "games/10-2048-Game/index.html" },
        { id: "g-11", num: "11", title: "Wordle Game", category: "Bulmaca", icon: "🔤", path: "games/11-Wordle-Game/index.html" },
        { id: "g-12", num: "12", title: "Hangman Game", category: "Bulmaca", icon: "🪢", path: "games/12-Hangman-Game/index.html" },
        { id: "g-13", num: "13", title: "Tower Blocks Game", category: "Hız & Refleks", icon: "🏗️", path: "games/13-Tower-Blocks-Game/index.html" },
        { id: "g-14", num: "14", title: "Archery Game", category: "Hız & Refleks", icon: "🏹", path: "games/14-Archery-Game/index.html" },
        { id: "g-15", num: "15", title: "Tic Tac Toe Game", category: "Strateji & Masa", icon: "❌", path: "games/15-Tic-Tac-Toe-Game/index.html" },
        { id: "g-16", num: "16", title: "Minesweeper Game", category: "Bulmaca", icon: "💣", path: "games/16-Minesweeper-Game/index.html" },
        { id: "g-17", num: "17", title: "Speed Typing Game", category: "Hız & Refleks", icon: "⌨️", path: "games/17-Speed-Typing-Game/index.html" },
        { id: "g-18", num: "18", title: "Breakout Game", category: "Arcade", icon: "🧱", path: "games/18-Breakout-Game/index.html" },
        { id: "g-19", num: "19", title: "Ping Pong Game", category: "Arcade", icon: "🏓", path: "games/19-Ping-Pong-Game/index.html" },
        { id: "g-20", num: "20", title: "Tetris Game", category: "Arcade", icon: "🟦", path: "games/20-Tetris-Game/index.html" },
        { id: "g-21", num: "21", title: "Tilting Maze Game", category: "Bulmaca", icon: "🌀", path: "games/21-Tilting-Maze-Game/index.html" },
        { id: "g-22", num: "22", title: "Memory Card Game", category: "Bulmaca", icon: "🧠", path: "games/22-Memory-Card-Game/index.html" },
        { id: "g-23", num: "23", title: "Type Number Guessing Game", category: "Bulmaca", icon: "🔎", path: "games/23-Type-Number-Guessing-Game/index.html" },
        { id: "g-24", num: "24", title: "Snake Game", category: "Arcade", icon: "🐍", path: "games/24-Snake-Game/index.html" },
        { id: "g-25", num: "25", title: "Connect Four Game", category: "Strateji & Masa", icon: "🔴", path: "games/25-Connect-Four-Game/index.html" },
        { id: "g-26", num: "26", title: "Insect Catch Game", category: "Hız & Refleks", icon: "🪲", path: "games/26-Insect-Catch-Game/index.html" },
        { id: "g-27", num: "27", title: "Typing Game", category: "Hız & Refleks", icon: "📝", path: "games/27-Typing-Game/index.html" },
        { id: "g-28", num: "28", title: "Dice Roll Simulator", category: "Kart & Şans", icon: "🎲", path: "games/28-Dice-Roll-Simulator/index.html" },
        { id: "g-29", num: "29", title: "Shape Clicker Game", category: "Hız & Refleks", icon: "🔷", path: "games/29-Shape-Clicker-Game/index.html" },
        { id: "g-30", num: "30", title: "Typing Game (v2)", category: "Hız & Refleks", icon: "⚡", path: "games/30-Typing-Game/index.html" },
        { id: "g-31", num: "31", title: "Speak Number Guessing Game", category: "Hız & Refleks", icon: "🎙️", path: "games/31-Speak-Number-Guessing-Game/index.html" },
        { id: "g-32", num: "32", title: "Fruit Slicer Game", category: "Hız & Refleks", icon: "🍉", path: "games/32-Fruit-Slicer-Game/index.html" },
        { id: "g-33", num: "33", title: "Quiz Game", category: "Bulmaca", icon: "❓", path: "games/33-Quiz-Game/index.html" },
        { id: "g-34", num: "34", title: "Emoji Catcher Game", category: "Hız & Refleks", icon: "😄", path: "games/34-Emoji-Catcher-Game/index.html" },
        { id: "g-35", num: "35", title: "Whack A Mole Game", category: "Hız & Refleks", icon: "🔨", path: "games/35-Whack-A-Mole-Game/index.html" },
        { id: "g-36", num: "36", title: "Simon Says Game", category: "Bulmaca", icon: "🟢", path: "games/36-Simon-Says-Game/index.html" },
        { id: "g-37", num: "37", title: "Sliding Puzzle Game", category: "Bulmaca", icon: "🧩", path: "games/37-Sliding-Puzzle-Game/index.html" },
        { id: "g-38", num: "38", title: "Mastermind Game", category: "Strateji & Masa", icon: "🎯", path: "games/38-Mastermind-Game/index.html" },
        { id: "g-39", num: "39", title: "Blackjack Game", category: "Kart & Şans", icon: "🂡", path: "games/39-Blackjack-Game/index.html" },
        { id: "g-40", num: "40", title: "Bubble Shooter Game", category: "Arcade", icon: "🫧", path: "games/40-Bubble-Shooter-Game/index.html" },
        { id: "g-41", num: "41", title: "Checkers Game", category: "Strateji & Masa", icon: "⚫", path: "games/41-Checkers-Game/index.html" },
        { id: "g-42", num: "42", title: "Space Invaders Game", category: "Arcade", icon: "👾", path: "games/42-Space-Invaders-Game/index.html" },
        { id: "g-43", num: "43", title: "Asteroids Game", category: "Arcade", icon: "☄️", path: "games/43-Asteroids-Game/index.html" },
        { id: "g-44", num: "44", title: "Reversi Game", category: "Strateji & Masa", icon: "⚪", path: "games/44-Reversi-Game/index.html" },
        { id: "g-45", num: "45", title: "Mahjong Solitaire Game", category: "Strateji & Masa", icon: "🀄", path: "games/45-Mahjong-Solitaire-Game/index.html" },
        { id: "g-46", num: "46", title: "Frogger Game", category: "Arcade", icon: "🐸", path: "games/46-Frogger-Game/index.html" },
        { id: "g-47", num: "47", title: "Poker Game", category: "Kart & Şans", icon: "♠️", path: "games/47-Poker-Game/index.html" },
        { id: "g-48", num: "48", title: "Battleship Game", category: "Strateji & Masa", icon: "🚢", path: "games/48-Battleship-Game/index.html" },
        { id: "g-49", num: "49", title: "Nonogram Game", category: "Bulmaca", icon: "🏁", path: "games/49-Nonogram-Game/index.html" },
        { id: "g-50", num: "50", title: "Lights Out Game", category: "Bulmaca", icon: "💡", path: "games/50-Lights-Out-Game/index.html" },
        { id: "g-51", num: "51", title: "Saltline", category: "Arcade", icon: "🌊", path: "games/51-Saltline/index.html" }
    ];

    function buildGamesCatalog() {
        const raw = (typeof DEFAULT_SITE_CONFIG !== "undefined" && Array.isArray(DEFAULT_SITE_CONFIG.games) && DEFAULT_SITE_CONFIG.games.length)
            ? DEFAULT_SITE_CONFIG.games
            : FALLBACK_GAMES;
        return raw.map((g, idx) => ({
            id: g.id || `g-${String(idx + 1).padStart(2, "0")}`,
            num: g.num || String(idx + 1).padStart(2, "0"),
            title: g.title || `Oyun ${idx + 1}`,
            category: g.category || g.cat || "Arcade",
            icon: g.icon || "🎮",
            path: g.path || ""
        }));
    }

    const GAMES = buildGamesCatalog();
    const GAMES_BY_ID = new Map(GAMES.map(g => [g.id, g]));

    const CAT_EN = {
        "Tümü": "All",
        "Favoriler": "Favorites",
        "Son Oynananlar": "Recently Played",
        "Arcade": "Arcade",
        "Bulmaca": "Puzzle",
        "Strateji & Masa": "Strategy & Board",
        "Hız & Refleks": "Speed & Reflex",
        "Kart & Şans": "Card & Chance"
    };

    const isEn = () => window.SEB_SHELL?.state?.lang === "en";
    const catLabel = c => (isEn() ? (CAT_EN[c] || c) : c);

    /* =================================================================
       UYGULAMA DURUMU
       ================================================================= */
    const state = {
        activeTab: "arcade",
        search: "",
        category: "Tümü",
        sort: "num",
        favorites: new Set(readJson(LS_KEYS.FAVS, [])),
        recent: readJson(LS_KEYS.RECENT, []),          // [gameId, ...] en yenisi başta
        stats: readJson(LS_KEYS.STATS, {}),            // { [gameId]: { seconds, bestScore, lastPlayed } }
        activeGame: null,
        sessionSeconds: 0,
        unsavedSeconds: 0,
        timerId: null,
        touchEnabled: readJson(LS_KEYS.TOUCH, null),
        dpadMode: readJson(LS_KEYS.DPAD, "arrows") === "wasd" ? "wasd" : "arrows",
        portals: readJson(LS_KEYS.PORTALS, []),
        anvilItem: "sword",
        anvilPwp: 0,
        anvilEnchs: {}                                 // { [enchId]: level }
    };

    if (state.touchEnabled === null) {
        state.touchEnabled = Boolean(window.matchMedia?.("(pointer: coarse)").matches);
    }

    function saveFavorites() { writeJson(LS_KEYS.FAVS, Array.from(state.favorites)); }
    function saveRecent() { writeJson(LS_KEYS.RECENT, state.recent.slice(0, 18)); }
    function saveStats() { writeJson(LS_KEYS.STATS, state.stats); }

    function getGameStat(id) {
        if (!state.stats[id] || typeof state.stats[id] !== "object") {
            state.stats[id] = { seconds: 0, bestScore: "", lastPlayed: 0 };
        }
        return state.stats[id];
    }

    function formatDuration(totalSec) {
        const s = Math.max(0, Math.floor(totalSec || 0));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const r = s % 60;
        if (h > 0) return isEn() ? `${h}h ${m}m` : `${h}sa ${m}dk`;
        if (m > 0) return isEn() ? `${m}m ${r}s` : `${m}dk ${r}sn`;
        return isEn() ? `${r}s` : `${r}sn`;
    }

    function formatClock(totalSec) {
        const s = Math.max(0, Math.floor(totalSec || 0));
        const m = Math.floor(s / 60);
        const r = s % 60;
        return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
    }

    /* =================================================================
       SEKME GEÇİŞİ (METRO ARCADE <-> MİNECRAFT YARDIMCILARI)
       ================================================================= */
    function switchHubTab(tab, updateUrl = true) {
        const target = tab === "minecraft" ? "minecraft" : "arcade";
        state.activeTab = target;

        $$("[data-hub-tab]").forEach(btn => {
            const active = btn.dataset.hubTab === target;
            btn.classList.toggle("active", active);
            btn.setAttribute("aria-selected", String(active));
        });

        $("hub-panel-arcade")?.classList.toggle("hidden", target !== "arcade");
        $("hub-panel-minecraft")?.classList.toggle("hidden", target !== "minecraft");

        if (updateUrl && window.history?.replaceState) {
            const url = new URL(window.location.href);
            if (target === "minecraft") url.searchParams.set("tab", "minecraft");
            else url.searchParams.delete("tab");
            window.history.replaceState(null, "", url.pathname + url.search);
        }
    }

    /* =================================================================
       XBOX GAMES HUB — İSTATİSTİKLER, SON OYNANANLAR, FİLTRELER & IZGARA
       ================================================================= */
    function renderHubStats() {
        let totalSec = 0;
        let playedCount = 0;
        for (const id of Object.keys(state.stats)) {
            const st = state.stats[id];
            if (!st) continue;
            if ((st.seconds || 0) > 0 || st.lastPlayed) playedCount++;
            totalSec += st.seconds || 0;
        }
        if ($("stat-total-games")) $("stat-total-games").textContent = String(GAMES.length);
        if ($("stat-fav-count")) $("stat-fav-count").textContent = String(state.favorites.size);
        if ($("stat-recent-count")) $("stat-recent-count").textContent = String(Math.max(playedCount, state.recent.length));
        if ($("stat-playtime-total")) {
            const mins = Math.floor(totalSec / 60);
            $("stat-playtime-total").textContent = totalSec < 60
                ? (isEn() ? `${totalSec}s` : `${totalSec}sn`)
                : (mins >= 60 ? `${Math.floor(mins / 60)}${isEn() ? "h" : "sa"}` : `${mins}${isEn() ? "m" : "dk"}`);
        }

        const recentStrip = $("arcade-recent-strip");
        const clearBtn = $("btn-clear-recent");
        if (!recentStrip) return;

        const validRecent = state.recent.map(id => GAMES_BY_ID.get(id)).filter(Boolean).slice(0, 8);
        if (clearBtn) clearBtn.classList.toggle("hidden", validRecent.length === 0);

        if (!validRecent.length) {
            recentStrip.innerHTML = `<span class="mono-sm" style="opacity:0.68;">${escapeHtml(isEn() ? "No games played yet — launch one or hit Random!" : "Henüz oyun açılmadı — aşağıdan seç veya Rastgele Oyun Aç'a tıkla.")}</span>`;
            return;
        }

        recentStrip.innerHTML = validRecent.map(g => {
            const st = state.stats[g.id] || {};
            const meta = st.bestScore
                ? `🏆 ${st.bestScore}`
                : (st.seconds ? `⏱ ${formatDuration(st.seconds)}` : `#${g.num}`);
            return `
                <button type="button" class="recent-chip-btn" data-launch-game="${escapeHtml(g.id)}">
                    <span style="font-size:1.15rem;" aria-hidden="true">${escapeHtml(g.icon)}</span>
                    <span class="min-w-0">
                        <div class="recent-chip-title truncate">${escapeHtml(g.title)}</div>
                        <div class="recent-chip-meta truncate">${escapeHtml(meta)}</div>
                    </span>
                </button>`;
        }).join("");
    }

    function renderCategoryFilters() {
        const wrap = $("games-category-filters");
        if (!wrap) return;
        const cats = ["Tümü", "Favoriler", "Son Oynananlar", "Arcade", "Bulmaca", "Strateji & Masa", "Hız & Refleks", "Kart & Şans"];

        wrap.innerHTML = cats.map(c => {
            let count = 0;
            if (c === "Tümü") count = GAMES.length;
            else if (c === "Favoriler") count = state.favorites.size;
            else if (c === "Son Oynananlar") count = state.recent.filter(id => GAMES_BY_ID.has(id)).length;
            else count = GAMES.filter(g => g.category === c).length;

            const icon = c === "Favoriler" ? "★ " : (c === "Son Oynananlar" ? "🕒 " : "");
            const active = state.category === c ? " active" : "";
            return `<button type="button" class="filter-pill${active}" data-filter-cat="${escapeHtml(c)}">${icon}${escapeHtml(catLabel(c))} (${count})</button>`;
        }).join("");
    }

    function getFilteredGames() {
        const q = state.search.trim().toLocaleLowerCase("tr-TR");
        let list = GAMES.filter(g => {
            if (state.category === "Favoriler" && !state.favorites.has(g.id)) return false;
            if (state.category === "Son Oynananlar" && !state.recent.includes(g.id)) return false;
            if (!["Tümü", "Favoriler", "Son Oynananlar"].includes(state.category) && g.category !== state.category) return false;
            if (!q) return true;
            const hay = `${g.num} ${g.id} ${g.title} ${g.category} ${catLabel(g.category)}`.toLocaleLowerCase("tr-TR");
            return hay.includes(q);
        });

        if (state.sort === "az") {
            list = list.slice().sort((a, b) => a.title.localeCompare(b.title, "tr"));
        } else if (state.sort === "playtime") {
            list = list.slice().sort((a, b) => (state.stats[b.id]?.seconds || 0) - (state.stats[a.id]?.seconds || 0) || a.num.localeCompare(b.num));
        } else if (state.sort === "recent" || state.category === "Son Oynananlar") {
            const idxMap = new Map(state.recent.map((id, i) => [id, i]));
            list = list.slice().sort((a, b) => {
                const ia = idxMap.has(a.id) ? idxMap.get(a.id) : 9999;
                const ib = idxMap.has(b.id) ? idxMap.get(b.id) : 9999;
                return ia - ib || a.num.localeCompare(b.num);
            });
        }
        return list;
    }

    function renderGamesGrid() {
        const grid = $("games-grid");
        if (!grid) return;
        const list = getFilteredGames();

        if ($("games-result-count")) {
            $("games-result-count").textContent = `${list.length} / ${GAMES.length}`;
        }

        if (!list.length) {
            grid.innerHTML = `
                <div class="metro-panel hub-empty-box">
                    <div style="font-size:1.8rem;margin-bottom:6px;">🎮</div>
                    <div style="font-weight:600;margin-bottom:4px;">${escapeHtml(isEn() ? "No matching games found." : "Eşleşen oyun bulunamadı.")}</div>
                    <p class="mono-sm" style="opacity:0.75;margin-bottom:12px;">${escapeHtml(isEn() ? "Try another search term or reset filters." : "Aramayı temizleyebilir veya başka bir kategori seçebilirsin.")}</p>
                    <button type="button" class="metro-btn-primary" id="btn-reset-game-filters">${escapeHtml(isEn() ? "Show All 51 Games" : "Tüm 51 Oyunu Göster")}</button>
                </div>`;
            return;
        }

        grid.innerHTML = list.map(g => {
            const fav = state.favorites.has(g.id);
            const st = state.stats[g.id] || {};
            const timeBadge = st.seconds > 0
                ? `<span class="corner-badge">⏱ ${escapeHtml(formatDuration(st.seconds))}</span>`
                : "";
            const scoreBadge = st.bestScore
                ? `<div class="hub-score-pill" title="${escapeHtml(st.bestScore)}">🏆 ${escapeHtml(st.bestScore)}</div>`
                : "";
            return `
                <article class="hub-game-card${fav ? " is-fav" : ""}" data-launch-game="${escapeHtml(g.id)}" role="button" tabindex="0" aria-label="${escapeHtml(g.title)}">
                    <div class="hub-game-top">
                        <div class="row-center min-w-0" style="gap:10px;flex:1;">
                            <span class="game-card-icon" aria-hidden="true">${escapeHtml(g.icon)}</span>
                            <div class="min-w-0">
                                <div class="mono-sm" style="color:var(--accent-light);">#${escapeHtml(g.num)}</div>
                                <h3 class="hub-game-title truncate">${escapeHtml(g.title)}</h3>
                            </div>
                        </div>
                        <button type="button" class="hub-fav-btn${fav ? " active" : ""}" data-fav-toggle="${escapeHtml(g.id)}" title="${escapeHtml(fav ? (isEn() ? "Remove favorite" : "Favoriden çıkar") : (isEn() ? "Add to favorites" : "Favorilere ekle"))}" aria-label="Favori">${fav ? "★" : "☆"}</button>
                    </div>
                    ${scoreBadge}
                    <div class="hub-game-meta-row">
                        <div class="hub-game-badges">
                            <span class="source-badge">${escapeHtml(catLabel(g.category))}</span>
                            ${timeBadge}
                        </div>
                        <span class="mono-sm" style="color:var(--accent-light);font-weight:600;">${escapeHtml(isEn() ? "Play ▶" : "Oyna ▶")}</span>
                    </div>
                </article>`;
        }).join("");
    }

    function toggleFavorite(gameId) {
        if (!GAMES_BY_ID.has(gameId)) return;
        if (state.favorites.has(gameId)) {
            state.favorites.delete(gameId);
            toast(isEn() ? "Removed from favorites." : "Favorilerden çıkarıldı.");
        } else {
            state.favorites.add(gameId);
            toast(isEn() ? "Added to favorites ★" : "Favorilere eklendi ★");
        }
        saveFavorites();
        renderHubStats();
        renderCategoryFilters();
        renderGamesGrid();
        syncPlayerFavButton();
    }

    let randomPreviewGame = null;
    function rollRandomPreview() {
        randomPreviewGame = GAMES[Math.floor(Math.random() * GAMES.length)];
        const el = $("random-preview-name");
        if (el && randomPreviewGame) {
            el.textContent = `${randomPreviewGame.icon} #${randomPreviewGame.num} ${randomPreviewGame.title}`;
        }
    }

    function launchRandomGame() {
        const pool = getFilteredGames();
        const source = pool.length > 1 ? pool : GAMES;
        const pick = source[Math.floor(Math.random() * source.length)];
        if (pick) openGamePlayer(pick.id);
    }

    /* =================================================================
       TAM EKRAN IFRAME OYNATICI, SÜRE SAYACI & SKOR NOTU
       ================================================================= */
    function flushPlaytime() {
        if (!state.activeGame || state.unsavedSeconds <= 0) return;
        const st = getGameStat(state.activeGame.id);
        st.seconds = (st.seconds || 0) + state.unsavedSeconds;
        st.lastPlayed = Date.now();
        state.unsavedSeconds = 0;
        saveStats();
    }

    function updatePlayerTimerLine() {
        const el = $("player-timer-line");
        if (!el || !state.activeGame) return;
        const st = getGameStat(state.activeGame.id);
        const total = (st.seconds || 0) + state.unsavedSeconds;
        el.textContent = isEn()
            ? `⏱ Session: ${formatClock(state.sessionSeconds)} · Total: ${formatDuration(total)}`
            : `⏱ Oturum: ${formatClock(state.sessionSeconds)} · Toplam: ${formatDuration(total)}`;
    }

    function syncPlayerFavButton() {
        const btn = $("btn-player-fav");
        if (!btn || !state.activeGame) return;
        const fav = state.favorites.has(state.activeGame.id);
        btn.classList.toggle("active-flag", fav);
        btn.textContent = fav
            ? (isEn() ? "★ Favorited" : "★ Favori")
            : (isEn() ? "☆ Favorite" : "☆ Favori");
    }

    function syncTouchOverlayUi() {
        const overlay = $("touch-pad-overlay");
        const toggleBtn = $("btn-touch-toggle");
        if (overlay) overlay.classList.toggle("hidden", !state.touchEnabled);
        if (toggleBtn) {
            toggleBtn.classList.toggle("active-flag", Boolean(state.touchEnabled));
            toggleBtn.setAttribute("aria-pressed", String(Boolean(state.touchEnabled)));
        }

        const isWasd = state.dpadMode === "wasd";
        $("btn-dpad-arrows")?.classList.toggle("active", !isWasd);
        $("btn-dpad-wasd")?.classList.toggle("active", isWasd);

        if ($("vk-lbl-up")) $("vk-lbl-up").textContent = isWasd ? "W" : "▲";
        if ($("vk-lbl-left")) $("vk-lbl-left").textContent = isWasd ? "A" : "◀";
        if ($("vk-lbl-down")) $("vk-lbl-down").textContent = isWasd ? "S" : "▼";
        if ($("vk-lbl-right")) $("vk-lbl-right").textContent = isWasd ? "D" : "▶";
    }

    function attachIframeEscListener() {
        const iframe = $("game-iframe");
        if (!iframe) return;
        try {
            const win = iframe.contentWindow;
            if (!win || win.__sebEscBound) return;
            win.__sebEscBound = true;
            win.addEventListener("keydown", e => {
                if (e.key === "Escape") {
                    e.preventDefault();
                    closeGamePlayer();
                }
            });
        } catch {
            // Farklı origin koruması
        }
    }

    function openGamePlayer(gameId) {
        const game = GAMES_BY_ID.get(gameId);
        if (!game) return;

        if (state.activeGame) flushPlaytime();
        releaseAllVirtualKeys();

        state.activeGame = game;
        state.sessionSeconds = 0;
        state.unsavedSeconds = 0;

        // Son oynananlar listesini güncelle
        state.recent = [game.id, ...state.recent.filter(id => id !== game.id)].slice(0, 18);
        saveRecent();

        const st = getGameStat(game.id);
        st.lastPlayed = Date.now();
        saveStats();

        if ($("player-game-icon")) $("player-game-icon").textContent = game.icon;
        if ($("player-game-num")) $("player-game-num").textContent = `#${game.num}`;
        if ($("player-game-title")) $("player-game-title").textContent = game.title;
        if ($("player-game-cat")) $("player-game-cat").textContent = catLabel(game.category);
        if ($("player-score-input")) $("player-score-input").value = st.bestScore || "";
        if ($("btn-player-newtab")) $("btn-player-newtab").setAttribute("href", game.path);

        syncPlayerFavButton();
        syncTouchOverlayUi();
        updatePlayerTimerLine();

        const overlay = $("game-player-overlay");
        const iframe = $("game-iframe");
        if (overlay) {
            overlay.classList.remove("hidden");
            overlay.setAttribute("aria-hidden", "false");
        }
        document.body.style.overflow = "hidden";

        if (iframe) {
            iframe.src = game.path;
        }

        if (state.timerId) clearInterval(state.timerId);
        state.timerId = setInterval(() => {
            if (!state.activeGame || document.hidden) return;
            state.sessionSeconds += 1;
            state.unsavedSeconds += 1;
            updatePlayerTimerLine();
            if (state.unsavedSeconds >= 5) flushPlaytime();
        }, 1000);

        if (window.history?.replaceState) {
            const url = new URL(window.location.href);
            url.searchParams.set("play", game.id);
            window.history.replaceState(null, "", url.pathname + url.search);
        }

        renderHubStats();
        renderCategoryFilters();
        renderGamesGrid();
    }

    function closeGamePlayer() {
        if (!state.activeGame) return;
        flushPlaytime();
        releaseAllVirtualKeys();

        if (state.timerId) {
            clearInterval(state.timerId);
            state.timerId = null;
        }

        if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
        }

        const iframe = $("game-iframe");
        if (iframe) iframe.src = "about:blank";

        const overlay = $("game-player-overlay");
        if (overlay) {
            overlay.classList.add("hidden");
            overlay.setAttribute("aria-hidden", "true");
        }
        document.body.style.overflow = "";
        state.activeGame = null;

        if (window.history?.replaceState) {
            const url = new URL(window.location.href);
            url.searchParams.delete("play");
            window.history.replaceState(null, "", url.pathname + url.search);
        }

        renderHubStats();
        renderCategoryFilters();
        renderGamesGrid();
        rollRandomPreview();
    }

    function saveBestScoreNote() {
        if (!state.activeGame) return;
        const input = $("player-score-input");
        if (!input) return;
        const val = input.value.trim().slice(0, 48);
        const st = getGameStat(state.activeGame.id);
        st.bestScore = val;
        saveStats();
        renderHubStats();
        renderGamesGrid();
        toast(val
            ? (isEn() ? `Best score saved: ${val}` : `En iyi skor kaydedildi: ${val}`)
            : (isEn() ? "Score note cleared." : "Skor notu temizlendi."));
    }

    /* =================================================================
       DOKUNMATİK SANAL TUŞ KATMANI -> SENTETİK KEYDOWN / KEYUP
       ================================================================= */
    const VKEY_SPECS = {
        arrows: {
            up:    { key: "ArrowUp",    code: "ArrowUp",    keyCode: 38 },
            down:  { key: "ArrowDown",  code: "ArrowDown",  keyCode: 40 },
            left:  { key: "ArrowLeft",  code: "ArrowLeft",  keyCode: 37 },
            right: { key: "ArrowRight", code: "ArrowRight", keyCode: 39 }
        },
        wasd: {
            up:    { key: "w", code: "KeyW", keyCode: 87 },
            down:  { key: "s", code: "KeyS", keyCode: 83 },
            left:  { key: "a", code: "KeyA", keyCode: 65 },
            right: { key: "d", code: "KeyD", keyCode: 68 }
        },
        common: {
            space: { key: " ",     code: "Space",     keyCode: 32 },
            enter: { key: "Enter", code: "Enter",     keyCode: 13 },
            shift: { key: "Shift", code: "ShiftLeft", keyCode: 16 },
            z:     { key: "z",     code: "KeyZ",      keyCode: 90 },
            x:     { key: "x",     code: "KeyX",      keyCode: 88 }
        }
    };

    const activeVirtualPointers = new Map(); // pointerId -> { btn, spec }

    function resolveVkeySpec(vkey) {
        if (VKEY_SPECS.common[vkey]) return VKEY_SPECS.common[vkey];
        const dirSet = state.dpadMode === "wasd" ? VKEY_SPECS.wasd : VKEY_SPECS.arrows;
        return dirSet[vkey] || null;
    }

    function dispatchSyntheticKey(type, spec) {
        const iframe = $("game-iframe");
        if (!iframe || !spec) return;
        try {
            const win = iframe.contentWindow;
            const doc = iframe.contentDocument || win?.document;
            if (!win || !doc) return;

            const KeyEventCtor = win.KeyboardEvent || KeyboardEvent;
            const ev = new KeyEventCtor(type, {
                key: spec.key,
                code: spec.code,
                keyCode: spec.keyCode,
                which: spec.keyCode,
                bubbles: true,
                cancelable: true,
                composed: true
            });
            try {
                Object.defineProperty(ev, "keyCode", { get: () => spec.keyCode });
                Object.defineProperty(ev, "which", { get: () => spec.keyCode });
            } catch {}

            const target = (doc.activeElement && doc.activeElement !== doc.body)
                ? doc.activeElement
                : (doc.body || doc);
            target.dispatchEvent(ev);
        } catch {
            // Same-origin dışı güvenlik
        }
    }

    function releaseVirtualPointer(pointerId) {
        const entry = activeVirtualPointers.get(pointerId);
        if (!entry) return;
        activeVirtualPointers.delete(pointerId);
        entry.btn?.classList.remove("is-pressed");
        dispatchSyntheticKey("keyup", entry.spec);
    }

    function releaseAllVirtualKeys() {
        for (const pid of Array.from(activeVirtualPointers.keys())) {
            releaseVirtualPointer(pid);
        }
    }

    function bindTouchPadEvents() {
        const pad = $("touch-pad-overlay");
        if (!pad) return;

        pad.addEventListener("pointerdown", e => {
            const btn = e.target.closest("[data-vkey]");
            if (!btn) return;
            e.preventDefault();
            const spec = resolveVkeySpec(btn.dataset.vkey);
            if (!spec) return;
            try { btn.setPointerCapture(e.pointerId); } catch {}
            btn.classList.add("is-pressed");
            activeVirtualPointers.set(e.pointerId, { btn, spec });
            try { $("game-iframe")?.contentWindow?.focus(); } catch {}
            dispatchSyntheticKey("keydown", spec);
        });

        const endHandler = e => {
            if (activeVirtualPointers.has(e.pointerId)) {
                e.preventDefault();
                releaseVirtualPointer(e.pointerId);
            }
        };
        pad.addEventListener("pointerup", endHandler);
        pad.addEventListener("pointercancel", endHandler);
        pad.addEventListener("lostpointercapture", endHandler);
        window.addEventListener("blur", releaseAllVirtualKeys);
    }

    /* =================================================================
       MİNECRAFT YARDIMCILARI — 1) OVERWORLD <-> NETHER KOORDİNAT ÇEVİRİCİ
       ================================================================= */
    function updateMcCoords(source) {
        const owX = $("mc-ow-x"), owY = $("mc-ow-y"), owZ = $("mc-ow-z");
        const ntX = $("mc-nt-x"), ntY = $("mc-nt-y"), ntZ = $("mc-nt-z");
        if (!owX || !ntX) return;

        let ox, oy, oz, nx, ny, nz;
        if (source === "nether") {
            nx = Math.trunc(Number(ntX.value) || 0);
            ny = Math.trunc(Number(ntY.value) || 0);
            nz = Math.trunc(Number(ntZ.value) || 0);
            ox = nx * 8;
            oy = ny;
            oz = nz * 8;
            owX.value = ox;
            owY.value = oy;
            owZ.value = oz;
        } else {
            ox = Math.trunc(Number(owX.value) || 0);
            oy = Math.trunc(Number(owY.value) || 0);
            oz = Math.trunc(Number(owZ.value) || 0);
            nx = Math.floor(ox / 8);
            ny = oy;
            nz = Math.floor(oz / 8);
            ntX.value = nx;
            ntY.value = ny;
            ntZ.value = nz;
        }

        if ($("mc-ow-chunk")) $("mc-ow-chunk").textContent = `Chunk: ${Math.floor(ox / 16)}, ${Math.floor(oz / 16)}`;
        if ($("mc-nt-chunk")) $("mc-nt-chunk").textContent = `Chunk: ${Math.floor(nx / 16)}, ${Math.floor(nz / 16)}`;

        const tip = $("mc-portal-tip");
        if (tip) {
            tip.innerHTML = isEn()
                ? `Portal link: Overworld <strong>(${escapeHtml(ox)}, ${escapeHtml(oy)}, ${escapeHtml(oz)})</strong> ↔ Nether <strong>(${escapeHtml(nx)}, ${escapeHtml(ny)}, ${escapeHtml(nz)})</strong>. Y stays 1:1, X/Z divide by 8.`
                : `Portal hizalama: Overworld <strong>(${escapeHtml(ox)}, ${escapeHtml(oy)}, ${escapeHtml(oz)})</strong> ↔ Nether <strong>(${escapeHtml(nx)}, ${escapeHtml(ny)}, ${escapeHtml(nz)})</strong>. Y ekseni değişmez, X ve Z ÷8 / ×8 çevrilir.`;
        }
    }

    function renderSavedPortals() {
        const listEl = $("mc-portal-list");
        if (!listEl) return;
        if (!state.portals.length) {
            listEl.innerHTML = `<div class="mono-sm" style="opacity:0.65;">${escapeHtml(isEn() ? "No saved portals yet." : "Henüz kayıtlı portal yok.")}</div>`;
            return;
        }
        listEl.innerHTML = state.portals.map((p, idx) => `
            <div class="mc-portal-row">
                <div class="min-w-0" style="flex:1;cursor:pointer;" data-load-portal="${idx}">
                    <div style="font-size:0.8rem;font-weight:600;">${escapeHtml(p.name)}</div>
                    <div class="mc-portal-meta truncate">OW (${escapeHtml(p.ox)}, ${escapeHtml(p.oy)}, ${escapeHtml(p.oz)}) ↔ N (${escapeHtml(p.nx)}, ${escapeHtml(p.ny)}, ${escapeHtml(p.nz)})</div>
                </div>
                <button type="button" class="metro-flat-btn xs" data-del-portal="${idx}" title="Sil">✕</button>
            </div>`).join("");
    }

    /* =================================================================
       MİNECRAFT YARDIMCILARI — 2) ÖRS (ANVİL) BÜYÜ SIRASI & PWP HESAPLAYICI
       ================================================================= */
    const MC_ITEMS = [
        { id: "sword",      label: "Kılıç (Sword)",       enchs: ["sharpness", "smite", "bane", "looting", "unbreaking", "mending", "fire_aspect", "knockback", "sweeping"] },
        { id: "pickaxe",    label: "Kazma (Pickaxe)",     enchs: ["efficiency", "fortune", "silk_touch", "unbreaking", "mending"] },
        { id: "axe",        label: "Balta (Axe)",         enchs: ["efficiency", "sharpness", "smite", "bane", "fortune", "silk_touch", "unbreaking", "mending"] },
        { id: "shovel",     label: "Kürek (Shovel)",      enchs: ["efficiency", "fortune", "silk_touch", "unbreaking", "mending"] },
        { id: "hoe",        label: "Çapa (Hoe)",          enchs: ["efficiency", "fortune", "silk_touch", "unbreaking", "mending"] },
        { id: "helmet",     label: "Kask (Helmet)",       enchs: ["protection", "fire_prot", "blast_prot", "proj_prot", "respiration", "aqua_affinity", "thorns", "unbreaking", "mending"] },
        { id: "chestplate", label: "Göğüslük (Chestplate)", enchs: ["protection", "fire_prot", "blast_prot", "proj_prot", "thorns", "unbreaking", "mending"] },
        { id: "leggings",   label: "Pantolon (Leggings)", enchs: ["protection", "fire_prot", "blast_prot", "proj_prot", "swift_sneak", "thorns", "unbreaking", "mending"] },
        { id: "boots",      label: "Bot (Boots)",         enchs: ["protection", "fire_prot", "blast_prot", "proj_prot", "feather_falling", "depth_strider", "frost_walker", "soul_speed", "thorns", "unbreaking", "mending"] },
        { id: "bow",        label: "Yay (Bow)",           enchs: ["power", "punch", "flame", "infinity", "mending", "unbreaking"] },
        { id: "crossbow",   label: "Arbalet (Crossbow)",  enchs: ["quick_charge", "multishot", "piercing", "unbreaking", "mending"] },
        { id: "trident",    label: "Üç Dişli Mızrak",     enchs: ["impaling", "loyalty", "channeling", "riptide", "unbreaking", "mending"] },
        { id: "mace",       label: "Gürz (Mace)",         enchs: ["density", "breach", "smite", "bane", "wind_burst", "fire_aspect", "unbreaking", "mending"] },
        { id: "elytra",     label: "Elitra (Elytra)",     enchs: ["unbreaking", "mending"] },
        { id: "fishing",    label: "Olta (Fishing Rod)",  enchs: ["luck_sea", "lure", "unbreaking", "mending"] },
        { id: "shield",     label: "Kalkan (Shield)",     enchs: ["unbreaking", "mending"] }
    ];

    // Java Edition kitap çarpanları (bookMult) ve çakışma grupları
    const MC_ENCHS = {
        sharpness:       { name: "Keskinlik",       en: "Sharpness",        max: 5, mult: 1, conflict: "dmg" },
        smite:           { name: "Darbe",           en: "Smite",            max: 5, mult: 1, conflict: "dmg" },
        bane:            { name: "Eklembacaklılar", en: "Bane of Arth.",    max: 5, mult: 1, conflict: "dmg" },
        density:         { name: "Yoğunluk",        en: "Density",          max: 5, mult: 1, conflict: "dmg" },
        breach:          { name: "Delme",           en: "Breach",           max: 4, mult: 2, conflict: "dmg" },
        wind_burst:      { name: "Rüzgâr Patlaması", en: "Wind Burst",      max: 3, mult: 2 },
        looting:         { name: "Ganimet",         en: "Looting",          max: 3, mult: 2 },
        fire_aspect:     { name: "Alevden Çehre",   en: "Fire Aspect",      max: 2, mult: 2 },
        knockback:       { name: "Savurma",         en: "Knockback",        max: 2, mult: 1 },
        sweeping:        { name: "Süpürücü Kenar",  en: "Sweeping Edge",    max: 3, mult: 2 },
        efficiency:      { name: "Verimlilik",      en: "Efficiency",       max: 5, mult: 1 },
        fortune:         { name: "Servet",          en: "Fortune",          max: 3, mult: 2, conflict: "mine" },
        silk_touch:      { name: "İpeksi Dokunuş",  en: "Silk Touch",       max: 1, mult: 4, conflict: "mine" },
        unbreaking:      { name: "Kırılmazlık",     en: "Unbreaking",       max: 3, mult: 1 },
        mending:         { name: "Tamir",           en: "Mending",          max: 1, mult: 2, conflict: "bow_inf" },
        protection:      { name: "Koruma",          en: "Protection",       max: 4, mult: 1, conflict: "prot" },
        fire_prot:       { name: "Ateş Koruması",   en: "Fire Protection",  max: 4, mult: 1, conflict: "prot" },
        blast_prot:      { name: "Patlama Kor.",    en: "Blast Protection", max: 4, mult: 2, conflict: "prot" },
        proj_prot:       { name: "Atış Koruması",   en: "Proj. Protection", max: 4, mult: 1, conflict: "prot" },
        thorns:          { name: "Dikenler",        en: "Thorns",           max: 3, mult: 4 },
        respiration:     { name: "Solungaç",        en: "Respiration",      max: 3, mult: 2 },
        aqua_affinity:   { name: "Su Adaptasyonu",  en: "Aqua Affinity",    max: 1, mult: 2 },
        feather_falling: { name: "Tüy Düşüşü",      en: "Feather Falling",  max: 4, mult: 1 },
        depth_strider:   { name: "Derin Koşucu",    en: "Depth Strider",    max: 3, mult: 2, conflict: "boot_move" },
        frost_walker:    { name: "Kırağılaştırıcı", en: "Frost Walker",     max: 2, mult: 2, conflict: "boot_move" },
        soul_speed:      { name: "Ruh Hızı",        en: "Soul Speed",       max: 3, mult: 4 },
        swift_sneak:     { name: "Seri Gizlenme",   en: "Swift Sneak",      max: 3, mult: 4 },
        power:           { name: "Güç",             en: "Power",            max: 5, mult: 1 },
        punch:           { name: "Yumruk",          en: "Punch",            max: 2, mult: 2 },
        flame:           { name: "Alev",            en: "Flame",            max: 1, mult: 2 },
        infinity:        { name: "Sonsuzluk",       en: "Infinity",         max: 1, mult: 4, conflict: "bow_inf" },
        quick_charge:    { name: "Hızlı Şarj",      en: "Quick Charge",     max: 3, mult: 1 },
        multishot:       { name: "Çoklu Atış",      en: "Multishot",        max: 1, mult: 2, conflict: "xbow" },
        piercing:        { name: "Delici",          en: "Piercing",         max: 4, mult: 1, conflict: "xbow" },
        impaling:        { name: "Şişleme",         en: "Impaling",         max: 5, mult: 2 },
        loyalty:         { name: "Sadakat",         en: "Loyalty",          max: 3, mult: 1, conflict: "trid" },
        channeling:      { name: "Yönlendirme",     en: "Channeling",       max: 1, mult: 4, conflict: "trid" },
        riptide:         { name: "Girdap",          en: "Riptide",          max: 3, mult: 2, conflict: "trid" },
        luck_sea:        { name: "Deniz Şansı",     en: "Luck of the Sea",  max: 3, mult: 2 },
        lure:            { name: "Ayartma",         en: "Lure",             max: 3, mult: 2 }
    };

    const ROMAN = ["", "I", "II", "III", "IV", "V"];
    const pwpPenalty = w => (w <= 0 ? 0 : (1 << w) - 1);

    function xpPointsForLevel(lvl) {
        const L = Math.max(0, Math.floor(lvl));
        if (L <= 16) return L * L + 6 * L;
        if (L <= 31) return Math.round(2.5 * L * L - 40.5 * L + 360);
        return Math.round(4.5 * L * L - 162.5 * L + 2220);
    }

    function isBetterPlan(a, b) {
        if (!b) return true;
        const aOver = a.maxStep > 39 ? 1 : 0;
        const bOver = b.maxStep > 39 ? 1 : 0;
        if (aOver !== bOver) return aOver < bOver;
        if (a.totalLevels !== b.totalLevels) return a.totalLevels < b.totalLevels;
        return a.maxStep < b.maxStep;
    }

    // Kesin altküme DP (k <= 8) + dengeli ağaç yedeği (k > 8)
    function solveOptimalAnvil(itemLabel, basePwp, books) {
        const k = books.length;
        if (k === 0) return { steps: [], totalLevels: 0, totalXp: 0, maxStep: 0, naiveLevels: 0, naiveXp: 0 };

        // Karşılaştırma için saf sıralı (naive) birleştirme maliyeti
        const sortedDesc = books.slice().sort((a, b) => b.cost - a.cost);
        let naiveLevels = 0, naiveXp = 0, naiveW = basePwp;
        for (const bk of sortedDesc) {
            const stepCost = pwpPenalty(naiveW) + pwpPenalty(0) + bk.cost;
            naiveLevels += stepCost;
            naiveXp += xpPointsForLevel(stepCost);
            naiveW += 1;
        }

        if (k <= 8) {
            const MAX_W = 6;
            const totalMasks = 1 << k;
            const enchSum = new Int32Array(totalMasks);
            const maskLabel = new Array(totalMasks);
            maskLabel[0] = itemLabel;

            for (let m = 1; m < totalMasks; m++) {
                const lsb = m & -m;
                const bit = Math.clz32(lsb) ^ 31;
                const prev = m ^ lsb;
                enchSum[m] = enchSum[prev] + books[bit].cost;
                maskLabel[m] = prev === 0 ? books[bit].label : `Kitap(${popcount(m)} büyü)`;
            }

            // bookDP[mask][w] = { totalLevels, totalXp, maxStep, leftMask, leftW, rightMask, rightW }
            const bookDP = Array.from({ length: totalMasks }, () => new Array(MAX_W + 1).fill(null));
            for (let i = 0; i < k; i++) {
                bookDP[1 << i][0] = { totalLevels: 0, totalXp: 0, maxStep: 0, leaf: true };
            }

            for (let m = 1; m < totalMasks; m++) {
                if ((m & (m - 1)) === 0) continue; // tekli yaprak
                for (let sub = (m - 1) & m; sub > 0; sub = (sub - 1) & m) {
                    const other = m ^ sub;
                    // sub (sol/hedef) + other (sağ/feda)
                    for (let wL = 0; wL < MAX_W; wL++) {
                        const dpL = bookDP[sub][wL];
                        if (!dpL) continue;
                        for (let wR = 0; wR < MAX_W; wR++) {
                            const dpR = bookDP[other][wR];
                            if (!dpR) continue;
                            const newW = Math.max(wL, wR) + 1;
                            if (newW > MAX_W) continue;
                            const stepCost = pwpPenalty(wL) + pwpPenalty(wR) + enchSum[other];
                            const cand = {
                                totalLevels: dpL.totalLevels + dpR.totalLevels + stepCost,
                                totalXp: dpL.totalXp + dpR.totalXp + xpPointsForLevel(stepCost),
                                maxStep: Math.max(dpL.maxStep, dpR.maxStep, stepCost),
                                leftMask: sub, leftW: wL,
                                rightMask: other, rightW: wR,
                                stepCost, newW
                            };
                            if (isBetterPlan(cand, bookDP[m][newW])) bookDP[m][newW] = cand;
                        }
                    }
                }
            }

            // itemDP[mask][w] = base item + absorbed book mask
            const itemDP = Array.from({ length: totalMasks }, () => new Array(MAX_W + 1).fill(null));
            if (basePwp <= MAX_W) {
                itemDP[0][basePwp] = { totalLevels: 0, totalXp: 0, maxStep: 0, leaf: true };
            }

            for (let m = 1; m < totalMasks; m++) {
                for (let bMask = m; bMask > 0; bMask = (bMask - 1) & m) {
                    const prevItemMask = m ^ bMask;
                    for (let wI = basePwp; wI < MAX_W; wI++) {
                        const dpI = itemDP[prevItemMask][wI];
                        if (!dpI) continue;
                        for (let wB = 0; wB < MAX_W; wB++) {
                            const dpB = bookDP[bMask][wB];
                            if (!dpB) continue;
                            const newW = Math.max(wI, wB) + 1;
                            if (newW > MAX_W) continue;
                            const stepCost = pwpPenalty(wI) + pwpPenalty(wB) + enchSum[bMask];
                            const cand = {
                                totalLevels: dpI.totalLevels + dpB.totalLevels + stepCost,
                                totalXp: dpI.totalXp + dpB.totalXp + xpPointsForLevel(stepCost),
                                maxStep: Math.max(dpI.maxStep, dpB.maxStep, stepCost),
                                prevItemMask, prevItemW: wI,
                                bookMask: bMask, bookW: wB,
                                stepCost, newW
                            };
                            if (isBetterPlan(cand, itemDP[m][newW])) itemDP[m][newW] = cand;
                        }
                    }
                }
            }

            const fullMask = totalMasks - 1;
            let bestPlan = null, bestW = -1;
            for (let w = 0; w <= MAX_W; w++) {
                if (itemDP[fullMask][w] && isBetterPlan(itemDP[fullMask][w], bestPlan)) {
                    bestPlan = itemDP[fullMask][w];
                    bestW = w;
                }
            }

            if (bestPlan) {
                const steps = [];
                const describeBook = m => {
                    const names = [];
                    for (let i = 0; i < k; i++) if (m & (1 << i)) names.push(books[i].label);
                    return names.length === 1 ? `📕 ${names[0]}` : `📘 Kitap [${names.join(" + ")}]`;
                };
                const describeItem = m => {
                    if (m === 0) return `⚒️ ${itemLabel}`;
                    return `⚒️ ${itemLabel} (+${popcount(m)} büyü)`;
                };

                function traceBook(m, w) {
                    const node = bookDP[m][w];
                    if (!node || node.leaf) return;
                    traceBook(node.leftMask, node.leftW);
                    traceBook(node.rightMask, node.rightW);
                    steps.push({
                        left: describeBook(node.leftMask),
                        right: describeBook(node.rightMask),
                        result: describeBook(m),
                        cost: node.stepCost,
                        xp: xpPointsForLevel(node.stepCost),
                        newWork: node.newW,
                        newPenalty: pwpPenalty(node.newW)
                    });
                }

                function traceItem(m, w) {
                    const node = itemDP[m][w];
                    if (!node || node.leaf) return;
                    traceItem(node.prevItemMask, node.prevItemW);
                    traceBook(node.bookMask, node.bookW);
                    steps.push({
                        left: describeItem(node.prevItemMask),
                        right: describeBook(node.bookMask),
                        result: describeItem(m),
                        cost: node.stepCost,
                        xp: xpPointsForLevel(node.stepCost),
                        newWork: node.newW,
                        newPenalty: pwpPenalty(node.newW)
                    });
                }

                traceItem(fullMask, bestW);
                return {
                    steps,
                    totalLevels: bestPlan.totalLevels,
                    totalXp: bestPlan.totalXp,
                    maxStep: bestPlan.maxStep,
                    naiveLevels,
                    naiveXp
                };
            }
        }

        // k > 8 veya yüksek başlangıç PWP için dengeli ağaç eşleme yedeği
        let nodes = [
            { isItem: true, label: `⚒️ ${itemLabel}`, cost: 0, work: basePwp, count: 0 },
            ...sortedDesc.map(b => ({ isItem: false, label: `📕 ${b.label}`, cost: b.cost, work: 0, count: 1 }))
        ];
        const steps = [];
        let totalLevels = 0, totalXp = 0, maxStep = 0;

        while (nodes.length > 1) {
            const next = [];
            // Önce eşyayı en pahalı müsait kitapla, kalanları yüksek+düşük eşle
            nodes.sort((a, b) => (b.isItem ? 1 : 0) - (a.isItem ? 1 : 0) || a.work - b.work || b.cost - a.cost);
            const used = new Set();
            for (let i = 0; i < nodes.length; i++) {
                if (used.has(i)) continue;
                let j = i + 1;
                while (j < nodes.length && used.has(j)) j++;
                if (j >= nodes.length) {
                    next.push(nodes[i]);
                    used.add(i);
                    break;
                }
                used.add(i);
                used.add(j);
                let left = nodes[i], right = nodes[j];
                if (!left.isItem && (right.isItem || right.cost > left.cost)) {
                    [left, right] = [right, left];
                }
                const stepCost = pwpPenalty(left.work) + pwpPenalty(right.work) + right.cost;
                const newWork = Math.max(left.work, right.work) + 1;
                const newCount = left.count + right.count;
                const resLabel = left.isItem ? `⚒️ ${itemLabel} (+${newCount} büyü)` : `📘 Kitap (${newCount} büyü)`;
                totalLevels += stepCost;
                totalXp += xpPointsForLevel(stepCost);
                maxStep = Math.max(maxStep, stepCost);
                steps.push({
                    left: left.label, right: right.label, result: resLabel,
                    cost: stepCost, xp: xpPointsForLevel(stepCost),
                    newWork, newPenalty: pwpPenalty(newWork)
                });
                next.push({ isItem: left.isItem, label: resLabel, cost: left.cost + right.cost, work: newWork, count: newCount });
            }
            nodes = next;
        }
        return { steps, totalLevels, totalXp, maxStep, naiveLevels, naiveXp };
    }

    function popcount(n) {
        let c = 0;
        while (n) { n &= n - 1; c++; }
        return c;
    }

    function renderAnvilItemSelect() {
        const sel = $("mc-anvil-item");
        if (!sel) return;
        sel.innerHTML = MC_ITEMS.map(it => `<option value="${escapeHtml(it.id)}"${it.id === state.anvilItem ? " selected" : ""}>${escapeHtml(it.label)}</option>`).join("");
    }

    function renderAnvilEnchantGrid() {
        const grid = $("mc-ench-grid");
        if (!grid) return;
        const itemDef = MC_ITEMS.find(it => it.id === state.anvilItem) || MC_ITEMS[0];

        // Seçili çakışma gruplarını topla (bow hariç mending çatışmaz)
        const activeConflicts = new Set();
        for (const eid of Object.keys(state.anvilEnchs)) {
            const def = MC_ENCHS[eid];
            if (!def?.conflict) continue;
            if (def.conflict === "bow_inf" && state.anvilItem !== "bow") continue;
            activeConflicts.add(def.conflict);
        }

        grid.innerHTML = itemDef.enchs.map(eid => {
            const def = MC_ENCHS[eid];
            if (!def) return "";
            const chosenLvl = state.anvilEnchs[eid] || 0;
            const selected = chosenLvl > 0;
            const cGroup = (def.conflict === "bow_inf" && state.anvilItem !== "bow") ? null : def.conflict;
            const conflicted = !selected && cGroup && activeConflicts.has(cGroup);
            const title = isEn() ? def.en : def.name;
            const lvlSelect = def.max > 1
                ? `<select class="metro-select mc-ench-lvl" data-ench-lvl="${escapeHtml(eid)}" aria-label="${escapeHtml(title)} seviye">
                    ${Array.from({ length: def.max }, (_, idx) => {
                        const lv = idx + 1;
                        const isSel = (selected ? chosenLvl : def.max) === lv;
                        return `<option value="${lv}"${isSel ? " selected" : ""}>${ROMAN[lv] || lv}</option>`;
                    }).join("")}
                   </select>`
                : `<span class="mono-sm" style="opacity:0.75;">I</span>`;

            return `
                <div class="mc-ench-item${selected ? " is-selected" : ""}${conflicted ? " is-conflict" : ""}">
                    <label class="mc-ench-label">
                        <input type="checkbox" data-ench-check="${escapeHtml(eid)}"${selected ? " checked" : ""}${conflicted ? " disabled" : ""}>
                        <span class="truncate">${escapeHtml(title)}</span>
                    </label>
                    ${lvlSelect}
                </div>`;
        }).join("");

        renderAnvilResult();
    }

    function renderAnvilResult() {
        const box = $("mc-anvil-result");
        if (!box) return;
        const itemDef = MC_ITEMS.find(it => it.id === state.anvilItem) || MC_ITEMS[0];
        const books = [];
        for (const eid of itemDef.enchs) {
            const lvl = state.anvilEnchs[eid];
            const def = MC_ENCHS[eid];
            if (!lvl || !def) continue;
            const name = isEn() ? def.en : def.name;
            books.push({
                id: eid,
                label: def.max > 1 ? `${name} ${ROMAN[lvl] || lvl}` : name,
                cost: def.mult * lvl
            });
        }

        if (!books.length) {
            box.innerHTML = `<div class="info-stripe" style="font-size:0.81rem;">${escapeHtml(isEn() ? "Select at least one enchantment book above (or pick a preset) to compute the optimal anvil order." : "Optimal örs sırasını görmek için yukarıdan en az bir büyü kitabı seç (veya hazır bir God setine tıkla).")}</div>`;
            return;
        }

        const plan = solveOptimalAnvil(itemDef.label.split(" (")[0], state.anvilPwp, books);
        const tooExpensive = plan.maxStep > 39;
        const savedLevels = Math.max(0, plan.naiveLevels - plan.totalLevels);

        const copyLines = plan.steps.map((s, i) => `${i + 1}. ${s.left} + ${s.right} => ${s.result} (${s.cost} Lv)`).join("\n");

        box.innerHTML = `
            <div class="mc-anvil-summary">
                <div class="mc-anvil-kpi">
                    <div class="metro-micro">Toplam Maliyet</div>
                    <div class="metro-display" style="font-size:1.38rem;">${plan.totalLevels} Lv</div>
                    <div class="mono-sm" style="color:var(--accent-light);">${plan.totalXp.toLocaleString("tr-TR")} XP</div>
                </div>
                <div class="mc-anvil-kpi ${tooExpensive ? "is-danger" : "is-ok"}">
                    <div class="metro-micro">En Pahalı Adım</div>
                    <div class="metro-display" style="font-size:1.38rem;">${plan.maxStep} Lv</div>
                    <div class="mono-sm">${tooExpensive ? "⚠️ Çok Pahalı! (>39)" : "✓ Survival Uyumlu (≤39)"}</div>
                </div>
                <div class="mc-anvil-kpi">
                    <div class="metro-micro">Sıra Tasarrufu</div>
                    <div class="metro-display" style="font-size:1.38rem;">-${savedLevels} Lv</div>
                    <div class="mono-sm" style="opacity:0.8;">Sıralı: ${plan.naiveLevels} Lv</div>
                </div>
            </div>
            <div class="row-between" style="margin-bottom:6px;">
                <span class="metro-micro">Optimal Birleştirme Sırası (${plan.steps.length} Adım)</span>
                <button type="button" class="metro-flat-btn xs" id="btn-copy-anvil-plan">Planı Kopyala</button>
            </div>
            <div class="mc-step-list">
                ${plan.steps.map((s, idx) => `
                    <div class="mc-step-row${s.cost > 39 ? " is-expensive" : ""}">
                        <div class="min-w-0">
                            <span class="corner-badge" style="margin-right:6px;">#${idx + 1}</span>
                            <strong>${escapeHtml(s.left)}</strong> <span style="opacity:0.6;">+</span> <strong>${escapeHtml(s.right)}</strong>
                            <div class="mono-sm" style="opacity:0.74;margin-top:2px;">→ ${escapeHtml(s.result)} · Yeni PWP: +${s.newPenalty} Lv</div>
                        </div>
                        <span class="source-badge">${s.cost} Lv (${s.xp} XP)</span>
                    </div>`).join("")}
            </div>`;

        $("btn-copy-anvil-plan")?.addEventListener("click", () => {
            copyStr(copyLines, isEn() ? "Anvil plan copied." : "Örs birleştirme planı kopyalandı.");
        });
    }

    function applyAnvilPreset(preset) {
        if (preset === "clear") {
            state.anvilEnchs = {};
            renderAnvilEnchantGrid();
            return;
        }
        const presets = {
            "god-sword": { item: "sword",   enchs: { sharpness: 5, looting: 3, unbreaking: 3, mending: 1, sweeping: 3, fire_aspect: 2 } },
            "god-pick":  { item: "pickaxe", enchs: { efficiency: 5, fortune: 3, unbreaking: 3, mending: 1 } },
            "god-boots": { item: "boots",   enchs: { protection: 4, feather_falling: 4, depth_strider: 3, soul_speed: 3, unbreaking: 3, mending: 1 } },
            "god-bow":   { item: "bow",     enchs: { power: 5, punch: 2, flame: 1, infinity: 1, unbreaking: 3 } }
        };
        const p = presets[preset];
        if (!p) return;
        state.anvilItem = p.item;
        state.anvilPwp = 0;
        if ($("mc-anvil-pwp")) $("mc-anvil-pwp").value = "0";
        state.anvilEnchs = Object.assign({}, p.enchs);
        renderAnvilItemSelect();
        renderAnvilEnchantGrid();
    }

    /* =================================================================
       DİL SENKRONİZASYONU (TR / EN)
       ================================================================= */
    function syncLanguageUi() {
        const en = isEn();
        if ($("games-breadcrumb-label")) $("games-breadcrumb-label").textContent = en ? "GAMES HUB" : "OYUNLAR HUB";
        if ($("tab-lbl-arcade")) $("tab-lbl-arcade").textContent = `Metro Arcade (${GAMES.length})`;
        if ($("tab-lbl-minecraft")) $("tab-lbl-minecraft").textContent = en ? "Minecraft Helpers" : "Minecraft Yardımcıları";
        if ($("lbl-random-title")) $("lbl-random-title").textContent = en ? "Launch Random Game" : "Rastgele Oyun Aç";
        if ($("lbl-random-sub")) $("lbl-random-sub").textContent = en ? "Start a surprise browser game in one click" : "Tek tıkla sürpriz bir tarayıcı oyunu başlat";
        if ($("lbl-stats-head")) $("lbl-stats-head").textContent = en ? "Player Summary" : "Oyuncu Özeti";
        if ($("lbl-stat-games")) $("lbl-stat-games").textContent = en ? "Games" : "Oyun";
        if ($("lbl-stat-favs")) $("lbl-stat-favs").textContent = en ? "Favorites" : "Favori";
        if ($("lbl-stat-played")) $("lbl-stat-played").textContent = en ? "Played" : "Oynanan";
        if ($("lbl-stat-time")) $("lbl-stat-time").textContent = en ? "Playtime" : "Süre";
        if ($("lbl-recent-head")) $("lbl-recent-head").textContent = en ? "Recently Played" : "Son Oynananlar";
        if ($("games-search-input")) {
            $("games-search-input").placeholder = en
                ? "Search 51 games (e.g. Tetris, 2048, Chess, Puzzle)..."
                : "51 oyun içinde ara (örn. Tetris, 2048, Satranç, Bulmaca)...";
        }
        renderHubStats();
        renderCategoryFilters();
        renderGamesGrid();
        updatePlayerTimerLine();
        syncPlayerFavButton();
        updateMcCoords("overworld");
        renderSavedPortals();
        renderAnvilEnchantGrid();
    }

    /* =================================================================
       OLAY BAĞLANTILARI & BAŞLATMA
       ================================================================= */
    function bindEvents() {
        // Hub mod sekmeleri
        $$("[data-hub-tab]").forEach(btn => {
            btn.addEventListener("click", () => switchHubTab(btn.dataset.hubTab, true));
        });

        // Rastgele oyun kutucuğu
        $("btn-random-game")?.addEventListener("click", launchRandomGame);

        // Son oynananları temizle
        $("btn-clear-recent")?.addEventListener("click", () => {
            state.recent = [];
            saveRecent();
            renderHubStats();
            renderCategoryFilters();
            renderGamesGrid();
            toast(isEn() ? "Recent list cleared." : "Son oynananlar temizlendi.");
        });

        // Arama & Sıralama
        $("games-search-input")?.addEventListener("input", e => {
            state.search = e.target.value || "";
            renderGamesGrid();
        });
        $("games-sort-select")?.addEventListener("change", e => {
            state.sort = e.target.value || "num";
            renderGamesGrid();
        });

        // Kategori filtreleri
        $("games-category-filters")?.addEventListener("click", e => {
            const pill = e.target.closest("[data-filter-cat]");
            if (!pill) return;
            state.category = pill.dataset.filterCat;
            renderCategoryFilters();
            renderGamesGrid();
        });

        // Oyun kartı tıklama, favori, son oynanan çip tıklama & filtre sıfırlama
        document.addEventListener("click", e => {
            const favBtn = e.target.closest("[data-fav-toggle]");
            if (favBtn) {
                e.stopPropagation();
                toggleFavorite(favBtn.dataset.favToggle);
                return;
            }
            const launchEl = e.target.closest("[data-launch-game]");
            if (launchEl) {
                openGamePlayer(launchEl.dataset.launchGame);
                return;
            }
            if (e.target.id === "btn-reset-game-filters") {
                state.search = "";
                state.category = "Tümü";
                if ($("games-search-input")) $("games-search-input").value = "";
                renderCategoryFilters();
                renderGamesGrid();
            }
        });

        // Klavye Enter/Space ile oyun kartı açma
        $("games-grid")?.addEventListener("keydown", e => {
            if (e.key !== "Enter" && e.key !== " ") return;
            const card = e.target.closest("[data-launch-game]");
            if (!card || e.target.closest("[data-fav-toggle]")) return;
            e.preventDefault();
            openGamePlayer(card.dataset.launchGame);
        });

        // Oynatıcı üst çubuk düğmeleri
        $("btn-player-close")?.addEventListener("click", closeGamePlayer);
        $("btn-player-fav")?.addEventListener("click", () => {
            if (state.activeGame) toggleFavorite(state.activeGame.id);
        });
        $("btn-player-restart")?.addEventListener("click", () => {
            const iframe = $("game-iframe");
            if (iframe && state.activeGame) iframe.src = state.activeGame.path;
        });
        $("btn-player-fs")?.addEventListener("click", () => {
            const overlay = $("game-player-overlay");
            if (!overlay) return;
            if (!document.fullscreenElement) overlay.requestFullscreen?.().catch(() => {});
            else document.exitFullscreen?.().catch(() => {});
        });
        $("btn-score-save")?.addEventListener("click", saveBestScoreNote);
        $("player-score-input")?.addEventListener("keydown", e => {
            if (e.key === "Enter") {
                e.preventDefault();
                saveBestScoreNote();
            }
        });

        // Dokunmatik sanal tuş katmanı aç/kapa & mod değişimi
        $("btn-touch-toggle")?.addEventListener("click", () => {
            state.touchEnabled = !state.touchEnabled;
            writeJson(LS_KEYS.TOUCH, state.touchEnabled);
            releaseAllVirtualKeys();
            syncTouchOverlayUi();
        });
        $("btn-touch-hide")?.addEventListener("click", () => {
            state.touchEnabled = false;
            writeJson(LS_KEYS.TOUCH, false);
            releaseAllVirtualKeys();
            syncTouchOverlayUi();
        });
        $$("[data-dpad-mode]").forEach(btn => {
            btn.addEventListener("click", () => {
                releaseAllVirtualKeys();
                state.dpadMode = btn.dataset.dpadMode === "wasd" ? "wasd" : "arrows";
                writeJson(LS_KEYS.DPAD, state.dpadMode);
                syncTouchOverlayUi();
            });
        });

        $("game-iframe")?.addEventListener("load", attachIframeEscListener);
        bindTouchPadEvents();

        // Sayfa kapanırken süreyi kaydet
        window.addEventListener("pagehide", flushPlaytime);
        window.addEventListener("beforeunload", flushPlaytime);

        // Minecraft Koordinat Çevirici
        ["mc-ow-x", "mc-ow-y", "mc-ow-z"].forEach(id => {
            $(id)?.addEventListener("input", () => updateMcCoords("overworld"));
        });
        ["mc-nt-x", "mc-nt-y", "mc-nt-z"].forEach(id => {
            $(id)?.addEventListener("input", () => updateMcCoords("nether"));
        });
        $("btn-copy-ow")?.addEventListener("click", () => {
            const txt = `${$("mc-ow-x")?.value || 0} ${$("mc-ow-y")?.value || 64} ${$("mc-ow-z")?.value || 0}`;
            copyStr(txt, `Overworld: ${txt}`);
        });
        $("btn-copy-nt")?.addEventListener("click", () => {
            const txt = `${$("mc-nt-x")?.value || 0} ${$("mc-nt-y")?.value || 64} ${$("mc-nt-z")?.value || 0}`;
            copyStr(txt, `Nether: ${txt}`);
        });
        $("mc-portal-form")?.addEventListener("submit", e => {
            e.preventDefault();
            const nameInput = $("mc-portal-name");
            const name = (nameInput?.value || "").trim() || `Portal #${state.portals.length + 1}`;
            const ox = Math.trunc(Number($("mc-ow-x")?.value) || 0);
            const oy = Math.trunc(Number($("mc-ow-y")?.value) || 64);
            const oz = Math.trunc(Number($("mc-ow-z")?.value) || 0);
            const nx = Math.floor(ox / 8);
            const nz = Math.floor(oz / 8);
            state.portals.unshift({ name: name.slice(0, 40), ox, oy, oz, nx, ny: oy, nz });
            state.portals = state.portals.slice(0, 20);
            writeJson(LS_KEYS.PORTALS, state.portals);
            if (nameInput) nameInput.value = "";
            renderSavedPortals();
            toast(isEn() ? "Portal saved." : "Portal kaydedildi.");
        });
        $("mc-portal-list")?.addEventListener("click", e => {
            const delBtn = e.target.closest("[data-del-portal]");
            if (delBtn) {
                const idx = Number(delBtn.dataset.delPortal);
                if (!Number.isNaN(idx)) {
                    state.portals.splice(idx, 1);
                    writeJson(LS_KEYS.PORTALS, state.portals);
                    renderSavedPortals();
                }
                return;
            }
            const loadEl = e.target.closest("[data-load-portal]");
            if (loadEl) {
                const p = state.portals[Number(loadEl.dataset.loadPortal)];
                if (!p) return;
                if ($("mc-ow-x")) $("mc-ow-x").value = p.ox;
                if ($("mc-ow-y")) $("mc-ow-y").value = p.oy;
                if ($("mc-ow-z")) $("mc-ow-z").value = p.oz;
                updateMcCoords("overworld");
            }
        });

        // Minecraft Örs (Anvil) Hesaplayıcı
        $("mc-anvil-item")?.addEventListener("change", e => {
            state.anvilItem = e.target.value;
            const itemDef = MC_ITEMS.find(it => it.id === state.anvilItem);
            const allowed = new Set(itemDef ? itemDef.enchs : []);
            for (const eid of Object.keys(state.anvilEnchs)) {
                if (!allowed.has(eid)) delete state.anvilEnchs[eid];
            }
            renderAnvilEnchantGrid();
        });
        $("mc-anvil-pwp")?.addEventListener("change", e => {
            state.anvilPwp = Math.max(0, Math.min(5, Number(e.target.value) || 0));
            renderAnvilResult();
        });
        $("mc-anvil-presets")?.addEventListener("click", e => {
            const btn = e.target.closest("[data-preset]");
            if (btn) applyAnvilPreset(btn.dataset.preset);
        });
        $("mc-ench-grid")?.addEventListener("change", e => {
            const chk = e.target.closest("[data-ench-check]");
            if (chk) {
                const eid = chk.dataset.enchCheck;
                const def = MC_ENCHS[eid];
                if (chk.checked && def) {
                    const sel = $("mc-ench-grid")?.querySelector(`[data-ench-lvl="${eid}"]`);
                    state.anvilEnchs[eid] = sel ? Number(sel.value) || def.max : def.max;
                } else {
                    delete state.anvilEnchs[eid];
                }
                renderAnvilEnchantGrid();
                return;
            }
            const lvlSel = e.target.closest("[data-ench-lvl]");
            if (lvlSel) {
                const eid = lvlSel.dataset.enchLvl;
                if (state.anvilEnchs[eid]) {
                    state.anvilEnchs[eid] = Number(lvlSel.value) || 1;
                    renderAnvilResult();
                }
            }
        });
    }

    function init() {
        if (window.SEB_SHELL?.init) {
            window.SEB_SHELL.init({
                mode: "page",
                activePage: "games",
                subpageVeil: true,
                onLangChange: syncLanguageUi,
                onEscape: () => {
                    if (state.activeGame) closeGamePlayer();
                }
            });
        }

        // Varsayılan başlangıç önizlemesi & Minecraft Örs preset
        rollRandomPreview();
        renderAnvilItemSelect();
        applyAnvilPreset("god-sword");
        updateMcCoords("overworld");
        renderSavedPortals();
        bindEvents();
        syncLanguageUi();

        // URL parametreleri (?tab=minecraft, ?play=g-10, ?random=1)
        const params = new URLSearchParams(window.location.search);
        if (params.get("tab") === "minecraft") {
            switchHubTab("minecraft", false);
        }
        const playId = params.get("play");
        if (playId && GAMES_BY_ID.has(playId)) {
            openGamePlayer(playId);
        } else if (params.get("random") === "1") {
            launchRandomGame();
        }
    }

    // Ctrl+K Search Charm entegrasyonu için dışa aktarım
    window.openGamesHubPlayer = function (gameId) {
        if (!GAMES_BY_ID.has(gameId)) return false;
        switchHubTab("arcade", false);
        openGamePlayer(gameId);
        return true;
    };
    window.openGamesHubTab = function (tab) {
        if (state.activeGame) closeGamePlayer();
        switchHubTab(tab, true);
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
