# Aurora-26 · NOVA Görev Kontrol 🎄🚀

**Jingle Web Jam 2026 — Mission: Home for Christmas**

24 Aralık 22:00 UTC. Aurora-26 istasyonunda dört astronot Noel'i evde geçirmek istiyor; ama güç, yaşam destek ve yönelim sistemleri arızalı. Siz Dünya'daki görev kontrolsünüz. İstasyonun yapay zekâ çekirdeği **NOVA** ile konuşun, odaları gezin, robotlara görev verin ve 360 simülasyon dakikası içinde kapsülü ayırın.

## Nasıl oynanır

1. **Komuta** ekranında NOVA durumu özetler ve ilk görevi önerir. NOVA öneri verir, karar sizindir.
2. Üst menüden bir **odaya** geçin: Güç, Yaşam Destek, Yönelim, Ayrılış Kilidi, İletişim.
3. Görev kartında bir **robot** seçin: SPARK (elektrik), PATCH (mekanik) veya SCOUT (teşhis ve kalibrasyon).
4. Kısa bir **onarım mini oyununu** tamamlayın. Görev süre, enerji, oksijen, batarya ve parça harcar.
5. Geçersiz komutlar hiçbir kaynak harcamaz; nedenleri gösterilir.
6. **Fırlatma** ekranındaki kontrol listesinin tamamı yeşil olunca ayrılışı onaylayın.

Geri al ve sıfırla her zaman kullanılabilir. Simülasyon saati gerçek saatten bağımsızdır.

## Özellikler

- **Saf TypeScript simülasyon motoru** (`src/sim/engine.ts`): yetenek, bağımlılık, alternatif görev, stok, batarya, enerji ve süre kontrolleri; oksijen hızının değişmesi; ayrılış koşulları.
- **NOVA danışmanı** (`src/nova/advisor.ts`): bir sonraki görevi önerir, hızlı ve düşük güç planlarını sayılarla karşılaştırır, risklerde uyarır ama engellemez.
- **Hibrit sohbet**: bilinen sorular kural motoruyla cevaplanır; serbest sorular sunucu tarafındaki LLM proxy'sine gider (`api/nova.ts`). LLM yoksa NOVA "çevrimdışı mod"a düşer, oyun çalışmaya devam eder.
- **5 mini oyun**: sigorta taraması, kablo bağlama, parça değiştirme, yönelim kalibrasyonu, dönüş kontrol listesi.
- **Erişilebilirlik**: klavyeyle gezinme, `aria-live` NOVA mesajları, renge ek olarak ikon ve metin, `prefers-reduced-motion` desteği, mini oyunları atlama seçeneği.

## Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # birim ve render testleri
npm run build
```

### NOVA serbest sohbet (opsiyonel, ücretsiz)

```bash
cp .env.example .env.local
# .env.local içine GROQ_API_KEY=... yazın (https://console.groq.com/keys)
```

Deploy ederken aynı değişkeni Vercel → Settings → Environment Variables altına ekleyin. API anahtarı yalnız sunucu tarafında kalır, tarayıcıya gönderilmez. Herhangi bir OpenAI-uyumlu endpoint kullanılabilir; Gemini için `.env.example` dosyasına bakın.

## Teknoloji

React 19 · Vite · TypeScript · Zustand · Tailwind CSS · Framer Motion · Vitest · Vercel Functions

Veri seti: `src/space_station.json` (jam tarafından sağlanan kurgusal Aurora-26 verisi).
