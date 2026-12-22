# Günlük Haberler & Brifing Merkezi — Oracle Cloud Sunucu Sözleşmesi (`schemaVersion: 2`)

Bu belge, `sabanefebenzil.dev` üzerinde çalışan statik istemci (`news.html`, `news.js`, `index.html`) ile **1 GB RAM'li Oracle Cloud Ubuntu** (`VM.Standard.E2.1.Micro`) sunucusunda çalışacak **Python / Flask + Cron (~09:00 Europe/Istanbul)** servisi arasındaki veri ve uç nokta sözleşmesini tanımlar.

---

## 1. Mimari Özeti ve Çalışma Modları

`news.json` kökündeki `mode` alanı üç çalışma kipini destekler:

| `mode` | Açıklama | Sunucu İhtiyacı |
| :--- | :--- | :--- |
| `"manual"` | Varsayılan kip. Brifingler Admin Paneli (`Alt+A` → **Haberler**) üzerinden elle veya ham metin ayrıştırıcıyla hazırlanıp GitHub Contents API ile yalnızca `news.json` olarak commit edilir. | Yok |
| `"server-push"` | Oracle Cloud Ubuntu üzerindeki ~09:00 cron görevi haberleri toplar, özetler ve GitHub Contents API üzerinden doğrudan repodaki `news.json` dosyasını günceller. İstemci yalnızca statik `news.json` okur. | Tek yönlü (Cron → GitHub API) |
| `"server-pull"` | İstemci (`NewsProvider.load()`), `ingestion.enabled === true` ve `ingestion.apiBaseUrl` dolu olduğunda `AbortController` (`requestTimeoutMs: 4000`) ile `GET /news` uç noktasını dener; zaman aşımı veya ağ hatasında otomatik olarak statik `news.json` yedeğine düşer (`fallbackToStatic: true`). | Flask HTTP API (`/health`, `/news`) |

> **Güvenlik Kuralı:** GitHub PAT, LLM API anahtarı veya `NEWS_API_KEY` **kesinlikle** `news.json`, `data.js`, `config.json` veya repo dosyalarına yazılamaz. Sunucuda yalnızca `.env` (`chmod 600`), istemcide ise yalnızca yönetici tarayıcısının `localStorage` (`seb_gh_token`, `seb_news_server_key`) alanında tutulur.

---

## 2. `schemaVersion: 2` Veri Şeması ve Validasyon Kuralları

### 2.1 Kök Nesne (`news.json`)

```json
{
  "schemaVersion": 2,
  "mode": "manual",
  "updatedAt": "2026-12-22T09:00:00+03:00",
  "lastManualEditAt": "2026-12-22T09:00:00+03:00",
  "lastServerSyncAt": null,
  "archiveIndex": [
    {
      "id": "2026-11",
      "label": "Kasım 2026",
      "url": "archives/news-2026-11.json",
      "count": 30
    }
  ],
  "categories": [
    "Savunma Sanayii",
    "Elektrikli Araçlar & Otomotiv",
    "Yapay Zekâ",
    "PC Donanım & Teknoloji",
    "Dünya Gündemi"
  ],
  "ingestion": {
    "enabled": false,
    "apiBaseUrl": "",
    "statusEndpoint": "",
    "preferServerOverStatic": false,
    "requestTimeoutMs": 4000,
    "fallbackToStatic": true
  },
  "items": []
}
```

### 2.2 Tekil Brifing Kaydı (`items[]`)

