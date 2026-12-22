/* =====================================================================
   sabanefebenzil.dev — Faz 2B: Donanım Test Lab (#hwtest) & Atölye/CAD (#cadlab)
   ===================================================================== */

(function () {
    "use strict";

    const $ = id => document.getElementById(id);
    const esc = str => (window.SEB_SHELL?.escapeHtml ? window.SEB_SHELL.escapeHtml(str) : String(str ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"));
    const isEn = () => window.SEB_SHELL?.state?.lang === "en";
    const toast = msg => window.SEB_SHELL?.showToast?.(msg);

    /* =================================================================
       1. DİNAMİK CDN YÜKLEYİCİ (loadScriptOnce)
       ================================================================= */
    const scriptCache = new Map();

    function loadScriptOnce(src, opts = {}) {
        if (scriptCache.has(src)) return scriptCache.get(src);
        const timeoutMs = opts.timeoutMs || 12000;

        const p = new Promise((resolve, reject) => {
            if (opts.module) {
                const timer = setTimeout(() => {
                    scriptCache.delete(src);
                    reject(new Error(`Zaman aşımı: ${src}`));
                }, timeoutMs);
                import(src)
                    .then(mod => {
                        clearTimeout(timer);
                        resolve(mod);
                    })
                    .catch(err => {
                        clearTimeout(timer);
                        scriptCache.delete(src);
                        reject(err || new Error(`Modül yüklenemedi: ${src}`));
                    });
                return;
            }

            const existing = document.querySelector(`script[src="${src}"]`);
            if (existing && existing.dataset.loaded === "1") {
                resolve();
                return;
            }

            const s = document.createElement("script");
            s.src = src;
            s.async = true;
            s.crossOrigin = "anonymous";

            const timer = setTimeout(() => {
                s.remove();
                scriptCache.delete(src);
                reject(new Error(`CDN zaman aşımı (${timeoutMs} ms)`));
            }, timeoutMs);

            s.onload = () => {
                clearTimeout(timer);
                s.dataset.loaded = "1";
                resolve();
            };
            s.onerror = () => {
                clearTimeout(timer);
                s.remove();
                scriptCache.delete(src);
                reject(new Error(`CDN betiği yüklenemedi: ${src}`));
            };
            document.head.appendChild(s);
        });

        scriptCache.set(src, p);
        return p;
    }

    const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js";
    const DXF_VIEWER_CDN = "https://cdn.jsdelivr.net/npm/dxf-viewer@1.0.45/+esm";

    /* =================================================================
       2. ORTAK DURUM & TEMİZLEME (CLEANUP)
       ================================================================= */
    const labState = {
        activeModule: null, // "hwtest" | "cadlab" | null
        hwTab: "display",   // "display" | "input" | "audio"
        cadTab: "sheet",    // "sheet" | "thread" | "viewer"

        // Ekran testi
        dpIndex: 0,
        dpActive: false,
        hzRunning: false,
        hzRaf: 0,
        hzLast: 0,
        hzDeltas: [],
        ghostRaf: 0,
        ghostRunning: true,
        ghostSpeed: 720,
        ghostX: 0,
        ghostLast: 0,

        // Klavye & Fare
        kbPressed: new Set(),
        kbTested: new Set(),
        kbMaxNkro: 0,
        kbLast: "—",
        kbBound: false,
        mouseMoveTimes: [],
        mousePeakHz: 0,
        mouseCurHz: 0,
        mouseSamples: 0,
        mouseClickThreshold: 80,
        mouseLastClick: { 0: 0, 1: 0, 2: 0 },
        mouseClickCounts: { 0: 0, 1: 0, 2: 0 },
        mouseFaults: { 0: 0, 1: 0, 2: 0 },
        mouseMinDelta: null,
        mouseLastDelta: null,

        // Ses & Gamepad
        audioCtx: null,
        audioOsc: null,
        audioGain: null,
        audioPan: null,
        audioVol: 0.2,
        audioFreq: 440,
        audioWave: "sine",
        audioChan: "center",
        sweepRaf: 0,
        sweepActive: false,
        gpRaf: 0,

        // Atölye / Sac Metal
        materialId: "s235",
        plateW: 1000,
        plateH: 500,
        plateT: 2,
        plateQty: 1,
        bendAngle: 90,
        bendRadius: 2,
        bendK: 0.38,
        flange1: 50,
        flange2: 50,
        cutLenMm: 3000,
        pierceCount: 4,
        pierceSec: 0.8,
        cutSpeedMmMin: 2800,
        cutRateTlMin: 25,
        matPriceTlKg: 42,
        setupCostTl: 50,
        threadQuery: "",

        // CAD Önizleyici
        cadLibsState: "idle", // "idle" | "loading" | "ready" | "partial" | "error"
        cadLibsError: "",
        dxfViewerCtor: null,
        cadFileName: "",
        cadFileType: "",
        cadDims: null, // { x, y, z, extra }
        threeCleanup: null,
        dxfViewerInst: null,
        dxfBlobUrl: null
    };

    const DP_COLORS = [
        { name: "Kırmızı (R)", nameEn: "Red (R)", hex: "#ff0000" },
        { name: "Yeşil (G)", nameEn: "Green (G)", hex: "#00ff00" },
        { name: "Mavi (B)", nameEn: "Blue (B)", hex: "#0000ff" },
        { name: "Beyaz", nameEn: "White", hex: "#ffffff" },
        { name: "Siyah", nameEn: "Black", hex: "#000000" },
        { name: "Camgöbeği (C)", nameEn: "Cyan (C)", hex: "#00ffff" },
        { name: "Macenta (M)", nameEn: "Magenta (M)", hex: "#ff00ff" },
        { name: "Sarı (Y)", nameEn: "Yellow (Y)", hex: "#ffff00" },
        { name: "%50 Gri", nameEn: "50% Gray", hex: "#808080" }
    ];

    const MATERIALS = [
        { id: "s235", name: "S235 Siyah Sac", nameEn: "S235 Mild Steel", density: 7.85, vMul: 8, tensileMpa: 400 },
        { id: "ss304", name: "304 Paslanmaz", nameEn: "304 Stainless", density: 7.93, vMul: 10, tensileMpa: 580 },
        { id: "ss316", name: "316 Paslanmaz", nameEn: "316 Stainless", density: 8.00, vMul: 10, tensileMpa: 600 },
        { id: "alu", name: "Alüminyum (5754/6061)", nameEn: "Aluminum (5754/6061)", density: 2.70, vMul: 6, tensileMpa: 240 }
    ];

    const METRIC_THREADS = [
        { m: "M3",  pitch: 0.5,  tapDrill: 2.5,  clearDrill: 3.4,  wrench: 5.5 },
        { m: "M4",  pitch: 0.7,  tapDrill: 3.3,  clearDrill: 4.5,  wrench: 7 },
        { m: "M5",  pitch: 0.8,  tapDrill: 4.2,  clearDrill: 5.5,  wrench: 8 },
        { m: "M6",  pitch: 1.0,  tapDrill: 5.0,  clearDrill: 6.6,  wrench: 10 },
        { m: "M8",  pitch: 1.25, tapDrill: 6.8,  clearDrill: 9.0,  wrench: 13 },
        { m: "M10", pitch: 1.5,  tapDrill: 8.5,  clearDrill: 11.0, wrench: 17 },
        { m: "M12", pitch: 1.75, tapDrill: 10.2, clearDrill: 13.5, wrench: 19 },
        { m: "M14", pitch: 2.0,  tapDrill: 12.0, clearDrill: 15.5, wrench: 22 },
        { m: "M16", pitch: 2.0,  tapDrill: 14.0, clearDrill: 17.5, wrench: 24 },
        { m: "M18", pitch: 2.5,  tapDrill: 15.5, clearDrill: 20.0, wrench: 27 },
        { m: "M20", pitch: 2.5,  tapDrill: 17.5, clearDrill: 22.0, wrench: 30 },
        { m: "M22", pitch: 2.5,  tapDrill: 19.5, clearDrill: 24.0, wrench: 32 },
        { m: "M24", pitch: 3.0,  tapDrill: 21.0, clearDrill: 26.0, wrench: 36 }
    ];

    const KB_ROWS = [
        [
            { code: "Escape", lbl: "Esc" }, { code: "F1", lbl: "F1" }, { code: "F2", lbl: "F2" }, { code: "F3", lbl: "F3" },
            { code: "F4", lbl: "F4" }, { code: "F5", lbl: "F5" }, { code: "F6", lbl: "F6" }, { code: "F7", lbl: "F7" },
            { code: "F8", lbl: "F8" }, { code: "F9", lbl: "F9" }, { code: "F10", lbl: "F10" }, { code: "F11", lbl: "F11" }, { code: "F12", lbl: "F12" }
        ],
        [
            { code: "Backquote", lbl: "\"" }, { code: "Digit1", lbl: "1" }, { code: "Digit2", lbl: "2" }, { code: "Digit3", lbl: "3" },
            { code: "Digit4", lbl: "4" }, { code: "Digit5", lbl: "5" }, { code: "Digit6", lbl: "6" }, { code: "Digit7", lbl: "7" },
            { code: "Digit8", lbl: "8" }, { code: "Digit9", lbl: "9" }, { code: "Digit0", lbl: "0" }, { code: "Minus", lbl: "-" },
            { code: "Equal", lbl: "=" }, { code: "Backspace", lbl: "Bksp", cls: "w-2" }
        ],
        [
            { code: "Tab", lbl: "Tab", cls: "w-15" }, { code: "KeyQ", lbl: "Q" }, { code: "KeyW", lbl: "W" }, { code: "KeyE", lbl: "E" },
            { code: "KeyR", lbl: "R" }, { code: "KeyT", lbl: "T" }, { code: "KeyY", lbl: "Y" }, { code: "KeyU", lbl: "U" },
            { code: "KeyI", lbl: "I" }, { code: "KeyO", lbl: "O" }, { code: "KeyP", lbl: "P" }, { code: "BracketLeft", lbl: "Ğ/[" },
            { code: "BracketRight", lbl: "Ü/]" }, { code: "Backslash", lbl: "\\" }
        ],
        [
            { code: "CapsLock", lbl: "Caps", cls: "w-175" }, { code: "KeyA", lbl: "A" }, { code: "KeyS", lbl: "S" }, { code: "KeyD", lbl: "D" },
            { code: "KeyF", lbl: "F" }, { code: "KeyG", lbl: "G" }, { code: "KeyH", lbl: "H" }, { code: "KeyJ", lbl: "J" },
            { code: "KeyK", lbl: "K" }, { code: "KeyL", lbl: "L" }, { code: "Semicolon", lbl: "Ş/;" }, { code: "Quote", lbl: "İ/'" },
            { code: "Enter", lbl: "Enter", cls: "w-225" }
        ],
        [
            { code: "ShiftLeft", lbl: "Shift", cls: "w-225" }, { code: "KeyZ", lbl: "Z" }, { code: "KeyX", lbl: "X" }, { code: "KeyC", lbl: "C" },
            { code: "KeyV", lbl: "V" }, { code: "KeyB", lbl: "B" }, { code: "KeyN", lbl: "N" }, { code: "KeyM", lbl: "M" },
            { code: "Comma", lbl: "Ö/," }, { code: "Period", lbl: "Ç/." }, { code: "Slash", lbl: "/" }, { code: "ShiftRight", lbl: "Shift", cls: "w-225" }
        ],
        [
            { code: "ControlLeft", lbl: "Ctrl", cls: "w-15" }, { code: "MetaLeft", lbl: "Win" }, { code: "AltLeft", lbl: "Alt" },
            { code: "Space", lbl: "Space", cls: "w-6" }, { code: "AltRight", lbl: "AltGr" }, { code: "ControlRight", lbl: "Ctrl" },
            { code: "ArrowLeft", lbl: "←" }, { code: "ArrowUp", lbl: "↑" }, { code: "ArrowDown", lbl: "↓" }, { code: "ArrowRight", lbl: "→" }
        ]
    ];

    function stopHzMeter() {
        labState.hzRunning = false;
        if (labState.hzRaf) { cancelAnimationFrame(labState.hzRaf); labState.hzRaf = 0; }
    }

    function stopGhosting() {
        if (labState.ghostRaf) { cancelAnimationFrame(labState.ghostRaf); labState.ghostRaf = 0; }
    }

    function stopDeadPixel() {
        labState.dpActive = false;
        const ov = $("dp-fullscreen-overlay");
        if (ov) ov.remove();
        if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
        }
        document.removeEventListener("keydown", onDeadPixelKey, true);
    }

    function stopAudio() {
        labState.sweepActive = false;
        if (labState.sweepRaf) { cancelAnimationFrame(labState.sweepRaf); labState.sweepRaf = 0; }
        try {
            if (labState.audioOsc) { labState.audioOsc.stop(); labState.audioOsc.disconnect(); }
        } catch {}
        labState.audioOsc = null;
        if ($("audio-status-lbl")) $("audio-status-lbl").textContent = isEn() ? "Stopped" : "Durduruldu";
        if ($("sweep-bar-fill")) $("sweep-bar-fill").style.width = "0%";
    }

    function stopGamepadPoll() {
        if (labState.gpRaf) { cancelAnimationFrame(labState.gpRaf); labState.gpRaf = 0; }
    }

    function unbindKeyboardTest() {
        if (!labState.kbBound) return;
        labState.kbBound = false;
        window.removeEventListener("keydown", onKbDown);
        window.removeEventListener("keyup", onKbUp);
        window.removeEventListener("blur", onKbBlur);
    }

    function disposeCadViewer() {
        if (typeof labState.threeCleanup === "function") {
            try { labState.threeCleanup(); } catch {}
            labState.threeCleanup = null;
        }
        if (labState.dxfViewerInst) {
            try { labState.dxfViewerInst.Destroy?.(); } catch {}
            labState.dxfViewerInst = null;
        }
        if (labState.dxfBlobUrl) {
            try { URL.revokeObjectURL(labState.dxfBlobUrl); } catch {}
            labState.dxfBlobUrl = null;
        }
    }

    function cleanup() {
        stopHzMeter();
        stopGhosting();
        stopDeadPixel();
        stopAudio();
        stopGamepadPoll();
        unbindKeyboardTest();
        disposeCadViewer();
        labState.activeModule = null;
    }

    /* =================================================================
       3. DONANIM TEST LABORATUVARI (#hwtest)
       ================================================================= */
    function renderHwTest(container, crumb) {
        cleanup();
        labState.activeModule = "hwtest";
        const en = isEn();
        if (crumb) crumb.textContent = en ? "HARDWARE LAB" : "DONANIM TEST LAB";

        const tabs = [
            { id: "display", lbl: en ? "🖥 Display (Pixel / Hz / Ghosting)" : "🖥 Ekran (Piksel / Hz / Ghosting)" },
            { id: "input",   lbl: en ? "⌨ Keyboard & Mouse" : "⌨ Klavye & Fare" },
            { id: "audio",   lbl: en ? "🔊 Audio & Gamepad" : "🔊 Ses & Gamepad" }
        ];

        container.innerHTML = `
            <div class="lab-subtabs" role="tablist">
                ${tabs.map(tb => `
                    <button type="button" class="filter-pill ${labState.hwTab === tb.id ? "active" : ""}"
                            onclick="SEB_LAB.switchHwTab('${tb.id}')">${esc(tb.lbl)}</button>`).join("")}
            </div>
            <div id="hwtest-pane"></div>`;

        renderHwTabPane();
    }

    function switchHwTab(tabId) {
        stopHzMeter();
        stopGhosting();
        stopAudio();
        stopGamepadPoll();
        unbindKeyboardTest();
        labState.hwTab = tabId;
        const c = $("subpage-content"), crumb = $("breadcrumb-section");
        if (c && labState.activeModule === "hwtest") renderHwTest(c, crumb);
    }

    function renderHwTabPane() {
        const pane = $("hwtest-pane");
        if (!pane) return;
        const en = isEn();

        if (labState.hwTab === "display") {
            pane.innerHTML = `
                <div class="lab-card">
                    <div class="lab-card-head">
                        <div>
                            <div class="metro-micro" style="color:var(--accent-light);">${en ? "Dead / Stuck Pixel Test" : "Ölü / Takılı Piksel Testi"}</div>
                            <p style="font-size:0.82rem;color:var(--text-secondary);margin-top:2px;">${en ? "Click or press Space / → to cycle RGB, White, Black and CMY colors in fullscreen. Esc exits." : "Tam ekranda RGB, Beyaz, Siyah ve CMY renklerini değiştirmek için tıklayın veya Boşluk / → tuşuna basın. Esc ile çıkın."}</p>
                        </div>
                        <button type="button" class="metro-btn-primary" onclick="SEB_LAB.startDeadPixel(0)">${en ? "⛶ Start Fullscreen Test" : "⛶ Tam Ekran Testi Başlat"}</button>
                    </div>
                    <div class="dp-swatches">
                        ${DP_COLORS.map((col, idx) => `
                            <button type="button" class="dp-swatch" style="background:${col.hex};" title="${esc(en ? col.nameEn : col.name)}" onclick="SEB_LAB.startDeadPixel(${idx})"></button>`).join("")}
                    </div>
                </div>

                <div class="lab-card">
                    <div class="lab-card-head">
                        <div>
                            <div class="metro-micro" style="color:var(--accent-light);">${en ? "Display Refresh Rate (rAF)" : "Yaklaşık Yenileme Hızı (rAF Hz)"}</div>
                            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;">${en ? "Measures browser requestAnimationFrame interval for approximate monitor Hz." : "Tarayıcı requestAnimationFrame aralığı ile yaklaşık ekran Hz ve kare süresi ölçümü."}</p>
                        </div>
                        <div class="row-center">
                            <button type="button" class="metro-btn-primary" id="hz-toggle-btn" onclick="SEB_LAB.toggleHzMeter()">${en ? "Start / Restart" : "Ölçümü Başlat"}</button>
                        </div>
                    </div>
                    <div class="lab-kpi-grid">
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Approx. Refresh" : "Yaklaşık Hz"}</div><div class="lab-kpi-val" id="hz-val">-- Hz</div><div class="lab-kpi-sub" id="hz-samples">0 ${en ? "frames" : "kare"}</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Avg Frame Time" : "Ort. Kare Süresi"}</div><div class="lab-kpi-val" id="hz-ms">-- ms</div><div class="lab-kpi-sub">${en ? "1000 / Hz" : "1000 / Hz"}</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Min / Max Frame" : "Min / Maks Süre"}</div><div class="lab-kpi-val" id="hz-minmax">-- / --</div><div class="lab-kpi-sub">${en ? "Jitter check" : "Kararlılık"}</div></div>
                    </div>
                </div>

                <div class="lab-card">
                    <div class="lab-card-head">
                        <div>
                            <div class="metro-micro" style="color:var(--accent-light);">${en ? "Motion Blur & Ghosting Strip" : "Hareket Bulanıklığı (Ghosting) Şeridi"}</div>
                            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;">${en ? "Follow the moving bars with your eyes to inspect overdrive overshoot and dark smearing." : "Hareketli blokları gözünüzle takip ederek panel tepki süresini ve karanlık iz (smearing) durumunu inceleyin."}</p>
                        </div>
                        <div class="row-center flex-wrap">
                            <select class="metro-select" style="width:auto;padding:6px 10px;font-size:0.78rem;" onchange="SEB_LAB.setGhostSpeed(this.value)">
                                <option value="480" ${labState.ghostSpeed === 480 ? "selected" : ""}>480 px/s</option>
                                <option value="720" ${labState.ghostSpeed === 720 ? "selected" : ""}>720 px/s</option>
                                <option value="960" ${labState.ghostSpeed === 960 ? "selected" : ""}>960 px/s</option>
                                <option value="1280" ${labState.ghostSpeed === 1280 ? "selected" : ""}>1280 px/s</option>
                            </select>
                            <button type="button" class="metro-flat-btn" id="ghost-toggle-btn" onclick="SEB_LAB.toggleGhosting()">${labState.ghostRunning ? (en ? "Pause" : "Duraklat") : (en ? "Resume" : "Devam")}</button>
                        </div>
                    </div>
                    <div class="ghost-stage"><canvas id="ghost-canvas" class="ghost-canvas"></canvas></div>
                </div>`;
            startHzMeter();
            if (labState.ghostRunning) startGhosting();
            return;
        }

        if (labState.hwTab === "input") {
            pane.innerHTML = `
                <div class="lab-card">
                    <div class="lab-card-head">
                        <div>
                            <div class="metro-micro" style="color:var(--accent-light);">${en ? "Keyboard NKRO & Ghosting Map" : "Klavye Tuş Haritası (NKRO / Ghosting)"}</div>
                            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;">${en ? "Hold multiple keys together to verify rollover. Green = tested, Accent = held." : "Birden fazla tuşa aynı anda basarak NKRO / ghosting kontrolü yapın. Yeşil = test edildi, Vurgu = basılı."}</p>
                        </div>
                        <button type="button" class="metro-flat-btn" onclick="SEB_LAB.resetKeyboard()">${en ? "Reset Keys" : "Tuşları Sıfırla"}</button>
                    </div>
                    <div class="lab-kpi-grid">
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Held Now" : "Şu An Basılı"}</div><div class="lab-kpi-val" id="kb-held-cnt">0</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Max NKRO" : "Maks. NKRO"}</div><div class="lab-kpi-val" id="kb-max-nkro">${labState.kbMaxNkro}</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Tested Keys" : "Test Edilen"}</div><div class="lab-kpi-val" id="kb-tested-cnt">${labState.kbTested.size}</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Last Event" : "Son Tuş"}</div><div class="lab-kpi-val" id="kb-last-key" style="font-size:0.9rem;">${esc(labState.kbLast)}</div></div>
                    </div>
                    <div class="kb-wrap">
                        <div class="kb-board" id="kb-board">
                            ${KB_ROWS.map(row => `
                                <div class="kb-row">
                                    ${row.map(k => `<div class="kb-key ${k.cls || ""} ${labState.kbTested.has(k.code) ? "tested" : ""}" data-code="${esc(k.code)}">${esc(k.lbl)}</div>`).join("")}
                                </div>`).join("")}
                        </div>
                    </div>
                </div>

                <div class="lab-card">
                    <div class="lab-card-head">
                        <div>
                            <div class="metro-micro" style="color:var(--accent-light);">${en ? "Mouse Polling Rate (Hz) & Double-Click Fault Test" : "Fare Polling Rate (Hz) & Çift Tıklama Arıza Testi"}</div>
                            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;">${en ? "Move cursor rapidly inside the box for Hz; click repeatedly to detect faulty switch double-clicks." : "Hz ölçümü için imleci kutu içinde hızlıca daire çizerek hareket ettirin; anahtar arızası için seri tıklayın."}</p>
                        </div>
                        <div class="row-center flex-wrap">
                            <label class="mono-sm">${en ? "Fault <" : "Arıza <"} <input type="number" min="20" max="200" step="5" value="${labState.mouseClickThreshold}" class="metro-input mono-sm" style="width:70px;display:inline-block;padding:4px 6px;" oninput="SEB_LAB.setMouseThreshold(this.value)"> ms</label>
                            <button type="button" class="metro-flat-btn" onclick="SEB_LAB.resetMouse()">${en ? "Reset" : "Sıfırla"}</button>
                        </div>
                    </div>
                    <div id="mouse-test-pad" class="mouse-pad" oncontextmenu="event.preventDefault()">
                        <div style="font-weight:600;font-size:0.95rem;">${en ? "Move & Click Here (Left / Middle / Right)" : "Burada Hareket Ettirin & Tıklayın (Sol / Orta / Sağ)"}</div>
                        <div class="mono-sm" style="opacity:0.78;">${en ? "Uses PointerEvent.getCoalescedEvents() when supported" : "Desteklendiğinde PointerEvent.getCoalescedEvents() kullanır"}</div>
                        <div id="mouse-fault-badge" class="mouse-fault-badge">${en ? "No double-click fault detected" : "Çift tıklama arızası algılanmadı"}</div>
                    </div>
                    <div class="lab-kpi-grid">
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Live Polling" : "Anlık Polling"}</div><div class="lab-kpi-val" id="m-cur-hz">0 Hz</div><div class="lab-kpi-sub" id="m-samples">0 ${en ? "events" : "örnek"}</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Peak Polling" : "Tepe Polling"}</div><div class="lab-kpi-val" id="m-peak-hz">0 Hz</div><div class="lab-kpi-sub" id="m-interval">-- ms</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Clicks (L/M/R)" : "Tıklama (Sol/Orta/Sağ)"}</div><div class="lab-kpi-val" id="m-clicks">0 / 0 / 0</div><div class="lab-kpi-sub" id="m-last-dt">${en ? "Last Δ:" : "Son Δ:"} -- ms</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Faulty Double-Clicks" : "Hatalı Çift Tık"}</div><div class="lab-kpi-val" id="m-faults">0 / 0 / 0</div><div class="lab-kpi-sub" id="m-min-dt">${en ? "Min Δ:" : "Min Δ:"} -- ms</div></div>
                    </div>
                </div>`;
            bindKeyboardTest();
            bindMousePad();
            return;
        }

        if (labState.hwTab === "audio") {
            pane.innerHTML = `
                <div class="lab-card">
                    <div class="lab-card-head">
                        <div>
                            <div class="metro-micro" style="color:var(--accent-light);">${en ? "Web Audio Stereo & Frequency Sweep" : "Web Audio Stereo Kanal & Frekans Taraması"}</div>
                            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;">${en ? "Test Left/Right speaker channels, fixed tones, or a 20 Hz → 20 kHz logarithmic sweep." : "Sol/Sağ hoparlör kanallarını, sabit tonları veya 20 Hz → 20 kHz logaritmik frekans taramasını test edin."}</p>
                        </div>
                        <span class="source-badge" id="audio-status-lbl">${en ? "Stopped" : "Durduruldu"}</span>
                    </div>
                    <div class="row-center flex-wrap" style="gap:8px;margin-bottom:12px;">
                        <button type="button" class="metro-btn-primary" onclick="SEB_LAB.playTone('left')">◀ ${en ? "Left (L)" : "Sol Kanal (L)"}</button>
                        <button type="button" class="metro-btn-primary" onclick="SEB_LAB.playTone('center')">◉ ${en ? "Center (L+R)" : "Orta (L+R)"}</button>
                        <button type="button" class="metro-btn-primary" onclick="SEB_LAB.playTone('right')">${en ? "Right (R)" : "Sağ Kanal (R)"} ▶</button>
                        <button type="button" class="metro-flat-btn" onclick="SEB_LAB.startSweep(10)">〰 ${en ? "20 Hz → 20 kHz Sweep (10s)" : "20 Hz → 20 kHz Tarama (10 sn)"}</button>
                        <button type="button" class="metro-btn-danger" onclick="SEB_LAB.stopAudio()">■ ${en ? "Stop" : "Durdur"}</button>
                    </div>
                    <div class="lab-form-grid">
                        <div class="lab-field">
                            <label>${en ? "Frequency:" : "Frekans:"} <strong id="audio-freq-lbl">${labState.audioFreq} Hz</strong></label>
                            <input type="range" min="20" max="20000" step="10" value="${labState.audioFreq}" style="width:100%;accent-color:var(--accent);" oninput="SEB_LAB.setAudioFreq(this.value)">
                            <div class="row-center flex-wrap" style="gap:4px;margin-top:5px;">
                                ${[100, 440, 1000, 4000, 10000].map(f => `<button type="button" class="metro-flat-btn xs" onclick="SEB_LAB.setAudioFreq(${f})">${f >= 1000 ? (f / 1000) + "k" : f}Hz</button>`).join("")}
                            </div>
                        </div>
                        <div class="lab-field">
                            <label>${en ? "Volume (Safe):" : "Ses Seviyesi:"} <strong id="audio-vol-lbl">${Math.round(labState.audioVol * 100)}%</strong></label>
                            <input type="range" min="1" max="80" step="1" value="${Math.round(labState.audioVol * 100)}" style="width:100%;accent-color:var(--accent);" oninput="SEB_LAB.setAudioVol(this.value)">
                        </div>
                        <div class="lab-field">
                            <label>${en ? "Waveform" : "Dalga Formu"}</label>
                            <select class="metro-select" onchange="SEB_LAB.setAudioWave(this.value)">
                                <option value="sine" ${labState.audioWave === "sine" ? "selected" : ""}>Sine (${en ? "Pure" : "Saf Sinüs"})</option>
                                <option value="triangle" ${labState.audioWave === "triangle" ? "selected" : ""}>Triangle (${en ? "Soft" : "Üçgen"})</option>
                                <option value="square" ${labState.audioWave === "square" ? "selected" : ""}>Square (${en ? "Sharp" : "Kare"})</option>
                            </select>
                        </div>
                    </div>
                    <div class="sweep-bar-track"><div id="sweep-bar-fill" class="sweep-bar-fill"></div></div>
                </div>

                <div class="lab-card">
                    <div class="lab-card-head">
                        <div>
                            <div class="metro-micro" style="color:var(--accent-light);">${en ? "Gamepad API — Buttons, Stick Drift & Vibration" : "Gamepad API — Tuşlar, Stick Drift & Titreşim"}</div>
                            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;">${en ? "Connect a controller and press any button to wake the browser Gamepad API." : "Bir oyun kolu bağlayın ve tarayıcı Gamepad API'sini uyandırmak için herhangi bir tuşa basın."}</p>
                        </div>
                        <div class="row-center flex-wrap">
                            <button type="button" class="metro-flat-btn" onclick="SEB_LAB.vibrateGamepad(250, 0.35, 0.2)">📳 ${en ? "Light Rumble" : "Hafif Titreşim"}</button>
                            <button type="button" class="metro-btn-primary" onclick="SEB_LAB.vibrateGamepad(500, 1.0, 0.8)">📳 ${en ? "Strong Rumble" : "Güçlü Titreşim"}</button>
                        </div>
                    </div>
                    <div id="gp-status-box" class="mono-sm" style="color:var(--accent-light);margin-bottom:8px;">${en ? "Waiting for controller input..." : "Oyun kolu bekleniyor (herhangi bir tuşa basın)..."}</div>
                    <div class="gp-sticks-row">
                        <div class="gp-stick-box">
                            <div class="gp-stick-pad"><div id="gp-dot-l" class="gp-stick-dot"></div></div>
                            <div class="mono-sm" id="gp-lbl-l">L: 0.000, 0.000</div>
                        </div>
                        <div class="gp-stick-box">
                            <div class="gp-stick-pad"><div id="gp-dot-r" class="gp-stick-dot"></div></div>
                            <div class="mono-sm" id="gp-lbl-r">R: 0.000, 0.000</div>
                        </div>
                        <div class="min-w-0" style="flex:1;">
                            <div class="mono-sm" id="gp-drift-lbl" style="opacity:0.82;">${en ? "Drift check: connect a gamepad" : "Drift kontrolü: kol bağlayın"}</div>
                        </div>
                    </div>
                    <div id="gp-btn-grid" class="gp-btn-grid"></div>
                </div>`;
            startGamepadPoll();
        }
    }

    /* --- Ölü Piksel Tam Ekran --- */
    function onDeadPixelKey(e) {
        if (!labState.dpActive) return;
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            stopDeadPixel();
        } else if (e.key === " " || e.key === "ArrowRight" || e.key === "Enter") {
            e.preventDefault();
            stepDeadPixel(1);
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            stepDeadPixel(-1);
        }
    }

    function updateDeadPixelOverlay() {
        const ov = $("dp-fullscreen-overlay");
        if (!ov) return;
        const col = DP_COLORS[labState.dpIndex % DP_COLORS.length];
        ov.style.background = col.hex;
        const lbl = $("dp-hud-label");
        if (lbl) lbl.textContent = `${isEn() ? col.nameEn : col.name} (${labState.dpIndex + 1}/${DP_COLORS.length})`;
    }

    function stepDeadPixel(delta) {
        labState.dpIndex = (labState.dpIndex + delta + DP_COLORS.length) % DP_COLORS.length;
        updateDeadPixelOverlay();
    }

    function startDeadPixel(startIdx = 0) {
        stopDeadPixel();
        labState.dpActive = true;
        labState.dpIndex = startIdx % DP_COLORS.length;
        const en = isEn();
        const ov = document.createElement("div");
        ov.id = "dp-fullscreen-overlay";
        ov.className = "dp-overlay";
        ov.innerHTML = `
            <div class="dp-hud" onclick="event.stopPropagation()">
                <span id="dp-hud-label"></span>
                <span>${esc(en ? "Click / Space: Next · Esc: Exit" : "Tıkla / Boşluk: Sonraki · Esc: Çık")}</span>
                <button type="button" class="metro-flat-btn xs" onclick="SEB_LAB.stopDeadPixel()">${esc(en ? "Exit" : "Çıkış")}</button>
            </div>`;
        ov.addEventListener("click", () => stepDeadPixel(1));
        document.body.appendChild(ov);
        updateDeadPixelOverlay();
        document.addEventListener("keydown", onDeadPixelKey, true);
        if (ov.requestFullscreen) ov.requestFullscreen().catch(() => {});
    }

    /* --- rAF Hz Ölçümü --- */
    function startHzMeter() {
        stopHzMeter();
        labState.hzRunning = true;
        labState.hzLast = 0;
        labState.hzDeltas = [];
        const en = isEn();
        const tick = now => {
            if (!labState.hzRunning || !$("hz-val")) { labState.hzRaf = 0; return; }
            if (labState.hzLast) {
                const dt = now - labState.hzLast;
                if (dt > 1 && dt < 250) {
                    labState.hzDeltas.push(dt);
                    if (labState.hzDeltas.length > 120) labState.hzDeltas.shift();
                    if (labState.hzDeltas.length >= 6) {
                        const avg = labState.hzDeltas.reduce((a, b) => a + b, 0) / labState.hzDeltas.length;
                        const min = Math.min(...labState.hzDeltas);
                        const max = Math.max(...labState.hzDeltas);
                        const hz = 1000 / avg;
                        $("hz-val").textContent = `${hz.toFixed(1)} Hz`;
                        if ($("hz-ms")) $("hz-ms").textContent = `${avg.toFixed(2)} ms`;
                        if ($("hz-minmax")) $("hz-minmax").textContent = `${min.toFixed(1)} / ${max.toFixed(1)} ms`;
                        if ($("hz-samples")) $("hz-samples").textContent = `${labState.hzDeltas.length} ${en ? "frames" : "kare"}`;
                    }
                }
            }
            labState.hzLast = now;
            labState.hzRaf = requestAnimationFrame(tick);
        };
        labState.hzRaf = requestAnimationFrame(tick);
    }

    function toggleHzMeter() {
        startHzMeter();
    }

    /* --- Ghosting Şeridi --- */
    function startGhosting() {
        stopGhosting();
        const cvs = $("ghost-canvas");
        if (!cvs) return;
        const ctx = cvs.getContext("2d");
        labState.ghostLast = 0;
        const tick = now => {
            if (!labState.ghostRunning || !$("ghost-canvas")) { labState.ghostRaf = 0; return; }
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const w = cvs.clientWidth || 600;
            const h = cvs.clientHeight || 126;
            if (cvs.width !== Math.floor(w * dpr) || cvs.height !== Math.floor(h * dpr)) {
                cvs.width = Math.floor(w * dpr);
                cvs.height = Math.floor(h * dpr);
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const dt = labState.ghostLast ? Math.min((now - labState.ghostLast) / 1000, 0.05) : 0.016;
            labState.ghostLast = now;
            labState.ghostX = (labState.ghostX + labState.ghostSpeed * dt) % (w + 180);

            ctx.clearRect(0, 0, w, h);
            const laneColors = ["#22d3ee", "#f8fafc", "#f43f5e"];
            for (let lane = 0; lane < 3; lane++) {
                const y = lane * 42 + 8;
                for (let k = -1; k < 4; k++) {
                    const bx = ((labState.ghostX + k * 240) % (w + 180)) - 90;
                    ctx.fillStyle = laneColors[lane];
                    ctx.fillRect(bx, y, 42, 26);
                    ctx.fillStyle = "#0b1120";
                    ctx.fillRect(bx + 12, y + 6, 18, 14);
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(bx + 18, y + 10, 6, 6);
                }
            }
            labState.ghostRaf = requestAnimationFrame(tick);
        };
        labState.ghostRaf = requestAnimationFrame(tick);
    }

    function setGhostSpeed(val) {
        labState.ghostSpeed = Number(val) || 720;
    }

    function toggleGhosting() {
        labState.ghostRunning = !labState.ghostRunning;
        const btn = $("ghost-toggle-btn");
        if (btn) btn.textContent = labState.ghostRunning ? (isEn() ? "Pause" : "Duraklat") : (isEn() ? "Resume" : "Devam");
        if (labState.ghostRunning) startGhosting();
        else stopGhosting();
    }

    /* --- Klavye NKRO --- */
    function isShellShortcut(e) {
        const k = (e.key || "").toLowerCase();
        return ((e.ctrlKey || e.metaKey) && k === "k") || (e.altKey && (k === "c" || k === "a")) || e.key === "Escape";
    }

    function updateKbUi() {
        if ($("kb-held-cnt")) $("kb-held-cnt").textContent = String(labState.kbPressed.size);
        if ($("kb-max-nkro")) $("kb-max-nkro").textContent = String(labState.kbMaxNkro);
        if ($("kb-tested-cnt")) $("kb-tested-cnt").textContent = String(labState.kbTested.size);
        if ($("kb-last-key")) $("kb-last-key").textContent = labState.kbLast;
    }

    function onKbDown(e) {
        if (labState.activeModule !== "hwtest" || labState.hwTab !== "input") return;
        const tag = (e.target?.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") return;
        if (isShellShortcut(e)) return;
        e.preventDefault();

        labState.kbPressed.add(e.code);
        labState.kbTested.add(e.code);
        if (labState.kbPressed.size > labState.kbMaxNkro) labState.kbMaxNkro = labState.kbPressed.size;
        labState.kbLast = `${e.code} (${e.key === " " ? "Space" : e.key})`;

        const el = document.querySelector(`#kb-board .kb-key[data-code="${CSS.escape(e.code)}"]`);
        if (el) { el.classList.add("pressed", "tested"); }
        updateKbUi();
    }

    function onKbUp(e) {
        if (labState.activeModule !== "hwtest" || labState.hwTab !== "input") return;
        labState.kbPressed.delete(e.code);
        const el = document.querySelector(`#kb-board .kb-key[data-code="${CSS.escape(e.code)}"]`);
        if (el) el.classList.remove("pressed");
        updateKbUi();
    }

    function onKbBlur() {
        labState.kbPressed.clear();
        document.querySelectorAll("#kb-board .kb-key.pressed").forEach(el => el.classList.remove("pressed"));
        updateKbUi();
    }

    function bindKeyboardTest() {
        unbindKeyboardTest();
        labState.kbBound = true;
        window.addEventListener("keydown", onKbDown);
        window.addEventListener("keyup", onKbUp);
        window.addEventListener("blur", onKbBlur);
    }

    function resetKeyboard() {
        labState.kbPressed.clear();
        labState.kbTested.clear();
        labState.kbMaxNkro = 0;
        labState.kbLast = "—";
        document.querySelectorAll("#kb-board .kb-key").forEach(el => el.classList.remove("pressed", "tested"));
        updateKbUi();
    }

    /* --- Fare Polling Rate & Çift Tıklama --- */
    function bindMousePad() {
        const pad = $("mouse-test-pad");
        if (!pad) return;

        pad.addEventListener("pointermove", e => {
            const evs = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
            const now = performance.now();
            for (const item of evs) {
                const ts = item.timeStamp || now;
                labState.mouseMoveTimes.push(ts);
                labState.mouseSamples++;
            }
            const cutoff = (evs[evs.length - 1]?.timeStamp || now) - 1000;
            while (labState.mouseMoveTimes.length && labState.mouseMoveTimes[0] < cutoff) {
                labState.mouseMoveTimes.shift();
            }
            const hz = labState.mouseMoveTimes.length;
            labState.mouseCurHz = hz;
            if (hz > labState.mousePeakHz) labState.mousePeakHz = hz;
            if ($("m-cur-hz")) $("m-cur-hz").textContent = `${hz} Hz`;
            if ($("m-peak-hz")) $("m-peak-hz").textContent = `${labState.mousePeakHz} Hz`;
            if ($("m-samples")) $("m-samples").textContent = `${labState.mouseSamples} ${isEn() ? "events" : "örnek"}`;
            if ($("m-interval")) $("m-interval").textContent = hz > 0 ? `${(1000 / hz).toFixed(2)} ms` : "-- ms";
        });

        pad.addEventListener("mousedown", e => {
            e.preventDefault();
            const btn = e.button;
            if (btn < 0 || btn > 2) return;
            const now = performance.now();
            labState.mouseClickCounts[btn]++;
            if (labState.mouseLastClick[btn] > 0) {
                const dt = now - labState.mouseLastClick[btn];
                labState.mouseLastDelta = dt;
                if (labState.mouseMinDelta === null || dt < labState.mouseMinDelta) labState.mouseMinDelta = dt;
                if (dt < labState.mouseClickThreshold) {
                    labState.mouseFaults[btn]++;
                }
            }
            labState.mouseLastClick[btn] = now;
            updateMouseClickUi();
        });
    }

    function updateMouseClickUi() {
        const c = labState.mouseClickCounts;
        const f = labState.mouseFaults;
        const totalFaults = f[0] + f[1] + f[2];
        const en = isEn();
        if ($("m-clicks")) $("m-clicks").textContent = `${c[0]} / ${c[1]} / ${c[2]}`;
        if ($("m-faults")) $("m-faults").textContent = `${f[0]} / ${f[1]} / ${f[2]}`;
        if ($("m-last-dt")) $("m-last-dt").textContent = `${en ? "Last Δ:" : "Son Δ:"} ${labState.mouseLastDelta !== null ? labState.mouseLastDelta.toFixed(1) : "--"} ms`;
        if ($("m-min-dt")) $("m-min-dt").textContent = `${en ? "Min Δ:" : "Min Δ:"} ${labState.mouseMinDelta !== null ? labState.mouseMinDelta.toFixed(1) : "--"} ms`;
        const badge = $("mouse-fault-badge");
        if (badge) {
            badge.classList.toggle("warn", totalFaults > 0);
            badge.textContent = totalFaults > 0
                ? (en ? `⚠ ${totalFaults} faulty double-click(s) < ${labState.mouseClickThreshold} ms` : `⚠ ${totalFaults} hatalı çift tıklama algılandı (< ${labState.mouseClickThreshold} ms)`)
                : (en ? "No double-click fault detected" : "Çift tıklama arızası algılanmadı");
        }
    }

    function setMouseThreshold(v) {
        labState.mouseClickThreshold = Math.max(20, Math.min(200, Number(v) || 80));
    }

    function resetMouse() {
        labState.mouseMoveTimes = [];
        labState.mousePeakHz = 0;
        labState.mouseCurHz = 0;
        labState.mouseSamples = 0;
        labState.mouseLastClick = { 0: 0, 1: 0, 2: 0 };
        labState.mouseClickCounts = { 0: 0, 1: 0, 2: 0 };
        labState.mouseFaults = { 0: 0, 1: 0, 2: 0 };
        labState.mouseMinDelta = null;
        labState.mouseLastDelta = null;
        if ($("m-cur-hz")) $("m-cur-hz").textContent = "0 Hz";
        if ($("m-peak-hz")) $("m-peak-hz").textContent = "0 Hz";
        if ($("m-samples")) $("m-samples").textContent = `0 ${isEn() ? "events" : "örnek"}`;
        if ($("m-interval")) $("m-interval").textContent = "-- ms";
        updateMouseClickUi();
    }

    /* --- Web Audio Stereo & Frekans Taraması --- */
    function ensureAudioCtx() {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) {
            toast(isEn() ? "Web Audio API is not supported." : "Web Audio API desteklenmiyor.");
            return null;
        }
        if (!labState.audioCtx) labState.audioCtx = new Ctx();
        if (labState.audioCtx.state === "suspended") labState.audioCtx.resume().catch(() => {});
        return labState.audioCtx;
    }

    function playTone(chan = "center") {
        stopAudio();
        const ctx = ensureAudioCtx();
        if (!ctx) return;
        labState.audioChan = chan;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = labState.audioWave;
        osc.frequency.setValueAtTime(labState.audioFreq, ctx.currentTime);
        gain.gain.setValueAtTime(labState.audioVol, ctx.currentTime);

        if (typeof ctx.createStereoPanner === "function") {
            const pan = ctx.createStereoPanner();
            pan.pan.setValueAtTime(chan === "left" ? -1 : chan === "right" ? 1 : 0, ctx.currentTime);
            osc.connect(gain);
            gain.connect(pan);
            pan.connect(ctx.destination);
            labState.audioPan = pan;
        } else {
            osc.connect(gain);
            gain.connect(ctx.destination);
            labState.audioPan = null;
        }

        osc.start();
        labState.audioOsc = osc;
        labState.audioGain = gain;
        const chName = chan === "left" ? "L" : chan === "right" ? "R" : "L+R";
        if ($("audio-status-lbl")) $("audio-status-lbl").textContent = `▶ ${labState.audioFreq} Hz (${chName})`;
    }

    function startSweep(durationSec = 10) {
        stopAudio();
        const ctx = ensureAudioCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startF = 20, endF = 20000;
        const t0 = ctx.currentTime;
        osc.type = "sine";
        osc.frequency.setValueAtTime(startF, t0);
        osc.frequency.exponentialRampToValueAtTime(endF, t0 + durationSec);
        gain.gain.setValueAtTime(labState.audioVol, t0);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + durationSec);

        labState.audioOsc = osc;
        labState.audioGain = gain;
        labState.sweepActive = true;
        const wallStart = performance.now();

        const tick = () => {
            if (!labState.sweepActive) return;
            const p = Math.min(1, (performance.now() - wallStart) / (durationSec * 1000));
            const curHz = Math.round(startF * Math.pow(endF / startF, p));
            if ($("audio-status-lbl")) $("audio-status-lbl").textContent = `〰 ${curHz} Hz`;
            if ($("sweep-bar-fill")) $("sweep-bar-fill").style.width = `${(p * 100).toFixed(1)}%`;
            if (p < 1) labState.sweepRaf = requestAnimationFrame(tick);
            else stopAudio();
        };
        labState.sweepRaf = requestAnimationFrame(tick);
    }

    function setAudioFreq(val) {
        labState.audioFreq = Math.max(20, Math.min(20000, Number(val) || 440));
        if ($("audio-freq-lbl")) $("audio-freq-lbl").textContent = `${labState.audioFreq} Hz`;
        if (labState.audioOsc && labState.audioCtx && !labState.sweepActive) {
            labState.audioOsc.frequency.setValueAtTime(labState.audioFreq, labState.audioCtx.currentTime);
            const chName = labState.audioChan === "left" ? "L" : labState.audioChan === "right" ? "R" : "L+R";
            if ($("audio-status-lbl")) $("audio-status-lbl").textContent = `▶ ${labState.audioFreq} Hz (${chName})`;
        }
    }

    function setAudioVol(pct) {
        labState.audioVol = Math.max(0.01, Math.min(0.8, (Number(pct) || 20) / 100));
        if ($("audio-vol-lbl")) $("audio-vol-lbl").textContent = `${Math.round(labState.audioVol * 100)}%`;
        if (labState.audioGain && labState.audioCtx) {
            labState.audioGain.gain.setValueAtTime(labState.audioVol, labState.audioCtx.currentTime);
        }
    }

    function setAudioWave(w) {
        labState.audioWave = w || "sine";
        if (labState.audioOsc && !labState.sweepActive) labState.audioOsc.type = labState.audioWave;
    }

    /* --- Gamepad API --- */
    function getFirstGamepad() {
        const list = navigator.getGamepads ? navigator.getGamepads() : [];
        for (let i = 0; i < list.length; i++) {
            if (list[i]) return list[i];
        }
        return null;
    }

    function startGamepadPoll() {
        stopGamepadPoll();
        const en = isEn();
        const poll = () => {
            if (labState.activeModule !== "hwtest" || labState.hwTab !== "audio") { labState.gpRaf = 0; return; }
            const gp = getFirstGamepad();
            const statusBox = $("gp-status-box");
            const btnGrid = $("gp-btn-grid");
            if (gp && statusBox && btnGrid) {
                statusBox.textContent = `🎮 ${gp.id} (${gp.buttons.length} ${en ? "btns" : "tuş"}, ${gp.axes.length} ${en ? "axes" : "eksen"})`;
                const lx = gp.axes[0] || 0, ly = gp.axes[1] || 0;
                const rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
                const dl = $("gp-dot-l"), dr = $("gp-dot-r");
                if (dl) { dl.style.left = `${50 + lx * 44}%`; dl.style.top = `${50 + ly * 44}%`; }
                if (dr) { dr.style.left = `${50 + rx * 44}%`; dr.style.top = `${50 + ry * 44}%`; }
                if ($("gp-lbl-l")) $("gp-lbl-l").textContent = `L: ${lx.toFixed(3)}, ${ly.toFixed(3)}`;
                if ($("gp-lbl-r")) $("gp-lbl-r").textContent = `R: ${rx.toFixed(3)}, ${ry.toFixed(3)}`;
                const magL = Math.hypot(lx, ly), magR = Math.hypot(rx, ry);
                const driftLbl = $("gp-drift-lbl");
                if (driftLbl) {
                    const warn = magL > 0.08 || magR > 0.08;
                    driftLbl.style.color = warn ? "#fca5a5" : "#a7f3d0";
                    driftLbl.textContent = `${en ? "Stick magnitude" : "Sapma şiddeti"} — L: ${magL.toFixed(3)} · R: ${magR.toFixed(3)} ${warn ? (en ? "(Active / Possible drift if untouched)" : "(Hareketli / Bırakıldığında böyleyse drift olabilir)") : (en ? "(Centered OK)" : "(Merkezde OK)")}`;
                }
                if (btnGrid.children.length !== gp.buttons.length) {
                    btnGrid.innerHTML = gp.buttons.map((_, idx) => `<div class="gp-btn-pill" id="gp-b-${idx}">B${idx}</div>`).join("");
                }
                gp.buttons.forEach((b, idx) => {
                    const el = $(`gp-b-${idx}`);
                    if (!el) return;
                    el.classList.toggle("active", b.pressed || b.value > 0.1);
                    el.textContent = b.value > 0 && b.value < 1 ? `B${idx} ${(b.value * 100).toFixed(0)}%` : `B${idx}`;
                });
            }
            labState.gpRaf = requestAnimationFrame(poll);
        };
        labState.gpRaf = requestAnimationFrame(poll);
    }

    function vibrateGamepad(duration = 350, strong = 0.8, weak = 0.5) {
        const gp = getFirstGamepad();
        if (!gp) return toast(isEn() ? "No gamepad connected." : "Bağlı oyun kolu bulunamadı.");
        const act = gp.vibrationActuator || (gp.hapticActuators && gp.hapticActuators[0]);
        if (act && typeof act.playEffect === "function") {
            act.playEffect("dual-rumble", { startDelay: 0, duration, weakMagnitude: weak, strongMagnitude: strong })
                .then(() => toast(isEn() ? "Vibration triggered." : "Titreşim testi gönderildi."))
                .catch(() => toast(isEn() ? "Vibration failed on this controller." : "Bu kolda titreşim çalıştırılamadı."));
        } else if (act && typeof act.pulse === "function") {
            act.pulse(strong, duration);
            toast(isEn() ? "Vibration triggered." : "Titreşim testi gönderildi.");
        } else {
            toast(isEn() ? "This browser/controller does not expose vibration." : "Bu tarayıcı veya oyun kolu titreşim API'sini desteklemiyor.");
        }
    }

    /* =================================================================
       4. ATÖLYE, SAC METAL & CAD (#cadlab)
       ================================================================= */
    function renderCadLab(container, crumb) {
        cleanup();
        labState.activeModule = "cadlab";
        const en = isEn();
        if (crumb) crumb.textContent = en ? "WORKSHOP & CAD LAB" : "ATÖLYE & CAD LAB";

        const tabs = [
            { id: "sheet",  lbl: en ? "📐 Sheet Metal, Bend & Cost" : "📐 Sac Ağırlığı, Büküm & Kesim" },
            { id: "thread", lbl: en ? "🔩 M3–M24 Metric Thread Table" : "🔩 M3–M24 Metrik Vida Tablosu" },
            { id: "viewer", lbl: en ? "🧊 2D DXF & 3D STL Viewer" : "🧊 2D DXF & 3D STL Önizleyici" }
        ];

        container.innerHTML = `
            <div class="lab-subtabs" role="tablist">
                ${tabs.map(tb => `
                    <button type="button" class="filter-pill ${labState.cadTab === tb.id ? "active" : ""}"
                            onclick="SEB_LAB.switchCadTab('${tb.id}')">${esc(tb.lbl)}</button>`).join("")}
            </div>
            <div id="cadlab-pane"></div>`;

        renderCadTabPane();
    }

    function switchCadTab(tabId) {
        disposeCadViewer();
        labState.cadTab = tabId;
        const c = $("subpage-content"), crumb = $("breadcrumb-section");
        if (c && labState.activeModule === "cadlab") renderCadLab(c, crumb);
    }

    function renderCadTabPane() {
        const pane = $("cadlab-pane");
        if (!pane) return;
        const en = isEn();

        if (labState.cadTab === "sheet") {
            pane.innerHTML = `
                <div class="lab-card">
                    <div class="lab-card-head">
                        <span class="metro-micro" style="color:var(--accent-light);">${en ? "1. Sheet Metal Plate Weight" : "1. Sac Plaka Ağırlık Hesabı"}</span>
                        <span class="corner-badge">S235 · 304 · 316 · Alu</span>
                    </div>
                    <div class="lab-form-grid">
                        <div class="lab-field">
                            <label>${en ? "Material" : "Malzeme"}</label>
                            <select class="metro-select" onchange="SEB_LAB.setCadVal('materialId', this.value)">
                                ${MATERIALS.map(m => `<option value="${m.id}" ${labState.materialId === m.id ? "selected" : ""}>${esc(en ? m.nameEn : m.name)} (${m.density} g/cm³)</option>`).join("")}
                            </select>
                        </div>
                        <div class="lab-field"><label>${en ? "Width (mm)" : "En (mm)"}</label><input type="number" min="1" step="1" class="metro-input mono-sm" value="${labState.plateW}" oninput="SEB_LAB.setCadNum('plateW', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Length (mm)" : "Boy (mm)"}</label><input type="number" min="1" step="1" class="metro-input mono-sm" value="${labState.plateH}" oninput="SEB_LAB.setCadNum('plateH', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Thickness t (mm)" : "Kalınlık t (mm)"}</label><input type="number" min="0.2" step="0.1" class="metro-input mono-sm" value="${labState.plateT}" oninput="SEB_LAB.setCadNum('plateT', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Quantity" : "Adet"}</label><input type="number" min="1" step="1" class="metro-input mono-sm" value="${labState.plateQty}" oninput="SEB_LAB.setCadNum('plateQty', this.value)"></div>
                    </div>
                    <div class="lab-kpi-grid" id="cad-plate-kpis"></div>
                </div>

                <div class="lab-card">
                    <div class="lab-card-head">
                        <span class="metro-micro" style="color:var(--accent-light);">${en ? "2. V-Die Bending & K-Factor Flat Pattern" : "2. Büküm V-Kalıp & K-Faktörü Açınım Hesabı"}</span>
                        <span class="corner-badge">BA · OSSB · BD</span>
                    </div>
                    <div class="lab-form-grid">
                        <div class="lab-field"><label>${en ? "Flange 1 L1 (mm)" : "Flanş 1 L1 (mm)"}</label><input type="number" min="1" step="0.5" class="metro-input mono-sm" value="${labState.flange1}" oninput="SEB_LAB.setCadNum('flange1', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Flange 2 L2 (mm)" : "Flanş 2 L2 (mm)"}</label><input type="number" min="1" step="0.5" class="metro-input mono-sm" value="${labState.flange2}" oninput="SEB_LAB.setCadNum('flange2', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Bend Angle α (°)" : "Büküm Açısı α (°)"}</label><input type="number" min="1" max="175" step="1" class="metro-input mono-sm" value="${labState.bendAngle}" oninput="SEB_LAB.setCadNum('bendAngle', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Inner Radius R (mm)" : "İç Yarıçap R (mm)"}</label><input type="number" min="0.1" step="0.1" class="metro-input mono-sm" value="${labState.bendRadius}" oninput="SEB_LAB.setCadNum('bendRadius', this.value)"></div>
                        <div class="lab-field"><label>${en ? "K-Factor (0.2–0.5)" : "K-Faktörü (0.2–0.5)"}</label><input type="number" min="0.2" max="0.5" step="0.01" class="metro-input mono-sm" value="${labState.bendK}" oninput="SEB_LAB.setCadNum('bendK', this.value)"></div>
                    </div>
                    <div class="lab-kpi-grid" id="cad-bend-kpis"></div>
                </div>

                <div class="lab-card">
                    <div class="lab-card-head">
                        <span class="metro-micro" style="color:var(--accent-light);">${en ? "3. Laser / Plasma Cut Time & Cost Estimate" : "3. Kesim Süresi & Maliyet Tahmini (Kullanıcı Girişli)"}</span>
                        <button type="button" class="metro-flat-btn xs" onclick="SEB_LAB.syncPerimeterToCut()">${en ? "Use Plate Perimeter" : "Plaka Çevresini Al"}</button>
                    </div>
                    <div class="lab-form-grid">
                        <div class="lab-field"><label>${en ? "Cut Length (mm)" : "Kesim Boyu (mm)"}</label><input type="number" id="cad-cut-len" min="1" step="10" class="metro-input mono-sm" value="${labState.cutLenMm}" oninput="SEB_LAB.setCadNum('cutLenMm', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Pierces (count)" : "Patlatma / Delik (adet)"}</label><input type="number" min="0" step="1" class="metro-input mono-sm" value="${labState.pierceCount}" oninput="SEB_LAB.setCadNum('pierceCount', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Pierce Time (s)" : "Patlatma Süresi (sn)"}</label><input type="number" min="0" step="0.1" class="metro-input mono-sm" value="${labState.pierceSec}" oninput="SEB_LAB.setCadNum('pierceSec', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Cut Speed (mm/min)" : "Kesim Hızı (mm/dk)"}</label><input type="number" min="10" step="50" class="metro-input mono-sm" value="${labState.cutSpeedMmMin}" oninput="SEB_LAB.setCadNum('cutSpeedMmMin', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Machine Rate (TL/min)" : "Makine Birim (TL/dk)"}</label><input type="number" min="0" step="1" class="metro-input mono-sm" value="${labState.cutRateTlMin}" oninput="SEB_LAB.setCadNum('cutRateTlMin', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Material Price (TL/kg)" : "Sac Birim (TL/kg)"}</label><input type="number" min="0" step="1" class="metro-input mono-sm" value="${labState.matPriceTlKg}" oninput="SEB_LAB.setCadNum('matPriceTlKg', this.value)"></div>
                        <div class="lab-field"><label>${en ? "Setup / Prep (TL)" : "Kurulum / İşçilik (TL)"}</label><input type="number" min="0" step="5" class="metro-input mono-sm" value="${labState.setupCostTl}" oninput="SEB_LAB.setCadNum('setupCostTl', this.value)"></div>
                    </div>
                    <div class="lab-kpi-grid" id="cad-cost-kpis"></div>
                </div>`;
            recalcCadSheet();
            return;
        }

        if (labState.cadTab === "thread") {
            pane.innerHTML = `
                <div class="lab-card">
                    <div class="lab-card-head">
                        <div>
                            <div class="metro-micro" style="color:var(--accent-light);">${en ? "ISO Metric Coarse Threads (M3 – M24)" : "M3–M24 Metrik Vida Diş Dibi Matkap Çapı Tablosu"}</div>
                            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;">${en ? "Standard coarse pitch tap drill, medium clearance hole, and hex wrench size." : "Standart kaba diş hatvesi, kılavuz öncesi diş dibi matkap çapı, geçme delik ve anahtar ağzı."}</p>
                        </div>
                        <input type="search" class="metro-input" style="max-width:220px;" placeholder="${esc(en ? "Filter (e.g. M8, 6.8)..." : "Filtrele (ör. M8, 6.8)...")}" value="${esc(labState.threadQuery)}" oninput="SEB_LAB.filterThreads(this.value)">
                    </div>
                    <div class="ev-compare-wrap" style="margin-top:8px;">
                        <table class="ev-compare-table">
                            <thead>
                                <tr>
                                    <th>${en ? "Thread" : "Metrik"}</th>
                                    <th>${en ? "Pitch (mm)" : "Hatve (mm)"}</th>
                                    <th>${en ? "Tap Drill (mm)" : "Diş Dibi Matkap (mm)"}</th>
                                    <th>${en ? "Clearance Hole (mm)" : "Geçme Delik (mm)"}</th>
                                    <th>${en ? "Hex Wrench (mm)" : "Anahtar Ağzı (mm)"}</th>
                                </tr>
                            </thead>
                            <tbody id="cad-thread-tbody"></tbody>
                        </table>
                    </div>
                </div>`;
            renderThreadRows();
            return;
        }

        if (labState.cadTab === "viewer") {
            pane.innerHTML = `
                <div class="lab-card">
                    <div class="lab-card-head">
                        <div>
                            <div class="metro-micro" style="color:var(--accent-light);">${en ? "Zero-Install 2D DXF & 3D STL Viewer" : "Kurulumsuz 2D DXF & 3D STL Önizleyici"}</div>
                            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;">${en ? "Libraries (dxf-viewer & three.js) are lazy-loaded only when this tab opens. Files stay 100% local in your browser." : "Kütüphaneler (dxf-viewer & three.js) yalnızca bu sekme açıldığında dinamik yüklenir. Dosyalar tarayıcı dışına çıkmaz."}</p>
                        </div>
                        <div class="row-center flex-wrap">
                            <span class="source-badge" id="cad-lib-badge">${en ? "Loading CDN..." : "CDN Yükleniyor..."}</span>
                            <button type="button" class="metro-flat-btn xs" id="cad-wire-btn" style="display:none;" onclick="SEB_LAB.toggleStlWireframe()">Wireframe</button>
                            <button type="button" class="metro-flat-btn xs" onclick="SEB_LAB.retryCadLibs()">↻ ${en ? "Reload CDN" : "CDN Yenile"}</button>
                        </div>
                    </div>

                    <div id="cad-cdn-warn" class="hidden"></div>

                    <label class="cad-dropzone" id="cad-dropzone" style="display:block;">
                        <input type="file" id="cad-file-input" accept=".dxf,.stl" style="display:none;" onchange="SEB_LAB.handleCadFileInput(this.files)">
                        <div style="font-weight:600;font-size:0.95rem;">📂 ${en ? "Drop a .DXF (2D) or .STL (3D) file here, or click to select" : ".DXF (2D) veya .STL (3D) dosyasını buraya sürükleyip bırakın ya da tıklayın"}</div>
                        <div class="mono-sm" style="opacity:0.74;margin-top:4px;">${en ? "Reads outer bounding box (X / Y / Z mm) automatically · Drag to orbit/pan, scroll to zoom" : "Dış ölçüleri (X / Y / Z mm) otomatik okur · Sürükleyerek döndürün/kaydırın, tekerlekle yakınlaştırın"}</div>
                    </label>

                    <div class="lab-kpi-grid" id="cad-dims-kpis">
                        <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "File" : "Dosya"}</div><div class="lab-kpi-val" id="cad-dim-file" style="font-size:0.88rem;">—</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">X (${en ? "Width" : "Genişlik"})</div><div class="lab-kpi-val" id="cad-dim-x">-- mm</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">Y (${en ? "Depth / Height" : "Derinlik / Boy"})</div><div class="lab-kpi-val" id="cad-dim-y">-- mm</div></div>
                        <div class="lab-kpi"><div class="lab-kpi-lbl">Z (${en ? "Height" : "Yükseklik"})</div><div class="lab-kpi-val" id="cad-dim-z">-- mm</div><div class="lab-kpi-sub" id="cad-dim-extra"></div></div>
                    </div>

                    <div id="cad-stage" class="cad-stage">
                        <div class="cad-stage-empty" id="cad-stage-empty">
                            <span style="font-size:1.8rem;">🧊</span>
                            <span>${en ? "No CAD file loaded yet. Drop a .dxf or .stl file above." : "Henüz CAD dosyası yüklenmedi. Yukarıya .dxf veya .stl dosyası bırakın."}</span>
                        </div>
                    </div>
                </div>`;
            bindCadDropzone();
            ensureCadViewerLibraries();
        }
    }

    function setCadVal(key, val) {
        labState[key] = val;
        recalcCadSheet();
    }

    function setCadNum(key, val) {
        const n = parseFloat(val);
        labState[key] = isNaN(n) ? 0 : Math.max(0, n);
        recalcCadSheet();
    }

    function syncPerimeterToCut() {
        const perim = Math.round(2 * (labState.plateW + labState.plateH));
        labState.cutLenMm = perim;
        if ($("cad-cut-len")) $("cad-cut-len").value = String(perim);
        recalcCadSheet();
        toast(isEn() ? `Cut length synced: ${perim} mm` : `Kesim boyu plaka çevresine eşitlendi: ${perim} mm`);
    }

    function recalcCadSheet() {
        const en = isEn();
        const mat = MATERIALS.find(m => m.id === labState.materialId) || MATERIALS[0];
        const w = Math.max(0, labState.plateW);
        const h = Math.max(0, labState.plateH);
        const t = Math.max(0.1, labState.plateT);
        const qty = Math.max(1, Math.round(labState.plateQty || 1));

        // 1) Plaka Ağırlığı
        const areaM2 = (w * h) / 1e6;
        const perimM = (2 * (w + h)) / 1000;
        const unitKg = areaM2 * t * mat.density; // m² * mm * (g/cm³) = kg
        const totalKg = unitKg * qty;

        const plateSlot = $("cad-plate-kpis");
        if (plateSlot) {
            plateSlot.innerHTML = `
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Unit Weight" : "Tek Parça Ağırlık"}</div><div class="lab-kpi-val">${unitKg.toFixed(3)} kg</div><div class="lab-kpi-sub">${esc(en ? mat.nameEn : mat.name)}</div></div>
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Total Weight" : "Toplam Ağırlık"} (${qty}x)</div><div class="lab-kpi-val">${totalKg.toFixed(2)} kg</div><div class="lab-kpi-sub">${(totalKg * 1000).toFixed(0)} g</div></div>
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Surface Area" : "Yüzey Alanı"}</div><div class="lab-kpi-val">${areaM2.toFixed(3)} m²</div><div class="lab-kpi-sub">${en ? "Total:" : "Toplam:"} ${(areaM2 * qty).toFixed(2)} m²</div></div>
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Perimeter" : "Dış Çevre"}</div><div class="lab-kpi-val">${perimM.toFixed(2)} m</div><div class="lab-kpi-sub">${Math.round(perimM * 1000)} mm</div></div>`;
        }

        // 2) Büküm V-Kalıp & K-Faktörü
        const angleDeg = Math.max(1, Math.min(175, labState.bendAngle || 90));
        const angleRad = (angleDeg * Math.PI) / 180;
        const R = Math.max(0.1, labState.bendRadius || t);
        const K = Math.max(0.2, Math.min(0.5, labState.bendK || 0.38));
        const L1 = Math.max(0, labState.flange1 || 0);
        const L2 = Math.max(0, labState.flange2 || 0);

        const recV = Math.max(6, Math.round(t * mat.vMul));
        const minFlange = 0.7 * recV;
        const BA = angleRad * (R + K * t);
        const OSSB = Math.tan(angleRad / 2) * (R + t);
        const BD = 2 * OSSB - BA;
        const flatLen = Math.max(0, L1 + L2 - BD);
        // Yaklaşık hava büküm kuvveti (kN/m): F ≈ (1.33 * Rm * t² * 1000) / (V * 1000) = 1.33 * Rm * t² / V (kN/m)
        const forceKnM = recV > 0 ? (1.33 * mat.tensileMpa * t * t) / recV : 0;

        const bendSlot = $("cad-bend-kpis");
        if (bendSlot) {
            bendSlot.innerHTML = `
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Flat Length (L_flat)" : "Düz Açınım Boyu"}</div><div class="lab-kpi-val">${flatLen.toFixed(2)} mm</div><div class="lab-kpi-sub">L1 + L2 − BD</div></div>
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Bend Allowance (BA)" : "Büküm Payı (BA)"}</div><div class="lab-kpi-val">${BA.toFixed(2)} mm</div><div class="lab-kpi-sub">OSSB: ${OSSB.toFixed(2)} · BD: ${BD.toFixed(2)} mm</div></div>
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Suggested V-Die" : "Önerilen V-Kalıp"}</div><div class="lab-kpi-val">V${recV} (${mat.vMul}×t)</div><div class="lab-kpi-sub">${en ? "Min flange:" : "Min flanş:"} ~${minFlange.toFixed(1)} mm</div></div>
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Approx. Bending Force" : "Yaklaşık Büküm Kuvveti"}</div><div class="lab-kpi-val">${forceKnM.toFixed(1)} kN/m</div><div class="lab-kpi-sub">~${(forceKnM / 9.81).toFixed(1)} ton/m</div></div>`;
        }

        // 3) Kesim Süresi & Maliyet
        const cutLen = Math.max(0, labState.cutLenMm || 0);
        const cutSpeed = Math.max(1, labState.cutSpeedMmMin || 1);
        const cutMinPerPart = cutLen / cutSpeed;
        const pierceMinPerPart = ((labState.pierceCount || 0) * (labState.pierceSec || 0)) / 60;
        const totalMin = (cutMinPerPart + pierceMinPerPart) * qty;
        const totalSec = Math.round(totalMin * 60);
        const mins = Math.floor(totalSec / 60);
        const secs = totalSec % 60;

        const matCost = totalKg * (labState.matPriceTlKg || 0);
        const cutCost = totalMin * (labState.cutRateTlMin || 0);
        const setupCost = labState.setupCostTl || 0;
        const grandTotal = matCost + cutCost + setupCost;

        const costSlot = $("cad-cost-kpis");
        if (costSlot) {
            costSlot.innerHTML = `
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Total Cut Time" : "Toplam Kesim Süresi"}</div><div class="lab-kpi-val">${mins} ${en ? "m" : "dk"} ${secs} ${en ? "s" : "sn"}</div><div class="lab-kpi-sub">${en ? "Per part:" : "Parça başı:"} ${((cutMinPerPart + pierceMinPerPart) * 60).toFixed(1)} sn</div></div>
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Material Cost" : "Malzeme Maliyeti"}</div><div class="lab-kpi-val">${matCost.toFixed(2)} TL</div><div class="lab-kpi-sub">${totalKg.toFixed(2)} kg × ${labState.matPriceTlKg} TL</div></div>
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Cutting + Setup" : "Kesim + Kurulum"}</div><div class="lab-kpi-val">${(cutCost + setupCost).toFixed(2)} TL</div><div class="lab-kpi-sub">${en ? "Cut:" : "Kesim:"} ${cutCost.toFixed(2)} + ${setupCost.toFixed(0)} TL</div></div>
                <div class="lab-kpi"><div class="lab-kpi-lbl">${en ? "Estimated Total" : "Tahmini Toplam"}</div><div class="lab-kpi-val">${grandTotal.toFixed(2)} TL</div><div class="lab-kpi-sub">${en ? "Per part:" : "Adet başı:"} ${(grandTotal / qty).toFixed(2)} TL</div></div>`;
        }
    }

    function filterThreads(q) {
        labState.threadQuery = String(q || "");
        renderThreadRows();
    }

    function renderThreadRows() {
        const tbody = $("cad-thread-tbody");
        if (!tbody) return;
        const q = labState.threadQuery.trim().toLowerCase();
        const rows = METRIC_THREADS.filter(r => !q || `${r.m} ${r.pitch} ${r.tapDrill} ${r.clearDrill} ${r.wrench}`.toLowerCase().includes(q));
        tbody.innerHTML = rows.map(r => `
            <tr>
                <td><strong>${esc(r.m)}</strong></td>
                <td class="mono-sm">${r.pitch.toFixed(2).replace(/0$/, "")} mm</td>
                <td class="mono-cell">Ø ${r.tapDrill.toFixed(1)} mm</td>
                <td class="mono-sm">Ø ${r.clearDrill.toFixed(1)} mm</td>
                <td class="mono-sm">${r.wrench} mm</td>
            </tr>`).join("");
    }

    /* --- 2D DXF (dxf-viewer) & 3D STL (three.js) Dinamik Yükleme & Önizleyici --- */
    async function ensureCadViewerLibraries() {
        const en = isEn();
        const badge = $("cad-lib-badge");
        const warnBox = $("cad-cdn-warn");
        if (badge) { badge.textContent = en ? "Loading CDN..." : "CDN Yükleniyor..."; badge.classList.remove("live"); }
        if (warnBox) { warnBox.className = "hidden"; warnBox.textContent = ""; }

        labState.cadLibsState = "loading";
        const errors = [];

        const [threeRes, dxfRes] = await Promise.allSettled([
            loadScriptOnce(THREE_CDN, { timeoutMs: 12000 }),
            loadScriptOnce(DXF_VIEWER_CDN, { module: true, timeoutMs: 12000 })
        ]);

        const threeOk = threeRes.status === "fulfilled" && typeof window.THREE !== "undefined";
        if (!threeOk) errors.push("three.js (3D STL)");

        let dxfOk = false;
        if (dxfRes.status === "fulfilled" && dxfRes.value) {
            const ctor = dxfRes.value.DxfViewer || dxfRes.value.default?.DxfViewer || dxfRes.value.default;
            if (typeof ctor === "function") {
                labState.dxfViewerCtor = ctor;
                dxfOk = true;
            }
        }
        if (!dxfOk) errors.push("dxf-viewer (2D DXF)");

        if (labState.activeModule !== "cadlab" || labState.cadTab !== "viewer") return;

        if (threeOk && dxfOk) {
            labState.cadLibsState = "ready";
            if (badge) { badge.textContent = "three.js + dxf-viewer ✓"; badge.classList.add("live"); }
        } else if (threeOk || dxfOk) {
            labState.cadLibsState = "partial";
            if (badge) badge.textContent = en ? "Partial CDN" : "Kısmi CDN";
            if (warnBox) {
                warnBox.className = "cad-warn-banner";
                warnBox.innerHTML = esc(en
                    ? `Warning: Could not load ${errors.join(", ")} from CDN (offline or blocked). The other format remains usable.`
                    : `Uyarı: ${errors.join(", ")} kütüphanesi CDN üzerinden yüklenemedi (çevrimdışı veya ağ/reklam engelleyici). Diğer format çalışmaya devam eder.`);
            }
        } else {
            labState.cadLibsState = "error";
            if (badge) badge.textContent = en ? "CDN Unreachable" : "CDN Erişilemedi";
            if (warnBox) {
                warnBox.className = "cad-warn-banner err";
                warnBox.innerHTML = esc(en
                    ? "CDN Warning: Neither three.js nor dxf-viewer could be loaded from jsDelivr CDN. Check your internet connection or ad-blocker, then click Reload CDN."
                    : "CDN Uyarısı: three.js ve dxf-viewer kütüphaneleri jsDelivr CDN üzerinden yüklenemedi. İnternet bağlantınızı veya engelleyicinizi kontrol edip 'CDN Yenile' düğmesine tıklayın.");
            }
        }
    }

    function retryCadLibs() {
        scriptCache.delete(THREE_CDN);
        scriptCache.delete(DXF_VIEWER_CDN);
        labState.dxfViewerCtor = null;
        ensureCadViewerLibraries();
    }

    function bindCadDropzone() {
        const dz = $("cad-dropzone");
        if (!dz) return;
        ["dragenter", "dragover"].forEach(ev => dz.addEventListener(ev, e => {
            e.preventDefault();
            dz.classList.add("dragover");
        }));
        ["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, e => {
            e.preventDefault();
            dz.classList.remove("dragover");
        }));
        dz.addEventListener("drop", e => {
            if (e.dataTransfer?.files?.length) handleCadFileInput(e.dataTransfer.files);
        });
    }

    function setCadDimsUi(name, x, y, z, extra = "") {
        if ($("cad-dim-file")) $("cad-dim-file").textContent = name || "—";
        if ($("cad-dim-x")) $("cad-dim-x").textContent = x !== null ? `${x.toFixed(2)} mm` : "-- mm";
        if ($("cad-dim-y")) $("cad-dim-y").textContent = y !== null ? `${y.toFixed(2)} mm` : "-- mm";
        if ($("cad-dim-z")) $("cad-dim-z").textContent = z !== null ? `${z.toFixed(2)} mm` : "2D (0 mm)";
        if ($("cad-dim-extra")) $("cad-dim-extra").textContent = extra;
    }

    async function handleCadFileInput(files) {
        const file = files?.[0];
        if (!file) return;
        const ext = (file.name.split(".").pop() || "").toLowerCase();
        if (ext !== "stl" && ext !== "dxf") {
            return toast(isEn() ? "Please select a .dxf or .stl file." : "Lütfen yalnızca .dxf veya .stl dosyası seçin.");
        }

        if (labState.cadLibsState === "idle" || labState.cadLibsState === "loading") {
            await ensureCadViewerLibraries();
        }

        if (ext === "stl") {
            if (typeof window.THREE === "undefined") {
                return toast(isEn() ? "three.js could not be loaded from CDN." : "three.js CDN üzerinden yüklenemedi, STL önizlenemiyor.");
            }
            const buf = await file.arrayBuffer();
            renderStlFile(file.name, buf);
        } else {
            if (typeof labState.dxfViewerCtor !== "function") {
                return toast(isEn() ? "dxf-viewer could not be loaded from CDN." : "dxf-viewer CDN üzerinden yüklenemedi, DXF önizlenemiyor.");
            }
            renderDxfFile(file);
        }
    }

    /* --- STL Parser (Binary + ASCII) & Three.js Sahnesi --- */
    function parseStlBuffer(buffer) {
        const dv = new DataView(buffer);
        const isBinary = (() => {
            if (buffer.byteLength < 84) return false;
            const triCount = dv.getUint32(80, true);
            const expected = 84 + triCount * 50;
            if (expected === buffer.byteLength) return true;
            const header = new TextDecoder("ascii").decode(new Uint8Array(buffer, 0, Math.min(80, buffer.byteLength)));
            return !/^solid\b/i.test(header.trim());
        })();

        if (isBinary) {
            const triCount = dv.getUint32(80, true);
            const positions = new Float32Array(triCount * 9);
            const normals = new Float32Array(triCount * 9);
            let offset = 84;
            for (let i = 0; i < triCount; i++) {
                const nx = dv.getFloat32(offset, true);
                const ny = dv.getFloat32(offset + 4, true);
                const nz = dv.getFloat32(offset + 8, true);
                offset += 12;
                for (let v = 0; v < 3; v++) {
                    const idx = i * 9 + v * 3;
                    positions[idx] = dv.getFloat32(offset, true);
                    positions[idx + 1] = dv.getFloat32(offset + 4, true);
                    positions[idx + 2] = dv.getFloat32(offset + 8, true);
                    normals[idx] = nx; normals[idx + 1] = ny; normals[idx + 2] = nz;
                    offset += 12;
                }
                offset += 2;
            }
            return { positions, normals, triCount };
        }

        const text = new TextDecoder("utf-8").decode(buffer);
        const verts = [];
        const re = /vertex\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)/g;
        let m;
        while ((m = re.exec(text)) !== null) {
            verts.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
        }
        return { positions: new Float32Array(verts), normals: null, triCount: Math.floor(verts.length / 9) };
    }

    let stlMaterialRef = null;

    function toggleStlWireframe() {
        if (!stlMaterialRef) return;
        stlMaterialRef.wireframe = !stlMaterialRef.wireframe;
    }

    function renderStlFile(fileName, buffer) {
        disposeCadViewer();
        const stage = $("cad-stage");
        if (!stage) return;
        stage.innerHTML = "";
        if ($("cad-wire-btn")) $("cad-wire-btn").style.display = "inline-flex";

        const THREE = window.THREE;
        const parsed = parseStlBuffer(buffer);
        if (!parsed.positions.length) {
            toast(isEn() ? "Invalid or empty STL file." : "Geçersiz veya boş STL dosyası.");
            return;
        }

        const geom = new THREE.BufferGeometry();
        geom.setAttribute("position", new THREE.BufferAttribute(parsed.positions, 3));
        if (parsed.normals) geom.setAttribute("normal", new THREE.BufferAttribute(parsed.normals, 3));
        else geom.computeVertexNormals();
        geom.computeBoundingBox();

        const box = geom.boundingBox;
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        setCadDimsUi(fileName, size.x, size.y, size.z, `${parsed.triCount.toLocaleString()} ${isEn() ? "tris" : "üçgen"}`);

        // Merkezi sıfıra taşı
        geom.translate(-center.x, -center.y, -center.z);

        const w = stage.clientWidth || 640;
        const h = stage.clientHeight || 400;
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x09101c);

        const maxDim = Math.max(size.x, size.y, size.z, 1);
        const camera = new THREE.PerspectiveCamera(45, w / h, maxDim * 0.001, maxDim * 100);

        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h);
        stage.appendChild(renderer.domElement);

        scene.add(new THREE.AmbientLight(0xffffff, 0.55));
        const d1 = new THREE.DirectionalLight(0xffffff, 0.85);
        d1.position.set(1, 1.5, 1.2);
        scene.add(d1);
        const d2 = new THREE.DirectionalLight(0x64beff, 0.45);
        d2.position.set(-1.2, -0.8, -1);
        scene.add(d2);

        const mat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.25, roughness: 0.45, side: THREE.DoubleSide });
        stlMaterialRef = mat;
        const mesh = new THREE.Mesh(geom, mat);
        scene.add(mesh);

        const grid = new THREE.GridHelper(maxDim * 2, 16, 0x38bdf8, 0x1e293b);
        grid.position.y = -size.y / 2;
        scene.add(grid);

        let theta = Math.PI / 4, phi = Math.PI / 3, dist = maxDim * 1.9;
        let dragging = false, lx = 0, ly = 0, rafId = 0;

        const updateCam = () => {
            camera.position.set(
                dist * Math.sin(phi) * Math.cos(theta),
                dist * Math.cos(phi),
                dist * Math.sin(phi) * Math.sin(theta)
            );
            camera.lookAt(0, 0, 0);
        };
        updateCam();

        const dom = renderer.domElement;
        const onDown = e => { dragging = true; lx = e.clientX; ly = e.clientY; };
        const onMove = e => {
            if (!dragging) return;
            theta -= (e.clientX - lx) * 0.01;
            phi = Math.max(0.08, Math.min(Math.PI - 0.08, phi - (e.clientY - ly) * 0.01));
            lx = e.clientX; ly = e.clientY;
            updateCam();
        };
        const onUp = () => { dragging = false; };
        const onWheel = e => {
            e.preventDefault();
            dist = Math.max(maxDim * 0.4, Math.min(maxDim * 10, dist * (e.deltaY > 0 ? 1.12 : 0.89)));
            updateCam();
        };
        dom.addEventListener("pointerdown", onDown);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        dom.addEventListener("wheel", onWheel, { passive: false });

        const animate = () => {
            rafId = requestAnimationFrame(animate);
            renderer.render(scene, camera);
        };
        animate();

        labState.threeCleanup = () => {
            cancelAnimationFrame(rafId);
            dom.removeEventListener("pointerdown", onDown);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            dom.removeEventListener("wheel", onWheel);
            geom.dispose();
            mat.dispose();
            renderer.dispose();
            stlMaterialRef = null;
        };
    }

    /* --- 2D DXF (dxf-viewer) --- */
    async function renderDxfFile(file) {
        disposeCadViewer();
        const stage = $("cad-stage");
        if (!stage) return;
        stage.innerHTML = "";
        if ($("cad-wire-btn")) $("cad-wire-btn").style.display = "none";

        const DxfViewer = labState.dxfViewerCtor;
        const blobUrl = URL.createObjectURL(file);
        labState.dxfBlobUrl = blobUrl;

        try {
            const viewer = new DxfViewer(stage, {
                clearColor: { r: 0.035, g: 0.063, b: 0.11 },
                autoResize: true,
                colorCorrection: true,
                antialias: true
            });
            labState.dxfViewerInst = viewer;
            await viewer.Load({ url: blobUrl });
            const b = viewer.GetBounds?.();
            if (b && isFinite(b.minX) && isFinite(b.maxX) && isFinite(b.minY) && isFinite(b.maxY)) {
                setCadDimsUi(file.name, Math.abs(b.maxX - b.minX), Math.abs(b.maxY - b.minY), null, "2D DXF");
            } else {
                setCadDimsUi(file.name, 0, 0, null, "2D DXF");
            }
        } catch (err) {
            toast((isEn() ? "DXF render error: " : "DXF açılırken hata: ") + (err?.message || "bilinmeyen"));
            setCadDimsUi(file.name, null, null, null, isEn() ? "Parse error" : "Okuma hatası");
        }
    }

    window.SEB_LAB = {
        loadScriptOnce,
        renderHwTest,
        renderCadLab,
        cleanup,
        switchHwTab,
        switchCadTab,
        startDeadPixel,
        stopDeadPixel,
        toggleHzMeter,
        setGhostSpeed,
        toggleGhosting,
        resetKeyboard,
        setMouseThreshold,
        resetMouse,
        playTone,
        startSweep,
        stopAudio,
        setAudioFreq,
        setAudioVol,
        setAudioWave,
        vibrateGamepad,
        setCadVal,
        setCadNum,
        syncPerimeterToCut,
        filterThreads,
        handleCadFileInput,
        toggleStlWireframe,
        retryCadLibs
    };
})();
