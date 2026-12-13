# Rightly Dividing — 율법과 은혜의 비교

Next.js app that compares Moses’ law and Paul’s gospel of grace across categories (이해도, 실행력, 결과, 상벌).

> **Note:** This is a **Next.js** app (default port **3000**), not Vite. Opening `http://127.0.0.1:5173` will show `ERR_CONNECTION_REFUSED` unless something else is listening there.

## Run locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

Optional host/port:

```bash
npm run dev -- -H 0.0.0.0 -p 3000
```

Production:

```bash
npm run build
npm start
```

## Interactions

- **Category cards** — click to filter the comparison grid; click again (or “전체 비교 보기”) to clear the filter.
- **Comparison cards** — click to open a full-screen detail dialog; close with the × button, backdrop click, or Escape.

## Bible study video studio

[Rightly Dividing Bible Study Studio](bible-study-studio/README.md) is a standalone workflow for turning Scripture notes into narrated, captioned studies. Its first study uses 2 Timothy 2:14–18 (KJV) to introduce the app’s four law-and-grace topics. English and Korean scripts are included; the English pilot renders offline.