| Alan | Tip | Zorunlu | Kurallar |
| :--- | :--- | :---: | :--- |
| `id` | `string` | Evet | Deterministik kimlik. Günlük cron kayıtları için `brief-YYYY-MM-DD` formatı zorunludur. |
| `date` | `string` | Evet | `YYYY-MM-DD` (`Europe/Istanbul` takvim günü). |
| `title` | `string` | Evet | `1..180` karakter arası düz metin (HTML içermez). |
| `readTime` | `string` | Evet | Ör. `"4 dk okuma"`. |
| `status` | `string` | Evet | `"published"` \| `"draft"` \| `"archived"`. İstemci arayüzü `status !== "published"` olanları ziyaretçiden gizler. |
| `source` | `string` | Evet | `"manual"` \| `"server"` \| `"mixed"`. Sunucu üretimi kayıtlar her zaman `"server"` göndermelidir. |
| `locked` | `boolean` | Evet | Manuel kayıtlarda varsayılan `true`, sunucu kayıtlarında `false`. |
| `pinned` | `boolean` | Evet | Üstte sabitleme bayrağı (`false` varsayılan). |
| `generatedAt` | `string\|null` | Evet | Sunucu üretim ISO-8601 zaman damgası veya `null`. |
| `updatedAt` | `string` | Evet | Son değişiklik ISO-8601 zaman damgası. |
| `audioUrl` | `string` | Evet | Opsiyonel sesli özet bağlantısı (yoksa `""`). |
| `tags` | `string[]` | Evet | En fazla 12 kısa etiket. |
| `highlights` | `object[]` | Evet | `{ "category": string, "title": string, "summary": string, "url": string }` dizisi. |
| `deepDive` | `string` | Evet | Derinlemesine analiz metni (`### Alt Başlık` ve boş satırla ayrılmış paragraflar desteklenir). |

### 2.3 Geriye Dönük Uyumluluk (`draft` → `status`)

Eski kayıtlarda boolean `draft` alanı bulunuyorsa hem sunucu hem istemci şu kurala göre normalize eder ve çıktıdan `draft` alanını kaldırır:

- `status` geçerli bir değer (`"published" | "draft" | "archived"`) değilse:
  - `draft === true` → `status = "draft"`
  - `draft === false` → `status = "published"`

### 2.4 Python Validasyon Örneği

```python
VALID_MODES = {"manual", "server-push", "server-pull"}
VALID_STATUSES = {"published", "draft", "archived"}
VALID_SOURCES = {"manual", "server", "mixed"}
DEFAULT_CATEGORIES = [
    "Savunma Sanayii",
    "Elektrikli Araçlar & Otomotiv",
    "Yapay Zekâ",
    "PC Donanım & Teknoloji",
    "Dünya Gündemi",
]

def normalize_item(raw: dict) -> dict:
    status = raw.get("status")
    if status not in VALID_STATUSES:
        if isinstance(raw.get("draft"), bool):
            status = "draft" if raw["draft"] else "published"
        else:
            status = "draft"

    source = raw.get("source") if raw.get("source") in VALID_SOURCES else "server"
    date_str = str(raw.get("date", "")).strip()[:10]
    item_id = str(raw.get("id") or f"brief-{date_str}").strip()

    highlights = []
    for h in raw.get("highlights") or []:
        if isinstance(h, dict) and str(h.get("title", "")).strip():
            highlights.append({
                "category": str(h.get("category") or DEFAULT_CATEGORIES[0]).strip(),
                "title": str(h["title"]).strip()[:180],
                "summary": str(h.get("summary") or "").strip()[:600],
                "url": str(h.get("url") or "").strip(),
            })

    return {
        "id": item_id,
        "date": date_str,
        "title": str(raw.get("title") or f"Günlük Brifing — {date_str}").strip()[:180],
        "readTime": str(raw.get("readTime") or "3 dk okuma").strip(),
        "status": status,
        "source": source,
        "locked": bool(raw.get("locked", source == "manual")),
        "pinned": bool(raw.get("pinned", False)),
        "generatedAt": raw.get("generatedAt"),
        "updatedAt": str(raw.get("updatedAt") or raw.get("generatedAt") or ""),
        "audioUrl": str(raw.get("audioUrl") or "").strip(),
        "tags": [str(t).strip() for t in (raw.get("tags") or []) if str(t).strip()][:12],
        "highlights": highlights,
        "deepDive": str(raw.get("deepDive") or "").strip(),
    }
```

---

## 3. Idempotency ve `locked: true` Koruma Kuralı

