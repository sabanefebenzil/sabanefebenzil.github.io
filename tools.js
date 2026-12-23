/* =====================================================================
   sabanefebenzil.dev — Sunucusuz Araç Stüdyosu (tools.js)
   %100 Tarayıcı İçi · Lazy-Load CDN (loadScriptOnce) · 6 Tema Uyumlu
   ===================================================================== */

(function () {
    "use strict";

    const $ = id => document.getElementById(id);
    const escapeHtml = str => window.SEB_SHELL?.escapeHtml
        ? window.SEB_SHELL.escapeHtml(str)
        : String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const toast = msg => window.SEB_SHELL?.showToast?.(msg);
    const copyText = (txt, lbl) => window.SEB_SHELL?.copyText?.(txt, lbl);
    const isEn = () => window.SEB_SHELL?.state?.lang === "en";

    /* =================================================================
       LAZY-LOAD CDN YÖNETİCİSİ (loadScriptOnce / loadStyleOnce)
       ================================================================= */
    const LIB_URLS = {
        html2pdf:  "https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.1/dist/html2pdf.bundle.min.js",
        jspdf:     "https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js",
        marked:    "https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js",
        pdflib:    "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js",
        pdfjs:     "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js",
        pdfjsWork: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js",
        tesseract: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",
        xlsx:      "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js",
        chartjs:   "https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js",
        jszip:     "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
        jsbarcode: "https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js",
        qrcode:    "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js",
        katexJs:   "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js",
        katexCss:  "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css"
    };

    const loadedScripts = new Map();
    const loadedStyles = new Set();

    function loadScriptOnce(keyOrUrl) {
        const url = LIB_URLS[keyOrUrl] || keyOrUrl;
        if (loadedScripts.has(url)) return loadedScripts.get(url);
        const p = new Promise((resolve, reject) => {
            const existing = document.querySelector(`script[src="${url}"]`);
            if (existing && existing.dataset.loaded === "1") { resolve(); return; }
            const s = document.createElement("script");
            s.src = url;
            s.async = true;
            s.crossOrigin = "anonymous";
            s.onload = () => { s.dataset.loaded = "1"; resolve(); };
            s.onerror = () => {
                loadedScripts.delete(url);
                reject(new Error(`Kütüphane yüklenemedi: ${keyOrUrl}`));
            };
            document.head.appendChild(s);
        });
        loadedScripts.set(url, p);
        return p;
    }

    function loadStyleOnce(keyOrUrl) {
        const url = LIB_URLS[keyOrUrl] || keyOrUrl;
        if (loadedStyles.has(url)) return;
        loadedStyles.add(url);
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = url;
        link.crossOrigin = "anonymous";
        document.head.appendChild(link);
    }

    /* =================================================================
       ORTAK YARDIMCILAR (İNDİRME, SANITIZE, FORMAT, DURUM)
       ================================================================= */
    function setStatus(msg, type = "") {
        const el = $("tools-ws-status");
        if (!el) return;
        if (!msg) {
            el.className = "tools-ws-status hidden";
            el.textContent = "";
            return;
        }
        el.className = `tools-ws-status${type === "error" ? " is-error" : type === "ok" ? " is-ok" : ""}`;
        el.textContent = msg;
    }

    function downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    }

    function downloadText(text, filename, mime = "text/plain;charset=utf-8") {
        downloadBlob(new Blob([text], { type: mime }), filename);
    }

    function formatBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / 1048576).toFixed(2)} MB`;
    }

    function sanitizeHtmlForDocument(rawHtml) {
        const doc = new DOMParser().parseFromString(String(rawHtml || ""), "text/html");
        doc.querySelectorAll("script, iframe, object, embed, form, base, meta[http-equiv]").forEach(n => n.remove());
        doc.querySelectorAll("*").forEach(el => {
            for (const attr of Array.from(el.attributes)) {
                const name = attr.name.toLowerCase();
                const val = (attr.value || "").trim().toLowerCase();
                if (name.startsWith("on") || ((name === "href" || name === "src" || name === "xlink:href") && val.startsWith("javascript:"))) {
                    el.removeAttribute(attr.name);
                }
            }
        });
        const styles = Array.from(doc.head.querySelectorAll("style")).map(s => `<style>${s.textContent}</style>`).join("");
        return styles + (doc.body ? doc.body.innerHTML : "");
    }

    function printVectorHtml(rawHtml) {
        const stage = $("tools-print-stage");
        if (!stage) return;
        stage.innerHTML = sanitizeHtmlForDocument(rawHtml);
        const cleanup = () => {
            stage.innerHTML = "";
            window.removeEventListener("afterprint", cleanup);
        };
        window.addEventListener("afterprint", cleanup);
        window.print();
        setTimeout(cleanup, 1500);
    }

    function readFileAsArrayBuffer(file) {
        return new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(r.result);
            r.onerror = () => rej(new Error("Dosya okunamadı."));
            r.readAsArrayBuffer(file);
        });
    }

    function readFileAsDataUrl(file) {
        return new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(r.result);
            r.onerror = () => rej(new Error("Dosya okunamadı."));
            r.readAsDataURL(file);
        });
    }

    function loadImageElement(src) {
        return new Promise((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = () => rej(new Error("Görsel yüklenemedi."));
            img.src = src;
        });
    }

    function parsePageRange(expr, maxPage) {
        const out = [];
        const seen = new Set();
        const parts = String(expr || "").split(/[,\s;]+/).filter(Boolean);
        for (const p of parts) {
            if (p.includes("-")) {
                const [aStr, bStr] = p.split("-");
                const a = Math.max(1, parseInt(aStr, 10) || 1);
                const b = Math.min(maxPage, parseInt(bStr, 10) || maxPage);
                const step = a <= b ? 1 : -1;
                for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
                    if (!seen.has(i)) { seen.add(i); out.push(i); }
                }
            } else {
                const n = parseInt(p, 10);
                if (n >= 1 && n <= maxPage && !seen.has(n)) {
                    seen.add(n);
                    out.push(n);
                }
            }
        }
        return out;
    }

    /* =================================================================
       ARAÇ KATALOĞU & 3 ANA KATEGORİ + SIK KULLANILANLAR
       ================================================================= */
    const CATEGORIES = [
        { id: "cad",   tr: "Atölye & CAD",  en: "Workshop & CAD" },
        { id: "pc",    tr: "PC & Donanım",  en: "PC & Hardware" },
        { id: "daily", tr: "Dosya & Günlük", en: "Files & Daily" }
    ];

    const FAVS_STORAGE_KEY = "seb_tools_favs_v1";
    const DEFAULT_FAV_IDS = ["pdf-edit", "img-batch", "mfg-calc", "llm-vram", "unit-conv"];

    const TOOLS = [
        // 1. Belge & PDF → Dosya & Günlük
        {
            id: "html-pdf", cat: "daily", icon: "📄", lib: "html2pdf / jsPDF",
            tr: "HTML → PDF", en: "HTML → PDF",
            subTr: "Vektörel print, html2pdf.js, jsPDF & sandbox önizleme",
            subEn: "Vector print, html2pdf.js, jsPDF & sandboxed preview",
            render: renderHtmlPdfTool
        },
        {
            id: "json-pdf", cat: "daily", icon: "🧾", lib: "jsPDF",
            tr: "JSON Doğrulayıcı & PDF", en: "JSON Validator & PDF",
            subTr: "Doğrula, biçimlendir, küçült, sırala & PDF dışa aktar",
            subEn: "Validate, format, minify, sort keys & export PDF",
            render: renderJsonPdfTool
        },
        {
            id: "md-pdf", cat: "daily", icon: "📝", lib: "marked.js / html2pdf",
            tr: "Markdown → PDF", en: "Markdown → PDF",
            subTr: "Canlı marked.js önizleme, vektörel & html2pdf çıktısı",
            subEn: "Live marked.js preview, vector print & html2pdf export",
            render: renderMdPdfTool
        },
        {
            id: "pdf-edit", cat: "daily", icon: "📑", lib: "pdf-lib",
            tr: "PDF Birleştir / Böl / Döndür", en: "PDF Merge / Split / Rotate",
            subTr: "Çoklu PDF birleştir, sayfa ayır, sil veya döndür",
            subEn: "Merge multiple PDFs, extract, delete or rotate pages",
            render: renderPdfEditTool
        },
        {
            id: "pdf-extract", cat: "daily", icon: "🔍", lib: "PDF.js + Opsiyonel OCR",
            tr: "PDF → PNG/JPG & Metin / OCR", en: "PDF → Image & Text / OCR",
            subTr: "Sayfaları görsele çevir, metin çıkar, onaylı Türkçe OCR",
            subEn: "Render pages to PNG/JPG, extract text, opt-in Turkish OCR",
            render: renderPdfExtractTool
        },

        // 2. Tablo & Grafik → Dosya & Günlük
        {
            id: "sheet-convert", cat: "daily", icon: "📊", lib: "SheetJS",
            tr: "Excel/CSV ↔ JSON/HTML/MD", en: "Excel/CSV ↔ JSON/HTML/MD",
            subTr: "XLSX, CSV, JSON, HTML ve Markdown tablo dönüştürücü",
            subEn: "Convert between XLSX, CSV, JSON, HTML & Markdown tables",
            render: renderSheetConvertTool
        },
        {
            id: "csv-chart", cat: "daily", icon: "📈", lib: "Chart.js",
            tr: "CSV → Grafik PNG", en: "CSV → Chart PNG",
            subTr: "Çizgi, sütun, alan grafiği oluştur ve PNG indir",
            subEn: "Generate line, bar & area charts from CSV as PNG",
            render: renderCsvChartTool
        },

        // 3. Görsel, Favicon, SVG & Arşiv → Dosya & Günlük
        {
            id: "img-to-pdf", cat: "daily", icon: "🖼", lib: "jsPDF",
            tr: "Çoklu Görsel → Tek PDF", en: "Multi-Image → Single PDF",
            subTr: "PNG/JPG/WebP dosyalarını sırala ve tek PDF yap",
            subEn: "Order multiple images and combine into one PDF",
            render: renderImgToPdfTool
        },
        {
            id: "img-batch", cat: "daily", icon: "🗜", lib: "Canvas / JSZip",
            tr: "Toplu Görsel Sıkıştırıcı", en: "Batch Image Compressor",
            subTr: "Canvas ile boyut, kalite ve WebP/JPG/PNG dönüştürme",
            subEn: "Resize, compress & convert WebP/JPG/PNG on Canvas",
            render: renderImgBatchTool
        },
        {
            id: "favicon-gen", cat: "daily", icon: "⭐", lib: "Canvas / JSZip",
            tr: "Favicon.ico + PNG Seti", en: "Favicon.ico + PNG Set",
            subTr: "Tek logodan gerçek favicon.ico, Apple/PWA PNG & ZIP",
            subEn: "Generate real favicon.ico, Apple/PWA PNGs & manifest ZIP",
            render: renderFaviconTool
        },
        {
            id: "svg-tool", cat: "daily", icon: "✒", lib: "Yerel Canvas",
            tr: "SVG ↔ PNG / JSX & Temizle", en: "SVG ↔ PNG / JSX & Cleaner",
            subTr: "SVG temizle, PNG'ye veya React JSX bileşenine çevir",
            subEn: "Clean SVG, export PNG, convert to React JSX or wrap PNG",
            render: renderSvgTool
        },
        {
            id: "exif-clean", cat: "daily", icon: "🧭", lib: "Yerel EXIF + Canvas",
            tr: "EXIF / GPS Oku & Temizle", en: "EXIF / GPS Reader & Stripper",
            subTr: "Kamera/konum verisini oku ve Canvas ile tamamen sil",
            subEn: "Inspect JPEG EXIF/GPS metadata & strip cleanly via Canvas",
            render: renderExifTool
        },
        {
            id: "zip-tool", cat: "daily", icon: "📦", lib: "JSZip",
            tr: "Toplu .zip Paketle & Listele", en: "Batch .zip Pack & Inspect",
            subTr: "Dosyaları .zip paketle veya mevcut .zip içeriğini çıkar",
            subEn: "Pack files into .zip or list & extract existing .zip files",
            render: renderZipTool
        },

        // 4. Kod & Metin → QR & TR Metin (Dosya & Günlük), LaTeX & Diff (PC & Donanım)
        {
            id: "qr-barcode", cat: "daily", icon: "🏁", lib: "QR + JsBarcode",
            tr: "QR Kod & Barkod (EAN/128)", en: "QR Code & Barcode",
            subTr: "QR kod, EAN-13 ve Code 128 barkod (PNG & SVG)",
            subEn: "QR Code, EAN-13 & Code 128 barcode export (PNG/SVG)",
            render: renderQrBarcodeTool
        },
        {
            id: "latex-render", cat: "pc", icon: "∑", lib: "KaTeX",
            tr: "LaTeX → PNG / SVG", en: "LaTeX → PNG / SVG",
            subTr: "KaTeX ile matematik formülü önizle, SVG/PNG indir",
            subEn: "Render math formulas with KaTeX to SVG or PNG",
            render: renderLatexTool
        },
        {
            id: "tr-text", cat: "daily", icon: "🇹🇷", lib: "Yerel tr-TR",
            tr: "Türkçe tr-TR Metin Temizleyici", en: "Turkish tr-TR Text Cleaner",
            subTr: "i/İ, ı/I dönüşüm, tekrar sil, slug & okuma süresi",
            subEn: "tr-TR case (i/İ, ı/I), dedupe, slug & reading time",
            render: renderTrTextTool
        },
        {
            id: "diff-checker", cat: "pc", icon: "⚖", lib: "Yerel LCS Diff",
            tr: "Yan Yana Renkli Diff Checker", en: "Side-by-Side Diff Checker",
            subTr: "Satır ve kelime bazlı renkli fark karşılaştırıcı",
            subEn: "Color-coded line & inline word diff comparison",
            render: renderDiffTool
        },

        // 5. Ağ & Sistem → PC & Donanım
        {
            id: "ip-cidr", cat: "pc", icon: "🌐", lib: "Yerleşik Web API",
            tr: "IP / CIDR Subnet Hesaplayıcı", en: "IP / CIDR Subnet Calculator",
            subTr: "Ağ, yayın, maske, ilk/son IP, host sayısı & ikili görünüm",
            subEn: "Network, broadcast, mask, usable range, host count & binary",
            render: renderIpCidrTool
        },
        {
            id: "chmod-calc", cat: "pc", icon: "🛡", lib: "Yerleşik Web API",
            tr: "Linux chmod İzin Hesaplayıcı", en: "Linux chmod Calculator",
            subTr: "Onay kutusu ↔ oktal (0755) ↔ sembolik (rwxr-xr-x)",
            subEn: "Checkboxes ↔ octal (0755) ↔ symbolic (rwxr-xr-x) sync",
            render: renderChmodTool
        },
        {
            id: "cron-explain", cat: "pc", icon: "⏰", lib: "Yerleşik Web API",
            tr: "Cron İfade Türkçe Açıklayıcı", en: "5-Field Cron Explainer",
            subTr: "5 alanlı cron ifadesini Türkçeye çevir & sonraki 5 çalışma",
            subEn: "Explain 5-field cron in Turkish & preview next 5 runs",
            render: renderCronTool
        },
        {
            id: "unix-time", cat: "pc", icon: "🕒", lib: "Yerleşik Web API",
            tr: "Unix Timestamp ↔ Tarih", en: "Unix Timestamp ↔ Date",
            subTr: "Saniye/milisaniye ↔ yerel/UTC/ISO tarih dönüştürücü",
            subEn: "Seconds/milliseconds ↔ local/UTC/ISO date converter",
            render: renderUnixTimeTool
        },

        // 6. Kodlama & Güvenlik → PC & Donanım
        {
            id: "base64-utf8", cat: "pc", icon: "🔤", lib: "TextEncoder / UTF-8",
            tr: "Base64 Encode / Decode (UTF-8)", en: "Base64 Encode / Decode (UTF-8)",
            subTr: "Türkçe karakter & dosya uyumlu Base64 / URL-safe dönüşüm",
            subEn: "UTF-8/Turkish & file-safe Base64 and URL-safe encoder",
            render: renderBase64Tool
        },
        {
            id: "sha256-hash", cat: "pc", icon: "#️⃣", lib: "Web Crypto API",
            tr: "SHA-256 Hash (Metin / Dosya)", en: "SHA-256 Hash (Text / File)",
            subTr: "Tarayıcı içi Web Crypto SHA-256/512 özet & doğrulama",
            subEn: "In-browser Web Crypto SHA-256/512 digest & checksum verify",
            render: renderSha256Tool
        },
        {
            id: "jwt-decode", cat: "pc", icon: "🪪", lib: "Yerel Base64URL",
            tr: "Yerel JWT Decode", en: "Local JWT Decoder",
            subTr: "Header, Payload ve exp/iat çözümleme (imza doğrulanmaz)",
            subEn: "Inspect JWT Header, Payload & timestamps (no signature verify)",
            render: renderJwtTool
        },
        {
            id: "url-codec", cat: "pc", icon: "🔗", lib: "URL Web API",
            tr: "URL Encode / Decode & Query", en: "URL Encode / Decode & Query",
            subTr: "encodeURIComponent, encodeURI ve sorgu parametresi ayrıştırıcı",
            subEn: "encodeURIComponent, encodeURI & query string parser",
            render: renderUrlCodecTool
        },
        {
            id: "regex-tester", cat: "pc", icon: "🔎", lib: "Web Worker Korumalı",
            tr: "Canlı RegEx Test Alanı", en: "Live RegEx Tester",
            subTr: "Zaman aşımı korumalı eşleşme vurgulama, gruplar & değiştir",
            subEn: "Timeout-protected match highlighter, groups & replace",
            render: renderRegexTool
        },
        {
            id: "pass-gen", cat: "pc", icon: "🔑", lib: "crypto.getRandomValues",
            tr: "Kriptografik Şifre Üretici", en: "Cryptographic Password Generator",
            subTr: "crypto.getRandomValues() ile tarafsız şifre & entropi ölçümü",
            subEn: "Unbiased crypto.getRandomValues() passwords & entropy meter",
            render: renderPassGenTool
        },
        {
            id: "aes-vault", cat: "pc", icon: "🔐", lib: "AES-GCM + PBKDF2",
            tr: "Şifreli Not / Dosya Kasası (.enc)", en: "Encrypted Note / File Vault (.enc)",
            subTr: "Parolalı AES-256-GCM + PBKDF2 şifreleme, .enc indir & çöz",
            subEn: "Password AES-256-GCM + PBKDF2 vault, download & decrypt .enc",
            render: renderAesVaultTool
        },

        // 7. Tasarım & Odak → Dosya & Günlük
        {
            id: "aero-glass", cat: "daily", icon: "💧", lib: "CSS / Frutiger Aero",
            tr: "Frutiger Aero Cam & Gradyan", en: "Frutiger Aero Glass & Gradient",
            subTr: "backdrop-filter, saydamlık, kenarlık & parlaklık CSS üretici",
            subEn: "backdrop-filter, opacity, border & gloss CSS generator",
            render: renderAeroGlassTool
        },
        {
            id: "pomodoro-timer", cat: "daily", icon: "🍅", lib: "Web Audio / Title API",
            tr: "Pomodoro Çalışma Sayacı", en: "Pomodoro Focus Timer",
            subTr: "Sekme başlığı geri sayımı, Web Audio zil & Low-End görsel uyarı",
            subEn: "Tab-title countdown, Web Audio chime & Low-End visual alert",
            render: renderPomodoroTool
        },

        // 8. Talaşlı İmalat & Enjeksiyon → Atölye & CAD
        {
            id: "mfg-calc", cat: "cad", icon: "⚙", lib: "Yerel Formül",
            tr: "Freze/Torna Devir-İlerleme & ISO Geçme", en: "Speed/Feed & ISO Fits",
            subTr: "Vc, D → n; z, fz → Vf ve ISO H7/g6, H7/h6, H7/k6, H7/p6 tablosu",
            subEn: "Vc, D → n; z, fz → Vf and ISO H7/g6, H7/h6, H7/k6, H7/p6 table",
            render: renderMfgSpeedFeedIsoTool
        },
        {
            id: "beam-calc", cat: "cad", icon: "📐", lib: "Yerel Statik/Mukavemet",
            tr: "Basit Kiriş Sehim & Emniyet Katsayısı", en: "Beam Deflection & SF",
            subTr: "Orta noktasal yükte sehim, eğilme gerilmesi ve akma emniyeti",
            subEn: "Mid-span point load deflection, bending stress & safety factor",
            render: renderBeamDeflectionTool
        },
        {
            id: "inj-calc", cat: "cad", icon: "🏭", lib: "Yerel Tahmin",
            tr: "Plastik Enjeksiyon Gramaj & Kapama", en: "Injection Weight & Clamp",
            subTr: "Parça hacmi/yoğunluktan gramaj ve yaklaşık tonaj/kapama kuvveti",
            subEn: "Shot weight and approximate clamping force estimation",
            render: renderInjectionMoldingTool
        },

        // 9. 1. Sınıf Mühendislik & Lab → Atölye & CAD
        {
            id: "matrix-calc", cat: "cad", icon: "🧮", lib: "Yerel Lineer Cebir",
            tr: "2x2 & 3x3 Matris İşlemcisi", en: "2x2 & 3x3 Matrix Calc",
            subTr: "Determinant, ters, transpoz ve 2x2 özdeğerler",
            subEn: "Determinant, inverse, transpose & 2x2 eigenvalues",
            render: renderMatrixTool
        },
        {
            id: "complex-calc", cat: "cad", icon: "ℂ", lib: "Yerel Matematik",
            tr: "Karmaşık Sayı (Kartezyen ↔ Kutupsal)", en: "Complex Number Lab",
            subTr: "Kartezyen ↔ kutupsal dönüşüm ve dört işlem",
            subEn: "Cartesian ↔ polar conversion & arithmetic",
            render: renderComplexTool
        },
        {
            id: "error-calc", cat: "cad", icon: "σ", lib: "Yerel İstatistik",
            tr: "Hata & Belirsizlik Analizi", en: "Error & Uncertainty Analysis",
            subTr: "Ortalama, std sapma, standart hata ve % bağıl hata",
            subEn: "Mean, std deviation, standard error & % relative error",
            render: renderErrorAnalysisTool
        },
        {
            id: "unit-conv", cat: "cad", icon: "⇄", lib: "Yerel Çevirici",
            tr: "Mühendislik Birim Çevirici", en: "Engineering Unit Converter",
            subTr: "Nm ↔ lbf·ft, MPa ↔ bar ↔ psi, kW ↔ HP, mm ↔ inç",
            subEn: "Nm ↔ lbf·ft, MPa ↔ bar ↔ psi, kW ↔ HP, mm ↔ in",
            render: renderEngUnitConverterTool
        },

        // 10. Yerel AI / VRAM → PC & Donanım
        {
            id: "llm-vram", cat: "pc", icon: "🧠", lib: "Yerel Tahmin",
            tr: "Yerel LLM VRAM Hesaplayıcı", en: "Local LLM VRAM Calculator",
            subTr: "7B–32B/özel, Q4_K_M–FP16, KV cache & 12 GB Arc B580 referansı",
            subEn: "7B–32B/custom, Q4_K_M–FP16, KV cache & 12 GB Arc B580 bar",
            render: renderLlmVramTool
        },

        // 11. Atölye & 3D Baskı → Atölye & CAD
        {
            id: "profile-cut", cat: "cad", icon: "📏", lib: "Yerel FFD Plan",
            tr: "Profil Ağırlık & 1D Boy Kesim (FFD)", en: "Metal Weight & 1D Cut",
            subTr: "Kutu/boru/lama/köşebent/mil ağırlık ve 6000 mm fire optimizasyonu",
            subEn: "Profile weight & First-Fit Decreasing 6000 mm bar nesting",
            render: renderProfileAndCutTool
        },
        {
            id: "filament-calc", cat: "cad", icon: "🧵", lib: "Yerel STL / Hacim",
            tr: "3D Baskı Filament Gramaj & Maliyet", en: "3D Print Filament Calc",
            subTr: "İkili/ASCII STL hacim okuma veya cm³ → PLA/PETG/ABS/PA maliyeti",
            subEn: "Binary/ASCII STL volume or cm³ → PLA/PETG/ABS/PA cost",
            render: renderFilamentTool
        },

        // 12. Solar & Otomotiv/EV → Atölye & CAD
        {
            id: "solar-size", cat: "cad", icon: "☀", lib: "Yerel Boyutlandırma",
            tr: "Çatı Solar Panel & Batarya Boyutlandırma", en: "Roof Solar & Battery",
            subTr: "Çatı m², günlük kWh, güneşlenme ve yedeklemeye göre sistem hesabı",
            subEn: "Size panels & battery from roof m², daily kWh, sun & backup",
            render: renderSolarSizingTool
        },
        {
            id: "tire-compare", cat: "cad", icon: "🛞", lib: "Yerel Otomotiv",
            tr: "Lastik Ebadı Karşılaştırıcı", en: "Tire Size Comparator",
            subTr: "245/40 R19 vb. çap farkı %, yükseklik ve hız sapması",
            subEn: "Compare tire specs: diameter %, ride height & speedo error",
            render: renderTireCompareTool
        },
        {
            id: "fuel-compare", cat: "cad", icon: "⛽", lib: "Yerel Maliyet",
            tr: "AC / Solar / DC / Benzin / Dizel / LPG", en: "100 km Energy Cost",
            subTr: "100 km ve yıllık yakıt/enerji maliyeti karşılaştırması",
            subEn: "100 km & annual cost comparison across EV and ICE fuels",
            render: renderFuelCostCompareTool
        },
        {
            id: "ev-trip", cat: "cad", icon: "🔋", lib: "Yerel Menzil Modeli",
            tr: "EV Kış/Hız Menzil & Şarj Molası", en: "EV Range & Charging Stops",
            subTr: "90/110/130 km/s, kış etkisi & Togg T10F V2 LR profili",
            subEn: "Speed/winter impact & stops incl. Togg T10F V2 LR profile",
            render: renderEvTripTool
        }
    ];

    const state = {
        cat: "daily",
        filter: "",
        activeId: "pdf-edit",
        favIds: [],
        activeChart: null,
        cleanup: null,
        defaultTitle: document.title
    };

    function getTool(id) {
        return TOOLS.find(t => t.id === id) || TOOLS[0];
    }

    function loadFavIds() {
        try {
            const raw = window.SEB_SHELL?.store?.get(FAVS_STORAGE_KEY) ?? localStorage.getItem(FAVS_STORAGE_KEY);
            if (raw) {
                const arr = JSON.parse(raw);
                if (Array.isArray(arr)) {
                    const valid = arr.filter(id => TOOLS.some(t => t.id === id));
                    if (valid.length) {
                        state.favIds = valid.slice(0, 6);
                        return;
                    }
                }
            }
        } catch {}
        state.favIds = DEFAULT_FAV_IDS.slice();
    }

    function saveFavIds() {
        const payload = JSON.stringify(state.favIds);
        if (window.SEB_SHELL?.store?.set) window.SEB_SHELL.store.set(FAVS_STORAGE_KEY, payload);
        else { try { localStorage.setItem(FAVS_STORAGE_KEY, payload); } catch {} }
    }

    function toggleFavToolId(id) {
        const idx = state.favIds.indexOf(id);
        if (idx >= 0) {
            state.favIds.splice(idx, 1);
            if (!state.favIds.length) state.favIds = DEFAULT_FAV_IDS.slice();
            toast(isEn() ? "Removed from favorites." : "Sık kullanılanlardan çıkarıldı.");
        } else {
            if (state.favIds.length >= 6) state.favIds.pop();
            state.favIds.unshift(id);
            toast(isEn() ? "Pinned to favorites." : "Sık kullanılanlara eklendi.");
        }
        saveFavIds();
        renderFavsBar();
        renderToolList();
        syncWorkspaceFavBtn();
    }

    function renderHeroTexts() {
        const en = isEn();
        if ($("tools-crumb")) $("tools-crumb").textContent = en ? "TOOLS" : "ARAÇLAR";
        if ($("tools-hero-title")) $("tools-hero-title").textContent = en ? "Tools" : "Araçlar";
        if ($("tools-count-meta")) $("tools-count-meta").textContent = en ? `${TOOLS.length} local tools` : `${TOOLS.length} yerel araç`;
        if ($("tools-filter-input")) $("tools-filter-input").placeholder = en
            ? `Search all ${TOOLS.length} tools (PDF, STL, VRAM, CIDR, AES, units, solar...)`
            : `${TOOLS.length} araç içinde ara (PDF, STL, VRAM, CIDR, AES, birim, solar...)`;
    }

    function renderFavsBar() {
        const bar = $("tools-favs-bar");
        if (!bar) return;
        const en = isEn();
        const items = state.favIds.map(id => TOOLS.find(t => t.id === id)).filter(Boolean);
        bar.innerHTML = `
            <span class="metro-micro tools-favs-label">★ ${escapeHtml(en ? "FAVORITES" : "SIK KULLANILANLAR")}</span>
            <div class="tools-favs-chips">
                ${items.map(t => `
                    <button type="button" class="tools-fav-chip${t.id === state.activeId ? " active" : ""}" data-fav-tool="${escapeHtml(t.id)}">
                        <span aria-hidden="true">${t.icon}</span>
                        <span>${escapeHtml(isEn() ? t.en : t.tr)}</span>
                    </button>`).join("")}
            </div>`;
        bar.querySelectorAll("[data-fav-tool]").forEach(btn => {
            btn.addEventListener("click", () => selectTool(btn.dataset.favTool, true, true));
        });
    }

    function renderCatTabs() {
        const slot = $("tools-cat-tabs");
        if (!slot) return;
        const isSearching = Boolean((state.filter || "").trim());
        slot.innerHTML = CATEGORIES.map(c => {
            const count = TOOLS.filter(t => t.cat === c.id).length;
            const label = isEn() ? c.en : c.tr;
            const active = !isSearching && state.cat === c.id;
            return `<button type="button" class="filter-pill${active ? " active" : ""}" role="tab" aria-selected="${active}" data-cat="${escapeHtml(c.id)}">${escapeHtml(label)} (${count})</button>`;
        }).join("");
        slot.querySelectorAll("[data-cat]").forEach(btn => {
            btn.addEventListener("click", () => {
                state.cat = btn.dataset.cat;
                if (state.filter) {
                    state.filter = "";
                    if ($("tools-filter-input")) $("tools-filter-input").value = "";
                }
                renderCatTabs();
                renderToolList();
            });
        });
    }

    function renderToolList() {
        const slot = $("tools-list-slot");
        if (!slot) return;
        const q = (state.filter || "").trim().toLocaleLowerCase("tr-TR");
        const list = TOOLS.filter(t => {
            if (q) {
                const hay = `${t.id} ${t.tr} ${t.en} ${t.subTr} ${t.subEn} ${t.lib}`.toLocaleLowerCase("tr-TR");
                return hay.includes(q);
            }
            return t.cat === state.cat;
        });

        if (!list.length) {
            slot.innerHTML = `<div class="tool-box mono-sm" style="opacity:0.75;grid-column:1 / -1;">${escapeHtml(isEn() ? "No matching tools." : "Eşleşen araç bulunamadı.")}</div>`;
            return;
        }

        slot.innerHTML = list.map(t => {
            const starred = state.favIds.includes(t.id);
            return `
            <div class="tool-card${t.id === state.activeId ? " active" : ""}" data-tool-id="${escapeHtml(t.id)}" role="button" tabindex="0">
                <span class="tool-nav-icon" aria-hidden="true">${t.icon}</span>
                <span class="min-w-0" style="flex:1;">
                    <span class="tool-nav-title truncate" style="display:block;">${escapeHtml(isEn() ? t.en : t.tr)}</span>
                    <span class="tool-nav-sub truncate" style="display:block;">${escapeHtml(isEn() ? t.subEn : t.subTr)}</span>
                </span>
                <button type="button" class="tool-card-star${starred ? " is-fav" : ""}" data-star-id="${escapeHtml(t.id)}" aria-label="${escapeHtml(isEn() ? "Toggle favorite" : "Sık kullanılanlara ekle/çıkar")}" title="${escapeHtml(starred ? (isEn() ? "Remove favorite" : "Favoriden çıkar") : (isEn() ? "Add favorite" : "Sık kullanılanlara ekle"))}">${starred ? "★" : "☆"}</button>
            </div>`;
        }).join("");

        slot.querySelectorAll("[data-tool-id]").forEach(card => {
            const open = () => selectTool(card.dataset.toolId, true, true);
            card.addEventListener("click", open);
            card.addEventListener("keydown", e => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
            });
        });

        slot.querySelectorAll("[data-star-id]").forEach(btn => {
            btn.addEventListener("click", e => {
                e.stopPropagation();
                toggleFavToolId(btn.dataset.starId);
            });
        });
    }

    function syncWorkspaceFavBtn() {
        const btn = $("tools-ws-fav-btn");
        if (!btn) return;
        const starred = state.favIds.includes(state.activeId);
        btn.classList.toggle("active-flag", starred);
        btn.textContent = starred ? (isEn() ? "★ Favorited" : "★ Favori") : (isEn() ? "☆ Favorite" : "☆ Favorile");
    }

    function selectTool(id, pushUrl = true, scrollIntoView = false) {
        const tool = getTool(id);
        state.activeId = tool.id;
        if (!state.filter.trim()) {
            state.cat = tool.cat;
        }
        if (state.activeChart) {
            try { state.activeChart.destroy(); } catch {}
            state.activeChart = null;
        }
        if (state.cleanup) {
            try { state.cleanup(); } catch {}
            state.cleanup = null;
        }
        setStatus("");
        renderCatTabs();
        renderFavsBar();
        renderToolList();

        const head = $("tools-ws-head");
        const body = $("tools-ws-body");
        if (head) {
            head.innerHTML = `
                <div class="min-w-0" style="flex:1;">
                    <div class="row-center flex-wrap" style="gap:8px;">
                        <span style="font-size:1.35rem;" aria-hidden="true">${tool.icon}</span>
                        <h2 class="metro-display tools-ws-title">${escapeHtml(isEn() ? tool.en : tool.tr)}</h2>
                        <span class="source-badge">${escapeHtml(tool.lib)}</span>
                    </div>
                    <p class="tools-ws-desc">${escapeHtml(isEn() ? tool.subEn : tool.subTr)}</p>
                </div>
                <div class="row-center" style="gap:6px;flex-shrink:0;">
                    <button type="button" id="tools-ws-fav-btn" class="metro-flat-btn xs"></button>
                </div>`;
            syncWorkspaceFavBtn();
            $("tools-ws-fav-btn")?.addEventListener("click", () => toggleFavToolId(tool.id));
        }
        if (body) {
            body.innerHTML = "";
            tool.render(body);
        }
        if (pushUrl) {
            try {
                const u = new URL(window.location.href);
                u.searchParams.set("tool", tool.id);
                window.history.replaceState(null, "", u.toString());
            } catch {}
        }
        if (scrollIntoView) {
            const ws = $("tools-workspace");
            ws?.scrollIntoView({ behavior: window.SEB_SHELL?.state?.lowEnd ? "auto" : "smooth", block: "start" });
        }
    }

    /* =================================================================
       1.1 HTML → PDF (Vektörel print, html2pdf.js, jsPDF, sandbox iframe)
       ================================================================= */
    function renderHtmlPdfTool(root) {
        const sample = `<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; padding: 24px; line-height: 1.6; }
  h1 { color: #0078D7; border-bottom: 2px solid #0078D7; padding-bottom: 6px; }
  .card { background: #f1f5f9; border-left: 4px solid #0078D7; padding: 12px 14px; margin: 14px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
</style>
<h1>sabanefebenzil.dev — Örnek Belge</h1>
<p>Bu belge tamamen <strong>tarayıcı içinde</strong> oluşturulmuştur. Önizleme <code>sandbox</code> iframe içinde script kapalı olarak çalışır.</p>
<div class="card">Vektörel PDF için <strong>Yazdır (@media print)</strong>, görsel/sayfa düzeni için <strong>html2pdf.js</strong>, hafif metin çıkışı için <strong>jsPDF</strong> kullanabilirsiniz.</div>
<table>
  <tr><th>Mod</th><th>Özellik</th></tr>
  <tr><td>@media print</td><td>Seçilebilir vektörel metin &amp; sıfır ek indirme</td></tr>
  <tr><td>html2pdf.js</td><td>CSS düzenini koruyan doğrudan PDF indirme</td></tr>
</table>`;

        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <div class="row-between">
                        <label class="tool-label" for="hp-input">HTML / CSS Kaynak Kodu</label>
                        <label class="metro-flat-btn xs" style="cursor:pointer;">📂 .html Yükle<input type="file" id="hp-file" accept=".html,.htm,text/html" style="display:none;"></label>
                    </div>
                    <textarea id="hp-input" class="metro-textarea tool-textarea"></textarea>
                </div>
                <div class="tool-field">
                    <span class="tool-label">Güvenli Önizleme (iframe sandbox — script kapalı)</span>
                    <iframe id="hp-preview" class="tool-preview-frame" sandbox="" title="HTML Önizleme"></iframe>
                </div>
            </div>
            <div class="tool-actions">
                <select id="hp-orient" class="metro-select" style="width:auto;">
                    <option value="portrait">A4 Dikey (Portrait)</option>
                    <option value="landscape">A4 Yatay (Landscape)</option>
                </select>
                <button type="button" class="metro-btn-primary" id="hp-btn-print">🖨 Vektörel PDF (@media print)</button>
                <button type="button" class="metro-flat-btn" id="hp-btn-html2pdf">⬇ html2pdf.js ile İndir</button>
                <button type="button" class="metro-flat-btn" id="hp-btn-jspdf">⬇ jsPDF (Metin PDF)</button>
            </div>`;

        const ta = $("hp-input");
        const frame = $("hp-preview");
        ta.value = sample;

        const updatePreview = () => {
            frame.srcdoc = ta.value;
        };
        updatePreview();
        ta.addEventListener("input", updatePreview);

        $("hp-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            ta.value = await f.text();
            updatePreview();
            setStatus(`Yüklendi: ${f.name} (${formatBytes(f.size)})`, "ok");
        });

        $("hp-btn-print").addEventListener("click", () => {
            printVectorHtml(ta.value);
            setStatus("Yazdırma iletişim kutusu açıldı — hedef olarak 'PDF olarak kaydet' seçin.", "ok");
        });

        $("hp-btn-html2pdf").addEventListener("click", async () => {
            try {
                setStatus("html2pdf.js yükleniyor...");
                await loadScriptOnce("html2pdf");
                const wrap = document.createElement("div");
                wrap.style.cssText = "background:#fff;color:#111;padding:16px;";
                wrap.innerHTML = sanitizeHtmlForDocument(ta.value);
                await window.html2pdf().set({
                    margin: 10,
                    filename: "belge-html2pdf.pdf",
                    image: { type: "jpeg", quality: 0.96 },
                    html2canvas: { scale: 2, useCORS: true },
                    jsPDF: { unit: "mm", format: "a4", orientation: $("hp-orient").value }
                }).from(wrap).save();
                setStatus("html2pdf.js ile PDF indirildi.", "ok");
            } catch (err) {
                setStatus(err.message || "PDF oluşturulamadı.", "error");
            }
        });

        $("hp-btn-jspdf").addEventListener("click", async () => {
            try {
                setStatus("jsPDF yükleniyor...");
                await loadScriptOnce("jspdf");
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF({ orientation: $("hp-orient").value, unit: "mm", format: "a4" });
                const cleanDiv = document.createElement("div");
                cleanDiv.innerHTML = sanitizeHtmlForDocument(ta.value);
                const text = (cleanDiv.innerText || cleanDiv.textContent || "").trim() || "(Boş belge)";
                const maxW = $("hp-orient").value === "landscape" ? 270 : 185;
                const lines = doc.splitTextToSize(text, maxW);
                let y = 16;
                doc.setFontSize(11);
                for (const line of lines) {
                    if (y > 280) { doc.addPage(); y = 16; }
                    doc.text(line, 12, y);
                    y += 6;
                }
                doc.save("belge-jspdf.pdf");
                setStatus("jsPDF metin PDF'i indirildi.", "ok");
            } catch (err) {
                setStatus(err.message || "jsPDF hatası.", "error");
            }
        });
    }

    /* =================================================================
       1.2 JSON DOĞRULAYICI, BİÇİMLENDİRİCİ & PDF
       ================================================================= */
    function renderJsonPdfTool(root) {
        const sample = JSON.stringify({
            proje: "sabanefebenzil.dev",
            faz: 3,
            sunucusuz: true,
            araclar: ["PDF", "SheetJS", "Chart.js", "EXIF", "KaTeX", "Diff"],
            konum: { sehir: "Kayseri", ulke: "TR" }
        }, null, 2);

        root.innerHTML = `
            <div class="tool-field">
                <div class="row-between">
                    <label class="tool-label" for="jp-input">JSON İçeriği</label>
                    <label class="metro-flat-btn xs" style="cursor:pointer;">📂 .json Yükle<input type="file" id="jp-file" accept=".json,application/json" style="display:none;"></label>
                </div>
                <textarea id="jp-input" class="metro-textarea tool-textarea" style="min-height:260px;"></textarea>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-btn-primary" id="jp-validate">✓ Doğrula &amp; Biçimlendir (2)</button>
                <button type="button" class="metro-flat-btn" id="jp-indent4">Biçimlendir (4)</button>
                <button type="button" class="metro-flat-btn" id="jp-minify">Küçült (Minify)</button>
                <button type="button" class="metro-flat-btn" id="jp-sort">Anahtarları Sırala</button>
                <button type="button" class="metro-flat-btn" id="jp-copy">📋 Kopyala</button>
                <button type="button" class="metro-flat-btn" id="jp-dl-json">⬇ .json İndir</button>
                <button type="button" class="metro-flat-btn" id="jp-dl-pdf">📄 PDF İndir (jsPDF)</button>
            </div>
            <div class="tool-stats-bar" id="jp-stats"></div>`;

        const ta = $("jp-input");
        ta.value = sample;

        const sortDeep = val => {
            if (Array.isArray(val)) return val.map(sortDeep);
            if (val && typeof val === "object") {
                return Object.keys(val).sort((a, b) => a.localeCompare(b, "tr-TR")).reduce((acc, k) => {
                    acc[k] = sortDeep(val[k]);
                    return acc;
                }, {});
            }
            return val;
        };

        const calcStats = obj => {
            let keys = 0, maxDepth = 0;
            const walk = (v, d) => {
                if (d > maxDepth) maxDepth = d;
                if (Array.isArray(v)) v.forEach(x => walk(x, d + 1));
                else if (v && typeof v === "object") {
                    const ks = Object.keys(v);
                    keys += ks.length;
                    ks.forEach(k => walk(v[k], d + 1));
                }
            };
            walk(obj, 0);
            const bytes = new Blob([ta.value]).size;
            $("jp-stats").innerHTML = `
                <div class="tool-stat-chip"><strong>Geçerli</strong><span>Durum</span></div>
                <div class="tool-stat-chip"><strong>${keys}</strong><span>Anahtar</span></div>
                <div class="tool-stat-chip"><strong>${maxDepth}</strong><span>Derinlik</span></div>
                <div class="tool-stat-chip"><strong>${escapeHtml(formatBytes(bytes))}</strong><span>Boyut</span></div>`;
        };

        const parseAndApply = (indent, doSort = false) => {
            try {
                let parsed = JSON.parse(ta.value);
                if (doSort) parsed = sortDeep(parsed);
                ta.value = indent === 0 ? JSON.stringify(parsed) : JSON.stringify(parsed, null, indent);
                calcStats(parsed);
                setStatus("JSON geçerli ve biçimlendirildi.", "ok");
                return parsed;
            } catch (err) {
                $("jp-stats").innerHTML = `<div class="tool-stat-chip" style="border-left-color:#f87171;"><strong>Hatalı</strong><span>JSON Sözdizimi</span></div>`;
                setStatus(`JSON Hatası: ${err.message}`, "error");
                return null;
            }
        };

        parseAndApply(2);

        $("jp-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            ta.value = await f.text();
            parseAndApply(2);
        });
        $("jp-validate").addEventListener("click", () => parseAndApply(2));
        $("jp-indent4").addEventListener("click", () => parseAndApply(4));
        $("jp-minify").addEventListener("click", () => parseAndApply(0));
        $("jp-sort").addEventListener("click", () => parseAndApply(2, true));
        $("jp-copy").addEventListener("click", () => copyText(ta.value, "JSON kopyalandı."));
        $("jp-dl-json").addEventListener("click", () => downloadText(ta.value, "veri.json", "application/json;charset=utf-8"));

        $("jp-dl-pdf").addEventListener("click", async () => {
            const parsed = parseAndApply(2);
            if (parsed === null) return;
            try {
                setStatus("jsPDF yükleniyor...");
                await loadScriptOnce("jspdf");
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF({ unit: "mm", format: "a4" });
                doc.setFont("courier", "normal");
                doc.setFontSize(9);
                const lines = doc.splitTextToSize(ta.value, 185);
                let y = 14;
                for (const line of lines) {
                    if (y > 282) { doc.addPage(); y = 14; }
                    doc.text(line, 12, y);
                    y += 4.6;
                }
                doc.save("json-belgesi.pdf");
                setStatus("JSON belgesi PDF olarak indirildi.", "ok");
            } catch (err) {
                setStatus(err.message || "PDF hatası.", "error");
            }
        });
    }

    /* =================================================================
       1.3 MARKDOWN → PDF (marked.js + vektörel print / html2pdf)
       ================================================================= */
    function renderMdPdfTool(root) {
        const sample = `# Teknik Notlar — Markdown → PDF

Bu araç **marked.js** kütüphanesini yalnızca açıldığında lazy-load eder.

## Özellikler
- %100 tarayıcı içi dönüştürme
- Güvenli HTML temizleme (script/event engelli)
- Vektörel \`@media print\` veya \`html2pdf.js\` çıktısı

| Kütüphane | Görev |
| --- | --- |
| marked.js | Markdown → HTML |
| html2pdf.js | Doğrudan PDF İndir |

> İpucu: Türkçe karakterler (\`ç, ğ, ı, İ, ö, ş, ü\`) vektörel PDF çıktısında sorunsuz korunur.`;

        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <div class="row-between">
                        <label class="tool-label" for="md-input">Markdown Metni</label>
                        <label class="metro-flat-btn xs" style="cursor:pointer;">📂 .md Yükle<input type="file" id="md-file" accept=".md,.markdown,.txt,text/markdown" style="display:none;"></label>
                    </div>
                    <textarea id="md-input" class="metro-textarea tool-textarea" style="min-height:300px;"></textarea>
                </div>
                <div class="tool-field">
                    <span class="tool-label">Canlı Önizleme (marked.js)</span>
                    <div id="md-preview" class="tool-md-preview">marked.js yükleniyor...</div>
                </div>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-btn-primary" id="md-btn-print">🖨 Vektörel PDF (@media print)</button>
                <button type="button" class="metro-flat-btn" id="md-btn-pdf">⬇ html2pdf.js PDF İndir</button>
                <button type="button" class="metro-flat-btn" id="md-btn-html">⬇ HTML İndir</button>
            </div>`;

        const ta = $("md-input");
        const preview = $("md-preview");
        ta.value = sample;
        let renderedHtml = "";

        const updateMd = () => {
            if (!window.marked) return;
            const raw = window.marked.parse(ta.value, { gfm: true, breaks: true });
            renderedHtml = sanitizeHtmlForDocument(raw);
            preview.innerHTML = renderedHtml;
        };

        setStatus("marked.js yükleniyor...");
        loadScriptOnce("marked").then(() => {
            updateMd();
            setStatus("marked.js hazır.", "ok");
        }).catch(err => setStatus(err.message, "error"));

        ta.addEventListener("input", updateMd);
        $("md-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            ta.value = await f.text();
            updateMd();
        });

        $("md-btn-print").addEventListener("click", () => {
            updateMd();
            printVectorHtml(renderedHtml);
        });

        $("md-btn-html").addEventListener("click", () => {
            updateMd();
            const doc = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><title>Markdown Belgesi</title><style>body{font-family:'Segoe UI',sans-serif;max-width:820px;margin:32px auto;padding:0 16px;line-height:1.6;color:#111}pre{background:#0f172a;color:#e2e8f0;padding:12px;overflow:auto}table{width:100%;border-collapse:collapse}th,td{border:1px solid #cbd5e1;padding:6px}</style></head><body>${renderedHtml}</body></html>`;
            downloadText(doc, "markdown-cikti.html", "text/html;charset=utf-8");
        });

        $("md-btn-pdf").addEventListener("click", async () => {
            try {
                updateMd();
                setStatus("html2pdf.js yükleniyor...");
                await loadScriptOnce("html2pdf");
                const wrap = document.createElement("div");
                wrap.className = "tool-md-preview";
                wrap.style.maxHeight = "none";
                wrap.innerHTML = renderedHtml;
                await window.html2pdf().set({
                    margin: 12,
                    filename: "markdown-belgesi.pdf",
                    image: { type: "jpeg", quality: 0.96 },
                    html2canvas: { scale: 2 },
                    jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
                }).from(wrap).save();
                setStatus("Markdown PDF indirildi.", "ok");
            } catch (err) {
                setStatus(err.message || "PDF oluşturulamadı.", "error");
            }
        });
    }

    /* =================================================================
       1.4 PDF BİRLEŞTİR / BÖL / SAYFA SİL / DÖNDÜR (pdf-lib)
       ================================================================= */
    function renderPdfEditTool(root) {
        let mergeFiles = [];
        let editFile = null;
        let editPageCount = 0;

        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">1) Çoklu PDF Birleştir</div>
                    <label class="tool-dropzone">
                        <span>📑 Birleştirilecek PDF dosyalarını seçin (çoklu)</span>
                        <span class="mono-sm" style="opacity:0.7;">Sıralama yukarı/aşağı düğmeleriyle değiştirilebilir</span>
                        <input type="file" id="pe-merge-input" accept="application/pdf,.pdf" multiple>
                    </label>
                    <div id="pe-merge-list" class="tool-file-list"></div>
                    <div class="tool-actions">
                        <button type="button" class="metro-btn-primary" id="pe-merge-run">📑 PDF'leri Birleştir &amp; İndir</button>
                        <button type="button" class="metro-flat-btn" id="pe-merge-clear">Temizle</button>
                    </div>
                </div>

                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">2) Böl / Sayfa Sil / Döndür</div>
                    <label class="tool-dropzone">
                        <span>📄 Düzenlenecek tek PDF seçin</span>
                        <span class="mono-sm" id="pe-edit-info" style="opacity:0.75;">Henüz dosya seçilmedi</span>
                        <input type="file" id="pe-edit-input" accept="application/pdf,.pdf">
                    </label>
                    <div class="tool-field" style="margin-top:10px;">
                        <label class="tool-label" for="pe-pages">Sayfa Aralığı (örn: 1-3, 5)</label>
                        <input type="text" id="pe-pages" class="metro-input" placeholder="1-3, 5">
                    </div>
                    <div class="tool-grid-2" style="margin-top:10px;">
                        <div class="tool-field">
                            <label class="tool-label" for="pe-action">İşlem</label>
                            <select id="pe-action" class="metro-select">
                                <option value="extract">Seçili Sayfaları Ayır (Böl)</option>
                                <option value="delete">Seçili Sayfaları Sil</option>
                                <option value="rotate">Seçili Sayfaları Döndür</option>
                            </select>
                        </div>
                        <div class="tool-field">
                            <label class="tool-label" for="pe-deg">Döndürme Açısı</label>
                            <select id="pe-deg" class="metro-select">
                                <option value="90">90° Saat Yönü</option>
                                <option value="180">180°</option>
                                <option value="270">270° (Sola 90°)</option>
                            </select>
                        </div>
                    </div>
                    <div class="tool-actions">
                        <button type="button" class="metro-btn-primary" id="pe-edit-run">⚙ Uygula &amp; PDF İndir</button>
                    </div>
                </div>
            </div>`;

        const renderMergeList = () => {
            const slot = $("pe-merge-list");
            if (!mergeFiles.length) {
                slot.innerHTML = `<div class="mono-sm" style="opacity:0.65;">Henüz PDF eklenmedi.</div>`;
                return;
            }
            slot.innerHTML = mergeFiles.map((f, i) => `
                <div class="tool-file-item">
                    <span class="truncate" style="flex:1;">${i + 1}. ${escapeHtml(f.name)} <span style="opacity:0.65;">(${escapeHtml(formatBytes(f.size))})</span></span>
                    <span class="row-center" style="gap:4px;">
                        <button type="button" class="metro-flat-btn xs" data-mv="${i}" data-dir="-1">↑</button>
                        <button type="button" class="metro-flat-btn xs" data-mv="${i}" data-dir="1">↓</button>
                        <button type="button" class="metro-flat-btn xs" data-rm="${i}">✕</button>
                    </span>
                </div>`).join("");
            slot.querySelectorAll("[data-mv]").forEach(b => b.addEventListener("click", () => {
                const i = Number(b.dataset.mv), d = Number(b.dataset.dir), j = i + d;
                if (j < 0 || j >= mergeFiles.length) return;
                [mergeFiles[i], mergeFiles[j]] = [mergeFiles[j], mergeFiles[i]];
                renderMergeList();
            }));
            slot.querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", () => {
                mergeFiles.splice(Number(b.dataset.rm), 1);
                renderMergeList();
            }));
        };
        renderMergeList();

        $("pe-merge-input").addEventListener("change", e => {
            mergeFiles.push(...Array.from(e.target.files || []));
            renderMergeList();
            e.target.value = "";
        });
        $("pe-merge-clear").addEventListener("click", () => { mergeFiles = []; renderMergeList(); });

        $("pe-merge-run").addEventListener("click", async () => {
            if (mergeFiles.length < 2) { setStatus("Birleştirmek için en az 2 PDF seçin.", "error"); return; }
            try {
                setStatus("pdf-lib yükleniyor ve PDF'ler birleştiriliyor...");
                await loadScriptOnce("pdflib");
                const { PDFDocument } = window.PDFLib;
                const merged = await PDFDocument.create();
                for (const file of mergeFiles) {
                    const buf = await readFileAsArrayBuffer(file);
                    const src = await PDFDocument.load(buf);
                    const copied = await merged.copyPages(src, src.getPageIndices());
                    copied.forEach(p => merged.addPage(p));
                }
                const bytes = await merged.save();
                downloadBlob(new Blob([bytes], { type: "application/pdf" }), "birlesik.pdf");
                setStatus(`${mergeFiles.length} PDF başarıyla birleştirildi (${merged.getPageCount()} sayfa).`, "ok");
            } catch (err) {
                setStatus(err.message || "PDF birleştirme hatası.", "error");
            }
        });

        $("pe-edit-input").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
                setStatus("pdf-lib yükleniyor...");
                await loadScriptOnce("pdflib");
                const buf = await readFileAsArrayBuffer(f);
                const pdf = await window.PDFLib.PDFDocument.load(buf);
                editFile = f;
                editPageCount = pdf.getPageCount();
                $("pe-edit-info").textContent = `${f.name} · ${editPageCount} sayfa (${formatBytes(f.size)})`;
                if (!$("pe-pages").value.trim()) $("pe-pages").value = `1-${editPageCount}`;
                setStatus(`PDF yüklendi: ${editPageCount} sayfa.`, "ok");
            } catch (err) {
                setStatus(err.message || "PDF okunamadı.", "error");
            }
        });

        $("pe-edit-run").addEventListener("click", async () => {
            if (!editFile) { setStatus("Önce düzenlenecek PDF dosyasını seçin.", "error"); return; }
            try {
                await loadScriptOnce("pdflib");
                const { PDFDocument, degrees } = window.PDFLib;
                const buf = await readFileAsArrayBuffer(editFile);
                const src = await PDFDocument.load(buf);
                const total = src.getPageCount();
                const sel = parsePageRange($("pe-pages").value || `1-${total}`, total);
                if (!sel.length) { setStatus("Geçerli bir sayfa aralığı girin (örn: 1-3, 5).", "error"); return; }
                const action = $("pe-action").value;
                let outBytes;
                let outName = "duzenlenmis.pdf";

                if (action === "extract") {
                    const outDoc = await PDFDocument.create();
                    const copied = await outDoc.copyPages(src, sel.map(n => n - 1));
                    copied.forEach(p => outDoc.addPage(p));
                    outBytes = await outDoc.save();
                    outName = "bolunmus.pdf";
                } else if (action === "delete") {
                    const delSet = new Set(sel);
                    const keepIdx = [];
                    for (let i = 1; i <= total; i++) if (!delSet.has(i)) keepIdx.push(i - 1);
                    if (!keepIdx.length) { setStatus("Tüm sayfalar silinemez.", "error"); return; }
                    const outDoc = await PDFDocument.create();
                    const copied = await outDoc.copyPages(src, keepIdx);
                    copied.forEach(p => outDoc.addPage(p));
                    outBytes = await outDoc.save();
                    outName = "sayfa-silinmis.pdf";
                } else {
                    const deg = Number($("pe-deg").value) || 90;
                    for (const pNum of sel) {
                        const page = src.getPage(pNum - 1);
                        const cur = page.getRotation().angle || 0;
                        page.setRotation(degrees((cur + deg) % 360));
                    }
                    outBytes = await src.save();
                    outName = "dondurulmus.pdf";
                }

                downloadBlob(new Blob([outBytes], { type: "application/pdf" }), outName);
                setStatus(`İşlem tamamlandı ve ${outName} indirildi.`, "ok");
            } catch (err) {
                setStatus(err.message || "PDF düzenleme hatası.", "error");
            }
        });
    }

    /* =================================================================
       1.5 PDF → PNG/JPG & METİN / OPSİYONEL TÜRKÇE OCR (PDF.js + Tesseract.js)
       ================================================================= */
    function renderPdfExtractTool(root) {
        let pdfDoc = null;
        let renderedBlobs = [];

        root.innerHTML = `
            <label class="tool-dropzone">
                <span>🔍 PDF dosyası seçin (PDF.js ile yerel işleme)</span>
                <span class="mono-sm" id="px-info" style="opacity:0.75;">Henüz PDF seçilmedi</span>
                <input type="file" id="px-file" accept="application/pdf,.pdf">
            </label>
            <div class="tool-grid-3" style="margin-top:12px;">
                <div class="tool-field">
                    <label class="tool-label" for="px-pages">Sayfa Aralığı</label>
                    <input type="text" id="px-pages" class="metro-input" value="1-3" placeholder="1-3, 5">
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="px-fmt">Görsel Formatı</label>
                    <select id="px-fmt" class="metro-select">
                        <option value="image/png">PNG (Kayıpsız)</option>
                        <option value="image/jpeg">JPG (Küçük Boyut)</option>
                    </select>
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="px-scale">Çözünürlük Ölçeği</label>
                    <select id="px-scale" class="metro-select">
                        <option value="1">1x (Hızlı)</option>
                        <option value="1.5" selected>1.5x (Dengeli)</option>
                        <option value="2">2x (Yüksek)</option>
                    </select>
                </div>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-btn-primary" id="px-to-img">🖼 Sayfaları Görsele Çevir</button>
                <button type="button" class="metro-flat-btn" id="px-zip-all" disabled>📦 Tümünü .zip İndir</button>
                <button type="button" class="metro-flat-btn" id="px-to-text">📝 Metin Katmanını Çıkar</button>
                <button type="button" class="metro-flat-btn" id="px-ocr-btn">👁 Opsiyonel Türkçe OCR (Tesseract.js)</button>
            </div>
            <div id="px-ocr-consent" class="info-stripe hidden" style="margin-bottom:12px;">
                <div><strong>Türkçe OCR Onayı:</strong> Tarama (görsel) PDF'lerden metin okumak için <code>Tesseract.js</code> ve Türkçe dil modeli (~15 MB) CDN'den yalnızca şimdi yüklenir; veriler cihazınızdan çıkmaz.</div>
                <div class="tool-actions" style="margin-bottom:0;">
                    <button type="button" class="metro-btn-primary" id="px-ocr-confirm">✓ Onayla &amp; OCR Başlat</button>
                    <button type="button" class="metro-flat-btn" id="px-ocr-cancel">Vazgeç</button>
                </div>
            </div>
            <div id="px-thumbs" class="tool-thumb-grid"></div>
            <div class="tool-field" style="margin-top:12px;">
                <div class="row-between">
                    <label class="tool-label" for="px-text-out">Çıkarılan Metin / OCR Çıktısı</label>
                    <button type="button" class="metro-flat-btn xs" id="px-copy-text">📋 Metni Kopyala</button>
                </div>
                <textarea id="px-text-out" class="metro-textarea tool-textarea" style="min-height:150px;" placeholder="Metin çıkarma veya OCR sonucu burada görünür..."></textarea>
            </div>`;

        $("px-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
                setStatus("PDF.js yükleniyor...");
                await loadScriptOnce("pdfjs");
                window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIB_URLS.pdfjsWork;
                const buf = await readFileAsArrayBuffer(f);
                pdfDoc = await window.pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
                $("px-info").textContent = `${f.name} · ${pdfDoc.numPages} sayfa (${formatBytes(f.size)})`;
                $("px-pages").value = `1-${Math.min(pdfDoc.numPages, 5)}`;
                renderedBlobs = [];
                $("px-thumbs").innerHTML = "";
                $("px-zip-all").disabled = true;
                setStatus(`PDF.js ile yüklendi (${pdfDoc.numPages} sayfa).`, "ok");
            } catch (err) {
                setStatus(err.message || "PDF yüklenemedi.", "error");
            }
        });

        async function renderPageToCanvas(pageNum, scale) {
            const page = await pdfDoc.getPage(pageNum);
            const vp = page.getViewport({ scale });
            const canvas = document.createElement("canvas");
            canvas.width = Math.floor(vp.width);
            canvas.height = Math.floor(vp.height);
            await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
            return canvas;
        }

        $("px-to-img").addEventListener("click", async () => {
            if (!pdfDoc) { setStatus("Önce bir PDF dosyası seçin.", "error"); return; }
            const pages = parsePageRange($("px-pages").value, pdfDoc.numPages);
            if (!pages.length) { setStatus("Geçerli sayfa aralığı girin.", "error"); return; }
            const mime = $("px-fmt").value;
            const ext = mime === "image/jpeg" ? "jpg" : "png";
            const scale = parseFloat($("px-scale").value) || 1.5;
            renderedBlobs = [];
            const grid = $("px-thumbs");
            grid.innerHTML = "";

            try {
                for (let idx = 0; idx < pages.length; idx++) {
                    const pNum = pages[idx];
                    setStatus(`Sayfa ${pNum} dönüştürülüyor (${idx + 1}/${pages.length})...`);
                    const canvas = await renderPageToCanvas(pNum, scale);
                    const blob = await new Promise(r => canvas.toBlob(r, mime, 0.92));
                    const name = `sayfa-${pNum}.${ext}`;
                    renderedBlobs.push({ name, blob });
                    const url = URL.createObjectURL(blob);
                    const card = document.createElement("div");
                    card.className = "tool-thumb-card";
                    card.innerHTML = `<img src="${url}" alt="${escapeHtml(name)}"><div class="row-between"><span class="mono-sm">${escapeHtml(name)}</span><button type="button" class="metro-flat-btn xs">⬇</button></div>`;
                    card.querySelector("button").addEventListener("click", () => downloadBlob(blob, name));
                    grid.appendChild(card);
                }
                $("px-zip-all").disabled = renderedBlobs.length === 0;
                setStatus(`${renderedBlobs.length} sayfa ${ext.toUpperCase()} olarak oluşturuldu.`, "ok");
            } catch (err) {
                setStatus(err.message || "Sayfa dönüştürme hatası.", "error");
            }
        });

        $("px-zip-all").addEventListener("click", async () => {
            if (!renderedBlobs.length) return;
            try {
                setStatus("JSZip yükleniyor ve paketleniyor...");
                await loadScriptOnce("jszip");
                const zip = new window.JSZip();
                renderedBlobs.forEach(item => zip.file(item.name, item.blob));
                const zBlob = await zip.generateAsync({ type: "blob" });
                downloadBlob(zBlob, "pdf-gorseller.zip");
                setStatus("Tüm görseller .zip olarak indirildi.", "ok");
            } catch (err) {
                setStatus(err.message || "ZIP hatası.", "error");
            }
        });

        $("px-to-text").addEventListener("click", async () => {
            if (!pdfDoc) { setStatus("Önce bir PDF dosyası seçin.", "error"); return; }
            const pages = parsePageRange($("px-pages").value, pdfDoc.numPages);
            if (!pages.length) { setStatus("Geçerli sayfa aralığı girin.", "error"); return; }
            try {
                const chunks = [];
                for (const pNum of pages) {
                    setStatus(`Sayfa ${pNum} metni okunuyor...`);
                    const page = await pdfDoc.getPage(pNum);
                    const tc = await page.getTextContent();
                    const text = tc.items.map(it => it.str).join(" ");
                    chunks.push(`--- Sayfa ${pNum} ---\n${text}`);
                }
                $("px-text-out").value = chunks.join("\n\n");
                setStatus(`${pages.length} sayfadan metin çıkarıldı.`, "ok");
            } catch (err) {
                setStatus(err.message || "Metin çıkarma hatası.", "error");
            }
        });

        $("px-ocr-btn").addEventListener("click", () => {
            if (!pdfDoc) { setStatus("Önce bir PDF dosyası seçin.", "error"); return; }
            $("px-ocr-consent").classList.remove("hidden");
        });
        $("px-ocr-cancel").addEventListener("click", () => $("px-ocr-consent").classList.add("hidden"));

        $("px-ocr-confirm").addEventListener("click", async () => {
            $("px-ocr-consent").classList.add("hidden");
            const pages = parsePageRange($("px-pages").value, pdfDoc.numPages);
            if (!pages.length) { setStatus("Geçerli sayfa aralığı girin.", "error"); return; }
            try {
                setStatus("Tesseract.js yükleniyor (yalnızca onayınızla)...");
                await loadScriptOnce("tesseract");
                const out = [];
                for (let i = 0; i < pages.length; i++) {
                    const pNum = pages[i];
                    setStatus(`OCR: Sayfa ${pNum} hazırlanıyor (${i + 1}/${pages.length})...`);
                    const canvas = await renderPageToCanvas(pNum, 2);
                    const res = await window.Tesseract.recognize(canvas, "tur", {
                        logger: m => {
                            if (m.status === "recognizing text") {
                                setStatus(`OCR (tur) Sayfa ${pNum}: %${Math.round((m.progress || 0) * 100)}`);
                            }
                        }
                    });
                    out.push(`--- OCR Sayfa ${pNum} ---\n${(res?.data?.text || "").trim()}`);
                }
                $("px-text-out").value = out.join("\n\n");
                setStatus(`Türkçe OCR tamamlandı (${pages.length} sayfa).`, "ok");
            } catch (err) {
                setStatus(err.message || "OCR hatası.", "error");
            }
        });

        $("px-copy-text").addEventListener("click", () => copyText($("px-text-out").value, "Metin kopyalandı."));
    }

    /* =================================================================
       2.1 EXCEL / CSV ↔ JSON / HTML / MARKDOWN TABLO (SheetJS)
       ================================================================= */
    function renderSheetConvertTool(root) {
        let workbook = null;
        let currentRows = [];

        root.innerHTML = `
            <div class="tool-grid-2">
                <label class="tool-dropzone">
                    <span>📊 Excel (.xlsx/.xls), CSV veya JSON dosyası seçin</span>
                    <span class="mono-sm" id="sc-file-info" style="opacity:0.75;">SheetJS yalnızca bu araçta yüklenir</span>
                    <input type="file" id="sc-file" accept=".xlsx,.xls,.csv,.json">
                </label>
                <div class="tool-field">
                    <label class="tool-label" for="sc-paste">Veya CSV / JSON Yapıştır</label>
                    <textarea id="sc-paste" class="metro-textarea" style="min-height:92px;font-family:var(--font-mono);font-size:0.78rem;">Ad,Kategori,Fiyat\nArc B580,GPU,11500\nRyzen 5 5500,CPU,3200\nTogg T10F,EV,1850000</textarea>
                </div>
            </div>
            <div class="tool-actions">
                <select id="sc-sheet" class="metro-select hidden" style="width:auto;"></select>
                <button type="button" class="metro-btn-primary" id="sc-parse-paste">↻ Metni Tabloya Aktar</button>
                <button type="button" class="metro-flat-btn" data-out="json">→ JSON</button>
                <button type="button" class="metro-flat-btn" data-out="csv">→ CSV</button>
                <button type="button" class="metro-flat-btn" data-out="html">→ HTML Tablo</button>
                <button type="button" class="metro-flat-btn" data-out="md">→ Markdown</button>
                <button type="button" class="metro-flat-btn" id="sc-dl-xlsx">⬇ .xlsx İndir</button>
            </div>
            <div id="sc-preview" class="tool-table-wrap"></div>
            <div class="tool-field" style="margin-top:12px;">
                <div class="row-between">
                    <label class="tool-label" for="sc-output">Dönüştürülmüş Çıktı</label>
                    <div class="row-center" style="gap:6px;">
                        <button type="button" class="metro-flat-btn xs" id="sc-copy">📋 Kopyala</button>
                        <button type="button" class="metro-flat-btn xs" id="sc-download">⬇ İndir</button>
                    </div>
                </div>
                <textarea id="sc-output" class="metro-textarea tool-textarea" style="min-height:160px;"></textarea>
            </div>`;

        let lastFormat = "json";

        const renderTablePreview = rows => {
            currentRows = rows;
            const slot = $("sc-preview");
            if (!rows.length) { slot.innerHTML = `<div class="mono-sm" style="padding:12px;opacity:0.7;">Tablo boş.</div>`; return; }
            const cols = Array.from(new Set(rows.flatMap(r => Object.keys(r))));
            const head = `<thead><tr>${cols.map(c => `<th>${escapeHtml(c)}</th>`).join("")}</tr></thead>`;
            const body = `<tbody>${rows.slice(0, 100).map(r => `<tr>${cols.map(c => `<td>${escapeHtml(r[c] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody>`;
            slot.innerHTML = `<table class="tool-data-table">${head}${body}</table>`;
            exportFormat(lastFormat);
        };

        const exportFormat = fmt => {
            lastFormat = fmt;
            if (!currentRows.length) return;
            const cols = Array.from(new Set(currentRows.flatMap(r => Object.keys(r))));
            if (fmt === "json") {
                $("sc-output").value = JSON.stringify(currentRows, null, 2);
            } else if (fmt === "csv") {
                const esc = v => {
                    const s = String(v ?? "");
                    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
                };
                $("sc-output").value = [cols.map(esc).join(","), ...currentRows.map(r => cols.map(c => esc(r[c])).join(","))].join("\n");
            } else if (fmt === "html") {
                const th = cols.map(c => `    <th>${escapeHtml(c)}</th>`).join("\n");
                const trs = currentRows.map(r => `  <tr>\n${cols.map(c => `    <td>${escapeHtml(r[c] ?? "")}</td>`).join("\n")}\n  </tr>`).join("\n");
                $("sc-output").value = `<table>\n  <thead>\n  <tr>\n${th}\n  </tr>\n  </thead>\n  <tbody>\n${trs}\n  </tbody>\n</table>`;
            } else if (fmt === "md") {
                const escMd = v => String(v ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
                const header = `| ${cols.map(escMd).join(" | ")} |`;
                const sep = `| ${cols.map(() => "---").join(" | ")} |`;
                const lines = currentRows.map(r => `| ${cols.map(c => escMd(r[c])).join(" | ")} |`);
                $("sc-output").value = [header, sep, ...lines].join("\n");
            }
        };

        const loadSheetByName = name => {
            if (!workbook || !window.XLSX) return;
            const ws = workbook.Sheets[name];
            const rows = window.XLSX.utils.sheet_to_json(ws, { defval: "" });
            renderTablePreview(rows);
        };

        const parsePasted = async () => {
            const txt = $("sc-paste").value.trim();
            if (!txt) return;
            try {
                if (txt.startsWith("[") || txt.startsWith("{")) {
                    const data = JSON.parse(txt);
                    const arr = Array.isArray(data) ? data : [data];
                    renderTablePreview(arr);
                    setStatus(`JSON ayrıştırıldı (${arr.length} satır).`, "ok");
                } else {
                    setStatus("SheetJS yükleniyor...");
                    await loadScriptOnce("xlsx");
                    workbook = window.XLSX.read(txt, { type: "string" });
                    loadSheetByName(workbook.SheetNames[0]);
                    setStatus(`CSV ayrıştırıldı (${currentRows.length} satır).`, "ok");
                }
            } catch (err) {
                setStatus(err.message || "Veri ayrıştırılamadı.", "error");
            }
        };

        $("sc-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
                if (f.name.toLowerCase().endsWith(".json")) {
                    $("sc-paste").value = await f.text();
                    await parsePasted();
                    return;
                }
                setStatus("SheetJS yükleniyor...");
                await loadScriptOnce("xlsx");
                const buf = await readFileAsArrayBuffer(f);
                workbook = window.XLSX.read(buf, { type: "array" });
                const sel = $("sc-sheet");
                sel.innerHTML = workbook.SheetNames.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");
                sel.classList.toggle("hidden", workbook.SheetNames.length <= 1);
                $("sc-file-info").textContent = `${f.name} · ${workbook.SheetNames.length} sayfa`;
                loadSheetByName(workbook.SheetNames[0]);
                setStatus(`${f.name} yüklendi (${currentRows.length} satır).`, "ok");
            } catch (err) {
                setStatus(err.message || "Dosya okunamadı.", "error");
            }
        });

        $("sc-sheet").addEventListener("change", e => loadSheetByName(e.target.value));
        $("sc-parse-paste").addEventListener("click", parsePasted);
        root.querySelectorAll("[data-out]").forEach(b => b.addEventListener("click", () => exportFormat(b.dataset.out)));
        $("sc-copy").addEventListener("click", () => copyText($("sc-output").value, "Tablo çıktısı kopyalandı."));
        $("sc-download").addEventListener("click", () => {
            const extMap = { json: "json", csv: "csv", html: "html", md: "md" };
            downloadText($("sc-output").value, `tablo.${extMap[lastFormat] || "txt"}`);
        });
        $("sc-dl-xlsx").addEventListener("click", async () => {
            if (!currentRows.length) return;
            try {
                setStatus("SheetJS yükleniyor...");
                await loadScriptOnce("xlsx");
                const ws = window.XLSX.utils.json_to_sheet(currentRows);
                const wb = window.XLSX.utils.book_new();
                window.XLSX.utils.book_append_sheet(wb, ws, "Veri");
                window.XLSX.writeFile(wb, "tablo.xlsx");
                setStatus("Excel (.xlsx) indirildi.", "ok");
            } catch (err) {
                setStatus(err.message || "Excel oluşturulamadı.", "error");
            }
        });

        parsePasted();
    }

    /* =================================================================
       2.2 CSV → ÇİZGİ / SÜTUN GRAFİĞİ PNG (Chart.js)
       ================================================================= */
    function renderCsvChartTool(root) {
        const sampleCsv = `Ay,Menzil (km),Tuketim (kWh)
Oca,340,21.5
Sub,360,20.2
Mar,410,18.4
Nis,445,16.8
May,470,15.9
Haz,485,15.4`;

        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <div class="row-between">
                        <label class="tool-label" for="cc-csv">CSV Verisi (İlk satır başlık)</label>
                        <label class="metro-flat-btn xs" style="cursor:pointer;">📂 .csv Yükle<input type="file" id="cc-file" accept=".csv,text/csv" style="display:none;"></label>
                    </div>
                    <textarea id="cc-csv" class="metro-textarea" style="min-height:155px;font-family:var(--font-mono);font-size:0.8rem;"></textarea>
                </div>
                <div class="tool-box">
                    <div class="tool-grid-2">
                        <div class="tool-field">
                            <label class="tool-label" for="cc-type">Grafik Türü</label>
                            <select id="cc-type" class="metro-select">
                                <option value="bar">Sütun (Bar)</option>
                                <option value="line">Çizgi (Line)</option>
                                <option value="area">Alan (Area)</option>
                                <option value="hbar">Yatay Sütun</option>
                            </select>
                        </div>
                        <div class="tool-field">
                            <label class="tool-label" for="cc-bg">Arka Plan</label>
                            <select id="cc-bg" class="metro-select">
                                <option value="light">Açık (#FFFFFF)</option>
                                <option value="dark">Koyu (#0D1320)</option>
                            </select>
                        </div>
                    </div>
                    <div class="tool-field" style="margin-top:8px;">
                        <label class="tool-label" for="cc-title">Grafik Başlığı</label>
                        <input type="text" id="cc-title" class="metro-input" value="Aylık Performans Özeti">
                    </div>
                    <div class="tool-actions" style="margin-bottom:0;">
                        <button type="button" class="metro-btn-primary" id="cc-render">📈 Grafiği Çiz</button>
                        <button type="button" class="metro-flat-btn" id="cc-dl-png">⬇ PNG İndir</button>
                    </div>
                </div>
            </div>
            <div id="cc-wrap" class="tool-chart-wrap" style="margin-top:14px;">
                <canvas id="cc-canvas"></canvas>
            </div>`;

        $("cc-csv").value = sampleCsv;

        const parseSimpleCsv = text => {
            const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
            if (lines.length < 2) return null;
            const sep = lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
            const splitLine = line => line.split(sep).map(s => s.trim().replace(/^"|"$/g, ""));
            const headers = splitLine(lines[0]);
            const rows = lines.slice(1).map(splitLine);
            return { headers, rows };
        };

        const drawChart = async () => {
            const parsed = parseSimpleCsv($("cc-csv").value);
            if (!parsed || parsed.headers.length < 2) {
                setStatus("En az 2 sütun ve 1 veri satırı içeren CSV girin.", "error");
                return;
            }
            try {
                setStatus("Chart.js yükleniyor...");
                await loadScriptOnce("chartjs");
                if (state.activeChart) { state.activeChart.destroy(); state.activeChart = null; }
                const dark = $("cc-bg").value === "dark";
                const wrap = $("cc-wrap");
                wrap.classList.toggle("is-dark", dark);

                const typeSel = $("cc-type").value;
                const chartType = typeSel === "line" || typeSel === "area" ? "line" : "bar";
                const labels = parsed.rows.map(r => r[0] || "");
                const palette = ["#0078D7", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];
                const datasets = parsed.headers.slice(1).map((h, idx) => {
                    const col = palette[idx % palette.length];
                    return {
                        label: h,
                        data: parsed.rows.map(r => parseFloat(String(r[idx + 1] || "0").replace(",", ".")) || 0),
                        borderColor: col,
                        backgroundColor: typeSel === "area" ? col + "44" : col + "cc",
                        fill: typeSel === "area",
                        tension: 0.3,
                        borderWidth: 2
                    };
                });

                const txtCol = dark ? "#e2e8f0" : "#1e293b";
                const gridCol = dark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.1)";

                const bgPlugin = {
                    id: "solidBg",
                    beforeDraw(chart) {
                        const { ctx, width, height } = chart;
                        ctx.save();
                        ctx.fillStyle = dark ? "#0d1320" : "#ffffff";
                        ctx.fillRect(0, 0, width, height);
                        ctx.restore();
                    }
                };

                state.activeChart = new window.Chart($("cc-canvas").getContext("2d"), {
                    type: chartType,
                    data: { labels, datasets },
                    plugins: [bgPlugin],
                    options: {
                        responsive: true,
                        indexAxis: typeSel === "hbar" ? "y" : "x",
                        plugins: {
                            legend: { labels: { color: txtCol } },
                            title: { display: Boolean($("cc-title").value.trim()), text: $("cc-title").value.trim(), color: txtCol, font: { size: 15 } }
                        },
                        scales: {
                            x: { ticks: { color: txtCol }, grid: { color: gridCol } },
                            y: { ticks: { color: txtCol }, grid: { color: gridCol } }
                        }
                    }
                });
                setStatus("Grafik oluşturuldu.", "ok");
            } catch (err) {
                setStatus(err.message || "Chart.js hatası.", "error");
            }
        };

        $("cc-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            $("cc-csv").value = await f.text();
            drawChart();
        });
        $("cc-render").addEventListener("click", drawChart);
        $("cc-type").addEventListener("change", drawChart);
        $("cc-bg").addEventListener("change", drawChart);
        $("cc-dl-png").addEventListener("click", () => {
            if (!state.activeChart) return;
            $("cc-canvas").toBlob(blob => {
                if (blob) downloadBlob(blob, "grafik.png");
            }, "image/png");
        });

        drawChart();
    }

    /* =================================================================
       3.1 ÇOKLU GÖRSEL → TEK PDF (jsPDF)
       ================================================================= */
    function renderImgToPdfTool(root) {
        let items = [];

        root.innerHTML = `
            <label class="tool-dropzone">
                <span>🖼 PDF'e dönüştürülecek görselleri seçin (PNG, JPG, WebP)</span>
                <span class="mono-sm" style="opacity:0.75;">Sırayı değiştirebilir, tek tek silebilirsiniz</span>
                <input type="file" id="ip-files" accept="image/png,image/jpeg,image/webp" multiple>
            </label>
            <div class="tool-grid-3" style="margin-top:12px;">
                <div class="tool-field">
                    <label class="tool-label" for="ip-page">Sayfa Boyutu</label>
                    <select id="ip-page" class="metro-select">
                        <option value="a4">A4 (210×297 mm)</option>
                        <option value="letter">Letter</option>
                        <option value="fit">Görsel Boyutu (Tam Sığdır)</option>
                    </select>
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="ip-orient">Yönelim</label>
                    <select id="ip-orient" class="metro-select">
                        <option value="auto">Otomatik (Görsele Göre)</option>
                        <option value="portrait">Dikey</option>
                        <option value="landscape">Yatay</option>
                    </select>
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="ip-margin">Kenar Boşluğu (mm)</label>
                    <input type="number" id="ip-margin" class="metro-input" value="10" min="0" max="40">
                </div>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-btn-primary" id="ip-build">📄 Tek PDF Oluştur &amp; İndir</button>
                <button type="button" class="metro-flat-btn" id="ip-clear">Listeyi Temizle</button>
            </div>
            <div id="ip-list" class="tool-file-list"></div>`;

        const drawList = () => {
            const slot = $("ip-list");
            if (!items.length) { slot.innerHTML = `<div class="mono-sm" style="opacity:0.65;">Henüz görsel eklenmedi.</div>`; return; }
            slot.innerHTML = items.map((f, i) => `
                <div class="tool-file-item">
                    <span class="truncate" style="flex:1;">${i + 1}. ${escapeHtml(f.name)} (${escapeHtml(formatBytes(f.size))})</span>
                    <span class="row-center" style="gap:4px;">
                        <button type="button" class="metro-flat-btn xs" data-mv="${i}" data-dir="-1">↑</button>
                        <button type="button" class="metro-flat-btn xs" data-mv="${i}" data-dir="1">↓</button>
                        <button type="button" class="metro-flat-btn xs" data-rm="${i}">✕</button>
                    </span>
                </div>`).join("");
            slot.querySelectorAll("[data-mv]").forEach(b => b.addEventListener("click", () => {
                const i = Number(b.dataset.mv), j = i + Number(b.dataset.dir);
                if (j < 0 || j >= items.length) return;
                [items[i], items[j]] = [items[j], items[i]];
                drawList();
            }));
            slot.querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", () => {
                items.splice(Number(b.dataset.rm), 1);
                drawList();
            }));
        };
        drawList();

        $("ip-files").addEventListener("change", e => {
            items.push(...Array.from(e.target.files || []));
            drawList();
            e.target.value = "";
        });
        $("ip-clear").addEventListener("click", () => { items = []; drawList(); });

        $("ip-build").addEventListener("click", async () => {
            if (!items.length) { setStatus("En az bir görsel seçin.", "error"); return; }
            try {
                setStatus("jsPDF yükleniyor...");
                await loadScriptOnce("jspdf");
                const { jsPDF } = window.jspdf;
                const pageMode = $("ip-page").value;
                const orientMode = $("ip-orient").value;
                const margin = Math.max(0, Number($("ip-margin").value) || 0);
                let doc = null;

                for (let i = 0; i < items.length; i++) {
                    setStatus(`Görsel ekleniyor (${i + 1}/${items.length})...`);
                    const dataUrl = await readFileAsDataUrl(items[i]);
                    const img = await loadImageElement(dataUrl);
                    const cvs = document.createElement("canvas");
                    cvs.width = img.naturalWidth;
                    cvs.height = img.naturalHeight;
                    const ctx = cvs.getContext("2d");
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(0, 0, cvs.width, cvs.height);
                    ctx.drawImage(img, 0, 0);
                    const jpegUrl = cvs.toDataURL("image/jpeg", 0.92);

                    const ori = orientMode === "auto"
                        ? (img.naturalWidth > img.naturalHeight ? "landscape" : "portrait")
                        : orientMode;

                    if (pageMode === "fit") {
                        const pxToMm = 0.264583;
                        const wMm = img.naturalWidth * pxToMm;
                        const hMm = img.naturalHeight * pxToMm;
                        if (!doc) doc = new jsPDF({ orientation: wMm > hMm ? "l" : "p", unit: "mm", format: [wMm, hMm] });
                        else doc.addPage([wMm, hMm], wMm > hMm ? "l" : "p");
                        doc.addImage(jpegUrl, "JPEG", 0, 0, wMm, hMm);
                    } else {
                        if (!doc) doc = new jsPDF({ orientation: ori, unit: "mm", format: pageMode });
                        else doc.addPage(pageMode, ori);
                        const pw = doc.internal.pageSize.getWidth();
                        const ph = doc.internal.pageSize.getHeight();
                        const maxW = pw - margin * 2;
                        const maxH = ph - margin * 2;
                        const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
                        const dw = img.naturalWidth * ratio;
                        const dh = img.naturalHeight * ratio;
                        doc.addImage(jpegUrl, "JPEG", (pw - dw) / 2, (ph - dh) / 2, dw, dh);
                    }
                }
                doc.save("gorseller.pdf");
                setStatus(`${items.length} görsel tek PDF olarak indirildi.`, "ok");
            } catch (err) {
                setStatus(err.message || "PDF oluşturulamadı.", "error");
            }
        });
    }

    /* =================================================================
       3.2 CANVAS TOPLU GÖRSEL SIKIŞTIRICI / BOYUT / FORMAT DÖNÜŞTÜRÜCÜ
       ================================================================= */
    function renderImgBatchTool(root) {
        let files = [];
        let results = [];

        root.innerHTML = `
            <label class="tool-dropzone">
                <span>🗜 Görselleri seçin (çoklu sıkıştırma, yeniden boyutlandırma, format dönüştürme)</span>
                <span class="mono-sm" id="ib-info" style="opacity:0.75;">Tamamen HTML5 Canvas ile cihazınızda işlenir</span>
                <input type="file" id="ib-files" accept="image/*" multiple>
            </label>
            <div class="tool-grid-3" style="margin-top:12px;">
                <div class="tool-field">
                    <label class="tool-label" for="ib-fmt">Çıktı Formatı</label>
                    <select id="ib-fmt" class="metro-select">
                        <option value="image/webp">WebP (En İyi Sıkıştırma)</option>
                        <option value="image/jpeg">JPEG</option>
                        <option value="image/png">PNG (Kayıpsız)</option>
                    </select>
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="ib-qual">Kalite: <span id="ib-qual-val">82%</span></label>
                    <input type="range" id="ib-qual" min="10" max="100" value="82" style="margin-top:10px;">
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="ib-maxw">Maks. Genişlik (px, 0=orijinal)</label>
                    <input type="number" id="ib-maxw" class="metro-input" value="1920" min="0" max="8000">
                </div>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-btn-primary" id="ib-run">⚡ Toplu Dönüştür</button>
                <button type="button" class="metro-flat-btn" id="ib-zip" disabled>📦 Tümünü .zip İndir</button>
            </div>
            <div id="ib-results" class="tool-file-list"></div>`;

        $("ib-qual").addEventListener("input", e => { $("ib-qual-val").textContent = `${e.target.value}%`; });
        $("ib-files").addEventListener("change", e => {
            files = Array.from(e.target.files || []);
            $("ib-info").textContent = `${files.length} görsel seçildi (${formatBytes(files.reduce((a, b) => a + b.size, 0))})`;
        });

        $("ib-run").addEventListener("click", async () => {
            if (!files.length) { setStatus("Önce görsel seçin.", "error"); return; }
            const mime = $("ib-fmt").value;
            const ext = mime === "image/webp" ? "webp" : mime === "image/jpeg" ? "jpg" : "png";
            const qual = (Number($("ib-qual").value) || 82) / 100;
            const maxW = Math.max(0, Number($("ib-maxw").value) || 0);
            results = [];
            const slot = $("ib-results");
            slot.innerHTML = "";
            let totalBefore = 0, totalAfter = 0;

            try {
                for (let i = 0; i < files.length; i++) {
                    const f = files[i];
                    totalBefore += f.size;
                    setStatus(`İşleniyor (${i + 1}/${files.length}): ${f.name}`);
                    const dataUrl = await readFileAsDataUrl(f);
                    const img = await loadImageElement(dataUrl);
                    let w = img.naturalWidth, h = img.naturalHeight;
                    if (maxW > 0 && w > maxW) {
                        h = Math.round(h * (maxW / w));
                        w = maxW;
                    }
                    const cvs = document.createElement("canvas");
                    cvs.width = w; cvs.height = h;
                    const ctx = cvs.getContext("2d");
                    if (mime === "image/jpeg") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); }
                    ctx.drawImage(img, 0, 0, w, h);
                    const blob = await new Promise(r => cvs.toBlob(r, mime, qual));
                    totalAfter += blob.size;
                    const base = f.name.replace(/\.[^.]+$/, "");
                    const outName = `${base}.${ext}`;
                    results.push({ name: outName, blob });
                    const diffPct = Math.round((1 - blob.size / Math.max(1, f.size)) * 100);
                    const row = document.createElement("div");
                    row.className = "tool-file-item";
                    row.innerHTML = `<span class="truncate" style="flex:1;">${escapeHtml(outName)} <span class="mono-sm" style="color:var(--accent-light);">${w}×${h} · ${escapeHtml(formatBytes(f.size))} → ${escapeHtml(formatBytes(blob.size))} (${diffPct >= 0 ? "-" + diffPct : "+" + Math.abs(diffPct)}%)</span></span><button type="button" class="metro-flat-btn xs">⬇ İndir</button>`;
                    row.querySelector("button").addEventListener("click", () => downloadBlob(blob, outName));
                    slot.appendChild(row);
                }
                $("ib-zip").disabled = results.length === 0;
                const saved = Math.round((1 - totalAfter / Math.max(1, totalBefore)) * 100);
                setStatus(`${results.length} görsel dönüştürüldü · Toplam: ${formatBytes(totalBefore)} → ${formatBytes(totalAfter)} (%${saved} tasarruf).`, "ok");
            } catch (err) {
                setStatus(err.message || "Dönüştürme hatası.", "error");
            }
        });

        $("ib-zip").addEventListener("click", async () => {
            if (!results.length) return;
            try {
                await loadScriptOnce("jszip");
                const zip = new window.JSZip();
                results.forEach(r => zip.file(r.name, r.blob));
                downloadBlob(await zip.generateAsync({ type: "blob" }), "sikistirilmis-gorseller.zip");
                setStatus("ZIP indirildi.", "ok");
            } catch (err) {
                setStatus(err.message, "error");
            }
        });
    }

    /* =================================================================
       3.3 TEK LOGODAN FAVICON.ICO + PNG SETİ (Canvas + JSZip)
       ================================================================= */
    async function buildIcoBlobFromPngBuffers(entries) {
        // entries: [{ size, bytes: Uint8Array }]
        const count = entries.length;
        const headerSize = 6 + count * 16;
        let offset = headerSize;
        const totalSize = headerSize + entries.reduce((s, e) => s + e.bytes.length, 0);
        const buf = new ArrayBuffer(totalSize);
        const view = new DataView(buf);
        const u8 = new Uint8Array(buf);

        view.setUint16(0, 0, true); // Reserved
        view.setUint16(2, 1, true); // ICO type
        view.setUint16(4, count, true);

        entries.forEach((entry, idx) => {
            const p = 6 + idx * 16;
            const dim = entry.size >= 256 ? 0 : entry.size;
            view.setUint8(p, dim);
            view.setUint8(p + 1, dim);
            view.setUint8(p + 2, 0);
            view.setUint8(p + 3, 0);
            view.setUint16(p + 4, 1, true);
            view.setUint16(p + 6, 32, true);
            view.setUint32(p + 8, entry.bytes.length, true);
            view.setUint32(p + 12, offset, true);
            u8.set(entry.bytes, offset);
            offset += entry.bytes.length;
        });
        return new Blob([buf], { type: "image/x-icon" });
    }

    function renderFaviconTool(root) {
        let sourceImg = null;
        let icoBlob = null;
        let pngSet = [];

        root.innerHTML = `
            <div class="tool-grid-2">
                <label class="tool-dropzone">
                    <span>⭐ Tek bir logo yükleyin (PNG, SVG, JPG — kare önerilir)</span>
                    <span class="mono-sm" id="fv-info" style="opacity:0.75;">16, 32, 48, 180, 192, 512px PNG + gerçek favicon.ico üretir</span>
                    <input type="file" id="fv-file" accept="image/*,.svg">
                </label>
                <div class="tool-box">
                    <div class="tool-grid-3">
                        <div class="tool-field">
                            <label class="tool-label" for="fv-bg">Arka Plan</label>
                            <input type="color" id="fv-bg" value="#0078D7" style="width:100%;height:38px;border:1px solid var(--border-subtle);background:none;">
                        </div>
                        <div class="tool-field">
                            <label class="tool-label" for="fv-trans">Şeffaf</label>
                            <select id="fv-trans" class="metro-select">
                                <option value="1" selected>Şeffaf</option>
                                <option value="0">Düz Renk</option>
                            </select>
                        </div>
                        <div class="tool-field">
                            <label class="tool-label" for="fv-pad">Boşluk (%)</label>
                            <input type="number" id="fv-pad" class="metro-input" value="8" min="0" max="35">
                        </div>
                    </div>
                    <div class="tool-actions" style="margin-bottom:0;">
                        <button type="button" class="metro-btn-primary" id="fv-gen">⚡ Seti Oluştur</button>
                        <button type="button" class="metro-flat-btn" id="fv-dl-ico" disabled>⬇ favicon.ico</button>
                        <button type="button" class="metro-flat-btn" id="fv-dl-zip" disabled>📦 Tüm Set (.zip)</button>
                    </div>
                </div>
            </div>
            <div id="fv-preview" class="tool-thumb-grid"></div>
            <div class="tool-field" style="margin-top:12px;">
                <div class="row-between">
                    <label class="tool-label" for="fv-html">HTML &lt;head&gt; Etiketleri</label>
                    <button type="button" class="metro-flat-btn xs" id="fv-copy-html">📋 Kopyala</button>
                </div>
                <textarea id="fv-html" class="metro-textarea" style="min-height:96px;font-family:var(--font-mono);font-size:0.76rem;" readonly><link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest"></textarea>
            </div>`;

        $("fv-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
                const url = await readFileAsDataUrl(f);
                sourceImg = await loadImageElement(url);
                $("fv-info").textContent = `${f.name} (${sourceImg.naturalWidth}×${sourceImg.naturalHeight})`;
                generate();
            } catch (err) {
                setStatus(err.message, "error");
            }
        });

        async function generate() {
            if (!sourceImg) { setStatus("Önce bir logo dosyası seçin.", "error"); return; }
            const sizes = [
                { size: 16, name: "favicon-16x16.png", inIco: true },
                { size: 32, name: "favicon-32x32.png", inIco: true },
                { size: 48, name: "favicon-48x48.png", inIco: true },
                { size: 180, name: "apple-touch-icon.png", inIco: false },
                { size: 192, name: "android-chrome-192x192.png", inIco: false },
                { size: 512, name: "android-chrome-512x512.png", inIco: false }
            ];
            const transparent = $("fv-trans").value === "1";
            const bg = $("fv-bg").value;
            const padPct = Math.max(0, Math.min(35, Number($("fv-pad").value) || 0)) / 100;

            pngSet = [];
            const icoEntries = [];
            const grid = $("fv-preview");
            grid.innerHTML = "";

            for (const s of sizes) {
                const cvs = document.createElement("canvas");
                cvs.width = s.size; cvs.height = s.size;
                const ctx = cvs.getContext("2d");
                if (!transparent) { ctx.fillStyle = bg; ctx.fillRect(0, 0, s.size, s.size); }
                const pad = s.size * padPct;
                const avail = s.size - pad * 2;
                const scale = Math.min(avail / sourceImg.naturalWidth, avail / sourceImg.naturalHeight);
                const dw = sourceImg.naturalWidth * scale;
                const dh = sourceImg.naturalHeight * scale;
                ctx.drawImage(sourceImg, (s.size - dw) / 2, (s.size - dh) / 2, dw, dh);

                const blob = await new Promise(r => cvs.toBlob(r, "image/png"));
                pngSet.push({ name: s.name, blob });
                if (s.inIco) {
                    const ab = await blob.arrayBuffer();
                    icoEntries.push({ size: s.size, bytes: new Uint8Array(ab) });
                }
                const card = document.createElement("div");
                card.className = "tool-thumb-card";
                card.innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="${escapeHtml(s.name)}" style="image-rendering:pixelated;"><div class="row-between"><span class="mono-sm">${s.size}×${s.size}</span><button type="button" class="metro-flat-btn xs">⬇</button></div>`;
                card.querySelector("button").addEventListener("click", () => downloadBlob(blob, s.name));
                grid.appendChild(card);
            }

            icoBlob = await buildIcoBlobFromPngBuffers(icoEntries);
            $("fv-dl-ico").disabled = false;
            $("fv-dl-zip").disabled = false;
            setStatus(`favicon.ico (16/32/48px) ve ${pngSet.length} PNG ikonu oluşturuldu.`, "ok");
        }

        $("fv-gen").addEventListener("click", generate);
        $("fv-dl-ico").addEventListener("click", () => icoBlob && downloadBlob(icoBlob, "favicon.ico"));
        $("fv-copy-html").addEventListener("click", () => copyText($("fv-html").value, "Favicon HTML etiketleri kopyalandı."));
        $("fv-dl-zip").addEventListener("click", async () => {
            if (!icoBlob || !pngSet.length) return;
            try {
                await loadScriptOnce("jszip");
                const zip = new window.JSZip();
                zip.file("favicon.ico", icoBlob);
                pngSet.forEach(p => zip.file(p.name, p.blob));
                zip.file("site.webmanifest", JSON.stringify({
                    name: "Site",
                    short_name: "Site",
                    icons: [
                        { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
                        { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" }
                    ],
                    theme_color: $("fv-bg").value,
                    background_color: $("fv-bg").value,
                    display: "standalone"
                }, null, 2));
                downloadBlob(await zip.generateAsync({ type: "blob" }), "favicon-set.zip");
                setStatus("favicon-set.zip indirildi.", "ok");
            } catch (err) {
                setStatus(err.message, "error");
            }
        });
    }

    /* =================================================================
       3.4 SVG ↔ PNG / JSX & SVG TEMİZLEYİCİ
       ================================================================= */
    function renderSvgTool(root) {
        const sampleSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <!-- Örnek vektör -->
  <rect x="8" y="8" width="104" height="104" fill="#0078D7" stroke="#64beff" stroke-width="4"/>
  <path d="M34 62 L52 80 L88 42" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="square"/>
</svg>`;

        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <div class="row-between">
                        <label class="tool-label" for="svg-in">SVG Kaynak Kodu</label>
                        <div class="row-center" style="gap:6px;">
                            <label class="metro-flat-btn xs" style="cursor:pointer;">📂 .svg Yükle<input type="file" id="svg-file" accept=".svg,image/svg+xml" style="display:none;"></label>
                            <label class="metro-flat-btn xs" style="cursor:pointer;">🖼 PNG → SVG<input type="file" id="svg-from-png" accept="image/png,image/jpeg,image/webp" style="display:none;"></label>
                        </div>
                    </div>
                    <textarea id="svg-in" class="metro-textarea tool-textarea"></textarea>
                </div>
                <div class="tool-field">
                    <span class="tool-label">Canlı SVG Önizleme</span>
                    <div id="svg-stage" class="tool-canvas-stage"></div>
                </div>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-btn-primary" id="svg-clean">🧹 SVG Temizle</button>
                <button type="button" class="metro-flat-btn" id="svg-to-jsx">⚛ JSX Bileşeni Üret</button>
                <input type="number" id="svg-w" class="metro-input" value="512" min="16" max="4096" style="width:92px;" title="PNG Genişlik (px)">
                <button type="button" class="metro-flat-btn" id="svg-to-png">⬇ PNG İndir</button>
                <button type="button" class="metro-flat-btn" id="svg-dl">⬇ Temiz .svg İndir</button>
            </div>
            <div class="tool-field">
                <div class="row-between">
                    <label class="tool-label" for="svg-out">JSX / Temizlenmiş Çıktı</label>
                    <button type="button" class="metro-flat-btn xs" id="svg-copy">📋 Kopyala</button>
                </div>
                <textarea id="svg-out" class="metro-textarea" style="min-height:140px;font-family:var(--font-mono);font-size:0.78rem;"></textarea>
            </div>`;

        const svgIn = $("svg-in");
        const stage = $("svg-stage");
        svgIn.value = sampleSvg;

        const cleanSvgString = raw => {
            const doc = new DOMParser().parseFromString(raw, "image/svg+xml");
            const svg = doc.querySelector("svg");
            if (!svg || doc.querySelector("parsererror")) throw new Error("Geçersiz SVG sözdizimi.");
            svg.querySelectorAll("script, metadata, foreignObject").forEach(n => n.remove());
            const walk = node => {
                if (node.nodeType === 8) { node.remove(); return; }
                if (node.nodeType === 1) {
                    for (const attr of Array.from(node.attributes)) {
                        const n = attr.name.toLowerCase();
                        if (n.startsWith("on") || n.startsWith("inkscape:") || n.startsWith("sodipodi:") || (n === "href" && attr.value.trim().toLowerCase().startsWith("javascript:"))) {
                            node.removeAttribute(attr.name);
                        }
                    }
                    Array.from(node.childNodes).forEach(walk);
                }
            };
            walk(svg);
            return new XMLSerializer().serializeToString(svg).replace(/>\s+</g, "><").trim();
        };

        const previewSvg = () => {
            try {
                const safe = cleanSvgString(svgIn.value);
                const blob = new Blob([safe], { type: "image/svg+xml;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                stage.innerHTML = `<img src="${url}" alt="SVG Önizleme" style="max-width:100%;max-height:200px;">`;
            } catch {
                stage.innerHTML = `<span class="mono-sm" style="color:#f87171;">SVG önizlenemedi.</span>`;
            }
        };
        previewSvg();
        svgIn.addEventListener("input", previewSvg);

        $("svg-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            svgIn.value = await f.text();
            previewSvg();
        });

        $("svg-from-png").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            const dataUrl = await readFileAsDataUrl(f);
            const img = await loadImageElement(dataUrl);
            const wrapped = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${img.naturalWidth} ${img.naturalHeight}" width="${img.naturalWidth}" height="${img.naturalHeight}"><image href="${dataUrl}" width="${img.naturalWidth}" height="${img.naturalHeight}"/></svg>`;
            svgIn.value = wrapped;
            $("svg-out").value = wrapped;
            previewSvg();
            setStatus(`PNG (${img.naturalWidth}×${img.naturalHeight}) SVG kapsayıcısına aktarıldı.`, "ok");
        });

        $("svg-clean").addEventListener("click", () => {
            try {
                const before = svgIn.value.length;
                const cleaned = cleanSvgString(svgIn.value);
                svgIn.value = cleaned;
                $("svg-out").value = cleaned;
                previewSvg();
                const pct = Math.max(0, Math.round((1 - cleaned.length / Math.max(1, before)) * 100));
                setStatus(`SVG temizlendi: ${before} → ${cleaned.length} karakter (-%${pct}).`, "ok");
            } catch (err) {
                setStatus(err.message, "error");
            }
        });

        $("svg-to-jsx").addEventListener("click", () => {
            try {
                let s = cleanSvgString(svgIn.value);
                const map = {
                    "class=": "className=", "stroke-width=": "strokeWidth=", "stroke-linecap=": "strokeLinecap=",
                    "stroke-linejoin=": "strokeLinejoin=", "stroke-dasharray=": "strokeDasharray=",
                    "fill-rule=": "fillRule=", "clip-rule=": "clipRule=", "fill-opacity=": "fillOpacity=",
                    "stroke-opacity=": "strokeOpacity=", "stop-color=": "stopColor=", "stop-opacity=": "stopOpacity=",
                    "xlink:href=": "xlinkHref=", "xmlns:xlink=": "xmlnsXlink="
                };
                for (const [k, v] of Object.entries(map)) s = s.split(k).join(v);
                s = s.replace(/<svg\b/, "<svg {...props}");
                $("svg-out").value = `export function Icon(props) {\n  return (\n    ${s}\n  );\n}`;
                setStatus("React JSX bileşeni oluşturuldu.", "ok");
            } catch (err) {
                setStatus(err.message, "error");
            }
        });

        $("svg-to-png").addEventListener("click", async () => {
            try {
                const safe = cleanSvgString(svgIn.value);
                const w = Math.max(16, Math.min(4096, Number($("svg-w").value) || 512));
                const url = URL.createObjectURL(new Blob([safe], { type: "image/svg+xml;charset=utf-8" }));
                const img = await loadImageElement(url);
                const ratio = img.naturalHeight && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1;
                const h = Math.max(16, Math.round(w * ratio));
                const cvs = document.createElement("canvas");
                cvs.width = w; cvs.height = h;
                cvs.getContext("2d").drawImage(img, 0, 0, w, h);
                URL.revokeObjectURL(url);
                cvs.toBlob(b => b && downloadBlob(b, `vektor-${w}x${h}.png`), "image/png");
                setStatus(`PNG (${w}×${h}) indirildi.`, "ok");
            } catch (err) {
                setStatus(err.message || "PNG dönüştürme hatası.", "error");
            }
        });

        $("svg-dl").addEventListener("click", () => {
            try { downloadText(cleanSvgString(svgIn.value), "temiz.svg", "image/svg+xml;charset=utf-8"); }
            catch (err) { setStatus(err.message, "error"); }
        });
        $("svg-copy").addEventListener("click", () => copyText($("svg-out").value || svgIn.value, "Çıktı kopyalandı."));
    }

    /* =================================================================
       3.5 EXIF / GPS OKUYUCU & CANVAS TEMİZLEYİCİ (Saf JS + Canvas)
       ================================================================= */
    function parseJpegExif(arrayBuffer) {
        const view = new DataView(arrayBuffer);
        if (view.byteLength < 12 || view.getUint16(0, false) !== 0xFFD8) return null;
        let offset = 2;
        while (offset < view.byteLength - 4) {
            const marker = view.getUint16(offset, false);
            offset += 2;
            if (marker === 0xFFE1) {
                const len = view.getUint16(offset, false);
                const header = String.fromCharCode(
                    view.getUint8(offset + 2), view.getUint8(offset + 3),
                    view.getUint8(offset + 4), view.getUint8(offset + 5)
                );
                if (header === "Exif") {
                    const tiffStart = offset + 8;
                    const little = view.getUint16(tiffStart, false) === 0x4949;
                    const firstIfd = view.getUint32(tiffStart + 4, little);
                    const tags = {};

                    const readAscii = (valOff, count) => {
                        let s = "";
                        for (let i = 0; i < count; i++) {
                            const c = view.getUint8(valOff + i);
                            if (c === 0) break;
                            s += String.fromCharCode(c);
                        }
                        return s.trim();
                    };
                    const readRational = pos => {
                        const n = view.getUint32(pos, little);
                        const d = view.getUint32(pos + 4, little);
                        return d ? n / d : 0;
                    };
                    const readIfd = (dirStart, map) => {
                        if (dirStart < 0 || dirStart + 2 > view.byteLength) return {};
                        const entries = view.getUint16(dirStart, little);
                        const out = {};
                        for (let i = 0; i < entries; i++) {
                            const ep = dirStart + 2 + i * 12;
                            if (ep + 12 > view.byteLength) break;
                            const tag = view.getUint16(ep, little);
                            const type = view.getUint16(ep + 2, little);
                            const count = view.getUint32(ep + 4, little);
                            const valPos = ep + 8;
                            const valOff = tiffStart + view.getUint32(valPos, little);
                            if (tag === 0x8769) out._exifPtr = tiffStart + view.getUint32(valPos, little);
                            if (tag === 0x8825) out._gpsPtr = tiffStart + view.getUint32(valPos, little);
                            const name = map[tag];
                            if (!name) continue;
                            if (type === 2) {
                                out[name] = readAscii(count > 4 ? valOff : valPos, count);
                            } else if (type === 3) {
                                out[name] = view.getUint16(valPos, little);
                            } else if (type === 4) {
                                out[name] = view.getUint32(valPos, little);
                            } else if (type === 5) {
                                if (count === 3) out[name] = [readRational(valOff), readRational(valOff + 8), readRational(valOff + 16)];
                                else out[name] = readRational(valOff);
                            }
                        }
                        return out;
                    };

                    const ifd0Map = { 0x010F: "Marka", 0x0110: "Model", 0x0112: "Yönelim", 0x0131: "Yazılım", 0x0132: "Tarih" };
                    const exifMap = { 0x829A: "Pozlama (sn)", 0x829D: "Diyafram (f)", 0x8827: "ISO", 0x9003: "Çekim Tarihi", 0x920A: "Odak Uzaklığı (mm)" };
                    const gpsMap  = { 0x0001: "LatRef", 0x0002: "Lat", 0x0003: "LonRef", 0x0004: "Lon", 0x0006: "Rakım (m)" };

                    const d0 = readIfd(tiffStart + firstIfd, ifd0Map);
                    Object.assign(tags, d0);
                    if (d0._exifPtr) Object.assign(tags, readIfd(d0._exifPtr, exifMap));
                    if (d0._gpsPtr) {
                        const g = readIfd(d0._gpsPtr, gpsMap);
                        if (Array.isArray(g.Lat) && Array.isArray(g.Lon)) {
                            const toDec = (dms, ref) => {
                                const dec = dms[0] + dms[1] / 60 + dms[2] / 3600;
                                return (ref === "S" || ref === "W") ? -dec : dec;
                            };
                            tags["GPS Enlem"] = toDec(g.Lat, g.LatRef).toFixed(6);
                            tags["GPS Boylam"] = toDec(g.Lon, g.LonRef).toFixed(6);
                        }
                        if (g["Rakım (m)"] !== undefined) tags["GPS Rakım (m)"] = Number(g["Rakım (m)"]).toFixed(1);
                    }
                    delete tags._exifPtr;
                    delete tags._gpsPtr;
                    return tags;
                }
                offset += len;
            } else if ((marker & 0xFF00) !== 0xFF00) {
                break;
            } else {
                offset += view.getUint16(offset, false);
            }
        }
        return null;
    }

    function renderExifTool(root) {
        let currentFile = null;

        root.innerHTML = `
            <label class="tool-dropzone">
                <span>🧭 EXIF / GPS verisini incelemek ve temizlemek için fotoğraf seçin (JPG/PNG/WebP)</span>
                <span class="mono-sm" id="ex-info" style="opacity:0.75;">Tüm okuma ve Canvas temizliği cihazınızda yapılır</span>
                <input type="file" id="ex-file" accept="image/jpeg,image/png,image/webp">
            </label>
            <div class="tool-actions">
                <select id="ex-fmt" class="metro-select" style="width:auto;">
                    <option value="image/jpeg">Temiz JPEG İndir (%94)</option>
                    <option value="image/png">Temiz PNG İndir</option>
                    <option value="image/webp">Temiz WebP İndir (%92)</option>
                </select>
                <button type="button" class="metro-btn-primary" id="ex-clean" disabled>🧹 Canvas ile EXIF/GPS Temizle &amp; İndir</button>
            </div>
            <div id="ex-meta-slot"></div>`;

        $("ex-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            currentFile = f;
            $("ex-clean").disabled = false;
            $("ex-info").textContent = `${f.name} · ${formatBytes(f.size)}`;
            const buf = await readFileAsArrayBuffer(f);
            const exif = parseJpegExif(buf);
            const slot = $("ex-meta-slot");

            if (!exif || !Object.keys(exif).length) {
                slot.innerHTML = `<div class="info-stripe">Bu görselde JPEG EXIF/GPS etiketi bulunamadı (veya format PNG/WebP). Yine de Canvas ile yeniden çizerek tüm gizli metadata bloklarını temizleyebilirsiniz.</div>`;
                setStatus("EXIF etiketi bulunamadı.", "ok");
                return;
            }

            const hasGps = Boolean(exif["GPS Enlem"] && exif["GPS Boylam"]);
            const gpsBanner = hasGps
                ? `<div class="info-stripe" style="border-left-color:#f87171;background:rgba(220,38,38,0.18);"><strong>⚠ GPS Konum Verisi Tespit Edildi:</strong> ${escapeHtml(exif["GPS Enlem"])}, ${escapeHtml(exif["GPS Boylam"])} — Paylaşmadan önce temizlemeniz önerilir.</div>`
                : "";
            const rows = Object.entries(exif).map(([k, v]) => `<tr><td><strong>${escapeHtml(k)}</strong></td><td>${escapeHtml(typeof v === "number" ? Number(v.toFixed(4)) : v)}</td></tr>`).join("");
            slot.innerHTML = `${gpsBanner}<div class="tool-table-wrap"><table class="tool-data-table"><thead><tr><th>EXIF Etiketi</th><th>Değer</th></tr></thead><tbody>${rows}</tbody></table></div>`;
            setStatus(`${Object.keys(exif).length} EXIF etiketi okundu.`, "ok");
        });

        $("ex-clean").addEventListener("click", async () => {
            if (!currentFile) return;
            try {
                const url = await readFileAsDataUrl(currentFile);
                const img = await loadImageElement(url);
                const cvs = document.createElement("canvas");
                cvs.width = img.naturalWidth;
                cvs.height = img.naturalHeight;
                cvs.getContext("2d").drawImage(img, 0, 0);
                const mime = $("ex-fmt").value;
                const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
                const qual = mime === "image/jpeg" ? 0.94 : 0.92;
                cvs.toBlob(blob => {
                    if (!blob) return;
                    const base = currentFile.name.replace(/\.[^.]+$/, "");
                    downloadBlob(blob, `${base}-temiz.${ext}`);
                    setStatus(`EXIF/GPS/XMP tamamen temizlendi ve ${base}-temiz.${ext} indirildi.`, "ok");
                }, mime, qual);
            } catch (err) {
                setStatus(err.message || "Temizleme hatası.", "error");
            }
        });
    }

    /* =================================================================
       3.6 TOPLU .ZIP PAKETLEME & LİSTELEME / ÇIKARMA (JSZip)
       ================================================================= */
    function renderZipTool(root) {
        let packFiles = [];

        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">1) Toplu .zip Paketle</div>
                    <label class="tool-dropzone">
                        <span>📦 Paketlenecek dosyaları seçin (çoklu)</span>
                        <input type="file" id="zp-pack-in" multiple>
                    </label>
                    <div class="tool-field" style="margin-top:10px;">
                        <label class="tool-label" for="zp-name">Arşiv Dosya Adı</label>
                        <input type="text" id="zp-name" class="metro-input" value="arsiv.zip">
                    </div>
                    <div id="zp-pack-list" class="tool-file-list"></div>
                    <div class="tool-actions" style="margin-bottom:0;">
                        <button type="button" class="metro-btn-primary" id="zp-create">📦 .zip Oluştur &amp; İndir</button>
                        <button type="button" class="metro-flat-btn" id="zp-clear">Temizle</button>
                    </div>
                </div>

                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">2) .zip İçeriğini Listele &amp; Çıkar</div>
                    <label class="tool-dropzone">
                        <span>📂 İncelenecek .zip dosyasını seçin</span>
                        <span class="mono-sm" id="zp-read-info" style="opacity:0.75;">İçerik yerel olarak açılır</span>
                        <input type="file" id="zp-read-in" accept=".zip,application/zip">
                    </label>
                    <div id="zp-read-list" class="tool-file-list" style="max-height:300px;overflow-y:auto;"></div>
                </div>
            </div>`;

        const renderPackList = () => {
            const slot = $("zp-pack-list");
            if (!packFiles.length) { slot.innerHTML = `<div class="mono-sm" style="opacity:0.65;">Dosya eklenmedi.</div>`; return; }
            slot.innerHTML = packFiles.map((f, i) => `
                <div class="tool-file-item">
                    <span class="truncate" style="flex:1;">${escapeHtml(f.name)} (${escapeHtml(formatBytes(f.size))})</span>
                    <button type="button" class="metro-flat-btn xs" data-rm="${i}">✕</button>
                </div>`).join("");
            slot.querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", () => {
                packFiles.splice(Number(b.dataset.rm), 1);
                renderPackList();
            }));
        };
        renderPackList();

        $("zp-pack-in").addEventListener("change", e => {
            packFiles.push(...Array.from(e.target.files || []));
            renderPackList();
            e.target.value = "";
        });
        $("zp-clear").addEventListener("click", () => { packFiles = []; renderPackList(); });

        $("zp-create").addEventListener("click", async () => {
            if (!packFiles.length) { setStatus("Paketlemek için en az 1 dosya seçin.", "error"); return; }
            try {
                setStatus("JSZip yükleniyor ve arşiv oluşturuluyor...");
                await loadScriptOnce("jszip");
                const zip = new window.JSZip();
                packFiles.forEach(f => zip.file(f.name, f));
                const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
                let name = ($("zp-name").value || "arsiv.zip").trim();
                if (!name.toLowerCase().endsWith(".zip")) name += ".zip";
                downloadBlob(blob, name);
                setStatus(`${packFiles.length} dosya ${name} (${formatBytes(blob.size)}) olarak paketlendi.`, "ok");
            } catch (err) {
                setStatus(err.message || "ZIP oluşturma hatası.", "error");
            }
        });

        $("zp-read-in").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
                setStatus("JSZip yükleniyor ve arşiv okunuyor...");
                await loadScriptOnce("jszip");
                const zip = await window.JSZip.loadAsync(f);
                const entries = Object.values(zip.files).filter(x => !x.dir);
                $("zp-read-info").textContent = `${f.name} · ${entries.length} dosya`;
                const slot = $("zp-read-list");
                slot.innerHTML = "";
                for (const entry of entries) {
                    const row = document.createElement("div");
                    row.className = "tool-file-item";
                    const sz = entry._data?.uncompressedSize;
                    row.innerHTML = `<span class="truncate" style="flex:1;">${escapeHtml(entry.name)}${sz != null ? ` <span class="mono-sm" style="opacity:0.7;">(${escapeHtml(formatBytes(sz))})</span>` : ""}</span><button type="button" class="metro-flat-btn xs">⬇ Çıkar</button>`;
                    row.querySelector("button").addEventListener("click", async () => {
                        const blob = await entry.async("blob");
                        const base = entry.name.split("/").pop() || "dosya";
                        downloadBlob(blob, base);
                    });
                    slot.appendChild(row);
                }
                setStatus(`${entries.length} dosya listelendi.`, "ok");
            } catch (err) {
                setStatus(err.message || "ZIP dosyası okunamadı.", "error");
            }
        });
    }

    /* =================================================================
       4.1 QR KOD + EAN-13 / CODE 128 BARKOD (qrcode-generator + JsBarcode)
       ================================================================= */
    function renderQrBarcodeTool(root) {
        let lastQrSvg = "";

        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">QR Kod (PNG / SVG)</div>
                    <div class="tool-field">
                        <label class="tool-label" for="qb-qr-text">Metin / URL</label>
                        <input type="text" id="qb-qr-text" class="metro-input" value="https://sabanefebenzil.github.io/tools.html">
                    </div>
                    <div class="tool-grid-3" style="margin-top:8px;">
                        <div class="tool-field">
                            <label class="tool-label" for="qb-qr-ecl">Hata Düzeltme</label>
                            <select id="qb-qr-ecl" class="metro-select">
                                <option value="L">L (%7)</option>
                                <option value="M" selected>M (%15)</option>
                                <option value="Q">Q (%25)</option>
                                <option value="H">H (%30)</option>
                            </select>
                        </div>
                        <div class="tool-field">
                            <label class="tool-label" for="qb-qr-fg">Ön Plan</label>
                            <input type="color" id="qb-qr-fg" value="#000000" style="width:100%;height:38px;border:1px solid var(--border-subtle);background:none;">
                        </div>
                        <div class="tool-field">
                            <label class="tool-label" for="qb-qr-bg">Arka Plan</label>
                            <input type="color" id="qb-qr-bg" value="#ffffff" style="width:100%;height:38px;border:1px solid var(--border-subtle);background:none;">
                        </div>
                    </div>
                    <div class="tool-actions">
                        <button type="button" class="metro-btn-primary" id="qb-qr-gen">QR Üret</button>
                        <button type="button" class="metro-flat-btn" id="qb-qr-png">⬇ PNG</button>
                        <button type="button" class="metro-flat-btn" id="qb-qr-svg">⬇ SVG</button>
                    </div>
                    <div class="tool-canvas-stage" style="background:#fff;">
                        <canvas id="qb-qr-canvas" width="240" height="240"></canvas>
                    </div>
                </div>

                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">Barkod — EAN-13 / Code 128 (JsBarcode)</div>
                    <div class="tool-grid-2">
                        <div class="tool-field">
                            <label class="tool-label" for="qb-bc-fmt">Barkod Tipi</label>
                            <select id="qb-bc-fmt" class="metro-select">
                                <option value="CODE128">Code 128 (Metin/Sayı)</option>
                                <option value="EAN13">EAN-13 (12 veya 13 rakam)</option>
                            </select>
                        </div>
                        <div class="tool-field">
                            <label class="tool-label" for="qb-bc-val">Barkod Değeri</label>
                            <input type="text" id="qb-bc-val" class="metro-input" value="SEB-2026-TOOLS">
                        </div>
                    </div>
                    <div class="tool-actions">
                        <button type="button" class="metro-btn-primary" id="qb-bc-gen">Barkod Üret</button>
                        <button type="button" class="metro-flat-btn" id="qb-bc-png">⬇ PNG</button>
                        <button type="button" class="metro-flat-btn" id="qb-bc-svg">⬇ SVG</button>
                    </div>
                    <div class="tool-canvas-stage" style="background:#fff;">
                        <svg id="qb-bc-svg-el"></svg>
                    </div>
                </div>
            </div>`;

        const genQr = async () => {
            const text = $("qb-qr-text").value.trim();
            if (!text) return;
            try {
                await loadScriptOnce("qrcode");
                const qr = window.qrcode(0, $("qb-qr-ecl").value);
                qr.addData(text);
                qr.make();
                const fg = $("qb-qr-fg").value;
                const bg = $("qb-qr-bg").value;
                const count = qr.getModuleCount();
                const quiet = 4;
                const cell = Math.max(4, Math.floor(240 / (count + quiet * 2)));
                const size = (count + quiet * 2) * cell;
                const cvs = $("qb-qr-canvas");
                cvs.width = size; cvs.height = size;
                const ctx = cvs.getContext("2d");
                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, size, size);
                ctx.fillStyle = fg;
                let rects = `<rect width="${size}" height="${size}" fill="${bg}"/>`;
                for (let r = 0; r < count; r++) {
                    for (let c = 0; c < count; c++) {
                        if (qr.isDark(r, c)) {
                            const x = (c + quiet) * cell, y = (r + quiet) * cell;
                            ctx.fillRect(x, y, cell, cell);
                            rects += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${fg}"/>`;
                        }
                    }
                }
                lastQrSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${rects}</svg>`;
            } catch (err) {
                setStatus(err.message || "QR üretilemedi.", "error");
            }
        };

        const genBarcode = async () => {
            try {
                await loadScriptOnce("jsbarcode");
                const fmt = $("qb-bc-fmt").value;
                let val = $("qb-bc-val").value.trim();
                if (fmt === "EAN13" && !/^\d{12,13}$/.test(val)) {
                    val = "869000012345";
                    $("qb-bc-val").value = val;
                }
                window.JsBarcode("#qb-bc-svg-el", val, {
                    format: fmt,
                    lineColor: "#000000",
                    background: "#ffffff",
                    width: 2,
                    height: 85,
                    displayValue: true,
                    margin: 12
                });
                setStatus("QR ve Barkod hazır.", "ok");
            } catch (err) {
                setStatus(`Barkod hatası: ${err.message || err}`, "error");
            }
        };

        $("qb-qr-gen").addEventListener("click", genQr);
        $("qb-qr-png").addEventListener("click", () => $("qb-qr-canvas").toBlob(b => b && downloadBlob(b, "qr-kod.png"), "image/png"));
        $("qb-qr-svg").addEventListener("click", () => lastQrSvg && downloadText(lastQrSvg, "qr-kod.svg", "image/svg+xml;charset=utf-8"));

        $("qb-bc-fmt").addEventListener("change", () => {
            if ($("qb-bc-fmt").value === "EAN13" && !/^\d{12,13}$/.test($("qb-bc-val").value.trim())) {
                $("qb-bc-val").value = "869000012345";
            }
            genBarcode();
        });
        $("qb-bc-gen").addEventListener("click", genBarcode);
        $("qb-bc-svg").addEventListener("click", () => {
            const svgStr = new XMLSerializer().serializeToString($("qb-bc-svg-el"));
            downloadText(svgStr, "barkod.svg", "image/svg+xml;charset=utf-8");
        });
        $("qb-bc-png").addEventListener("click", async () => {
            const svgStr = new XMLSerializer().serializeToString($("qb-bc-svg-el"));
            const url = URL.createObjectURL(new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" }));
            const img = await loadImageElement(url);
            const cvs = document.createElement("canvas");
            cvs.width = img.naturalWidth * 2;
            cvs.height = img.naturalHeight * 2;
            const ctx = cvs.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, cvs.width, cvs.height);
            ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
            URL.revokeObjectURL(url);
            cvs.toBlob(b => b && downloadBlob(b, "barkod.png"), "image/png");
        });

        genQr();
        genBarcode();
    }

    /* =================================================================
       4.2 LATEX → PNG / SVG (KaTeX)
       ================================================================= */
    function renderLatexTool(root) {
        const presets = [
            { lbl: "Euler", tex: "e^{i\\pi} + 1 = 0" },
            { lbl: "Kuadratik", tex: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}" },
            { lbl: "Navier-Stokes", tex: "\\rho\\left(\\frac{\\partial \\mathbf{u}}{\\partial t} + \\mathbf{u}\\cdot\\nabla\\mathbf{u}\\right) = -\\nabla p + \\mu\\nabla^2\\mathbf{u} + \\mathbf{f}" },
            { lbl: "İntegral", tex: "\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}" }
        ];

        root.innerHTML = `
            <div class="tool-actions" style="margin-top:0;">
                ${presets.map((p, i) => `<button type="button" class="metro-flat-btn xs" data-preset="${i}">${escapeHtml(p.lbl)}</button>`).join("")}
            </div>
            <div class="tool-field">
                <label class="tool-label" for="lx-input">LaTeX Formülü</label>
                <textarea id="lx-input" class="metro-textarea" style="min-height:92px;font-family:var(--font-mono);"></textarea>
            </div>
            <div class="tool-actions">
                <select id="lx-theme" class="metro-select" style="width:auto;">
                    <option value="light">Açık Arka Plan</option>
                    <option value="dark">Koyu Arka Plan</option>
                </select>
                <select id="lx-size" class="metro-select" style="width:auto;">
                    <option value="22">Normal (22px)</option>
                    <option value="32" selected>Büyük (32px)</option>
                    <option value="44">Çok Büyük (44px)</option>
                </select>
                <button type="button" class="metro-btn-primary" id="lx-dl-svg">⬇ SVG İndir</button>
                <button type="button" class="metro-flat-btn" id="lx-dl-png">⬇ PNG İndir</button>
                <button type="button" class="metro-flat-btn" id="lx-copy-mathml">📋 MathML Kopyala</button>
            </div>
            <div id="lx-preview" class="tool-latex-preview">KaTeX yükleniyor...</div>`;

        const ta = $("lx-input");
        const preview = $("lx-preview");
        ta.value = presets[2].tex;

        const renderMath = () => {
            if (!window.katex) return;
            const dark = $("lx-theme").value === "dark";
            preview.classList.toggle("is-dark", dark);
            preview.style.fontSize = `${$("lx-size").value}px`;
            try {
                window.katex.render(ta.value, preview, { displayMode: true, throwOnError: true, output: "htmlAndMathml" });
                setStatus("KaTeX formülü işlendi.", "ok");
            } catch (err) {
                preview.textContent = err.message;
                setStatus(err.message, "error");
            }
        };

        const buildSvgString = () => {
            const dark = $("lx-theme").value === "dark";
            const bg = dark ? "#0d1320" : "#ffffff";
            const fg = dark ? "#f8fafc" : "#0f172a";
            const fs = Number($("lx-size").value) || 32;
            const rect = preview.getBoundingClientRect();
            const w = Math.max(320, Math.ceil(rect.width));
            const h = Math.max(100, Math.ceil(rect.height));
            const mathMl = preview.querySelector("math")?.outerHTML || "";
            const inner = mathMl
                ? `<div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-family:'Cambria Math','STIX Two Math',Georgia,serif;font-size:${fs}px;color:${fg};background:${bg};">${mathMl}</div>`
                : `<div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:${fs}px;color:${fg};background:${bg};">${escapeHtml(ta.value)}</div>`;
            return {
                w, h,
                svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${bg}"/><foreignObject width="100%" height="100%">${inner}</foreignObject></svg>`
            };
        };

        loadStyleOnce("katexCss");
        setStatus("KaTeX yükleniyor...");
        loadScriptOnce("katexJs").then(() => renderMath()).catch(err => setStatus(err.message, "error"));

        root.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => {
            ta.value = presets[Number(b.dataset.preset)].tex;
            renderMath();
        }));
        ta.addEventListener("input", renderMath);
        $("lx-theme").addEventListener("change", renderMath);
        $("lx-size").addEventListener("change", renderMath);

        $("lx-dl-svg").addEventListener("click", () => {
            const { svg } = buildSvgString();
            downloadText(svg, "formul.svg", "image/svg+xml;charset=utf-8");
        });
        $("lx-dl-png").addEventListener("click", async () => {
            try {
                const { svg, w, h } = buildSvgString();
                const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
                const img = await loadImageElement(url);
                const cvs = document.createElement("canvas");
                cvs.width = w * 2; cvs.height = h * 2;
                cvs.getContext("2d").drawImage(img, 0, 0, cvs.width, cvs.height);
                cvs.toBlob(b => b && downloadBlob(b, "formul.png"), "image/png");
                setStatus("Formül PNG olarak indirildi.", "ok");
            } catch {
                setStatus("Tarayıcı güvenlik kısıtı nedeniyle SVG indirilebilir.", "error");
            }
        });
        $("lx-copy-mathml").addEventListener("click", () => {
            const ml = preview.querySelector("math")?.outerHTML || "";
            if (ml) copyText(ml, "MathML kopyalandı.");
        });
    }

    /* =================================================================
       4.3 TÜRKÇE tr-TR METİN TEMİZLEYİCİ (i/İ, ı/I, tekrar sil, slug, süre)
       ================================================================= */
    function renderTrTextTool(root) {
        const sample = `İstanbul'un ışıklarında IŞIK ve ilim...
İstanbul'un ışıklarında IŞIK ve ilim...
  ısparta,  İzmir,  Kayseri   ve  Çanakkale!
Şaban Efe Benzil — Makine Mühendisliği & Donanım`;

        root.innerHTML = `
            <div class="tool-field">
                <label class="tool-label" for="tr-input">Metin (tr-TR Locale Duyarlı)</label>
                <textarea id="tr-input" class="metro-textarea tool-textarea"></textarea>
            </div>
            <div class="tool-stats-bar" id="tr-stats"></div>
            <div class="tool-actions">
                <button type="button" class="metro-flat-btn" id="tr-upper">BÜYÜK HARF (i→İ, ı→I)</button>
                <button type="button" class="metro-flat-btn" id="tr-lower">küçük harf (İ→i, I→ı)</button>
                <button type="button" class="metro-flat-btn" id="tr-title">Başlık Düzeni</button>
                <button type="button" class="metro-flat-btn" id="tr-dedupe">Tekrar Satırları Sil</button>
                <button type="button" class="metro-flat-btn" id="tr-spaces">Fazla Boşlukları Temizle</button>
                <button type="button" class="metro-flat-btn" id="tr-sort">A→Z Sırala (tr-TR)</button>
                <button type="button" class="metro-btn-primary" id="tr-copy">📋 Kopyala</button>
            </div>
            <div class="tool-box">
                <div class="row-between" style="margin-bottom:6px;">
                    <span class="tool-label">URL Slug (Türkçe Karakter Dönüşümlü)</span>
                    <button type="button" class="metro-flat-btn xs" id="tr-copy-slug">📋 Slug Kopyala</button>
                </div>
                <input type="text" id="tr-slug" class="metro-input mono-sm" readonly>
            </div>`;

        const ta = $("tr-input");
        ta.value = sample;

        const makeSlug = str => {
            const map = { "ç": "c", "ğ": "g", "ı": "i", "i": "i", "ö": "o", "ş": "s", "ü": "u" };
            return str
                .split("\n")[0]
                .toLocaleLowerCase("tr-TR")
                .replace(/[çğıiöşü]/g, ch => map[ch] || ch)
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "");
        };

        const updateStats = () => {
            const txt = ta.value;
            const chars = txt.length;
            const noSpace = txt.replace(/\s/g, "").length;
            const words = txt.trim() ? txt.trim().split(/\s+/).length : 0;
            const lines = txt ? txt.split(/\r?\n/).length : 0;
            const mins = words ? Math.max(1, Math.ceil(words / 200)) : 0;
            $("tr-stats").innerHTML = `
                <div class="tool-stat-chip"><strong>${words}</strong><span>Kelime</span></div>
                <div class="tool-stat-chip"><strong>${chars}</strong><span>Karakter</span></div>
                <div class="tool-stat-chip"><strong>${noSpace}</strong><span>Boşluksuz</span></div>
                <div class="tool-stat-chip"><strong>${lines}</strong><span>Satır</span></div>
                <div class="tool-stat-chip"><strong>~${mins} dk</strong><span>Okuma Süresi</span></div>`;
            $("tr-slug").value = makeSlug(txt);
        };

        ta.addEventListener("input", updateStats);
        updateStats();

        $("tr-upper").addEventListener("click", () => { ta.value = ta.value.toLocaleUpperCase("tr-TR"); updateStats(); });
        $("tr-lower").addEventListener("click", () => { ta.value = ta.value.toLocaleLowerCase("tr-TR"); updateStats(); });
        $("tr-title").addEventListener("click", () => {
            ta.value = ta.value.toLocaleLowerCase("tr-TR").replace(/(^|[\s\-/(])([a-zçğıöşü])/gu, (m, p, c) => p + c.toLocaleUpperCase("tr-TR"));
            updateStats();
        });
        $("tr-dedupe").addEventListener("click", () => {
            const seen = new Set();
            const kept = [];
            for (const line of ta.value.split(/\r?\n/)) {
                const key = line.trim().toLocaleLowerCase("tr-TR");
                if (!seen.has(key)) { seen.add(key); kept.push(line); }
            }
            ta.value = kept.join("\n");
            updateStats();
            toast("Tekrarlayan satırlar temizlendi.");
        });
        $("tr-spaces").addEventListener("click", () => {
            ta.value = ta.value.split(/\r?\n/).map(l => l.trim().replace(/[ \t]{2,}/g, " ")).filter(Boolean).join("\n");
            updateStats();
        });
        $("tr-sort").addEventListener("click", () => {
            ta.value = ta.value.split(/\r?\n/).sort((a, b) => a.localeCompare(b, "tr-TR")).join("\n");
            updateStats();
        });
        $("tr-copy").addEventListener("click", () => copyText(ta.value, "Metin kopyalandı."));
        $("tr-copy-slug").addEventListener("click", () => copyText($("tr-slug").value, "Slug kopyalandı."));
    }

    /* =================================================================
       4.4 YAN YANA RENKLİ DIFF CHECKER (Saf JS LCS)
       ================================================================= */
    function computeLineDiff(aLines, bLines, normalize) {
        const n = aLines.length, m = bLines.length;
        const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
        for (let i = n - 1; i >= 0; i--) {
            const aNorm = normalize(aLines[i]);
            for (let j = m - 1; j >= 0; j--) {
                if (aNorm === normalize(bLines[j])) dp[i][j] = dp[i + 1][j + 1] + 1;
                else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
            }
        }
        const ops = [];
        let i = 0, j = 0;
        while (i < n && j < m) {
            if (normalize(aLines[i]) === normalize(bLines[j])) {
                ops.push({ type: "eq", a: aLines[i], b: bLines[j], lnA: i + 1, lnB: j + 1 });
                i++; j++;
            } else if (dp[i + 1][j] >= dp[i][j + 1]) {
                ops.push({ type: "del", a: aLines[i], lnA: i + 1 });
                i++;
            } else {
                ops.push({ type: "add", b: bLines[j], lnB: j + 1 });
                j++;
            }
        }
        while (i < n) { ops.push({ type: "del", a: aLines[i], lnA: i + 1 }); i++; }
        while (j < m) { ops.push({ type: "add", b: bLines[j], lnB: j + 1 }); j++; }
        return ops;
    }

    function inlineWordHighlight(oldStr, newStr) {
        const aTok = oldStr.split(/(\s+)/);
        const bTok = newStr.split(/(\s+)/);
        const ops = computeLineDiff(aTok, bTok, s => s);
        let leftHtml = "", rightHtml = "";
        for (const op of ops) {
            if (op.type === "eq") {
                const e = escapeHtml(op.a);
                leftHtml += e;
                rightHtml += e;
            } else if (op.type === "del") {
                leftHtml += `<span class="diff-mark-del">${escapeHtml(op.a)}</span>`;
            } else {
                rightHtml += `<span class="diff-mark-add">${escapeHtml(op.b)}</span>`;
            }
        }
        return { leftHtml, rightHtml };
    }

    function renderDiffTool(root) {
        const leftSample = `const site = "sabanefebenzil.dev";
const faz = 2;
const temaSayisi = 6;
const sunucusuz = false;
console.log("Hazır");`;

        const rightSample = `const site = "sabanefebenzil.dev";
const faz = 3;
const temaSayisi = 6;
const sunucusuz = true;
const aracSayisi = 17;
console.log("Hazır!");`;

        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <label class="tool-label" for="df-left">Sol (Orijinal)</label>
                    <textarea id="df-left" class="metro-textarea tool-textarea" style="min-height:170px;"></textarea>
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="df-right">Sağ (Yeni)</label>
                    <textarea id="df-right" class="metro-textarea tool-textarea" style="min-height:170px;"></textarea>
                </div>
            </div>
            <div class="tool-actions">
                <label class="row-center" style="font-size:0.8rem;cursor:pointer;"><input type="checkbox" id="df-ws"> Boşlukları yoksay</label>
                <label class="row-center" style="font-size:0.8rem;cursor:pointer;"><input type="checkbox" id="df-ci"> Büyük/küçük harf yoksay (tr-TR)</label>
                <button type="button" class="metro-btn-primary" id="df-run">⚖ Karşılaştır</button>
                <button type="button" class="metro-flat-btn" id="df-swap">⇄ Değiştir</button>
                <button type="button" class="metro-flat-btn" id="df-copy-uni">📋 Unified Diff Kopyala</button>
            </div>
            <div class="tool-stats-bar" id="df-stats"></div>
            <div id="df-view" class="diff-grid"></div>`;

        $("df-left").value = leftSample;
        $("df-right").value = rightSample;
        let lastUnified = "";

        const runDiff = () => {
            const aLines = $("df-left").value.split(/\r?\n/);
            const bLines = $("df-right").value.split(/\r?\n/);
            const ignoreWs = $("df-ws").checked;
            const ignoreCase = $("df-ci").checked;
            const norm = s => {
                let r = s;
                if (ignoreWs) r = r.trim().replace(/\s+/g, " ");
                if (ignoreCase) r = r.toLocaleLowerCase("tr-TR");
                return r;
            };

            const ops = computeLineDiff(aLines, bLines, norm);
            const leftRows = [], rightRows = [];
            let adds = 0, dels = 0, eqs = 0;
            const unified = [];

            for (let i = 0; i < ops.length; i++) {
                const op = ops[i];
                if (op.type === "eq") {
                    eqs++;
                    unified.push(`  ${op.a}`);
                    leftRows.push(`<div class="diff-row"><span class="diff-ln">${op.lnA}</span><span class="diff-code">${escapeHtml(op.a)}</span></div>`);
                    rightRows.push(`<div class="diff-row"><span class="diff-ln">${op.lnB}</span><span class="diff-code">${escapeHtml(op.b)}</span></div>`);
                } else if (op.type === "del" && ops[i + 1]?.type === "add") {
                    dels++; adds++;
                    const next = ops[++i];
                    unified.push(`- ${op.a}`, `+ ${next.b}`);
                    const { leftHtml, rightHtml } = inlineWordHighlight(op.a, next.b);
                    leftRows.push(`<div class="diff-row is-del"><span class="diff-ln">${op.lnA}</span><span class="diff-code">${leftHtml}</span></div>`);
                    rightRows.push(`<div class="diff-row is-add"><span class="diff-ln">${next.lnB}</span><span class="diff-code">${rightHtml}</span></div>`);
                } else if (op.type === "del") {
                    dels++;
                    unified.push(`- ${op.a}`);
                    leftRows.push(`<div class="diff-row is-del"><span class="diff-ln">${op.lnA}</span><span class="diff-code">${escapeHtml(op.a)}</span></div>`);
                    rightRows.push(`<div class="diff-row is-empty"><span class="diff-ln"></span><span class="diff-code"> </span></div>`);
                } else {
                    adds++;
                    unified.push(`+ ${op.b}`);
                    leftRows.push(`<div class="diff-row is-empty"><span class="diff-ln"></span><span class="diff-code"> </span></div>`);
                    rightRows.push(`<div class="diff-row is-add"><span class="diff-ln">${op.lnB}</span><span class="diff-code">${escapeHtml(op.b)}</span></div>`);
                }
            }

            lastUnified = unified.join("\n");
            $("df-stats").innerHTML = `
                <div class="tool-stat-chip" style="border-left-color:#34d399;"><strong>+${adds}</strong><span>Eklenen</span></div>
                <div class="tool-stat-chip" style="border-left-color:#f87171;"><strong>-${dels}</strong><span>Silinen</span></div>
                <div class="tool-stat-chip"><strong>${eqs}</strong><span>Değişmeyen</span></div>`;
            $("df-view").innerHTML = `
                <div class="diff-col"><div class="diff-col-head">Orijinal (${aLines.length} satır)</div>${leftRows.join("")}</div>
                <div class="diff-col"><div class="diff-col-head">Yeni (${bLines.length} satır)</div>${rightRows.join("")}</div>`;
        };

        $("df-run").addEventListener("click", runDiff);
        $("df-ws").addEventListener("change", runDiff);
        $("df-ci").addEventListener("change", runDiff);
        $("df-swap").addEventListener("click", () => {
            const tmp = $("df-left").value;
            $("df-left").value = $("df-right").value;
            $("df-right").value = tmp;
            runDiff();
        });
        $("df-copy-uni").addEventListener("click", () => copyText(lastUnified, "Unified diff kopyalandı."));
        runDiff();
    }

    /* =================================================================
       5.1 IP / CIDR SUBNET HESAPLAYICI
       ================================================================= */
    function renderIpCidrTool(root) {
        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <label class="tool-label" for="cidr-input">IPv4 / CIDR Adresi</label>
                    <input type="text" id="cidr-input" class="metro-input" value="192.168.1.42/24" placeholder="192.168.1.42/24">
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="cidr-prefix">Alt Ağ Ön Eki (/<span id="cidr-prefix-val">24</span>)</label>
                    <div class="aero-slider-row" style="height:38px;">
                        <input type="range" id="cidr-prefix" min="0" max="32" value="24">
                    </div>
                </div>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-flat-btn xs" data-cidr-pre="192.168.1.42/24">192.168.1.42/24</button>
                <button type="button" class="metro-flat-btn xs" data-cidr-pre="10.0.0.1/8">10.0.0.1/8</button>
                <button type="button" class="metro-flat-btn xs" data-cidr-pre="172.16.10.5/20">172.16.10.5/20</button>
                <button type="button" class="metro-flat-btn xs" data-cidr-pre="198.51.100.14/30">198.51.100.14/30</button>
                <button type="button" class="metro-flat-btn xs" data-cidr-pre="203.0.113.2/31">/31 (P2P)</button>
                <button type="button" class="metro-flat-btn xs" data-cidr-pre="8.8.8.8/32">/32 (Tekil)</button>
                <button type="button" class="metro-btn-primary xs" id="cidr-copy">📋 Özeti Kopyala</button>
            </div>
            <div id="cidr-out" class="tool-kv-grid"></div>
            <div id="cidr-bin" class="tool-box"></div>`;

        const ipToInt = ip => {
            const parts = ip.trim().split(".");
            if (parts.length !== 4) return null;
            let n = 0;
            for (const p of parts) {
                if (!/^\d+$/.test(p)) return null;
                const v = Number(p);
                if (v < 0 || v > 255) return null;
                n = ((n << 8) | v) >>> 0;
            }
            return n;
        };

        const intToIp = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
        const intToBin = n => [24, 16, 8, 0].map(s => ((n >>> s) & 255).toString(2).padStart(8, "0")).join(".");
        const formatBinSplit = (n, prefix) => {
            const raw = n.toString(2).padStart(32, "0");
            let html = "";
            for (let i = 0; i < 32; i++) {
                if (i > 0 && i % 8 === 0) html += ".";
                const cls = i < prefix ? "tool-bin-net" : "tool-bin-host";
                html += `<span class="${cls}">${raw[i]}</span>`;
            }
            return html;
        };

        const classifyIp = n => {
            const a = (n >>> 24) & 255;
            const b = (n >>> 16) & 255;
            const cls = a < 128 ? "A Sınıfı" : a < 192 ? "B Sınıfı" : a < 224 ? "C Sınıfı" : a < 240 ? "D (Multicast)" : "E (Ayrılmış)";
            let scope = "Genel (Public)";
            if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) scope = "Özel Ağ (RFC 1918)";
            else if (a === 127) scope = "Loopback (Yerel)";
            else if (a === 169 && b === 254) scope = "Link-Local (APIPA)";
            else if (a === 100 && b >= 64 && b <= 127) scope = "CGNAT (RFC 6598)";
            else if (a >= 224 && a <= 239) scope = "Multicast";
            return `${cls} · ${scope}`;
        };

        let lastSummary = "";

        const calc = () => {
            const raw = $("cidr-input").value.trim();
            const [ipPart, prefPart] = raw.split("/");
            const ipInt = ipToInt(ipPart || "");
            const prefix = prefPart !== undefined && /^\d+$/.test(prefPart.trim())
                ? Number(prefPart.trim())
                : Number($("cidr-prefix").value);

            if (ipInt === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
                setStatus("Geçerli bir IPv4/CIDR girin (ör. 192.168.1.42/24).", "error");
                $("cidr-out").innerHTML = "";
                $("cidr-bin").innerHTML = "";
                return;
            }

            $("cidr-prefix").value = String(prefix);
            $("cidr-prefix-val").textContent = String(prefix);

            const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
            const wildcard = (~mask) >>> 0;
            const network = (ipInt & mask) >>> 0;
            const broadcast = (network | wildcard) >>> 0;
            const total = Math.pow(2, 32 - prefix);

            let firstUsable, lastUsable, usableCount;
            if (prefix === 32) {
                firstUsable = intToIp(network);
                lastUsable = intToIp(network);
                usableCount = 1;
            } else if (prefix === 31) {
                firstUsable = intToIp(network);
                lastUsable = intToIp(broadcast);
                usableCount = 2;
            } else {
                firstUsable = intToIp((network + 1) >>> 0);
                lastUsable = intToIp((broadcast - 1) >>> 0);
                usableCount = Math.max(0, total - 2);
            }

            const items = [
                ["CIDR Notasyonu", `${intToIp(network)}/${prefix}`],
                ["Ağ Adresi (Network)", intToIp(network)],
                ["Yayın Adresi (Broadcast)", intToIp(broadcast)],
                ["Alt Ağ Maskesi", intToIp(mask)],
                ["Wildcard Maske", intToIp(wildcard)],
                ["İlk Kullanılabilir IP", firstUsable],
                ["Son Kullanılabilir IP", lastUsable],
                ["Kullanılabilir Host", usableCount.toLocaleString("tr-TR")],
                ["Toplam Adres", total.toLocaleString("tr-TR")],
                ["Sınıf & Kapsam", classifyIp(ipInt)]
            ];

            lastSummary = items.map(([k, v]) => `${k}: ${v}`).join("\n");
            $("cidr-out").innerHTML = items.map(([k, v]) =>
                `<div class="tool-kv-item"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`
            ).join("");

            $("cidr-bin").innerHTML = `
                <div class="metro-micro" style="color:var(--accent-light);margin-bottom:6px;">İkili (Binary) Gösterim — <span class="tool-bin-net">Ağ (${prefix} bit)</span> / <span class="tool-bin-host">Host (${32 - prefix} bit)</span></div>
                <div class="tool-bin-row">IP&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${formatBinSplit(ipInt, prefix)}</div>
                <div class="tool-bin-row">Maske&nbsp;&nbsp;: ${escapeHtml(intToBin(mask))}</div>
                <div class="tool-bin-row">Ağ&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${formatBinSplit(network, prefix)}</div>
                <div class="tool-bin-row">Yayın&nbsp;&nbsp;: ${formatBinSplit(broadcast, prefix)}</div>`;
            setStatus(`Hesaplandı: ${intToIp(network)}/${prefix} (${usableCount.toLocaleString("tr-TR")} host)`, "ok");
        };

        $("cidr-input").addEventListener("input", calc);
        $("cidr-prefix").addEventListener("input", () => {
            const ipOnly = $("cidr-input").value.trim().split("/")[0] || "192.168.1.42";
            $("cidr-input").value = `${ipOnly}/${$("cidr-prefix").value}`;
            calc();
        });
        root.querySelectorAll("[data-cidr-pre]").forEach(btn => {
            btn.addEventListener("click", () => {
                $("cidr-input").value = btn.dataset.cidrPre;
                calc();
            });
        });
        $("cidr-copy").addEventListener("click", () => copyText(lastSummary, "Subnet özeti kopyalandı."));
        calc();
    }

    /* =================================================================
       5.2 LINUX CHMOD İZİN HESAPLAYICI (Checkbox <-> Oktal <-> Sembolik)
       ================================================================= */
    function renderChmodTool(root) {
        root.innerHTML = `
            <div class="tool-grid-3">
                <div class="tool-field">
                    <label class="tool-label" for="ch-octal">Oktal (Sayısal)</label>
                    <input type="text" id="ch-octal" class="metro-input" value="0755" maxlength="4" placeholder="0755">
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="ch-sym">Sembolik (rwx)</label>
                    <input type="text" id="ch-sym" class="metro-input" value="rwxr-xr-x" maxlength="10" placeholder="rwxr-xr-x">
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="ch-path">Hedef Dosya / Klasör</label>
                    <input type="text" id="ch-path" class="metro-input" value="dosya.sh" placeholder="dosya.sh">
                </div>
            </div>
            <table class="chmod-matrix">
                <thead>
                    <tr>
                        <th>Kapsam</th>
                        <th>Okuma (r = 4)</th>
                        <th>Yazma (w = 2)</th>
                        <th>Çalıştırma (x = 1)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Sahip (Owner / u)</td>
                        <td><input type="checkbox" data-bit="256" checked></td>
                        <td><input type="checkbox" data-bit="128" checked></td>
                        <td><input type="checkbox" data-bit="64" checked></td>
                    </tr>
                    <tr>
                        <td>Grup (Group / g)</td>
                        <td><input type="checkbox" data-bit="32" checked></td>
                        <td><input type="checkbox" data-bit="16"></td>
                        <td><input type="checkbox" data-bit="8" checked></td>
                    </tr>
                    <tr>
                        <td>Diğerleri (Others / o)</td>
                        <td><input type="checkbox" data-bit="4" checked></td>
                        <td><input type="checkbox" data-bit="2"></td>
                        <td><input type="checkbox" data-bit="1" checked></td>
                    </tr>
                    <tr>
                        <td>Özel Bitler</td>
                        <td><label style="cursor:pointer;"><input type="checkbox" data-bit="2048"> SUID (4)</label></td>
                        <td><label style="cursor:pointer;"><input type="checkbox" data-bit="1024"> SGID (2)</label></td>
                        <td><label style="cursor:pointer;"><input type="checkbox" data-bit="512"> Sticky (1)</label></td>
                    </tr>
                </tbody>
            </table>
            <div class="tool-actions">
                <button type="button" class="metro-flat-btn xs" data-ch-pre="0755">755 (Çalıştırılabilir)</button>
                <button type="button" class="metro-flat-btn xs" data-ch-pre="0644">644 (Standart Dosya)</button>
                <button type="button" class="metro-flat-btn xs" data-ch-pre="0600">600 (SSH Anahtar)</button>
                <button type="button" class="metro-flat-btn xs" data-ch-pre="0700">700 (Özel Klasör)</button>
                <button type="button" class="metro-flat-btn xs" data-ch-pre="1777">1777 (/tmp Sticky)</button>
                <button type="button" class="metro-flat-btn xs" data-ch-pre="4755">4755 (SUID)</button>
                <label class="row-center" style="gap:6px;font-size:0.8rem;"><input type="checkbox" id="ch-rec"> -R (Özyinelemeli)</label>
            </div>
            <div class="tool-box row-between flex-wrap" style="gap:10px;">
                <div>
                    <div class="tool-label">Oluşturulan Komut</div>
                    <code id="ch-cmd" style="font-family:var(--font-mono);font-size:0.95rem;color:var(--accent-light);"></code>
                </div>
                <button type="button" class="metro-btn-primary xs" id="ch-copy">📋 Komutu Kopyala</button>
            </div>
            <div id="ch-desc" class="tool-kv-grid"></div>`;

        let mode = 0o755;

        const modeToOctal = m => m.toString(8).padStart(4, "0");
        const modeToSym = m => {
            const uR = (m & 0o400) ? "r" : "-";
            const uW = (m & 0o200) ? "w" : "-";
            const uX = (m & 0o4000) ? ((m & 0o100) ? "s" : "S") : ((m & 0o100) ? "x" : "-");
            const gR = (m & 0o040) ? "r" : "-";
            const gW = (m & 0o020) ? "w" : "-";
            const gX = (m & 0o2000) ? ((m & 0o010) ? "s" : "S") : ((m & 0o010) ? "x" : "-");
            const oR = (m & 0o004) ? "r" : "-";
            const oW = (m & 0o002) ? "w" : "-";
            const oX = (m & 0o1000) ? ((m & 0o001) ? "t" : "T") : ((m & 0o001) ? "x" : "-");
            return uR + uW + uX + gR + gW + gX + oR + oW + oX;
        };

        const symToMode = str => {
            const s = str.trim().replace(/^[-dlcbps]/, "");
            if (s.length !== 9) return null;
            if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(s)) return null;
            let m = 0;
            if (s[0] === "r") m |= 0o400;
            if (s[1] === "w") m |= 0o200;
            if (s[2] === "x") m |= 0o100;
            if (s[2] === "s") m |= 0o4100;
            if (s[2] === "S") m |= 0o4000;
            if (s[3] === "r") m |= 0o040;
            if (s[4] === "w") m |= 0o020;
            if (s[5] === "x") m |= 0o010;
            if (s[5] === "s") m |= 0o2010;
            if (s[5] === "S") m |= 0o2000;
            if (s[6] === "r") m |= 0o004;
            if (s[7] === "w") m |= 0o002;
            if (s[8] === "x") m |= 0o001;
            if (s[8] === "t") m |= 0o1001;
            if (s[8] === "T") m |= 0o1000;
            return m;
        };

        const explainTriad = (m, shift) => {
            const v = (m >> shift) & 7;
            const out = [];
            if (v & 4) out.push("Okuma");
            if (v & 2) out.push("Yazma");
            if (v & 1) out.push("Çalıştırma");
            return out.length ? out.join(", ") : "İzin yok";
        };

        const syncUI = (source) => {
            const oct = modeToOctal(mode);
            const sym = modeToSym(mode);
            if (source !== "octal") $("ch-octal").value = oct;
            if (source !== "sym") $("ch-sym").value = sym;
            if (source !== "box") {
                root.querySelectorAll("[data-bit]").forEach(cb => {
                    cb.checked = Boolean(mode & Number(cb.dataset.bit));
                });
            }
            const rec = $("ch-rec").checked ? "-R " : "";
            const target = ($("ch-path").value.trim() || "dosya.sh");
            const shortOct = oct.startsWith("0") ? oct.slice(1) : oct;
            $("ch-cmd").textContent = `chmod ${rec}${shortOct} ${target}`;

            const spec = [];
            if (mode & 0o4000) spec.push("SUID");
            if (mode & 0o2000) spec.push("SGID");
            if (mode & 0o1000) spec.push("Sticky Bit");

            $("ch-desc").innerHTML = `
                <div class="tool-kv-item"><span>Sahip (u)</span><strong>${escapeHtml(explainTriad(mode, 6))}</strong></div>
                <div class="tool-kv-item"><span>Grup (g)</span><strong>${escapeHtml(explainTriad(mode, 3))}</strong></div>
                <div class="tool-kv-item"><span>Diğerleri (o)</span><strong>${escapeHtml(explainTriad(mode, 0))}</strong></div>
                <div class="tool-kv-item"><span>Özel Bitler</span><strong>${escapeHtml(spec.length ? spec.join(", ") : "Yok")}</strong></div>`;
            setStatus("");
        };

        root.querySelectorAll("[data-bit]").forEach(cb => {
            cb.addEventListener("change", () => {
                let m = 0;
                root.querySelectorAll("[data-bit]").forEach(el => {
                    if (el.checked) m |= Number(el.dataset.bit);
                });
                mode = m;
                syncUI("box");
            });
        });

        $("ch-octal").addEventListener("input", () => {
            const raw = $("ch-octal").value.trim();
            if (!/^[0-7]{3,4}$/.test(raw)) {
                setStatus("Oktal değer 3 veya 4 basamaklı 0-7 rakamlarından oluşmalıdır.", "error");
                return;
            }
            mode = parseInt(raw, 8);
            syncUI("octal");
        });

        $("ch-sym").addEventListener("input", () => {
            const parsed = symToMode($("ch-sym").value);
            if (parsed === null) {
                setStatus("Sembolik biçim 9 karakter olmalıdır (ör. rwxr-xr-x).", "error");
                return;
            }
            mode = parsed;
            syncUI("sym");
        });

        $("ch-path").addEventListener("input", () => syncUI("path"));
        $("ch-rec").addEventListener("change", () => syncUI("rec"));
        root.querySelectorAll("[data-ch-pre]").forEach(btn => {
            btn.addEventListener("click", () => {
                mode = parseInt(btn.dataset.chPre, 8);
                syncUI("pre");
            });
        });
        $("ch-copy").addEventListener("click", () => copyText($("ch-cmd").textContent, "chmod komutu kopyalandı."));
        syncUI("init");
    }

    /* =================================================================
       5.3 5 ALANLI CRON İFADE TÜRKÇE AÇIKLAYICI
       ================================================================= */
    function renderCronTool(root) {
        root.innerHTML = `
            <div class="tool-field">
                <label class="tool-label" for="cron-input">5 Alanlı Cron İfadesi (Dakika Saat Ayın_Günü Ay Haftanın_Günü)</label>
                <input type="text" id="cron-input" class="metro-input" value="*/15 9-18 * * 1-5" placeholder="*/15 9-18 * * 1-5" style="font-family:var(--font-mono);font-size:1rem;">
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-flat-btn xs" data-cron="* * * * *">Her dakika</button>
                <button type="button" class="metro-flat-btn xs" data-cron="*/15 9-18 * * 1-5">Mesai içi 15 dk</button>
                <button type="button" class="metro-flat-btn xs" data-cron="0 3 * * *">Her gün 03:00</button>
                <button type="button" class="metro-flat-btn xs" data-cron="30 9 * * 1">Pazartesi 09:30</button>
                <button type="button" class="metro-flat-btn xs" data-cron="0 0 1 * *">Ayın 1'i 00:00</button>
                <button type="button" class="metro-flat-btn xs" data-cron="0 10 * * 0,6">Hafta sonu 10:00</button>
            </div>
            <div id="cron-summary" class="tool-notice is-ok"></div>
            <div id="cron-fields" class="tool-kv-grid"></div>
            <div class="tool-box">
                <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">Sonraki 5 Çalışma Zamanı (Yerel Saat)</div>
                <div id="cron-next" class="tool-file-list" style="margin-top:0;"></div>
            </div>`;

        const MONTHS_TR = ["", "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
        const DAYS_TR = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
        const MONTH_MAP = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
        const DOW_MAP = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };

        const parseField = (raw, min, max, aliasMap, isDow = false) => {
            let s = raw.toUpperCase();
            if (aliasMap) {
                for (const [k, v] of Object.entries(aliasMap)) {
                    s = s.replace(new RegExp(`\\b${k}\\b`, "g"), String(v));
                }
            }
            const set = new Set();
            const parts = s.split(",");
            for (const part of parts) {
                if (!part) return null;
                const [rangeStr, stepStr] = part.split("/");
                if (part.split("/").length > 2) return null;
                const step = stepStr !== undefined ? Number(stepStr) : 1;
                if (!Number.isInteger(step) || step < 1) return null;

                let start, end;
                if (rangeStr === "*") {
                    start = min;
                    end = max;
                } else if (rangeStr.includes("-")) {
                    const [a, b] = rangeStr.split("-");
                    if (!/^\d+$/.test(a) || !/^\d+$/.test(b)) return null;
                    start = Number(a);
                    end = Number(b);
                } else {
                    if (!/^\d+$/.test(rangeStr)) return null;
                    start = Number(rangeStr);
                    end = stepStr !== undefined ? max : start;
                }
                if (start < min || end > max || start > end) return null;
                for (let v = start; v <= end; v += step) {
                    set.add(isDow && v === 7 ? 0 : v);
                }
            }
            return { raw, values: Array.from(set).sort((a, b) => a - b), isWild: raw === "*" };
        };

        const explainPart = (raw, unit, formatter) => {
            if (raw === "*") return `Her ${unit}`;
            if (/^\*\/(\d+)$/.test(raw)) return `Her ${raw.slice(2)} ${unit}da bir`;
            if (/^\d+$/.test(raw)) return formatter ? formatter(Number(raw)) : `${raw}. ${unit}`;
            if (/^(\d+)-(\d+)$/.test(raw)) {
                const [, a, b] = raw.match(/^(\d+)-(\d+)$/);
                const fa = formatter ? formatter(Number(a)) : a;
                const fb = formatter ? formatter(Number(b)) : b;
                return `${fa} ile ${fb} arası`;
            }
            if (/^(\d+)-(\d+)\/(\d+)$/.test(raw)) {
                const [, a, b, s] = raw.match(/^(\d+)-(\d+)\/(\d+)$/);
                const fa = formatter ? formatter(Number(a)) : a;
                const fb = formatter ? formatter(Number(b)) : b;
                return `${fa}–${fb} arasında her ${s} ${unit}`;
            }
            return raw.split(",").map(x => formatter && /^\d+$/.test(x) ? formatter(Number(x)) : x).join(", ");
        };

        const computeNextRuns = (minF, hourF, domF, monF, dowF, count = 5) => {
            const out = [];
            const d = new Date();
            d.setSeconds(0, 0);
            d.setMinutes(d.getMinutes() + 1);
            const maxIter = 525600 * 2; // en fazla 2 yıl ileri tara
            for (let i = 0; i < maxIter && out.length < count; i++) {
                const mon = d.getMonth() + 1;
                if (!monF.values.includes(mon)) {
                    d.setMonth(d.getMonth() + 1, 1);
                    d.setHours(0, 0, 0, 0);
                    continue;
                }
                const domOk = domF.values.includes(d.getDate());
                const dowOk = dowF.values.includes(d.getDay());
                const dayMatch = (!domF.isWild && !dowF.isWild) ? (domOk || dowOk) : (domOk && dowOk);
                if (!dayMatch) {
                    d.setDate(d.getDate() + 1);
                    d.setHours(0, 0, 0, 0);
                    continue;
                }
                if (!hourF.values.includes(d.getHours())) {
                    d.setHours(d.getHours() + 1, 0, 0, 0);
                    continue;
                }
                if (!minF.values.includes(d.getMinutes())) {
                    d.setMinutes(d.getMinutes() + 1);
                    continue;
                }
                out.push(new Date(d.getTime()));
                d.setMinutes(d.getMinutes() + 1);
            }
            return out;
        };

        const update = () => {
            const tokens = $("cron-input").value.trim().split(/\s+/).filter(Boolean);
            if (tokens.length !== 5) {
                $("cron-summary").className = "tool-notice is-danger";
                $("cron-summary").textContent = "Cron ifadesi tam olarak 5 boşluklu alandan oluşmalıdır: dakika saat gün ay haftanın_günü";
                $("cron-fields").innerHTML = "";
                $("cron-next").innerHTML = "";
                return;
            }
            const [tMin, tHour, tDom, tMon, tDow] = tokens;
            const minF = parseField(tMin, 0, 59);
            const hourF = parseField(tHour, 0, 23);
            const domF = parseField(tDom, 1, 31);
            const monF = parseField(tMon, 1, 12, MONTH_MAP);
            const dowF = parseField(tDow, 0, 7, DOW_MAP, true);

            if (!minF || !hourF || !domF || !monF || !dowF) {
                $("cron-summary").className = "tool-notice is-danger";
                $("cron-summary").textContent = "Geçersiz cron sözdizimi veya aralık dışı değer algılandı.";
                $("cron-fields").innerHTML = "";
                $("cron-next").innerHTML = "";
                return;
            }

            const minTxt = explainPart(tMin, "dakika", n => `${String(n).padStart(2, "0")}. dakika`);
            const hourTxt = explainPart(tHour, "saat", n => `${String(n).padStart(2, "0")}:00`);
            const domTxt = explainPart(tDom, "gün", n => `Ayın ${n}. günü`);
            const monTxt = explainPart(tMon.toUpperCase(), "ay", n => MONTHS_TR[n] || String(n));
            const dowTxt = explainPart(tDow.toUpperCase(), "haftanın günü", n => DAYS_TR[n === 7 ? 0 : n] || String(n));

            const parts = [];
            if (/^\d+$/.test(tMin) && /^\d+$/.test(tHour)) {
                parts.push(`Saat ${tHour.padStart(2, "0")}:${tMin.padStart(2, "0")}'de`);
            } else {
                parts.push(`${minTxt} (${hourTxt})`);
            }
            if (!domF.isWild) parts.push(domTxt);
            if (!monF.isWild) parts.push(`${monTxt} ayında`);
            if (!dowF.isWild) parts.push(`${dowTxt} günlerinde`);
            if (domF.isWild && monF.isWild && dowF.isWild) parts.push("her gün");
            parts.push("çalışır.");

            $("cron-summary").className = "tool-notice is-ok";
            $("cron-summary").textContent = parts.join(", ");

            const fItems = [
                ["Dakika (0-59)", `${tMin} → ${minTxt}`],
                ["Saat (0-23)", `${tHour} → ${hourTxt}`],
                ["Ayın Günü (1-31)", `${tDom} → ${domTxt}`],
                ["Ay (1-12)", `${tMon} → ${monTxt}`],
                ["Haftanın Günü (0-7)", `${tDow} → ${dowTxt}`]
            ];
            $("cron-fields").innerHTML = fItems.map(([k, v]) =>
                `<div class="tool-kv-item"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`
            ).join("");

            const runs = computeNextRuns(minF, hourF, domF, monF, dowF, 5);
            const fmt = new Intl.DateTimeFormat("tr-TR", {
                weekday: "short", year: "numeric", month: "long", day: "2-digit",
                hour: "2-digit", minute: "2-digit"
            });
            $("cron-next").innerHTML = runs.length
                ? runs.map((dt, idx) => `<div class="tool-file-item"><span>#${idx + 1} · ${escapeHtml(fmt.format(dt))}</span><code class="mono-sm" style="opacity:0.75;">${escapeHtml(dt.toISOString())}</code></div>`).join("")
                : `<div class="mono-sm" style="opacity:0.75;">Önümüzdeki 2 yıl içinde eşleşen tarih bulunamadı.</div>`;
        };

        $("cron-input").addEventListener("input", update);
        root.querySelectorAll("[data-cron]").forEach(btn => {
            btn.addEventListener("click", () => {
                $("cron-input").value = btn.dataset.cron;
                update();
            });
        });
        update();
    }

    /* =================================================================
       5.4 UNIX TIMESTAMP (sn/ms) <-> YEREL / UTC TARİH DÖNÜŞTÜRÜCÜ
       ================================================================= */
    function renderUnixTimeTool(root) {
        const nowSec = Math.floor(Date.now() / 1000);
        const pad = n => String(n).padStart(2, "0");
        const toLocalInputVal = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

        root.innerHTML = `
            <div class="tool-box row-between flex-wrap" style="gap:10px;margin-bottom:12px;">
                <div>
                    <div class="tool-label">Canlı Unix Zaman Damgası</div>
                    <div style="font-family:var(--font-mono);font-size:1.15rem;color:var(--accent-light);">
                        <span id="ut-live-sec">${nowSec}</span> <span class="mono-sm" style="opacity:0.7;">sn</span>
                        <span style="margin:0 8px;opacity:0.35;">|</span>
                        <span id="ut-live-ms">${Date.now()}</span> <span class="mono-sm" style="opacity:0.7;">ms</span>
                    </div>
                </div>
                <div class="row-center flex-wrap" style="gap:6px;">
                    <button type="button" class="metro-flat-btn xs" id="ut-copy-now">📋 Saniye Kopyala</button>
                    <button type="button" class="metro-flat-btn xs" id="ut-use-now">⬇ Şimdiki Zamanı Kullan</button>
                </div>
            </div>
            <div class="tool-grid-2">
                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">1) Timestamp → Tarih</div>
                    <div class="row-center" style="gap:8px;margin-bottom:10px;">
                        <input type="text" id="ut-ts-in" class="metro-input" value="${nowSec}" placeholder="1700000000">
                        <select id="ut-unit" class="metro-select" style="width:auto;">
                            <option value="auto">Otomatik</option>
                            <option value="sec">Saniye (sn)</option>
                            <option value="ms">Milisaniye (ms)</option>
                        </select>
                    </div>
                    <div id="ut-ts-out" class="tool-kv-grid" style="grid-template-columns:1fr;"></div>
                </div>
                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">2) Tarih → Timestamp</div>
                    <div class="row-center" style="gap:8px;margin-bottom:10px;">
                        <input type="datetime-local" id="ut-dt-in" class="metro-input" step="1" value="${escapeHtml(toLocalInputVal(new Date()))}">
                        <select id="ut-tz" class="metro-select" style="width:auto;">
                            <option value="local">Yerel Saat</option>
                            <option value="utc">UTC</option>
                        </select>
                    </div>
                    <div id="ut-dt-out" class="tool-kv-grid" style="grid-template-columns:1fr;"></div>
                </div>
            </div>`;

        const relTr = ms => {
            const diffSec = Math.round((ms - Date.now()) / 1000);
            const abs = Math.abs(diffSec);
            const dir = diffSec >= 0 ? "sonra" : "önce";
            if (abs < 60) return `${abs} saniye ${dir}`;
            if (abs < 3600) return `${Math.floor(abs / 60)} dakika ${dir}`;
            if (abs < 86400) return `${Math.floor(abs / 3600)} saat ${dir}`;
            if (abs < 2592000) return `${Math.floor(abs / 86400)} gün ${dir}`;
            if (abs < 31536000) return `${Math.floor(abs / 2592000)} ay ${dir}`;
            return `${Math.floor(abs / 31536000)} yıl ${dir}`;
        };

        const fmtTr = new Intl.DateTimeFormat("tr-TR", {
            dateStyle: "full", timeStyle: "medium"
        });

        const convertTs = () => {
            const raw = $("ut-ts-in").value.trim();
            if (!/^-?\d+(\.\d+)?$/.test(raw)) {
                $("ut-ts-out").innerHTML = `<div class="tool-notice is-danger">Geçerli bir sayısal timestamp girin.</div>`;
                return;
            }
            const num = Number(raw);
            const unit = $("ut-unit").value;
            const isMs = unit === "ms" || (unit === "auto" && Math.abs(num) >= 1e11);
            const ms = isMs ? Math.round(num) : Math.round(num * 1000);
            const d = new Date(ms);
            if (Number.isNaN(d.getTime())) {
                $("ut-ts-out").innerHTML = `<div class="tool-notice is-danger">Tarih aralığı dışında.</div>`;
                return;
            }
            const rows = [
                ["Algılanan Birim", isMs ? "Milisaniye (ms)" : "Saniye (sn)"],
                ["Yerel Tarih (tr-TR)", fmtTr.format(d)],
                ["UTC Tarih", d.toUTCString()],
                ["ISO 8601", d.toISOString()],
                ["Göreli Zaman", relTr(ms)]
            ];
            $("ut-ts-out").innerHTML = rows.map(([k, v]) =>
                `<div class="tool-kv-item"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`
            ).join("");
        };

        const convertDt = () => {
            const val = $("ut-dt-in").value;
            if (!val) return;
            const d = $("ut-tz").value === "utc" ? new Date(`${val}Z`) : new Date(val);
            if (Number.isNaN(d.getTime())) {
                $("ut-dt-out").innerHTML = `<div class="tool-notice is-danger">Geçersiz tarih.</div>`;
                return;
            }
            const ms = d.getTime();
            const sec = Math.floor(ms / 1000);
            const rows = [
                ["Unix Saniye (sn)", String(sec)],
                ["Unix Milisaniye (ms)", String(ms)],
                ["ISO 8601 (UTC)", d.toISOString()],
                ["Yerel Karşılık", fmtTr.format(d)]
            ];
            $("ut-dt-out").innerHTML = rows.map(([k, v]) =>
                `<div class="tool-kv-item"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`
            ).join("");
        };

        const timerId = setInterval(() => {
            const now = Date.now();
            if ($("ut-live-sec")) $("ut-live-sec").textContent = String(Math.floor(now / 1000));
            if ($("ut-live-ms")) $("ut-live-ms").textContent = String(now);
        }, 1000);
        state.cleanup = () => clearInterval(timerId);

        $("ut-ts-in").addEventListener("input", convertTs);
        $("ut-unit").addEventListener("change", convertTs);
        $("ut-dt-in").addEventListener("input", convertDt);
        $("ut-tz").addEventListener("change", convertDt);
        $("ut-copy-now").addEventListener("click", () => copyText(String(Math.floor(Date.now() / 1000)), "Unix saniye kopyalandı."));
        $("ut-use-now").addEventListener("click", () => {
            $("ut-ts-in").value = String(Math.floor(Date.now() / 1000));
            $("ut-dt-in").value = toLocalInputVal(new Date());
            convertTs();
            convertDt();
        });
        convertTs();
        convertDt();
    }

    /* =================================================================
       6.1 UTF-8 / TÜRKÇE UYUMLU BASE64 ENCODE / DECODE
       ================================================================= */
    function bytesToBase64(bytes, urlSafe = false) {
        let bin = "";
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
            bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        let b64 = btoa(bin);
        if (urlSafe) b64 = b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        return b64;
    }

    function base64ToBytes(str) {
        let clean = String(str || "").trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
        while (clean.length % 4 !== 0) clean += "=";
        const bin = atob(clean);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    }

    function renderBase64Tool(root) {
        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <div class="row-between">
                        <label class="tool-label" for="b64-plain">Düz Metin (UTF-8 / Türkçe)</label>
                        <label class="metro-flat-btn xs" style="cursor:pointer;">📂 Dosyayı Base64 Yap<input type="file" id="b64-file" style="display:none;"></label>
                    </div>
                    <textarea id="b64-plain" class="metro-textarea tool-textarea">Merhaba Türkiye! Ğğ Üü Şş İı Öö Çç — sabanefebenzil.dev</textarea>
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="b64-enc">Base64 Çıktısı</label>
                    <textarea id="b64-enc" class="metro-textarea tool-textarea" placeholder="Base64 kodlanmış metin..."></textarea>
                </div>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-btn-primary" id="b64-to-enc">→ Base64 Kodla</button>
                <button type="button" class="metro-flat-btn" id="b64-to-plain">← UTF-8 Çöz</button>
                <label class="row-center" style="gap:6px;font-size:0.8rem;"><input type="checkbox" id="b64-urlsafe"> URL-Safe (- ve _)</label>
                <button type="button" class="metro-flat-btn" id="b64-copy">📋 Base64 Kopyala</button>
                <button type="button" class="metro-flat-btn" id="b64-clear">Temizle</button>
            </div>
            <div id="b64-stats" class="tool-stats-bar"></div>`;

        const updateStats = (byteLen, b64Len) => {
            $("b64-stats").innerHTML = `
                <div class="tool-stat-chip"><strong>${escapeHtml(formatBytes(byteLen))}</strong><span>UTF-8 Boyutu</span></div>
                <div class="tool-stat-chip"><strong>${b64Len.toLocaleString("tr-TR")}</strong><span>Base64 Karakter</span></div>`;
        };

        const doEncode = () => {
            const bytes = new TextEncoder().encode($("b64-plain").value);
            const b64 = bytesToBase64(bytes, $("b64-urlsafe").checked);
            $("b64-enc").value = b64;
            updateStats(bytes.length, b64.length);
            setStatus("UTF-8 metin Base64 olarak kodlandı.", "ok");
        };

        const doDecode = () => {
            try {
                const bytes = base64ToBytes($("b64-enc").value);
                const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
                $("b64-plain").value = text;
                updateStats(bytes.length, $("b64-enc").value.trim().length);
                setStatus("Base64 başarıyla UTF-8 metne çözüldü.", "ok");
            } catch {
                setStatus("Geçersiz Base64 verisi veya geçersiz UTF-8 bayt dizisi.", "error");
            }
        };

        $("b64-to-enc").addEventListener("click", doEncode);
        $("b64-to-plain").addEventListener("click", doDecode);
        $("b64-urlsafe").addEventListener("change", doEncode);
        $("b64-copy").addEventListener("click", () => copyText($("b64-enc").value, "Base64 kopyalandı."));
        $("b64-clear").addEventListener("click", () => {
            $("b64-plain").value = "";
            $("b64-enc").value = "";
            setStatus("");
        });
        $("b64-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            const buf = await readFileAsArrayBuffer(f);
            const bytes = new Uint8Array(buf);
            const b64 = bytesToBase64(bytes, $("b64-urlsafe").checked);
            $("b64-enc").value = b64;
            updateStats(bytes.length, b64.length);
            setStatus(`Dosya kodlandı: ${f.name} (${formatBytes(f.size)})`, "ok");
        });
        doEncode();
    }

    /* =================================================================
       6.2 WEB CRYPTO SHA-256 HASH (METİN / DOSYA)
       ================================================================= */
    function renderSha256Tool(root) {
        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <label class="tool-label" for="sha-text">Metin Girişi (Anlık Özet)</label>
                    <textarea id="sha-text" class="metro-textarea tool-textarea" style="min-height:150px;">sabanefebenzil.dev</textarea>
                </div>
                <div class="tool-field">
                    <span class="tool-label">Veya Dosya Özeti Hesapla</span>
                    <label class="tool-dropzone" style="min-height:150px;">
                        <span>📄 SHA-256 hesaplanacak dosyayı seçin</span>
                        <span class="mono-sm" id="sha-file-info" style="opacity:0.75;">Dosya cihazdan çıkmaz (Web Crypto API)</span>
                        <input type="file" id="sha-file">
                    </label>
                </div>
            </div>
            <div class="tool-actions">
                <select id="sha-algo" class="metro-select" style="width:auto;">
                    <option value="SHA-256" selected>SHA-256 (Önerilen)</option>
                    <option value="SHA-384">SHA-384</option>
                    <option value="SHA-512">SHA-512</option>
                    <option value="SHA-1">SHA-1 (Eski)</option>
                </select>
                <label class="row-center" style="gap:6px;font-size:0.8rem;"><input type="checkbox" id="sha-upper"> BÜYÜK HARF</label>
                <button type="button" class="metro-btn-primary" id="sha-copy">📋 Hash Kopyala</button>
            </div>
            <div class="tool-box" style="margin-bottom:10px;">
                <div class="tool-label">Hesaplanan Özet (<span id="sha-src-lbl">Metin</span>)</div>
                <code id="sha-out" style="display:block;font-family:var(--font-mono);font-size:0.9rem;word-break:break-all;margin-top:6px;color:var(--accent-light);"></code>
            </div>
            <div class="tool-field">
                <label class="tool-label" for="sha-verify">Hash Karşılaştırıcı (Beklenen Özet)</label>
                <input type="text" id="sha-verify" class="metro-input" placeholder="Karşılaştırmak için beklenen SHA-256 özetini yapıştırın...">
            </div>
            <div id="sha-match" class="hidden"></div>`;

        let lastBytes = new TextEncoder().encode($("sha-text").value);
        let lastLabel = "Metin";
        let lastHex = "";

        const checkVerify = () => {
            const exp = $("sha-verify").value.trim().toLowerCase();
            const box = $("sha-match");
            if (!exp) {
                box.className = "hidden";
                box.textContent = "";
                return;
            }
            if (exp === lastHex.toLowerCase()) {
                box.className = "tool-notice is-ok";
                box.textContent = "✓ Eşleşiyor — hesaplanan özet beklenen değerle birebir aynı.";
            } else {
                box.className = "tool-notice is-danger";
                box.textContent = "✕ Eşleşmiyor — özetler farklı.";
            }
        };

        const compute = async () => {
            if (!window.crypto?.subtle) {
                setStatus("Web Crypto API yalnızca HTTPS veya localhost ortamında kullanılabilir.", "error");
                return;
            }
            try {
                const algo = $("sha-algo").value;
                const digest = await crypto.subtle.digest(algo, lastBytes);
                const hex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
                lastHex = $("sha-upper").checked ? hex.toUpperCase() : hex;
                $("sha-out").textContent = lastHex;
                $("sha-src-lbl").textContent = `${lastLabel} · ${algo}`;
                checkVerify();
                setStatus(`${algo} özeti hesaplandı (${formatBytes(lastBytes.byteLength)}).`, "ok");
            } catch (err) {
                setStatus(err.message || "Özet hesaplanamadı.", "error");
            }
        };

        $("sha-text").addEventListener("input", () => {
            lastBytes = new TextEncoder().encode($("sha-text").value);
            lastLabel = "Metin";
            compute();
        });
        $("sha-file").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            setStatus("Dosya okunuyor...");
            const buf = await readFileAsArrayBuffer(f);
            lastBytes = new Uint8Array(buf);
            lastLabel = f.name;
            $("sha-file-info").textContent = `${f.name} (${formatBytes(f.size)})`;
            compute();
        });
        $("sha-algo").addEventListener("change", compute);
        $("sha-upper").addEventListener("change", compute);
        $("sha-verify").addEventListener("input", checkVerify);
        $("sha-copy").addEventListener("click", () => copyText(lastHex, "Hash kopyalandı."));
        compute();
    }

    /* =================================================================
       6.3 YEREL JWT DECODE (İmza Doğrulaması Yapılmaz)
       ================================================================= */
    function renderJwtTool(root) {
        const sampleHeader = bytesToBase64(new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })), true);
        const now = Math.floor(Date.now() / 1000);
        const samplePayload = bytesToBase64(new TextEncoder().encode(JSON.stringify({
            sub: "1234567890",
            name: "Örnek Kullanıcı",
            role: "developer",
            iss: "sabanefebenzil.dev",
            iat: now - 300,
            exp: now + 3600
        })), true);
        const sampleJwt = `${sampleHeader}.${samplePayload}.ornek_imza_dogrulanmaz_yerel_cozumleme`;

        root.innerHTML = `
            <div class="tool-notice">
                <strong>⚠ Güvenlik Notu:</strong> Bu araç yalnızca <strong>yerel Base64URL çözümleme</strong> yapar; <strong>imza doğrulaması yapılmaz</strong>. Gizli anahtar veya üretim tokenlarını paylaşmayın; veriler cihaz dışına çıkmaz.
            </div>
            <div class="tool-field">
                <label class="tool-label" for="jwt-in">JWT (header.payload.signature)</label>
                <textarea id="jwt-in" class="metro-textarea tool-textarea" style="min-height:105px;">${escapeHtml(sampleJwt)}</textarea>
            </div>
            <div id="jwt-meta" class="tool-kv-grid"></div>
            <div class="tool-grid-2">
                <div class="tool-field">
                    <div class="row-between">
                        <span class="tool-label">Header (Başlık)</span>
                        <button type="button" class="metro-flat-btn xs" id="jwt-copy-h">Kopyala</button>
                    </div>
                    <pre id="jwt-header" class="tool-box" style="margin:0;overflow:auto;max-height:260px;font-family:var(--font-mono);font-size:0.8rem;"></pre>
                </div>
                <div class="tool-field">
                    <div class="row-between">
                        <span class="tool-label">Payload (Yük / Claims)</span>
                        <button type="button" class="metro-flat-btn xs" id="jwt-copy-p">Kopyala</button>
                    </div>
                    <pre id="jwt-payload" class="tool-box" style="margin:0;overflow:auto;max-height:260px;font-family:var(--font-mono);font-size:0.8rem;"></pre>
                </div>
            </div>`;

        let headerStr = "", payloadStr = "";
        const fmtDate = sec => Number.isFinite(sec) ? new Date(sec * 1000).toLocaleString("tr-TR") : "—";

        const decodeJwt = () => {
            const raw = $("jwt-in").value.trim();
            const parts = raw.split(".");
            if (parts.length < 2 || parts.length > 3) {
                setStatus("Geçerli bir JWT biçimi girin (nokta ile ayrılmış 3 bölüm).", "error");
                $("jwt-header").textContent = "";
                $("jwt-payload").textContent = "";
                $("jwt-meta").innerHTML = "";
                return;
            }
            try {
                const hObj = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(base64ToBytes(parts[0])));
                const pObj = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(base64ToBytes(parts[1])));
                headerStr = JSON.stringify(hObj, null, 2);
                payloadStr = JSON.stringify(pObj, null, 2);
                $("jwt-header").textContent = headerStr;
                $("jwt-payload").textContent = payloadStr;

                const nowSec = Math.floor(Date.now() / 1000);
                let expStatus = "Belirtilmemiş";
                if (typeof pObj.exp === "number") {
                    expStatus = pObj.exp < nowSec
                        ? `Süresi Dolmuş (${fmtDate(pObj.exp)})`
                        : `Geçerli (${fmtDate(pObj.exp)})`;
                }

                const meta = [
                    ["Algoritma / Tip", `${hObj.alg || "—"} / ${hObj.typ || "—"}`],
                    ["Yayıncı (iss)", pObj.iss ? String(pObj.iss) : "—"],
                    ["Konu (sub)", pObj.sub ? String(pObj.sub) : "—"],
                    ["Oluşturulma (iat)", typeof pObj.iat === "number" ? fmtDate(pObj.iat) : "—"],
                    ["Son Geçerlilik (exp)", expStatus],
                    ["İmza Durumu", parts[2] ? "Doğrulanmadı (Yerel Decode)" : "İmzasız"]
                ];
                $("jwt-meta").innerHTML = meta.map(([k, v]) =>
                    `<div class="tool-kv-item"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`
                ).join("");
                setStatus("JWT yerel olarak çözümlendi (imza doğrulaması yapılmadı).", "ok");
            } catch {
                setStatus("JWT Header veya Payload geçerli Base64URL/JSON değil.", "error");
            }
        };

        $("jwt-in").addEventListener("input", decodeJwt);
        $("jwt-copy-h").addEventListener("click", () => copyText(headerStr, "JWT Header kopyalandı."));
        $("jwt-copy-p").addEventListener("click", () => copyText(payloadStr, "JWT Payload kopyalandı."));
        decodeJwt();
    }

    /* =================================================================
       6.4 URL ENCODE / DECODE & QUERY AYRIŞTIRICI
       ================================================================= */
    function renderUrlCodecTool(root) {
        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <label class="tool-label" for="uc-in">Giriş Metni / URL</label>
                    <textarea id="uc-in" class="metro-textarea tool-textarea" style="min-height:150px;">https://sabanefebenzil.dev/tools.html?arac=şifre kasası&tema=Lale Devri&aktif=true</textarea>
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="uc-out">Çıktı</label>
                    <textarea id="uc-out" class="metro-textarea tool-textarea" style="min-height:150px;" readonly></textarea>
                </div>
            </div>
            <div class="tool-actions">
                <select id="uc-mode" class="metro-select" style="width:auto;">
                    <option value="comp">encodeURIComponent / decodeURIComponent</option>
                    <option value="uri">encodeURI / decodeURI (Tam URL)</option>
                </select>
                <label class="row-center" style="gap:6px;font-size:0.8rem;"><input type="checkbox" id="uc-plus"> + ↔ Boşluk</label>
                <button type="button" class="metro-btn-primary" id="uc-enc">→ URL Encode</button>
                <button type="button" class="metro-flat-btn" id="uc-dec">← URL Decode</button>
                <button type="button" class="metro-flat-btn" id="uc-copy">📋 Çıktıyı Kopyala</button>
            </div>
            <div id="uc-params"></div>`;

        const parseParams = raw => {
            try {
                const s = raw.trim();
                let search = "";
                if (/^https?:\/\//i.test(s)) search = new URL(s).search;
                else if (s.includes("?")) search = s.slice(s.indexOf("?"));
                else if (s.includes("=")) search = `?${s}`;
                const sp = new URLSearchParams(search);
                const entries = Array.from(sp.entries());
                if (!entries.length) {
                    $("uc-params").innerHTML = "";
                    return;
                }
                $("uc-params").innerHTML = `
                    <div class="tool-table-wrap">
                        <table class="tool-data-table">
                            <thead><tr><th>Query Parametresi</th><th>Çözümlenmiş Değer</th></tr></thead>
                            <tbody>${entries.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`).join("")}</tbody>
                        </table>
                    </div>`;
            } catch {
                $("uc-params").innerHTML = "";
            }
        };

        const runEncode = () => {
            try {
                const raw = $("uc-in").value;
                let res = $("uc-mode").value === "uri" ? encodeURI(raw) : encodeURIComponent(raw);
                if ($("uc-plus").checked) res = res.replace(/%20/g, "+");
                $("uc-out").value = res;
                parseParams(raw);
                setStatus("URL kodlandı.", "ok");
            } catch (err) {
                setStatus(err.message || "Kodlama hatası.", "error");
            }
        };

        const runDecode = () => {
            try {
                let raw = $("uc-in").value;
                if ($("uc-plus").checked) raw = raw.replace(/\+/g, " ");
                const res = $("uc-mode").value === "uri" ? decodeURI(raw) : decodeURIComponent(raw);
                $("uc-out").value = res;
                parseParams(res);
                setStatus("URL çözüldü.", "ok");
            } catch {
                setStatus("Geçersiz % kodlaması (malformed URI sequence).", "error");
            }
        };

        $("uc-enc").addEventListener("click", runEncode);
        $("uc-dec").addEventListener("click", runDecode);
        $("uc-copy").addEventListener("click", () => copyText($("uc-out").value, "URL çıktısı kopyalandı."));
        runEncode();
    }

    /* =================================================================
       6.5 CANLI REGEX TEST ALANI (Uzun Çalışma / ReDoS Korumalı)
       ================================================================= */
    function renderRegexTool(root) {
        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <label class="tool-label" for="rx-pat">RegEx Deseni (Pattern)</label>
                    <input type="text" id="rx-pat" class="metro-input" value="([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})" style="font-family:var(--font-mono);">
                </div>
                <div class="tool-field">
                    <span class="tool-label">Bayraklar (Flags)</span>
                    <div class="row-center flex-wrap" style="gap:10px;height:38px;">
                        <label><input type="checkbox" data-rxf="g" checked> g (global)</label>
                        <label><input type="checkbox" data-rxf="i" checked> i (harf duyarsız)</label>
                        <label><input type="checkbox" data-rxf="m"> m (çok satır)</label>
                        <label><input type="checkbox" data-rxf="s"> s (dotAll)</label>
                        <label><input type="checkbox" data-rxf="u"> u (unicode)</label>
                    </div>
                </div>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-flat-btn xs" data-rx-pre="([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})">E-posta</button>
                <button type="button" class="metro-flat-btn xs" data-rx-pre="\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b">IPv4</button>
                <button type="button" class="metro-flat-btn xs" data-rx-pre="https?:\\/\\/[^\\s]+">URL</button>
                <button type="button" class="metro-flat-btn xs" data-rx-pre="\\b\\d{2}\\.\\d{2}\\.\\d{4}\\b">Tarih (GG.AA.YYYY)</button>
                <button type="button" class="metro-flat-btn xs" data-rx-pre="[A-Za-zÇĞİÖŞÜçğıöşü]+">Türkçe Kelime</button>
            </div>
            <div class="tool-grid-2">
                <div class="tool-field">
                    <label class="tool-label" for="rx-text">Test Metni</label>
                    <textarea id="rx-text" class="metro-textarea tool-textarea" style="min-height:140px;">İletişim: info@sabanefebenzil.dev ve destek@ornek.com.tr
Sunucu: 192.168.1.42 · Tarih: 22.12.2026 · https://sabanefebenzil.dev/tools.html</textarea>
                </div>
                <div class="tool-field">
                    <span class="tool-label">Vurgulu Eşleşmeler (600 ms zaman aşımı korumalı)</span>
                    <div id="rx-hl" class="regex-highlight-box"></div>
                </div>
            </div>
            <div class="tool-field" style="margin-top:10px;">
                <label class="tool-label" for="rx-rep">Değiştirme Şablonu (Opsiyonel — $1, $2 destekler)</label>
                <input type="text" id="rx-rep" class="metro-input" placeholder="Örn: [$1 @ $2]">
            </div>
            <div id="rx-rep-out" class="tool-box hidden" style="margin-top:8px;font-family:var(--font-mono);font-size:0.8rem;white-space:pre-wrap;"></div>
            <div id="rx-list" class="tool-table-wrap" style="margin-top:10px;"></div>`;

        const workerCode = `
            self.onmessage = function(e) {
                const { pattern, flags, text, replaceStr } = e.data;
                try {
                    const re = new RegExp(pattern, flags);
                    const matches = [];
                    const MAX_MATCHES = 1000;
                    if (flags.includes("g")) {
                        let m;
                        while ((m = re.exec(text)) !== null) {
                            matches.push({ index: m.index, text: m[0], groups: m.slice(1) });
                            if (m[0].length === 0) re.lastIndex++;
                            if (matches.length >= MAX_MATCHES) break;
                        }
                    } else {
                        const m = re.exec(text);
                        if (m) matches.push({ index: m.index, text: m[0], groups: m.slice(1) });
                    }
                    const replaced = replaceStr !== "" ? text.replace(new RegExp(pattern, flags), replaceStr) : null;
                    self.postMessage({ ok: true, matches, replaced, truncated: matches.length >= MAX_MATCHES });
                } catch (err) {
                    self.postMessage({ ok: false, error: err.message });
                }
            };`;

        let workerUrl = null;
        try {
            workerUrl = URL.createObjectURL(new Blob([workerCode], { type: "application/javascript" }));
        } catch {}

        let activeWorker = null;
        let activeTimer = null;
        let debounceTimer = null;

        const stopWorker = () => {
            if (activeTimer) { clearTimeout(activeTimer); activeTimer = null; }
            if (activeWorker) { try { activeWorker.terminate(); } catch {} activeWorker = null; }
        };

        state.cleanup = () => {
            stopWorker();
            if (debounceTimer) clearTimeout(debounceTimer);
            if (workerUrl) { try { URL.revokeObjectURL(workerUrl); } catch {} }
        };

        const renderResults = (text, res) => {
            if (!res.ok) {
                setStatus(`RegEx Hatası: ${res.error}`, "error");
                $("rx-hl").innerHTML = escapeHtml(text);
                $("rx-list").innerHTML = "";
                $("rx-rep-out").classList.add("hidden");
                return;
            }
            const matches = res.matches;
            let html = "";
            let cursor = 0;
            matches.forEach((m, i) => {
                if (m.index >= cursor) {
                    html += escapeHtml(text.slice(cursor, m.index));
                    const cls = i % 2 ? "regex-match is-alt" : "regex-match";
                    html += `<mark class="${cls}">${escapeHtml(m.text || "∅")}</mark>`;
                    cursor = m.index + m.text.length;
                }
            });
            html += escapeHtml(text.slice(cursor));
            $("rx-hl").innerHTML = html || "<span style='opacity:0.5;'>(Boş)</span>";

            if (res.replaced !== null) {
                $("rx-rep-out").classList.remove("hidden");
                $("rx-rep-out").textContent = res.replaced;
            } else {
                $("rx-rep-out").classList.add("hidden");
            }

            if (!matches.length) {
                $("rx-list").innerHTML = `<div style="padding:10px;opacity:0.75;" class="mono-sm">Eşleşme bulunamadı.</div>`;
            } else {
                $("rx-list").innerHTML = `
                    <table class="tool-data-table">
                        <thead><tr><th>#</th><th>Konum</th><th>Eşleşme</th><th>Gruplar ($1, $2...)</th></tr></thead>
                        <tbody>${matches.slice(0, 100).map((m, i) => `
                            <tr>
                                <td>${i + 1}</td>
                                <td>${m.index}</td>
                                <td><code>${escapeHtml(m.text)}</code></td>
                                <td>${m.groups.length ? escapeHtml(m.groups.map((g, gi) => `$${gi + 1}=${g ?? "undefined"}`).join(" · ")) : "—"}</td>
                            </tr>`).join("")}
                        </tbody>
                    </table>`;
            }
            const truncNote = res.truncated ? " (ilk 1000 sınırlandı)" : "";
            setStatus(`${matches.length} eşleşme bulundu${truncNote}.`, "ok");
        };

        const runTest = () => {
            stopWorker();
            const pattern = $("rx-pat").value;
            const flags = Array.from(root.querySelectorAll("[data-rxf]:checked")).map(c => c.dataset.rxf).join("");
            const text = $("rx-text").value;
            const replaceStr = $("rx-rep").value;

            if (!pattern) {
                $("rx-hl").innerHTML = escapeHtml(text);
                $("rx-list").innerHTML = "";
                setStatus("");
                return;
            }

            if (workerUrl) {
                activeWorker = new Worker(workerUrl);
                activeTimer = setTimeout(() => {
                    stopWorker();
                    setStatus("⚠ Uzun çalışma koruması tetiklendi (>600 ms): Olası ReDoS deseni durduruldu!", "error");
                }, 600);
                activeWorker.onmessage = e => {
                    stopWorker();
                    renderResults(text, e.data);
                };
                activeWorker.onerror = () => {
                    stopWorker();
                    setStatus("RegEx çalıştırma hatası.", "error");
                };
                activeWorker.postMessage({ pattern, flags, text, replaceStr });
            } else {
                try {
                    const re = new RegExp(pattern, flags);
                    const matches = [];
                    const start = performance.now();
                    if (flags.includes("g")) {
                        let m;
                        while ((m = re.exec(text)) !== null) {
                            matches.push({ index: m.index, text: m[0], groups: m.slice(1) });
                            if (m[0].length === 0) re.lastIndex++;
                            if (matches.length >= 1000 || performance.now() - start > 500) break;
                        }
                    } else {
                        const m = re.exec(text);
                        if (m) matches.push({ index: m.index, text: m[0], groups: m.slice(1) });
                    }
                    const replaced = replaceStr !== "" ? text.replace(new RegExp(pattern, flags), replaceStr) : null;
                    renderResults(text, { ok: true, matches, replaced, truncated: matches.length >= 1000 });
                } catch (err) {
                    renderResults(text, { ok: false, error: err.message });
                }
            }
        };

        const scheduleRun = () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(runTest, 120);
        };

        $("rx-pat").addEventListener("input", scheduleRun);
        $("rx-text").addEventListener("input", scheduleRun);
        $("rx-rep").addEventListener("input", scheduleRun);
        root.querySelectorAll("[data-rxf]").forEach(c => c.addEventListener("change", runTest));
        root.querySelectorAll("[data-rx-pre]").forEach(btn => {
            btn.addEventListener("click", () => {
                $("rx-pat").value = btn.dataset.rxPre;
                runTest();
            });
        });
        runTest();
    }

    /* =================================================================
       6.6 KRİPTOGRAFİK ŞİFRE ÜRETİCİ (crypto.getRandomValues)
       ================================================================= */
    function renderPassGenTool(root) {
        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field">
                    <label class="tool-label" for="pg-len">Uzunluk: <span id="pg-len-val">20</span> karakter</label>
                    <div class="aero-slider-row">
                        <input type="range" id="pg-len" min="8" max="64" value="20">
                    </div>
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="pg-cnt">Üretilecek Adet</label>
                    <select id="pg-cnt" class="metro-select">
                        <option value="1">1 Şifre</option>
                        <option value="5" selected>5 Şifre</option>
                        <option value="10">10 Şifre</option>
                    </select>
                </div>
            </div>
            <div class="tool-actions">
                <label class="row-center" style="gap:6px;"><input type="checkbox" id="pg-up" checked> Büyük (A-Z)</label>
                <label class="row-center" style="gap:6px;"><input type="checkbox" id="pg-lo" checked> Küçük (a-z)</label>
                <label class="row-center" style="gap:6px;"><input type="checkbox" id="pg-num" checked> Rakam (0-9)</label>
                <label class="row-center" style="gap:6px;"><input type="checkbox" id="pg-sym" checked> Sembol (!@#$...)</label>
                <label class="row-center" style="gap:6px;"><input type="checkbox" id="pg-noamb"> Benzerleri hariç tut (0O1lI)</label>
            </div>
            <div class="tool-actions">
                <button type="button" class="metro-btn-primary" id="pg-gen">🔑 Yeni Şifre Üret</button>
                <button type="button" class="metro-flat-btn" id="pg-copy-all">📋 Tümünü Kopyala</button>
            </div>
            <div class="tool-box">
                <div class="row-between">
                    <span class="tool-label">Entropi &amp; Dayanıklılık</span>
                    <span id="pg-strength-lbl" class="mono-sm"></span>
                </div>
                <div class="pass-meter"><div id="pg-meter" class="pass-meter-fill"></div></div>
            </div>
            <div id="pg-list" class="tool-file-list"></div>`;

        const secureRandInt = max => {
            const limit = Math.floor(0x100000000 / max) * max;
            const buf = new Uint32Array(1);
            let r;
            do {
                crypto.getRandomValues(buf);
                r = buf[0];
            } while (r >= limit);
            return r % max;
        };

        let lastList = [];

        const generate = () => {
            const len = Number($("pg-len").value);
            $("pg-len-val").textContent = String(len);
            const noAmb = $("pg-noamb").checked;
            const clean = s => noAmb ? s.replace(/[0O1lI]/g, "") : s;
            const sets = [];
            if ($("pg-up").checked) sets.push(clean("ABCDEFGHIJKLMNOPQRSTUVWXYZ"));
            if ($("pg-lo").checked) sets.push(clean("abcdefghijklmnopqrstuvwxyz"));
            if ($("pg-num").checked) sets.push(clean("0123456789"));
            if ($("pg-sym").checked) sets.push("!@#$%^&*()-_=+[]{}|;:,.<>?");

            if (!sets.length) {
                setStatus("En az bir karakter kümesi seçmelisiniz.", "error");
                return;
            }
            const pool = sets.join("");
            const count = Number($("pg-cnt").value);
            lastList = [];

            for (let c = 0; c < count; c++) {
                const chars = [];
                for (const s of sets) chars.push(s[secureRandInt(s.length)]);
                while (chars.length < len) chars.push(pool[secureRandInt(pool.length)]);
                for (let i = chars.length - 1; i > 0; i--) {
                    const j = secureRandInt(i + 1);
                    [chars[i], chars[j]] = [chars[j], chars[i]];
                }
                lastList.push(chars.join(""));
            }

            const entropy = Math.round(len * Math.log2(pool.length));
            const pct = Math.min(100, Math.round((entropy / 128) * 100));
            const [lbl, col] = entropy < 50 ? ["Zayıf", "#ef4444"]
                : entropy < 75 ? ["Orta", "#f59e0b"]
                : entropy < 100 ? ["Güçlü", "#10b981"]
                : ["Çok Güçlü", "#38bdf8"];

            $("pg-strength-lbl").textContent = `${entropy} bit · ${lbl}`;
            $("pg-meter").style.width = `${pct}%`;
            $("pg-meter").style.backgroundColor = col;

            $("pg-list").innerHTML = lastList.map((pw, idx) => `
                <div class="pass-row">
                    <span>${escapeHtml(pw)}</span>
                    <button type="button" class="metro-flat-btn xs" data-pg-copy="${idx}">Kopyala</button>
                </div>`).join("");

            $("pg-list").querySelectorAll("[data-pg-copy]").forEach(btn => {
                btn.addEventListener("click", () => {
                    copyText(lastList[Number(btn.dataset.pgCopy)], "Şifre kopyalandı.");
                });
            });
            setStatus(`crypto.getRandomValues() ile ${count} şifre üretildi (${entropy} bit entropi).`, "ok");
        };

        ["pg-len", "pg-cnt", "pg-up", "pg-lo", "pg-num", "pg-sym", "pg-noamb"].forEach(id => {
            $(id).addEventListener(id === "pg-len" ? "input" : "change", generate);
        });
        $("pg-gen").addEventListener("click", generate);
        $("pg-copy-all").addEventListener("click", () => copyText(lastList.join("\n"), "Tüm şifreler kopyalandı."));
        generate();
    }

    /* =================================================================
       6.7 ŞİFRELİ NOT / DOSYA KASASI (Web Crypto AES-GCM + PBKDF2 .enc)
       ================================================================= */
    function renderAesVaultTool(root) {
        const MAGIC = [0x53, 0x45, 0x42, 0x31]; // "SEB1"
        const ITERATIONS = 250000;

        root.innerHTML = `
            <div class="tool-notice is-ok">
                <strong>🔐 AES-256-GCM + PBKDF2-SHA256 (250.000 yineleme):</strong> Şifreleme ve çözme tamamen tarayıcı içinde Web Crypto API ile yapılır. Parola hiçbir yere kaydedilmez.
            </div>
            <div class="tool-grid-2">
                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">1) Şifrele &amp; .enc İndir</div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-label" for="av-enc-pass">Parola</label>
                        <input type="password" id="av-enc-pass" class="metro-input" placeholder="Güçlü bir parola girin..." autocomplete="new-password">
                    </div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-label" for="av-note">Gizli Not Metni</label>
                        <textarea id="av-note" class="metro-textarea tool-textarea" style="min-height:110px;" placeholder="Şifrelenecek gizli notunuzu yazın..."></textarea>
                    </div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-dropzone" style="padding:12px;">
                            <span>📎 Veya Şifrelenecek Dosya Seçin</span>
                            <span class="mono-sm" id="av-enc-file-info" style="opacity:0.75;">Dosya seçilirse dosya şifrelenir</span>
                            <input type="file" id="av-enc-file">
                        </label>
                    </div>
                    <div class="tool-actions" style="margin-bottom:0;">
                        <button type="button" class="metro-btn-primary" id="av-btn-enc-note">🔒 Notu Şifrele (.enc)</button>
                        <button type="button" class="metro-flat-btn" id="av-btn-enc-file">🔒 Dosyayı Şifrele (.enc)</button>
                    </div>
                </div>

                <div class="tool-box">
                    <div class="metro-micro" style="color:var(--accent-light);margin-bottom:8px;">2) .enc Kasasını Çöz</div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-label" for="av-dec-pass">Çözme Parolası</label>
                        <input type="password" id="av-dec-pass" class="metro-input" placeholder="Şifrelerken kullandığınız parola..." autocomplete="current-password">
                    </div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-dropzone" style="padding:12px;">
                            <span>📂 .enc Dosyası Yükle</span>
                            <span class="mono-sm" id="av-dec-file-info" style="opacity:0.75;">Henüz .enc dosyası seçilmedi</span>
                            <input type="file" id="av-dec-file" accept=".enc,application/octet-stream">
                        </label>
                    </div>
                    <div class="tool-actions">
                        <button type="button" class="metro-btn-primary" id="av-btn-dec">🔓 Kasayı Çöz</button>
                    </div>
                    <div id="av-dec-result" class="hidden">
                        <label class="tool-label" for="av-dec-text">Çözülen İçerik</label>
                        <textarea id="av-dec-text" class="metro-textarea tool-textarea" style="min-height:110px;" readonly></textarea>
                        <div class="tool-actions" style="margin-bottom:0;">
                            <button type="button" class="metro-flat-btn xs" id="av-copy-dec">📋 Kopyala</button>
                        </div>
                    </div>
                </div>
            </div>`;

        let encFile = null;
        let decFile = null;

        const deriveKey = async (password, salt, usage) => {
            const baseKey = await crypto.subtle.importKey(
                "raw",
                new TextEncoder().encode(password),
                "PBKDF2",
                false,
                ["deriveKey"]
            );
            return crypto.subtle.deriveKey(
                { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
                baseKey,
                { name: "AES-GCM", length: 256 },
                false,
                [usage]
            );
        };

        const packAndEncrypt = async (plainBytes, isFile, password, outFilename) => {
            if (!window.crypto?.subtle) {
                setStatus("Web Crypto API yalnızca HTTPS veya localhost ortamında çalışır.", "error");
                return;
            }
            if (!password) {
                setStatus("Lütfen şifreleme için bir parola girin.", "error");
                return;
            }
            setStatus("PBKDF2 anahtar türetiliyor ve AES-256-GCM ile şifreleniyor...");
            const salt = crypto.getRandomValues(new Uint8Array(16));
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const key = await deriveKey(password, salt, "encrypt");
            const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plainBytes);
            const cipherBytes = new Uint8Array(cipherBuf);

            // Format: MAGIC(4) + VER(1) + FLAGS(1) + SALT(16) + IV(12) + CIPHER
            const out = new Uint8Array(4 + 1 + 1 + 16 + 12 + cipherBytes.length);
            out.set(MAGIC, 0);
            out[4] = 1;
            out[5] = isFile ? 1 : 0;
            out.set(salt, 6);
            out.set(iv, 22);
            out.set(cipherBytes, 34);

            downloadBlob(new Blob([out], { type: "application/octet-stream" }), outFilename);
            setStatus(`Şifrelendi ve indirildi: ${outFilename} (${formatBytes(out.length)})`, "ok");
        };

        $("av-enc-file").addEventListener("change", e => {
            encFile = e.target.files?.[0] || null;
            $("av-enc-file-info").textContent = encFile ? `${encFile.name} (${formatBytes(encFile.size)})` : "Dosya seçilirse dosya şifrelenir";
        });

        $("av-dec-file").addEventListener("change", e => {
            decFile = e.target.files?.[0] || null;
            $("av-dec-file-info").textContent = decFile ? `${decFile.name} (${formatBytes(decFile.size)})` : "Henüz .enc dosyası seçilmedi";
        });

        $("av-btn-enc-note").addEventListener("click", async () => {
            try {
                const text = $("av-note").value;
                if (!text) { setStatus("Şifrelenecek not metni boş.", "error"); return; }
                await packAndEncrypt(new TextEncoder().encode(text), false, $("av-enc-pass").value, "gizli-not.enc");
            } catch (err) {
                setStatus(err.message || "Şifreleme hatası.", "error");
            }
        });

        $("av-btn-enc-file").addEventListener("click", async () => {
            try {
                if (!encFile) { setStatus("Önce şifrelenecek bir dosya seçin.", "error"); return; }
                const fileBytes = new Uint8Array(await readFileAsArrayBuffer(encFile));
                const metaBytes = new TextEncoder().encode(JSON.stringify({
                    name: encFile.name,
                    mime: encFile.type || "application/octet-stream"
                }));
                const payload = new Uint8Array(4 + metaBytes.length + fileBytes.length);
                new DataView(payload.buffer).setUint32(0, metaBytes.length, false);
                payload.set(metaBytes, 4);
                payload.set(fileBytes, 4 + metaBytes.length);
                await packAndEncrypt(payload, true, $("av-enc-pass").value, `${encFile.name}.enc`);
            } catch (err) {
                setStatus(err.message || "Dosya şifreleme hatası.", "error");
            }
        });

        $("av-btn-dec").addEventListener("click", async () => {
            $("av-dec-result").classList.add("hidden");
            if (!window.crypto?.subtle) {
                setStatus("Web Crypto API yalnızca HTTPS veya localhost ortamında çalışır.", "error");
                return;
            }
            if (!decFile) { setStatus("Önce çözülecek .enc dosyasını seçin.", "error"); return; }
            const pass = $("av-dec-pass").value;
            if (!pass) { setStatus("Lütfen çözme parolasını girin.", "error"); return; }

            try {
                setStatus("Anahtar türetiliyor ve kasa çözülüyor...");
                const bytes = new Uint8Array(await readFileAsArrayBuffer(decFile));
                if (bytes.length < 50 || MAGIC.some((b, i) => bytes[i] !== b) || bytes[4] !== 1) {
                    setStatus("Geçersiz .enc dosya biçimi (SEB1 başlığı bulunamadı).", "error");
                    return;
                }
                const isFile = (bytes[5] & 1) === 1;
                const salt = bytes.slice(6, 22);
                const iv = bytes.slice(22, 34);
                const cipher = bytes.slice(34);

                const key = await deriveKey(pass, salt, "decrypt");
                const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
                const plainBytes = new Uint8Array(plainBuf);

                if (isFile) {
                    const metaLen = new DataView(plainBytes.buffer).getUint32(0, false);
                    const meta = JSON.parse(new TextDecoder().decode(plainBytes.slice(4, 4 + metaLen)));
                    const rawFile = plainBytes.slice(4 + metaLen);
                    downloadBlob(new Blob([rawFile], { type: meta.mime || "application/octet-stream" }), meta.name || "cozulen-dosya");
                    setStatus(`Dosya başarıyla çözüldü ve indirildi: ${meta.name} (${formatBytes(rawFile.length)})`, "ok");
                } else {
                    const text = new TextDecoder("utf-8").decode(plainBytes);
                    $("av-dec-text").value = text;
                    $("av-dec-result").classList.remove("hidden");
                    setStatus("Gizli not başarıyla çözüldü.", "ok");
                }
            } catch {
                setStatus("Çözme başarısız: Parola yanlış veya .enc dosyası bozulmuş/değiştirilmiş.", "error");
            }
        });

        $("av-copy-dec").addEventListener("click", () => copyText($("av-dec-text").value, "Çözülen not kopyalandı."));
    }

    /* =================================================================
       7.1 CSS CAM / GRADYAN (FRUTIGER AERO) ÜRETİCİSİ
       ================================================================= */
    function renderAeroGlassTool(root) {
        root.innerHTML = `
            <div class="tool-actions" style="margin-top:0;">
                <button type="button" class="metro-flat-btn xs" data-aero-pre="vista">💧 Vista Aero Mavi</button>
                <button type="button" class="metro-flat-btn xs" data-aero-pre="aurora">🌿 Aurora Yeşil</button>
                <button type="button" class="metro-flat-btn xs" data-aero-pre="sunset">🌅 Gün Batımı Cam</button>
                <button type="button" class="metro-flat-btn xs" data-aero-pre="acrylic">🌑 Koyu Akrilik</button>
            </div>
            <div class="tool-grid-2">
                <div class="tool-box">
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-label" for="ag-blur">Bulanıklık (backdrop-filter blur): <span id="ag-blur-v">14</span>px</label>
                        <div class="aero-slider-row"><input type="range" id="ag-blur" min="0" max="40" value="14"></div>
                    </div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-label" for="ag-sat">Doygunluk (saturate): <span id="ag-sat-v">160</span>%</label>
                        <div class="aero-slider-row"><input type="range" id="ag-sat" min="80" max="240" value="160"></div>
                    </div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-label" for="ag-alpha">Cam Saydamlığı: <span id="ag-alpha-v">0.26</span></label>
                        <div class="aero-slider-row"><input type="range" id="ag-alpha" min="0.04" max="0.85" step="0.02" value="0.26"></div>
                    </div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-label" for="ag-balpha">Kenarlık Saydamlığı: <span id="ag-balpha-v">0.55</span></label>
                        <div class="aero-slider-row"><input type="range" id="ag-balpha" min="0" max="1" step="0.05" value="0.55"></div>
                    </div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-label" for="ag-rad">Köşe Yuvarlaklığı: <span id="ag-rad-v">16</span>px</label>
                        <div class="aero-slider-row"><input type="range" id="ag-rad" min="0" max="36" value="16"></div>
                    </div>
                    <div class="tool-field" style="margin-bottom:8px;">
                        <label class="tool-label" for="ag-ang">Gradyan Açısı: <span id="ag-ang-v">135</span>°</label>
                        <div class="aero-slider-row"><input type="range" id="ag-ang" min="0" max="360" value="135"></div>
                    </div>
                    <div class="row-between flex-wrap" style="gap:10px;margin-top:8px;">
                        <label class="row-center" style="gap:6px;font-size:0.8rem;">Renk 1 <input type="color" id="ag-c1" value="#bfe9ff"></label>
                        <label class="row-center" style="gap:6px;font-size:0.8rem;">Renk 2 <input type="color" id="ag-c2" value="#0284c7"></label>
                        <label class="row-center" style="gap:6px;font-size:0.8rem;"><input type="checkbox" id="ag-gloss" checked> Aero Üst Parlaklık</label>
                    </div>
                </div>

                <div class="tool-field">
                    <span class="tool-label">Canlı Frutiger Aero Önizleme</span>
                    <div class="aero-preview-stage">
                        <div class="aero-orb aero-orb-1"></div>
                        <div class="aero-orb aero-orb-2"></div>
                        <div class="aero-orb aero-orb-3"></div>
                        <div id="ag-card" class="aero-card-preview aero-card-gloss">
                            <div class="metro-micro" style="opacity:0.85;">FRUTIGER AERO · GLASS</div>
                            <h3 style="margin:6px 0 6px;font-size:1.25rem;">Cam Yüzey Önizleme</h3>
                            <p style="font-size:0.84rem;opacity:0.92;margin:0;">backdrop-filter, yumuşak gradyan ve parlak kenarlık ile 2000'ler sonu Aero estetiği.</p>
                        </div>
                    </div>
                </div>
            </div>
            <div class="tool-field" style="margin-top:12px;">
                <div class="row-between">
                    <label class="tool-label" for="ag-css">Üretilen CSS Kodu</label>
                    <button type="button" class="metro-btn-primary xs" id="ag-copy">📋 CSS Kopyala</button>
                </div>
                <textarea id="ag-css" class="metro-textarea tool-textarea" style="min-height:175px;" readonly></textarea>
            </div>`;

        const hexToRgb = hex => {
            const h = hex.replace("#", "");
            return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
        };

        const PRESETS = {
            vista:   { blur: 14, sat: 160, alpha: 0.26, balpha: 0.55, rad: 16, ang: 135, c1: "#bfe9ff", c2: "#0284c7", gloss: true },
            aurora:  { blur: 18, sat: 180, alpha: 0.24, balpha: 0.50, rad: 18, ang: 145, c1: "#a7f3d0", c2: "#059669", gloss: true },
            sunset:  { blur: 12, sat: 150, alpha: 0.28, balpha: 0.55, rad: 14, ang: 120, c1: "#fde68a", c2: "#f43f5e", gloss: true },
            acrylic: { blur: 22, sat: 130, alpha: 0.52, balpha: 0.25, rad: 8,  ang: 160, c1: "#1e293b", c2: "#0f172a", gloss: false }
        };

        const update = () => {
            const blur = Number($("ag-blur").value);
            const sat = Number($("ag-sat").value);
            const alpha = Number($("ag-alpha").value);
            const balpha = Number($("ag-balpha").value);
            const rad = Number($("ag-rad").value);
            const ang = Number($("ag-ang").value);
            const [r1, g1, b1] = hexToRgb($("ag-c1").value);
            const [r2, g2, b2] = hexToRgb($("ag-c2").value);
            const gloss = $("ag-gloss").checked;

            $("ag-blur-v").textContent = String(blur);
            $("ag-sat-v").textContent = String(sat);
            $("ag-alpha-v").textContent = alpha.toFixed(2);
            $("ag-balpha-v").textContent = balpha.toFixed(2);
            $("ag-rad-v").textContent = String(rad);
            $("ag-ang-v").textContent = String(ang);

            const bg = `linear-gradient(${ang}deg, rgba(${r1}, ${g1}, ${b1}, ${(alpha + 0.14).toFixed(2)}), rgba(${r2}, ${g2}, ${b2}, ${alpha.toFixed(2)}))`;
            const bd = `1px solid rgba(255, 255, 255, ${balpha.toFixed(2)})`;
            const bf = `blur(${blur}px) saturate(${sat}%)`;
            const sh = `0 12px 32px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, ${Math.min(0.85, balpha + 0.2).toFixed(2)})`;

            const card = $("ag-card");
            card.style.background = bg;
            card.style.border = bd;
            card.style.borderRadius = `${rad}px`;
            card.style.backdropFilter = bf;
            card.style.webkitBackdropFilter = bf;
            card.style.boxShadow = sh;
            card.classList.toggle("aero-card-gloss", gloss);

            let css = `.aero-glass {\n` +
                `  position: relative;\n` +
                `  background: ${bg};\n` +
                `  backdrop-filter: ${bf};\n` +
                `  -webkit-backdrop-filter: ${bf};\n` +
                `  border: ${bd};\n` +
                `  border-radius: ${rad}px;\n` +
                `  box-shadow: ${sh};\n` +
                `}`;
            if (gloss) {
                css += `\n\n.aero-glass::before {\n` +
                    `  content: "";\n` +
                    `  position: absolute;\n` +
                    `  inset: 0 0 50% 0;\n` +
                    `  border-radius: ${rad}px ${rad}px 0 0;\n` +
                    `  background: linear-gradient(180deg, rgba(255, 255, 255, 0.42), rgba(255, 255, 255, 0.06));\n` +
                    `  pointer-events: none;\n` +
                    `}`;
            }
            $("ag-css").value = css;
        };

        ["ag-blur", "ag-sat", "ag-alpha", "ag-balpha", "ag-rad", "ag-ang", "ag-c1", "ag-c2", "ag-gloss"].forEach(id => {
            $(id).addEventListener("input", update);
            $(id).addEventListener("change", update);
        });
        root.querySelectorAll("[data-aero-pre]").forEach(btn => {
            btn.addEventListener("click", () => {
                const p = PRESETS[btn.dataset.aeroPre];
                if (!p) return;
                $("ag-blur").value = p.blur;
                $("ag-sat").value = p.sat;
                $("ag-alpha").value = p.alpha;
                $("ag-balpha").value = p.balpha;
                $("ag-rad").value = p.rad;
                $("ag-ang").value = p.ang;
                $("ag-c1").value = p.c1;
                $("ag-c2").value = p.c2;
                $("ag-gloss").checked = p.gloss;
                update();
            });
        });
        $("ag-copy").addEventListener("click", () => copyText($("ag-css").value, "Frutiger Aero CSS kopyalandı."));
        update();
    }

    /* =================================================================
       7.2 POMODORO ÇALIŞMA SAYACI (Sekme Başlığı, Web Audio, Low-End)
       ================================================================= */
    function renderPomodoroTool(root) {
        const isLowEnd = () => document.body.classList.contains("low-end");

        root.innerHTML = `
            <div class="tool-actions" style="margin-top:0;">
                <button type="button" class="filter-pill active" data-pm-mode="focus">🍅 Odak</button>
                <button type="button" class="filter-pill" data-pm-mode="short">☕ Kısa Mola</button>
                <button type="button" class="filter-pill" data-pm-mode="long">🌿 Uzun Mola</button>
            </div>
            <div class="pomo-stage">
                <div class="metro-micro" id="pm-mode-lbl" style="color:var(--accent-light);">ODAK OTURUMU</div>
                <div class="pomo-time" id="pm-clock">25:00</div>
                <div class="pomo-progress"><div class="pomo-progress-fill" id="pm-bar" style="width:100%;"></div></div>
                <div class="tool-actions" style="justify-content:center;margin-top:14px;margin-bottom:4px;">
                    <button type="button" class="metro-btn-primary" id="pm-toggle">▶ Başlat</button>
                    <button type="button" class="metro-flat-btn" id="pm-reset">↺ Sıfırla</button>
                    <button type="button" class="metro-flat-btn" id="pm-skip">⏭ Sonraki</button>
                </div>
                <div id="pm-visual-alert" class="pomo-lowend-alert hidden"></div>
            </div>
            <div class="tool-grid-3">
                <div class="tool-field">
                    <label class="tool-label" for="pm-d-focus">Odak (dk)</label>
                    <input type="number" id="pm-d-focus" class="metro-input" min="1" max="120" value="25">
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="pm-d-short">Kısa Mola (dk)</label>
                    <input type="number" id="pm-d-short" class="metro-input" min="1" max="60" value="5">
                </div>
                <div class="tool-field">
                    <label class="tool-label" for="pm-d-long">Uzun Mola (dk)</label>
                    <input type="number" id="pm-d-long" class="metro-input" min="1" max="60" value="15">
                </div>
            </div>
            <div class="tool-actions">
                <label class="row-center" style="gap:6px;font-size:0.84rem;"><input type="checkbox" id="pm-sound" checked> Web Audio Zil Sesi</label>
                <button type="button" class="metro-flat-btn xs" id="pm-test-sound">🔔 Sesi Test Et</button>
                <span class="mono-sm" id="pm-done-count" style="margin-left:auto;">Tamamlanan Pomodoro: 0</span>
            </div>`;

        const MODE_META = {
            focus: { lbl: "ODAK OTURUMU", short: "Odak", input: "pm-d-focus" },
            short: { lbl: "KISA MOLA", short: "Kısa Mola", input: "pm-d-short" },
            long:  { lbl: "UZUN MOLA", short: "Uzun Mola", input: "pm-d-long" }
        };

        let curMode = "focus";
        let totalSec = 25 * 60;
        let remSec = totalSec;
        let running = false;
        let tickId = null;
        let completed = 0;

        const playChime = () => {
            if (!$("pm-sound").checked) return;
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                const ctx = new AC();
                const now = ctx.currentTime;
                [523.25, 659.25, 783.99].forEach((freq, i) => {
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = "sine";
                    osc.frequency.setValueAtTime(freq, now + i * 0.14);
                    gain.gain.setValueAtTime(0.001, now + i * 0.14);
                    gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.14 + 0.03);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.42);
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(now + i * 0.14);
                    osc.stop(now + i * 0.14 + 0.45);
                });
                setTimeout(() => ctx.close().catch(() => {}), 1200);
            } catch {}
        };

        const fmtClock = sec => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

        const renderClock = () => {
            const txt = fmtClock(remSec);
            if ($("pm-clock")) $("pm-clock").textContent = txt;
            if ($("pm-bar")) $("pm-bar").style.width = `${totalSec > 0 ? Math.max(0, (remSec / totalSec) * 100) : 0}%`;
            document.title = running ? `${txt} · ${MODE_META[curMode].short} — Araçlar` : state.defaultTitle;
        };

        const stopTimer = () => {
            running = false;
            if (tickId) { clearInterval(tickId); tickId = null; }
            if ($("pm-toggle")) $("pm-toggle").textContent = "▶ Başlat";
            renderClock();
        };

        const switchMode = (m, hideAlert = true) => {
            stopTimer();
            curMode = m;
            const mins = Math.max(1, Math.min(120, Number($(MODE_META[m].input).value) || 25));
            totalSec = mins * 60;
            remSec = totalSec;
            $("pm-mode-lbl").textContent = MODE_META[m].lbl;
            root.querySelectorAll("[data-pm-mode]").forEach(b => b.classList.toggle("active", b.dataset.pmMode === m));
            if (hideAlert) $("pm-visual-alert").classList.add("hidden");
            renderClock();
        };

        const onComplete = () => {
            stopTimer();
            if (curMode === "focus") {
                completed++;
                $("pm-done-count").textContent = `Tamamlanan Pomodoro: ${completed}`;
            }
            const msg = curMode === "focus"
                ? "Odak süresi tamamlandı! Kısa bir mola zamanı."
                : "Mola bitti! Yeni odak oturumuna hazırsınız.";
            playChime();
            toast(msg);
            if (isLowEnd()) {
                $("pm-visual-alert").textContent = `⚡ LOW-END GÖRSEL BİLDİRİM: ${msg}`;
                $("pm-visual-alert").classList.remove("hidden");
            } else {
                setStatus(msg, "ok");
            }
        };

        $("pm-toggle").addEventListener("click", () => {
            $("pm-visual-alert").classList.add("hidden");
            if (running) {
                stopTimer();
                return;
            }
            if (remSec <= 0) remSec = totalSec;
            running = true;
            $("pm-toggle").textContent = "⏸ Duraklat";
            renderClock();
            tickId = setInterval(() => {
                remSec--;
                if (remSec <= 0) {
                    remSec = 0;
                    renderClock();
                    onComplete();
                } else {
                    renderClock();
                }
            }, 1000);
        });

        $("pm-reset").addEventListener("click", () => switchMode(curMode, true));
        $("pm-skip").addEventListener("click", () => {
            const next = curMode === "focus" ? (completed > 0 && completed % 4 === 3 ? "long" : "short") : "focus";
            switchMode(next, true);
        });
        $("pm-test-sound").addEventListener("click", playChime);
        root.querySelectorAll("[data-pm-mode]").forEach(b => b.addEventListener("click", () => switchMode(b.dataset.pmMode, true)));
        ["pm-d-focus", "pm-d-short", "pm-d-long"].forEach(id => {
            $(id).addEventListener("change", () => {
                if (!running) switchMode(curMode, true);
            });
        });

        state.cleanup = () => {
            if (tickId) clearInterval(tickId);
            document.title = state.defaultTitle;
        };

        if (isLowEnd()) {
            setStatus("Low-End modu etkin: Oturum bittiğinde yüksek kontrastlı görsel bildirim gösterilir.");
        }
        renderClock();
    }

    /* =================================================================
       8–12. FAZ 7B + 11: MÜHENDİSLİK, İMALAT, AI, ATÖLYE & SOLAR/EV
       ================================================================= */
    function assumptionNote(text) {
        return `<div class="tool-box mono-sm" style="border-left:3px solid #f59e0b;margin-bottom:12px;opacity:0.92;"><strong>⚠ Varsayım / Yaklaşım:</strong> ${escapeHtml(text)}</div>`;
    }

    function fmtNum(v, d = 2) {
        return Number.isFinite(v) ? v.toLocaleString("tr-TR", { maximumFractionDigits: d, minimumFractionDigits: 0 }) : "—";
    }

    /* 8.1 Freze/Torna Devir-İlerleme & ISO Geçme Tablosu */
    function renderMfgSpeedFeedIsoTool(root) {
        const ISO_FITS = [
            { fit: "H7/g6", type: "Boşluklu (Kayma)", hole: "0 / +25", shaft: "-7 / -20", note: "Hassas kayma ve merkezleme geçmesi (18–30 mm)" },
            { fit: "H7/h6", type: "Boşluklu (Sıfır)", hole: "0 / +25", shaft: "0 / -13", note: "Kolay sökülüp takılan, boşluksuz kılavuz geçme" },
            { fit: "H7/k6", type: "Geçiş (Ara)", hole: "0 / +25", shaft: "+2 / +15", note: "Rulman iç/dış bilezik ve dişli göbekleri" },
            { fit: "H7/p6", type: "Sıkı (Pres)", hole: "0 / +25", shaft: "+22 / +35", note: "Kalıcı sıkı geçme, burç ve pim montajı" }
        ];
        root.innerHTML = `
            ${assumptionNote("ISO 286 tolerans değerleri 18–30 mm anma çapı için μm cinsinden örnek gösterimdir; kesin imalat için çap aralığına özel ISO tablosu kullanın. Devir n = (1000·Vc)/(π·D), ilerleme Vf = n·z·fz.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="mfg-vc">Kesme Hızı Vc (m/dk)</label><input id="mfg-vc" type="number" class="metro-input" value="180" step="1"></div>
                <div class="tool-field"><label class="tool-label" for="mfg-d">Takım / Parça Çapı D (mm)</label><input id="mfg-d" type="number" class="metro-input" value="12" step="0.1"></div>
                <div class="tool-field"><label class="tool-label" for="mfg-z">Ağız Sayısı z (Torna için 1)</label><input id="mfg-z" type="number" class="metro-input" value="4" step="1"></div>
                <div class="tool-field"><label class="tool-label" for="mfg-fz">Ağız Başı İlerleme fz (mm/diş)</label><input id="mfg-fz" type="number" class="metro-input" value="0.06" step="0.01"></div>
            </div>
            <div class="tool-stats-bar" id="mfg-out" style="margin-top:12px;"></div>
            <div class="tool-box" style="margin-top:14px;overflow-x:auto;">
                <div class="tool-label" style="margin-bottom:8px;">Temel ISO Geçme / Tolerans Referansı (Örnek: Ø18–30 mm, μm)</div>
                <table style="width:100%;border-collapse:collapse;font-size:0.84rem;">
                    <thead><tr style="text-align:left;border-bottom:1px solid rgba(255,255,255,0.18);">
                        <th style="padding:6px;">Geçme</th><th style="padding:6px;">Tip</th><th style="padding:6px;">Delik (μm)</th><th style="padding:6px;">Mil (μm)</th><th style="padding:6px;">Tipik Kullanım</th>
                    </tr></thead>
                    <tbody>${ISO_FITS.map(r => `<tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
                        <td style="padding:6px;"><strong>${escapeHtml(r.fit)}</strong></td>
                        <td style="padding:6px;">${escapeHtml(r.type)}</td>
                        <td style="padding:6px;">${escapeHtml(r.hole)}</td>
                        <td style="padding:6px;">${escapeHtml(r.shaft)}</td>
                        <td style="padding:6px;opacity:0.85;">${escapeHtml(r.note)}</td>
                    </tr>`).join("")}</tbody>
                </table>
            </div>`;
        const calc = () => {
            const vc = Math.max(0, Number($("mfg-vc").value) || 0);
            const d = Math.max(0.01, Number($("mfg-d").value) || 1);
            const z = Math.max(1, Number($("mfg-z").value) || 1);
            const fz = Math.max(0, Number($("mfg-fz").value) || 0);
            const n = (1000 * vc) / (Math.PI * d);
            const vf = n * z * fz;
            $("mfg-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${fmtNum(n, 0)} dev/dk</strong><span>Devir (n)</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(vf, 0)} mm/dk</strong><span>İlerleme (Vf)</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(z * fz, 3)} mm/dev</strong><span>Devir İlerlemesi (f)</span></div>`;
        };
        ["mfg-vc", "mfg-d", "mfg-z", "mfg-fz"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 8.2 Basit Kiriş Noktasal Yük Sehim & Emniyet Katsayısı */
    function renderBeamDeflectionTool(root) {
        root.innerHTML = `
            ${assumptionNote("İki ucundan basit mesnetli, prizmatik, dikdörtgen kesitli kiriş ve açıklık ortasında tekil noktasal yük (P) varsayılır: δ = P·L³/(48·E·I), Mmax = P·L/4, σ = M·(h/2)/I, SF = σy/σ.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="bm-p">Noktasal Yük P (N)</label><input id="bm-p" type="number" class="metro-input" value="2000"></div>
                <div class="tool-field"><label class="tool-label" for="bm-l">Açıklık L (mm)</label><input id="bm-l" type="number" class="metro-input" value="1000"></div>
                <div class="tool-field"><label class="tool-label" for="bm-b">Kesit Genişliği b (mm)</label><input id="bm-b" type="number" class="metro-input" value="40"></div>
                <div class="tool-field"><label class="tool-label" for="bm-h">Kesit Yüksekliği h (mm)</label><input id="bm-h" type="number" class="metro-input" value="60"></div>
                <div class="tool-field"><label class="tool-label" for="bm-e">Elastisite Modülü E (GPa)</label><input id="bm-e" type="number" class="metro-input" value="210" step="1"></div>
                <div class="tool-field"><label class="tool-label" for="bm-sy">Akma Dayanımı σy (MPa)</label><input id="bm-sy" type="number" class="metro-input" value="235" step="1"></div>
            </div>
            <div class="tool-stats-bar" id="bm-out" style="margin-top:12px;"></div>`;
        const calc = () => {
            const P = Math.max(0, Number($("bm-p").value) || 0);
            const L = Math.max(1, Number($("bm-l").value) || 1);
            const b = Math.max(0.1, Number($("bm-b").value) || 1);
            const h = Math.max(0.1, Number($("bm-h").value) || 1);
            const E = Math.max(1, Number($("bm-e").value) || 210) * 1000; // MPa
            const sy = Math.max(1, Number($("bm-sy").value) || 235);
            const I = (b * Math.pow(h, 3)) / 12;
            const dMax = (P * Math.pow(L, 3)) / (48 * E * I);
            const M = (P * L) / 4;
            const sigma = (M * (h / 2)) / I;
            const sf = sigma > 0 ? sy / sigma : Infinity;
            $("bm-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${fmtNum(dMax, 3)} mm</strong><span>Maks. Sehim (δ)</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(sigma, 2)} MPa</strong><span>Eğilme Gerilmesi (σ)</span></div>
                <div class="tool-stat-chip"><strong>${Number.isFinite(sf) ? fmtNum(sf, 2) : "∞"}</strong><span>Emniyet Katsayısı (SF)</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(I / 1e4, 2)} cm⁴</strong><span>Atalet Momenti (I)</span></div>`;
        };
        ["bm-p", "bm-l", "bm-b", "bm-h", "bm-e", "bm-sy"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 8.3 Plastik Enjeksiyon Gramaj & Kapama Kuvveti Tahmini */
    function renderInjectionMoldingTool(root) {
        const MATS = [
            { id: "pp", name: "PP (Polipropilen)", rho: 0.905, pBar: 300 },
            { id: "abs", name: "ABS", rho: 1.05, pBar: 450 },
            { id: "pa6", name: "PA6 (Poliamid)", rho: 1.14, pBar: 550 },
            { id: "pc", name: "PC (Polikarbonat)", rho: 1.20, pBar: 600 },
            { id: "pom", name: "POM", rho: 1.41, pBar: 500 }
        ];
        root.innerHTML = `
            ${assumptionNote("Kapama kuvveti F = Aproj(cm²) × P_kalıp(bar) / 1000 × emniyet katsayısı (1.15) ile yaklaşık tonaj verir. Yolluk/runner payı %10–25 arası seçilmelidir.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="inj-mat">Malzeme</label>
                    <select id="inj-mat" class="metro-select">${MATS.map(m => `<option value="${m.id}">${escapeHtml(m.name)} (ρ=${m.rho})</option>`).join("")}</select>
                </div>
                <div class="tool-field"><label class="tool-label" for="inj-cav">Göz Sayısı (Cavity)</label><input id="inj-cav" type="number" class="metro-input" value="4" min="1"></div>
                <div class="tool-field"><label class="tool-label" for="inj-vol">Tek Parça Hacmi (cm³)</label><input id="inj-vol" type="number" class="metro-input" value="18.5" step="0.5"></div>
                <div class="tool-field"><label class="tool-label" for="inj-area">Tek Parça İzdüşüm Alanı (cm²)</label><input id="inj-area" type="number" class="metro-input" value="42" step="1"></div>
                <div class="tool-field"><label class="tool-label" for="inj-run">Yolluk Payı (%)</label><input id="inj-run" type="number" class="metro-input" value="15" step="1"></div>
                <div class="tool-field"><label class="tool-label" for="inj-press">Kalıp İçi Basınç (bar, özel)</label><input id="inj-press" type="number" class="metro-input" value="300" step="10"></div>
            </div>
            <div class="tool-stats-bar" id="inj-out" style="margin-top:12px;"></div>`;
        const calc = () => {
            const mat = MATS.find(m => m.id === $("inj-mat").value) || MATS[0];
            const cav = Math.max(1, Number($("inj-cav").value) || 1);
            const vol = Math.max(0, Number($("inj-vol").value) || 0);
            const area = Math.max(0, Number($("inj-area").value) || 0);
            const run = Math.max(0, Number($("inj-run").value) || 0) / 100;
            const pBar = Math.max(50, Number($("inj-press").value) || mat.pBar);
            const partG = vol * mat.rho;
            const shotG = partG * cav * (1 + run);
            const clampTon = (area * cav * pBar * 1.15) / 1000;
            $("inj-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${fmtNum(partG, 1)} g</strong><span>Tek Parça Ağırlığı</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(shotG, 1)} g</strong><span>Toplam Baskı Gramajı</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(clampTon, 1)} ton</strong><span>Yaklaşık Kapama Kuvveti</span></div>`;
        };
        $("inj-mat").addEventListener("change", () => {
            const mat = MATS.find(m => m.id === $("inj-mat").value);
            if (mat) $("inj-press").value = mat.pBar;
            calc();
        });
        ["inj-cav", "inj-vol", "inj-area", "inj-run", "inj-press"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 9.1 2x2 & 3x3 Matris İşlemcisi */
    function renderMatrixTool(root) {
        root.innerHTML = `
            <div class="tool-actions" style="margin-bottom:10px;">
                <select id="mx-size" class="metro-select" style="width:auto;">
                    <option value="2">2×2 Matris (det, ters, transpoz, özdeğer)</option>
                    <option value="3">3×3 Matris (det, ters, transpoz)</option>
                </select>
                <button type="button" class="metro-btn-primary" id="mx-calc">Hesapla</button>
            </div>
            <div id="mx-grid" style="display:grid;gap:8px;max-width:340px;margin-bottom:12px;"></div>
            <div id="mx-out" class="tool-box mono-sm" style="white-space:pre-wrap;"></div>`;
        const buildInputs = () => {
            const n = Number($("mx-size").value);
            const defaults = n === 2 ? [4, 1, 2, 3] : [2, -1, 0, -1, 2, -1, 0, -1, 2];
            $("mx-grid").style.gridTemplateColumns = `repeat(${n}, 1fr)`;
            $("mx-grid").innerHTML = defaults.map((v, i) => `<input type="number" class="metro-input mx-cell" data-idx="${i}" value="${v}" step="any">`).join("");
        };
        const fmtMat = m => m.map(r => "[ " + r.map(x => Number(x.toFixed(4)).toString().padStart(8)).join(" ") + " ]").join("\n");
        const solve = () => {
            const n = Number($("mx-size").value);
            const vals = Array.from(root.querySelectorAll(".mx-cell")).map(el => Number(el.value) || 0);
            const A = [];
            for (let r = 0; r < n; r++) A.push(vals.slice(r * n, r * n + n));
            const T = A[0].map((_, c) => A.map(r => r[c]));
            let lines = [`Transpoz (Aᵀ):\n${fmtMat(T)}`];
            if (n === 2) {
                const [[a, b], [c, d]] = A;
                const det = a * d - b * c;
                lines.unshift(`Determinant (det A) = ${fmtNum(det, 5)}`);
                if (Math.abs(det) > 1e-12) {
                    const inv = [[d / det, -b / det], [-c / det, a / det]];
                    lines.push(`Ters (A⁻¹):\n${fmtMat(inv)}`);
                } else lines.push("Ters (A⁻¹): Tekil matris (det = 0)");
                const tr = a + d, disc = tr * tr - 4 * det;
                if (disc >= 0) {
                    const l1 = (tr + Math.sqrt(disc)) / 2, l2 = (tr - Math.sqrt(disc)) / 2;
                    lines.push(`Özdeğerler: λ₁ = ${fmtNum(l1, 4)}, λ₂ = ${fmtNum(l2, 4)}`);
                } else {
                    const re = tr / 2, im = Math.sqrt(-disc) / 2;
                    lines.push(`Özdeğerler (karmaşık): ${fmtNum(re, 4)} ± ${fmtNum(im, 4)}i`);
                }
            } else {
                const [a, b, c] = A[0], [d, e, f] = A[1], [g, h, i] = A[2];
                const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
                lines.unshift(`Determinant (det A) = ${fmtNum(det, 5)}`);
                if (Math.abs(det) > 1e-12) {
                    const cof = [
                        [(e * i - f * h), -(d * i - f * g), (d * h - e * g)],
                        [-(b * i - c * h), (a * i - c * g), -(a * h - b * g)],
                        [(b * f - c * e), -(a * f - c * d), (a * e - b * d)]
                    ];
                    const inv = cof[0].map((_, col) => cof.map(row => row[col] / det));
                    lines.push(`Ters (A⁻¹):\n${fmtMat(inv)}`);
                } else lines.push("Ters (A⁻¹): Tekil matris (det = 0)");
            }
            $("mx-out").textContent = lines.join("\n\n");
        };
        $("mx-size").addEventListener("change", () => { buildInputs(); solve(); });
        $("mx-calc").addEventListener("click", solve);
        buildInputs();
        solve();
    }

    /* 9.2 Karmaşık Sayı Hesaplayıcı */
    function renderComplexTool(root) {
        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label">z₁ = a + bi</label>
                    <div class="row-center" style="gap:6px;"><input id="cx-a" type="number" class="metro-input" value="3" step="any"><input id="cx-b" type="number" class="metro-input" value="4" step="any"></div>
                </div>
                <div class="tool-field"><label class="tool-label">z₂ = c + di</label>
                    <div class="row-center" style="gap:6px;"><input id="cx-c" type="number" class="metro-input" value="1" step="any"><input id="cx-d" type="number" class="metro-input" value="-2" step="any"></div>
                </div>
            </div>
            <div id="cx-out" class="tool-box mono-sm" style="margin-top:12px;white-space:pre-wrap;"></div>`;
        const fc = (r, im) => `${fmtNum(r, 4)} ${im >= 0 ? "+" : "-"} ${fmtNum(Math.abs(im), 4)}i`;
        const fp = (r, im) => `${fmtNum(Math.hypot(r, im), 4)} ∠ ${fmtNum((Math.atan2(im, r) * 180) / Math.PI, 2)}°`;
        const calc = () => {
            const a = Number($("cx-a").value) || 0, b = Number($("cx-b").value) || 0;
            const c = Number($("cx-c").value) || 0, d = Number($("cx-d").value) || 0;
            const den = c * c + d * d;
            const div = den > 0 ? fc((a * c + b * d) / den, (b * c - a * d) / den) : "Tanımsız (z₂ = 0)";
            $("cx-out").textContent = [
                `z₁ = ${fc(a, b)}   |   Kutupsal: ${fp(a, b)}`,
                `z₂ = ${fc(c, d)}   |   Kutupsal: ${fp(c, d)}`,
                `z₁ + z₂ = ${fc(a + c, b + d)}`,
                `z₁ - z₂ = ${fc(a - c, b - d)}`,
                `z₁ · z₂ = ${fc(a * c - b * d, a * d + b * c)}`,
                `z₁ / z₂ = ${div}`
            ].join("\n");
        };
        ["cx-a", "cx-b", "cx-c", "cx-d"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 9.3 Hata & Belirsizlik Analizi */
    function renderErrorAnalysisTool(root) {
        root.innerHTML = `
            ${assumptionNote("Örneklem standart sapması (n-1) ve standart hata (s/√n) kullanılır. Referans değer girilirse % bağıl hata = |x̄ - x_ref| / |x_ref| × 100.")}
            <div class="tool-field">
                <label class="tool-label" for="er-vals">Ölçüm Değerleri (virgül, boşluk veya satır ile ayırın)</label>
                <textarea id="er-vals" class="metro-textarea tool-textarea" style="min-height:100px;">10.02, 10.05, 9.98, 10.01, 10.04</textarea>
            </div>
            <div class="tool-field" style="max-width:260px;">
                <label class="tool-label" for="er-ref">Referans / Gerçek Değer (opsiyonel)</label>
                <input id="er-ref" type="number" class="metro-input" value="10.00" step="any">
            </div>
            <div class="tool-stats-bar" id="er-out" style="margin-top:12px;"></div>`;
        const calc = () => {
            const nums = ($("er-vals").value || "").split(/[\s,;]+/).map(Number).filter(Number.isFinite);
            if (!nums.length) { $("er-out").innerHTML = `<div class="tool-stat-chip"><strong>Veri Yok</strong><span>En az 1 sayı girin</span></div>`; return; }
            const n = nums.length;
            const mean = nums.reduce((s, x) => s + x, 0) / n;
            const variance = n > 1 ? nums.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1) : 0;
            const sd = Math.sqrt(variance);
            const se = sd / Math.sqrt(n);
            const ref = parseFloat($("er-ref").value);
            const relErr = Number.isFinite(ref) && Math.abs(ref) > 0 ? (Math.abs(mean - ref) / Math.abs(ref)) * 100 : null;
            $("er-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${n}</strong><span>Veri Sayısı (n)</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(mean, 5)}</strong><span>Ortalama (x̄)</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(sd, 5)}</strong><span>Std Sapma (s)</span></div>
                <div class="tool-stat-chip"><strong>±${fmtNum(se, 5)}</strong><span>Std Hata (s/√n)</span></div>
                <div class="tool-stat-chip"><strong>${relErr !== null ? "%" + fmtNum(relErr, 3) : "—"}</strong><span>Bağıl Hata</span></div>`;
        };
        $("er-vals").addEventListener("input", calc);
        $("er-ref").addEventListener("input", calc);
        calc();
    }

    /* 9.4 Mühendislik Birim Çevirici */
    function renderEngUnitConverterTool(root) {
        const GROUPS = {
            torque: { label: "Tork (Nm ↔ lbf·ft)", units: { Nm: 1, "lbf·ft": 1.3558179483 } },
            press:  { label: "Basınç (MPa ↔ bar ↔ psi)", units: { MPa: 1e6, bar: 1e5, psi: 6894.757293 } },
            power:  { label: "Güç (kW ↔ HP)", units: { kW: 1, "HP (mekanik)": 0.745699872, "PS (metrik)": 0.73549875 } },
            len:    { label: "Uzunluk (mm ↔ inç)", units: { mm: 1, inç: 25.4 } }
        };
        root.innerHTML = `
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="uc-grp">Büyüklük</label>
                    <select id="uc-grp" class="metro-select">${Object.entries(GROUPS).map(([k, g]) => `<option value="${k}">${escapeHtml(g.label)}</option>`).join("")}</select>
                </div>
                <div class="tool-field"><label class="tool-label" for="uc-val">Değer</label><input id="uc-val" type="number" class="metro-input" value="100" step="any"></div>
                <div class="tool-field"><label class="tool-label" for="uc-from">Kaynak Birim</label><select id="uc-from" class="metro-select"></select></div>
            </div>
            <div class="tool-stats-bar" id="uc-out" style="margin-top:12px;"></div>`;
        const fillUnits = () => {
            const g = GROUPS[$("uc-grp").value];
            $("uc-from").innerHTML = Object.keys(g.units).map(u => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`).join("");
        };
        const calc = () => {
            const g = GROUPS[$("uc-grp").value];
            const val = Number($("uc-val").value) || 0;
            const from = $("uc-from").value;
            const base = val * (g.units[from] || 1);
            $("uc-out").innerHTML = Object.entries(g.units).map(([u, f]) =>
                `<div class="tool-stat-chip"><strong>${fmtNum(base / f, 4)}</strong><span>${escapeHtml(u)}</span></div>`
            ).join("");
        };
        $("uc-grp").addEventListener("change", () => { fillUnits(); calc(); });
        $("uc-from").addEventListener("change", calc);
        $("uc-val").addEventListener("input", calc);
        fillUnits();
        calc();
    }

    /* 10.1 Yerel LLM VRAM Hesaplayıcı */
    function renderLlmVramTool(root) {
        const QUANTS = [
            { id: "Q4_K_M", bpp: 0.59, label: "Q4_K_M (~4.7 bit)" },
            { id: "Q5_K_M", bpp: 0.70, label: "Q5_K_M (~5.6 bit)" },
            { id: "Q6_K",   bpp: 0.82, label: "Q6_K (~6.6 bit)" },
            { id: "Q8_0",   bpp: 1.07, label: "Q8_0 (~8.5 bit)" },
            { id: "FP16",   bpp: 2.00, label: "FP16 (16 bit)" }
        ];
        root.innerHTML = `
            ${assumptionNote("Model ağırlığı + KV cache (bağlam uzunluğuna orantılı FP16 tahmini) + ~1.0 GB çalışma alanı (overhead) hesabıdır. Gerçek değer mimariye (GQA/MHA/MoE) ve llama.cpp/backend ayarlarına göre değişebilir.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="vram-preset">Parametre Boyutu</label>
                    <select id="vram-preset" class="metro-select">
                        <option value="7">7B</option><option value="12" selected>12B</option>
                        <option value="14">14B</option><option value="32">32B</option><option value="custom">Özel</option>
                    </select>
                </div>
                <div class="tool-field"><label class="tool-label" for="vram-b">Parametre (Milyar B)</label><input id="vram-b" type="number" class="metro-input" value="12" step="0.5" min="0.5"></div>
                <div class="tool-field"><label class="tool-label" for="vram-q">Quantization</label>
                    <select id="vram-q" class="metro-select">${QUANTS.map(q => `<option value="${q.id}">${escapeHtml(q.label)}</option>`).join("")}</select>
                </div>
                <div class="tool-field"><label class="tool-label" for="vram-ctx">Bağlam / Context (token)</label>
                    <select id="vram-ctx" class="metro-select">
                        <option value="2048">2K (2048)</option><option value="4096" selected>4K (4096)</option>
                        <option value="8192">8K (8192)</option><option value="16384">16K (16384)</option><option value="32768">32K (32768)</option>
                    </select>
                </div>
            </div>
            <div class="tool-stats-bar" id="vram-out" style="margin-top:12px;"></div>
            <div class="tool-box" style="margin-top:12px;">
                <div class="row-between mono-sm" style="margin-bottom:6px;">
                    <span>Tahmini VRAM Kullanımı</span>
                    <span id="vram-fit-label"></span>
                </div>
                <div style="position:relative;height:20px;background:rgba(255,255,255,0.1);border-radius:4px;overflow:hidden;">
                    <div id="vram-bar" style="height:100%;width:50%;transition:width .2s;"></div>
                    <div title="Intel Arc B580 (12 GB)" style="position:absolute;top:0;bottom:0;left:50%;width:2px;background:#38bdf8;"></div>
                </div>
                <div class="row-between mono-sm" style="margin-top:4px;opacity:0.8;">
                    <span>0 GB</span><span style="color:#38bdf8;">▲ Intel Arc B580 (12 GB)</span><span>24 GB</span>
                </div>
            </div>`;
        const calc = () => {
            const B = Math.max(0.5, Number($("vram-b").value) || 7);
            const q = QUANTS.find(x => x.id === $("vram-q").value) || QUANTS[0];
            const ctx = Number($("vram-ctx").value) || 4096;
            const weights = B * q.bpp;
            const kvCache = (B / 7) * (ctx / 4096) * 0.52;
            const overhead = 1.0;
            const total = weights + kvCache + overhead;
            const fits12 = total <= 12;
            $("vram-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${fmtNum(weights, 2)} GB</strong><span>Ağırlıklar (${escapeHtml(q.id)})</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(kvCache, 2)} GB</strong><span>KV Cache (${ctx})</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(total, 2)} GB</strong><span>Toplam Tahmini VRAM</span></div>`;
            const pct = Math.min(100, (total / 24) * 100);
            $("vram-bar").style.width = `${pct}%`;
            $("vram-bar").style.background = fits12 ? "#10b981" : (total <= 16 ? "#f59e0b" : "#ef4444");
            $("vram-fit-label").textContent = fits12 ? "✓ 12 GB Arc B580 içine sığar" : "⚠ 12 GB üzeri (offload / daha düşük quant)";
        };
        $("vram-preset").addEventListener("change", () => {
            if ($("vram-preset").value !== "custom") $("vram-b").value = $("vram-preset").value;
            calc();
        });
        ["vram-b", "vram-q", "vram-ctx"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 11.1 Profil Ağırlık & 1D Boy Kesim (FFD) */
    function renderProfileAndCutTool(root) {
        root.innerHTML = `
            ${assumptionNote("Çelik yoğunluğu varsayılan 7.85 g/cm³. 1D boy kesimde First-Fit Decreasing (FFD) sezgisel algoritması kullanılır; her kesimde kerf (bıçak payı) eklenir.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="pr-type">Profil Tipi</label>
                    <select id="pr-type" class="metro-select">
                        <option value="box">Kutu Profil (a×b×t)</option>
                        <option value="pipe">Boru (D×t)</option>
                        <option value="flat">Lama (a×t)</option>
                        <option value="angle">Köşebent (a×b×t)</option>
                        <option value="rod">Dolu Mil (D)</option>
                    </select>
                </div>
                <div class="tool-field"><label class="tool-label" for="pr-rho">Yoğunluk (g/cm³)</label><input id="pr-rho" type="number" class="metro-input" value="7.85" step="0.05"></div>
                <div class="tool-field"><label class="tool-label" for="pr-a">a veya Dış Çap D (mm)</label><input id="pr-a" type="number" class="metro-input" value="40"></div>
                <div class="tool-field"><label class="tool-label" for="pr-b">b (mm, kutu/köşebent)</label><input id="pr-b" type="number" class="metro-input" value="40"></div>
                <div class="tool-field"><label class="tool-label" for="pr-t">Et Kalınlığı t (mm)</label><input id="pr-t" type="number" class="metro-input" value="3" step="0.5"></div>
                <div class="tool-field"><label class="tool-label" for="pr-len">Boy (m) &amp; Kerf (mm)</label>
                    <div class="row-center" style="gap:6px;"><input id="pr-stock" type="number" class="metro-input" value="6000" title="Stok boyu mm"><input id="pr-kerf" type="number" class="metro-input" value="3" title="Kerf mm"></div>
                </div>
            </div>
            <div class="tool-field" style="margin-top:10px;">
                <label class="tool-label" for="pr-cuts">Kesilecek Parçalar (mm × adet, her satırda bir ölçü)</label>
                <textarea id="pr-cuts" class="metro-textarea tool-textarea" style="min-height:85px;">2200x2
1450x3
800x4</textarea>
            </div>
            <div class="tool-stats-bar" id="pr-out" style="margin-top:10px;"></div>
            <div id="pr-bars" style="margin-top:12px;display:flex;flex-direction:column;gap:8px;"></div>`;
        const calc = () => {
            const type = $("pr-type").value;
            const rho = Math.max(0.1, Number($("pr-rho").value) || 7.85);
            const a = Math.max(0.1, Number($("pr-a").value) || 0);
            const b = Math.max(0.1, Number($("pr-b").value) || 0);
            const t = Math.max(0.1, Number($("pr-t").value) || 0);
            let areaMm2 = 0;
            if (type === "box") areaMm2 = Math.max(0, a * b - Math.max(0, a - 2 * t) * Math.max(0, b - 2 * t));
            else if (type === "pipe") areaMm2 = Math.PI / 4 * Math.max(0, a * a - Math.max(0, a - 2 * t) ** 2);
            else if (type === "flat") areaMm2 = a * t;
            else if (type === "angle") areaMm2 = Math.max(0, (a + b - t) * t);
            else areaMm2 = Math.PI / 4 * a * a;
            const kgPerM = (areaMm2 / 100) * rho / 10; // mm²→cm² (*100 cm)*rho/1000
            const stock = Math.max(100, Number($("pr-stock").value) || 6000);
            const kerf = Math.max(0, Number($("pr-kerf").value) || 0);
            const pieces = [];
            ($("pr-cuts").value || "").split(/\r?\n/).forEach(line => {
                const m = line.trim().match(/^(\d+(?:\.\d+)?)\s*(?:[x×*]\s*(\d+))?$/i);
                if (!m) return;
                const len = Number(m[1]), qty = Math.min(200, Math.max(1, Number(m[2] || 1)));
                if (len > 0 && len <= stock) for (let i = 0; i < qty; i++) pieces.push(len);
            });
            pieces.sort((x, y) => y - x);
            const bins = [];
            for (const p of pieces) {
                let placed = false;
                for (const bin of bins) {
                    const need = bin.items.length ? p + kerf : p;
                    if (bin.used + need <= stock) {
                        bin.items.push(p);
                        bin.used += need;
                        placed = true;
                        break;
                    }
                }
                if (!placed) bins.push({ items: [p], used: p });
            }
            const totalLen = bins.length * stock;
            const usedNet = pieces.reduce((s, x) => s + x, 0);
            const wastePct = totalLen ? ((totalLen - usedNet) / totalLen) * 100 : 0;
            $("pr-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${fmtNum(kgPerM, 2)} kg/m</strong><span>Birim Ağırlık</span></div>
                <div class="tool-stat-chip"><strong>${bins.length} boy</strong><span>Gereken Stok (${stock} mm)</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum((totalLen / 1000) * kgPerM, 1)} kg</strong><span>Toplam Stok Ağırlığı</span></div>
                <div class="tool-stat-chip"><strong>%${fmtNum(wastePct, 1)}</strong><span>Fire + Kerf Oranı</span></div>`;
            const colors = ["#0078D7", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899"];
            $("pr-bars").innerHTML = bins.map((bin, bi) => `
                <div class="tool-box" style="padding:8px 10px;">
                    <div class="row-between mono-sm" style="margin-bottom:4px;">
                        <span>Boy #${bi + 1}: ${escapeHtml(bin.items.join(" + "))} mm</span>
                        <span>Artık: ${fmtNum(stock - bin.used, 0)} mm</span>
                    </div>
                    <div style="display:flex;height:18px;background:rgba(255,255,255,0.08);border-radius:3px;overflow:hidden;">
                        ${bin.items.map((len, idx) => `<div title="${len} mm" style="width:${(len / stock) * 100}%;background:${colors[idx % colors.length]};border-right:1px solid #111;display:flex;align-items:center;justify-content:center;font-size:0.65rem;color:#fff;overflow:hidden;">${len}</div>`).join("")}
                    </div>
                </div>`).join("") || `<div class="mono-sm" style="opacity:0.75;">Geçerli kesim ölçüsü girin (ör. 1500x2).</div>`;
        };
        ["pr-type", "pr-rho", "pr-a", "pr-b", "pr-t", "pr-stock", "pr-kerf", "pr-cuts"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 11.2 3D Baskı Filament Gramaj & Maliyet */
    function renderFilamentTool(root) {
        const FIL = [
            { id: "pla", name: "PLA", rho: 1.24, price: 650 },
            { id: "petg", name: "PETG", rho: 1.27, price: 720 },
            { id: "abs", name: "ABS", rho: 1.04, price: 680 },
            { id: "pa", name: "PA (Naylon)", rho: 1.14, price: 1450 }
        ];
        root.innerHTML = `
            ${assumptionNote("STL dosyası yüklendiğinde işaretli üçgen hacmi yerel olarak hesaplanır (mm³ → cm³). Doluluk/destek payı %10–30 arası ek tahmindir.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="fl-stl">STL Dosyası (Binary veya ASCII, opsiyonel)</label><input id="fl-stl" type="file" accept=".stl" class="metro-input"></div>
                <div class="tool-field"><label class="tool-label" for="fl-vol">Hacim (cm³)</label><input id="fl-vol" type="number" class="metro-input" value="45" step="0.5"></div>
                <div class="tool-field"><label class="tool-label" for="fl-mat">Filament</label>
                    <select id="fl-mat" class="metro-select">${FIL.map(f => `<option value="${f.id}">${escapeHtml(f.name)} (ρ=${f.rho} g/cm³)</option>`).join("")}</select>
                </div>
                <div class="tool-field"><label class="tool-label" for="fl-price">Makara Fiyatı (TL/kg)</label><input id="fl-price" type="number" class="metro-input" value="650" step="10"></div>
                <div class="tool-field"><label class="tool-label" for="fl-mult">Efektif Doluluk / Destek Çarpanı (%)</label><input id="fl-mult" type="number" class="metro-input" value="100" step="5"></div>
            </div>
            <div class="tool-stats-bar" id="fl-out" style="margin-top:12px;"></div>`;
        const parseStlVolumeCm3 = buf => {
            const dv = new DataView(buf);
            let vol = 0;
            if (buf.byteLength >= 84) {
                const count = dv.getUint32(80, true);
                if (84 + count * 50 === buf.byteLength) {
                    for (let i = 0; i < count; i++) {
                        const o = 84 + i * 50 + 12;
                        const x1 = dv.getFloat32(o, true), y1 = dv.getFloat32(o + 4, true), z1 = dv.getFloat32(o + 8, true);
                        const x2 = dv.getFloat32(o + 12, true), y2 = dv.getFloat32(o + 16, true), z2 = dv.getFloat32(o + 20, true);
                        const x3 = dv.getFloat32(o + 24, true), y3 = dv.getFloat32(o + 28, true), z3 = dv.getFloat32(o + 32, true);
                        vol += (x1 * (y2 * z3 - z2 * y3) - y1 * (x2 * z3 - z2 * x3) + z1 * (x2 * y3 - y2 * x3)) / 6;
                    }
                    return Math.abs(vol) / 1000;
                }
            }
            const txt = new TextDecoder().decode(buf);
            const verts = [...txt.matchAll(/vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g)].map(m => [Number(m[1]), Number(m[2]), Number(m[3])]);
            for (let i = 0; i + 2 < verts.length; i += 3) {
                const [x1, y1, z1] = verts[i], [x2, y2, z2] = verts[i + 1], [x3, y3, z3] = verts[i + 2];
                vol += (x1 * (y2 * z3 - z2 * y3) - y1 * (x2 * z3 - z2 * x3) + z1 * (x2 * y3 - y2 * x3)) / 6;
            }
            return Math.abs(vol) / 1000;
        };
        const calc = () => {
            const mat = FIL.find(f => f.id === $("fl-mat").value) || FIL[0];
            const vol = Math.max(0, Number($("fl-vol").value) || 0) * (Math.max(10, Number($("fl-mult").value) || 100) / 100);
            const price = Math.max(0, Number($("fl-price").value) || 0);
            const grams = vol * mat.rho;
            const cost = (grams / 1000) * price;
            const lengthM = (vol * 1000) / (Math.PI * Math.pow(1.75 / 2, 2)) / 1000;
            $("fl-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${fmtNum(grams, 1)} g</strong><span>Tahmini Gramaj</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(cost, 2)} TL</strong><span>Tahmini Maliyet</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(lengthM, 1)} m</strong><span>1.75 mm Uzunluk</span></div>`;
        };
        $("fl-stl").addEventListener("change", async e => {
            const f = e.target.files?.[0];
            if (!f) return;
            const buf = await readFileAsArrayBuffer(f);
            const cm3 = parseStlVolumeCm3(buf);
            if (cm3 > 0) {
                $("fl-vol").value = cm3.toFixed(2);
                setStatus(`STL okundu: ${f.name} → ${fmtNum(cm3, 2)} cm³`, "ok");
                calc();
            } else setStatus("STL hacmi hesaplanamadı.", "error");
        });
        $("fl-mat").addEventListener("change", () => {
            const mat = FIL.find(f => f.id === $("fl-mat").value);
            if (mat) $("fl-price").value = mat.price;
            calc();
        });
        ["fl-vol", "fl-price", "fl-mult"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 12.1 Çatı Solar Panel & Batarya Boyutlandırma */
    function renderSolarSizingTool(root) {
        root.innerHTML = `
            ${assumptionNote("Ortalama 550 W panel (≈2.6 m²), sistem verimi %80, batarya kullanılabilir deşarj derinliği (DoD) %85 varsayılır. Kayseri/İç Anadolu için tipik günlük güneşlenme 4.5–5.5 saattir.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="sol-area">Kullanılabilir Çatı Alanı (m²)</label><input id="sol-area" type="number" class="metro-input" value="40"></div>
                <div class="tool-field"><label class="tool-label" for="sol-kwh">Günlük Tüketim (kWh/gün)</label><input id="sol-kwh" type="number" class="metro-input" value="14" step="0.5"></div>
                <div class="tool-field"><label class="tool-label" for="sol-sun">Günlük Güneşlenme (saat)</label><input id="sol-sun" type="number" class="metro-input" value="4.8" step="0.1"></div>
                <div class="tool-field"><label class="tool-label" for="sol-days">Batarya Yedekleme (gün)</label><input id="sol-days" type="number" class="metro-input" value="1" step="0.5"></div>
            </div>
            <div class="tool-stats-bar" id="sol-out" style="margin-top:12px;"></div>`;
        const calc = () => {
            const area = Math.max(2, Number($("sol-area").value) || 0);
            const kwh = Math.max(0.5, Number($("sol-kwh").value) || 0);
            const sun = Math.max(1, Number($("sol-sun").value) || 4.8);
            const days = Math.max(0, Number($("sol-days").value) || 0);
            const maxPanels = Math.floor(area / 2.6);
            const reqKwp = kwh / (sun * 0.80);
            const reqPanels = Math.ceil((reqKwp * 1000) / 550);
            const battKwh = (kwh * days) / 0.85;
            $("sol-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${fmtNum(reqKwp, 2)} kWp</strong><span>Gerekli Panel Gücü</span></div>
                <div class="tool-stat-chip"><strong>${reqPanels} adet</strong><span>550 W Panel (Çatı max: ${maxPanels})</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(battKwh, 1)} kWh</strong><span>Önerilen Batarya (%85 DoD)</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(reqPanels * 0.55 * sun * 0.8, 1)} kWh/gün</strong><span>Tahmini Günlük Üretim</span></div>`;
        };
        ["sol-area", "sol-kwh", "sol-sun", "sol-days"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 12.2 Lastik Ebadı Karşılaştırıcı */
    function renderTireCompareTool(root) {
        root.innerHTML = `
            ${assumptionNote("Çap farkının ±%2.5–3 içinde kalması önerilir. Gösterge hız sapması ideal dairesel lastik çap oranından hesaplanır.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="tr-1">Mevcut Lastik (örn: 245/40 R19)</label><input id="tr-1" type="text" class="metro-input" value="245/40 R19"></div>
                <div class="tool-field"><label class="tool-label" for="tr-2">Yeni Lastik (örn: 245/45 R19)</label><input id="tr-2" type="text" class="metro-input" value="245/45 R19"></div>
            </div>
            <div class="tool-stats-bar" id="tr-out" style="margin-top:12px;"></div>`;
        const parseTire = s => {
            const m = String(s || "").trim().match(/(\d{3})\s*\/\s*(\d{2})\s*[rR]?\s*(\d{2})/);
            if (!m) return null;
            const w = Number(m[1]), ar = Number(m[2]), rim = Number(m[3]);
            const sw = w * (ar / 100);
            const dia = rim * 25.4 + 2 * sw;
            return { w, ar, rim, sw, dia };
        };
        const calc = () => {
            const a = parseTire($("tr-1").value), b = parseTire($("tr-2").value);
            if (!a || !b) { $("tr-out").innerHTML = `<div class="tool-stat-chip"><strong>Format Hatası</strong><span>Örnek: 245/40 R19</span></div>`; return; }
            const diffMm = b.dia - a.dia;
            const diffPct = (diffMm / a.dia) * 100;
            const speedAt100 = 100 * (b.dia / a.dia);
            $("tr-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${fmtNum(a.dia, 1)} mm</strong><span>Mevcut Çap (Yanak: ${fmtNum(a.sw, 1)} mm)</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(b.dia, 1)} mm</strong><span>Yeni Çap (Yanak: ${fmtNum(b.sw, 1)} mm)</span></div>
                <div class="tool-stat-chip"><strong>${diffPct >= 0 ? "+" : ""}${fmtNum(diffPct, 2)}%</strong><span>Çap Farkı (${diffMm >= 0 ? "+" : ""}${fmtNum(diffMm, 1)} mm)</span></div>
                <div class="tool-stat-chip"><strong>${diffMm >= 0 ? "+" : ""}${fmtNum(diffMm / 2, 1)} mm</strong><span>Araç Yükseklik Farkı</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(speedAt100, 1)} km/s</strong><span>100 km/s Göstergede Gerçek Hız</span></div>`;
        };
        ["tr-1", "tr-2"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 12.3 Yakıt / Enerji 100 km & Yıllık Maliyet Kıyaslayıcı */
    function renderFuelCostCompareTool(root) {
        root.innerHTML = `
            ${assumptionNote("Birim fiyatlar ve tüketim değerleri örnek varsayımlardır; güncel tarife/pompa fiyatlarını elle güncelleyin.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="fc-km">Yıllık Mesafe (km)</label><input id="fc-km" type="number" class="metro-input" value="15000" step="500"></div>
                <div class="tool-field"><label class="tool-label" for="fc-ev">EV Tüketimi (kWh / 100 km)</label><input id="fc-ev" type="number" class="metro-input" value="17.5" step="0.5"></div>
                <div class="tool-field"><label class="tool-label" for="fc-ac">Ev AC Tarifesi (TL/kWh)</label><input id="fc-ac" type="number" class="metro-input" value="2.85" step="0.1"></div>
                <div class="tool-field"><label class="tool-label" for="fc-dc">DC Hızlı Şarj (TL/kWh)</label><input id="fc-dc" type="number" class="metro-input" value="11.50" step="0.5"></div>
                <div class="tool-field"><label class="tool-label" for="fc-sol">Ev Solar Amorti (TL/kWh)</label><input id="fc-sol" type="number" class="metro-input" value="0.65" step="0.05"></div>
                <div class="tool-field"><label class="tool-label" for="fc-ice">Benzin/Dizel Fiyatı (TL/L) &amp; LPG (TL/L)</label>
                    <div class="row-center" style="gap:6px;"><input id="fc-pet" type="number" class="metro-input" value="46.5" step="0.5" title="Benzin"><input id="fc-dsl" type="number" class="metro-input" value="45.0" step="0.5" title="Dizel"><input id="fc-lpg" type="number" class="metro-input" value="26.5" step="0.5" title="LPG"></div>
                </div>
            </div>
            <div class="tool-box" id="fc-out" style="margin-top:12px;overflow-x:auto;"></div>`;
        const calc = () => {
            const km = Math.max(0, Number($("fc-km").value) || 0);
            const ev = Math.max(0, Number($("fc-ev").value) || 0);
            const rows = [
                { name: "EV — Ev Solar", c100: ev * (Number($("fc-sol").value) || 0), note: `${ev} kWh` },
                { name: "EV — Ev AC", c100: ev * (Number($("fc-ac").value) || 0), note: `${ev} kWh` },
                { name: "EV — DC Hızlı", c100: ev * (Number($("fc-dc").value) || 0), note: `${ev} kWh` },
                { name: "LPG (≈9.0 L/100 km)", c100: 9.0 * (Number($("fc-lpg").value) || 0), note: "9.0 L" },
                { name: "Dizel (≈5.6 L/100 km)", c100: 5.6 * (Number($("fc-dsl").value) || 0), note: "5.6 L" },
                { name: "Benzin (≈7.2 L/100 km)", c100: 7.2 * (Number($("fc-pet").value) || 0), note: "7.2 L" }
            ].sort((a, b) => a.c100 - b.c100);
            $("fc-out").innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:0.86rem;">
                <thead><tr style="text-align:left;border-bottom:1px solid rgba(255,255,255,0.18);"><th style="padding:6px;">Kaynak</th><th style="padding:6px;">Tüketim</th><th style="padding:6px;">100 km Maliyet</th><th style="padding:6px;">Yıllık (${fmtNum(km, 0)} km)</th></tr></thead>
                <tbody>${rows.map(r => `<tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
                    <td style="padding:6px;"><strong>${escapeHtml(r.name)}</strong></td>
                    <td style="padding:6px;">${escapeHtml(r.note)}</td>
                    <td style="padding:6px;">${fmtNum(r.c100, 2)} TL</td>
                    <td style="padding:6px;">${fmtNum((r.c100 * km) / 100, 0)} TL</td>
                </tr>`).join("")}</tbody>
            </table>`;
        };
        ["fc-km", "fc-ev", "fc-ac", "fc-dc", "fc-sol", "fc-pet", "fc-dsl", "fc-lpg"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* 12.4 Kış / Hız Etkili EV Uzun Yol Menzil & Şarj Molası */
    function renderEvTripTool(root) {
        const PROFILES = [
            { id: "t10f-v2-lr", name: "Togg T10F V2 LR (88.5 kWh, 16.8 kWh/100km)", cap: 88.5, base: 16.8, dcAvg: 125 },
            { id: "t10x-v2-lr", name: "Togg T10X V2 LR (88.5 kWh, 18.2 kWh/100km)", cap: 88.5, base: 18.2, dcAvg: 125 },
            { id: "compact-ev", name: "Kompakt EV (60 kWh, 15.5 kWh/100km)", cap: 60.0, base: 15.5, dcAvg: 95 }
        ];
        root.innerHTML = `
            ${assumptionNote("Hız katsayısı: 90 km/s ×0.92, 110 km/s ×1.12, 130 km/s ×1.38. Kış/ısıtma etkisi: 20°C ×1.00, 5°C ×1.16, -5°C ×1.32. Uzun yol molaları %80→%15 (%65 kullanılabilir pencere) ile tahmin edilir.")}
            <div class="tool-grid-2">
                <div class="tool-field"><label class="tool-label" for="evt-prof">Araç Profili</label>
                    <select id="evt-prof" class="metro-select">${PROFILES.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("")}</select>
                </div>
                <div class="tool-field"><label class="tool-label" for="evt-dist">Rota Mesafesi (km)</label><input id="evt-dist" type="number" class="metro-input" value="550" step="10"></div>
                <div class="tool-field"><label class="tool-label" for="evt-spd">Ortalama Otoyol Hızı</label>
                    <select id="evt-spd" class="metro-select"><option value="0.92">90 km/s (Ekonomik)</option><option value="1.12" selected>110 km/s (Standart)</option><option value="1.38">130 km/s (Hızlı)</option></select>
                </div>
                <div class="tool-field"><label class="tool-label" for="evt-temp">Hava Sıcaklığı</label>
                    <select id="evt-temp" class="metro-select"><option value="1.00">20°C (Ilıman)</option><option value="1.16" selected>5°C (Serin)</option><option value="1.32">-5°C (Kış)</option></select>
                </div>
            </div>
            <div class="tool-stats-bar" id="evt-out" style="margin-top:12px;"></div>`;
        const calc = () => {
            const prof = PROFILES.find(p => p.id === $("evt-prof").value) || PROFILES[0];
            const dist = Math.max(10, Number($("evt-dist").value) || 0);
            const effCons = prof.base * Number($("evt-spd").value) * Number($("evt-temp").value);
            const fullRange = (prof.cap / effCons) * 100;
            const startLeg = fullRange * 0.85; // %100 -> %15
            const hopRange = fullRange * 0.65; // %80 -> %15
            const stops = dist <= startLeg ? 0 : Math.ceil((dist - startLeg) / hopRange);
            const totalKwh = (dist / 100) * effCons;
            const addKwh = Math.max(0, totalKwh - prof.cap * 0.85);
            const chargeMin = (addKwh / prof.dcAvg) * 60;
            $("evt-out").innerHTML = `
                <div class="tool-stat-chip"><strong>${fmtNum(effCons, 1)} kWh</strong><span>Tahmini / 100 km</span></div>
                <div class="tool-stat-chip"><strong>${fmtNum(fullRange, 0)} km</strong><span>%100→%0 Gerçekçi Menzil</span></div>
                <div class="tool-stat-chip"><strong>${stops} mola</strong><span>Önerilen Şarj Molası</span></div>
                <div class="tool-stat-chip"><strong>~${fmtNum(chargeMin, 0)} dk</strong><span>Toplam DC Şarj Süresi</span></div>`;
        };
        ["evt-prof", "evt-dist", "evt-spd", "evt-temp"].forEach(id => $(id).addEventListener("input", calc));
        calc();
    }

    /* =================================================================
       BAŞLATMA & UI-SHELL BAĞLANTISI
       ================================================================= */
    window.openToolById = id => {
        const tool = getTool(id);
        state.cat = tool.cat;
        state.filter = "";
        if ($("tools-filter-input")) $("tools-filter-input").value = "";
        selectTool(tool.id, true, true);
    };

    function boot() {
        loadFavIds();

        window.SEB_SHELL?.init({
            mode: "page",
            activePage: "tools",
            subpageVeil: true,
            onLangChange() {
                renderHeroTexts();
                renderFavsBar();
                renderCatTabs();
                renderToolList();
                selectTool(state.activeId, false, false);
            }
        });

        renderHeroTexts();

        $("tools-filter-input")?.addEventListener("input", e => {
            state.filter = e.target.value;
            renderCatTabs();
            renderToolList();
        });

        const urlTool = new URLSearchParams(window.location.search).get("tool");
        const initialTool = getTool(urlTool || state.favIds[0] || "pdf-edit");
        state.cat = initialTool.cat;
        selectTool(initialTool.id, false, false);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
})();
