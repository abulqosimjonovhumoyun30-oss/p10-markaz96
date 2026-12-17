# P10 · MARKAZ-96 — O‘quv markazida kursga yozilish va guruh boshqaruvi

**Muallif:** Abilqosimjonov Humoyun (`SWE 102`)  
**Fan:** DIK1305 · Dasturiy injiniringga kirish  
**Loyiha kodi:** `P10`  
**Arxitektura:** Client–Server · Modulli Monolit (`Node.js` + `HTML5/CSS3/JS` + `JSON Store`)  
**Dizayn uslubi:** 1990-yillar Retro Ishchi Stoli (Windows 95 / Netscape uslubi)  
**Demo versiyasi:** `v1.0.0`

## Havolalar
- **Jonli sayt (GitHub Pages):** https://abulqosimjonovhumoyun30-oss.github.io/p10-markaz96/
- **GitHub repozitoriy:** https://github.com/abulqosimjonovhumoyun30-oss/p10-markaz96

---

## 1. Muammo va Loyiha Maqsadi
O‘quv markazi yangi o‘quvchilarni joylashtirishda **dars vaqti**, **o‘qituvchi** va **bo‘sh o‘rinlarni** birga hisobga oladi. O‘quvchi guruh o‘zgarganida amaldagi jadvalni aniq ko‘rishi, har ikkala o‘qituvchi esa yangilangan o‘quvchilar ro‘yxatini darhol ko‘rishi kerak.

### Birinchi Reliz Ko‘lami
- **1 ta kurs:** `WEB-101` — *Web Dasturlash Asoslari (HTML, CSS, JS)*
- **2 ta guruh:**
  - `AM-101` — Ertalabki guruh (`09:00 – 11:00`, `101-xona`, O‘qituvchi: `Dilshod Karimov`, sig‘im: `5`)
  - `PM-204` — Kechki guruh (`18:30 – 20:30`, `204-xona`, O‘qituvchi: `Malika Tursunova`, sig‘im: `5`)

## 2. Asosiy Biznes Qoidalari
- **B01 (Takroriy ariza taqiqi):** Bir telefon raqami (`+998...`) bitta kursga takroran ariza yuborsa, sababli xabar bilan rad etiladi va avvalgi ma’lumot o‘chmaydi.
- **B02 (Bo‘sh o‘rin nazorati):** Bo‘sh o‘rin `0` bo‘lgan guruhga yozilish yoki o‘tish rad etiladi va bo‘sh o‘rinli muqobil guruh taklif qilinadi.
- **B03 (Atomar guruh almashtirish va huquqlar):** O‘quvchi ertalabki guruhdan kechki guruhga o‘tganda eski guruhda joy bo‘shaydi, yangisida band bo‘ladi; har ikkala o‘qituvchi va o‘quvchi yangilangan ro‘yxat/jadvalni ko‘radi.

## 3. Ishlatilgan Texnologiyalar va Tillar
- **Frontend:** HTML5, CSS3, JavaScript (ES Modules) — `public/`
- **Backend:** Node.js v26 (`node:http`, Modulli Monolit) — `server.js`, `src/routes/`, `src/rules/`
- **Ma’lumotlar bazasi:** JSON File Store (`src/storage/jsonStore.js` → `data/db.json`)
- **Testlash va CI/CD:** `node:test`, `node:assert`, GitHub Actions (`.github/workflows/ci-cd.yml`)

## 4. Ishga Tushirish va Testlash Tartibi

```bash
# 1. Serverni ishga tushirish
npm start
# Brauzerda ochish: http://127.0.0.1:3010

# 2. Sintaksis va avtomatik testlarni ishga tushirish
npm run check
npm test
```

## 5. Hujjatlar va Diagrammalar
- `docs/index.html` / `docs/P10_UIUX_Prototip.html` — mustaqil interaktiv sayt/prototip
- `docs/architecture.svg` — Modulli monolit komponentlar va ma’lumot oqimi
- `docs/wireframes.svg` — W01–W06 interfeys sxemalari
- `docs/cicd.svg` — CI/CD va rollback modeli