1. **Deterministik Kimlik (`id`):** Her günün otomatik brifingi `id = f"brief-{yyyy_mm_dd}"` kimliğiyle üretilir. Cron aynı gün içinde tekrar çalıştırılsa bile ikinci bir kayıt açılmaz; aynı `id` üzerinde güncelleme değerlendirilir.
2. **`locked: true` Atlama (Kesin Kural):**
   - Mevcut `news.json` (veya yerel veritabanı) içindeki bir kayıtta `locked === true` ise (özellikle Admin Paneli'nden girilmiş veya düzenlenmiş kayıtlar), sunucu (`source: "server"`) bu kaydı **asla ezmez ve değiştirmez**.
   - Hem sunucu tarafındaki birleştirici hem de istemcideki `mergeNewsItems()` bu kuralı zorunlu olarak uygular:
     ```python
     def merge_server_item(existing_items: list[dict], incoming: dict) -> tuple[list[dict], str]:
         incoming = normalize_item({**incoming, "source": "server", "locked": False})
         out = []
         replaced = False
         for cur in existing_items:
             cur_norm = normalize_item(cur)
             if cur_norm["id"] == incoming["id"]:
                 if cur_norm["locked"]:
                     return existing_items, "skipped_locked"
                 out.append(incoming)
                 replaced = True
             else:
                 out.append(cur_norm)
         if not replaced:
             out.insert(0, incoming)
         out.sort(key=lambda x: (not x["pinned"], x["date"], x["updatedAt"]), reverse=False)
         return out, ("updated" if replaced else "inserted")
     ```
3. **Değişiklik Özeti (Hash Kontrolü):** `server-push` modunda, yeni üretilen `items` dizisinin canonical JSON SHA-256 özeti mevcut `news.json` ile aynıysa boş GitHub commit'i atılmaz.
4. **Arşiv Bölme (`archiveIndex`):** Ana `news.json` boyutunu küçük tutmak için `items[]` içinde son 30-45 günlük kayıt tutulması, daha eski ayların `archives/news-YYYY-MM.json` dosyalarına taşınıp `archiveIndex` dizisine eklenmesi önerilir.

---

## 4. Flask HTTP Uç Noktaları (`server-pull` & Yönetim Testi)

1 GB RAM'li Oracle Cloud Ubuntu makinede bellek tüketimini düşük tutmak için **tek Gunicorn worker + 2 thread** (`gunicorn -w 1 --threads 2 -b 127.0.0.1:8088 app:app`) ve önünde Nginx/Caddy ters vekil (HTTPS) kullanılmalıdır.

### 4.1 `GET /health` (veya `ingestion.statusEndpoint`)

Admin Paneli'ndeki **"Sunucu Bağlantısını Test Et"** düğmesi bu uç noktayı çağırır.

- **Kimlik Doğrulama:** Opsiyonel `Authorization: Bearer <NEWS_API_KEY>` veya `X-News-Key: <NEWS_API_KEY>`. (`GET /health` herkese açık salt-okunur özet dönebilir veya anahtar varsa ek tanılama bilgisi gösterebilir.)
- **Yanıt (`200 OK`, `< 500 ms`):**
  ```json
  {
    "ok": true,
    "service": "seb-news-ingestor",
    "schemaVersion": 2,
    "mode": "server-pull",
    "lastCronRunAt": "2026-12-22T09:00:14+03:00",
    "itemCount": 14,
    "timezone": "Europe/Istanbul"
  }
  ```

### 4.2 `GET /news`

İstemci `NewsProvider.load()` (`mode === "server-pull"`) ve Admin Paneli **"Sunucudan Şimdi Çek"** düğmesi tarafından çağrılır.

- **Sorgu Parametreleri:**
  - `limit` (opsiyonel, varsayılan `30`, maksimum `60`)
  - `since` (opsiyonel, `YYYY-MM-DD`)
  - `includeDrafts` (`1` yalnızca geçerli `NEWS_API_KEY` başlığı gönderildiğinde kabul edilir; aksi halde yalnızca `status === "published"` kayıtlar döner).
- **CORS Başlıkları:**
  - `Access-Control-Allow-Origin`: `https://sabanefebenzil.dev` ve `https://sabanefebenzil.github.io`
  - `Access-Control-Allow-Headers`: `Content-Type, Authorization, X-News-Key`
  - `Access-Control-Allow-Methods`: `GET, OPTIONS`
- **Zaman Bütçesi:** İstemci varsayılan olarak `4000 ms` (`requestTimeoutMs`) sonunda `AbortController` ile isteği kesip statik `news.json`'a düşer. Bu nedenle `/news` uç noktası canlı LLM çağrısı **yapmamalı**, cron tarafından önceden üretilip diske atomik (`os.replace`) yazılmış hazır JSON önbelleğini sunmalıdır (`< 150 ms`).

---

## 5. ~09:00 Cron Zamanlaması (1 GB RAM Ubuntu Optimizasyonu)

1 GB RAM'li sunucuda OOM (Out-of-Memory) riskini önlemek için:
- `1 GB` veya `2 GB` swap dosyası (`/swapfile`) aktif olmalıdır.
- RSS çekme ve özetleme işi Flask süreci içinde değil, ayrı kısa ömürlü cron sürecinde çalışıp tamamlandığında belleği işletim sistemine geri vermelidir.

```cron
# /etc/crontab veya crontab -e
CRON_TZ=Europe/Istanbul
0 9 * * * ubuntu /opt/seb-news/.venv/bin/python /opt/seb-news/run_daily_briefing.py >> /var/log/seb-news/cron.log 2>&1
```

Akış sırası (`run_daily_briefing.py`):
1. Kaynak RSS / bülten akışlarını `timeout=10` ile çek ve tekilleştir.
2. 5 kategoriye göre (`Savunma Sanayii`, `Elektrikli Araçlar & Otomotiv`, `Yapay Zekâ`, `PC Donanım & Teknoloji`, `Dünya Gündemi`) özet + derinlemesine analiz üret.
3. `normalize_item()` ve `schemaVersion: 2` şema kontrolünden geçir.
4. Mevcut `news.json`'u oku; aynı `id` için `locked: true` varsa **atla** (`skipped_locked`).
5. Yerel `/opt/seb-news/data/news.json` dosyasını geçici dosyaya yazıp `os.replace()` ile atomik güncelle.
6. `MODE=server-push` ise GitHub Contents API (`PUT /repos/sabanefebenzil/sabanefebenzil.github.io/contents/news.json`) ile yalnızca `news.json` dosyasını commit et.

---

## 6. Boş `.env` Şablonu (`.env.example`)

Aşağıdaki şablon sunucuda `/opt/seb-news/.env` olarak kopyalanmalı ve `chmod 600 /opt/seb-news/.env` ile korunmalıdır:

```dotenv
# === Çalışma Ortamı ===
TZ=Europe/Istanbul
NEWS_MODE=server-push
FLASK_HOST=127.0.0.1
FLASK_PORT=8088
DATA_FILE_PATH=/opt/seb-news/data/news.json

# === CORS İzinli İstemci Kökenleri (virgülle ayrılmış) ===
ALLOWED_ORIGINS=https://sabanefebenzil.dev,https://sabanefebenzil.github.io

# === Opsiyonel İstemci/Admin Okuma Anahtarı (yalnızca sunucu .env ve tarayıcı localStorage) ===
NEWS_API_KEY=

# === GitHub Contents API (Yalnızca news.json yazma yetkili Fine-Grained PAT) ===
GITHUB_OWNER=sabanefebenzil
GITHUB_REPO=sabanefebenzil.github.io
GITHUB_BRANCH=main
GITHUB_NEWS_PATH=news.json
GITHUB_TOKEN=

# === Özetleyici / LLM Sağlayıcı Ayarları ===
LLM_PROVIDER=
LLM_API_BASE=
LLM_MODEL=
LLM_API_KEY=
```
