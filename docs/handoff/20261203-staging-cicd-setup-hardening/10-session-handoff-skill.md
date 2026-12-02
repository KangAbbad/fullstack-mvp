# Task 10: Create session-handoff Skill

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Membuat skill baru `session-handoff` di `plugin/skills/session-handoff/` untuk menyusun handoff prompt bersih ke sesi baru berdasarkan seluruh pasangan percakapan sesi aktif yang dikonfirmasi secara interaktif oleh pengguna melalui `ask_question`.

## Context & Constraints

- Ekstraksi kandidat poin **wajib berbasis seluruh pasangan percakapan** (`user` + `assistant`) secara menyeluruh dari awal sampai akhir sesi, tanpa penyaringan atau penghapusan topik berdasarkan judgement agent.
- Jika sesi panjang atau konteks sudah terkompaksi, skill wajib mengarahkan agent membaca `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` agar seluruh pasangan percakapan tetap lengkap.
- Seluruh garis besar atau inti tiap pasangan percakapan wajib disajikan ke pengguna melalui built-in `ask_question` (`is_multi_select: true`, dipecah per batch bila jumlahnya banyak agar mudah dipindai) supaya pengguna memilih sendiri poin mana yang dibawa ke sesi baru.
- Ikuti prinsip *Principle-Governed Scaffolding* (pisahkan **Explicit Invariants**, **Adaptive Principles**, dan **Labeled Illustrative Examples**) serta batas Antigravity (`<= 24000` bytes body, frontmatter YAML valid dengan `name` dan `description`).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/skills/session-handoff/SKILL.md`
- `plugin/skills/session-handoff/resources/prompt-template.md`
- `plugin/README.md`

## Implementation Steps

1. Buat `plugin/skills/session-handoff/SKILL.md` dengan frontmatter YAML (`name: session-handoff`, `description` yang jelas kapan skill diaktifkan) dan alur kerja 3 langkah:
   - **Step 1 (Exhaustive Turn-Pair Extraction):** Ambil semua pasangan percakapan sesi aktif (baca `transcript.jsonl` bila sesi panjang atau sudah terkompaksi), ringkas garis besar atau inti tiap pasangan secara kronologis dan objektif tanpa menyensor poin lewat judgement agent; kumpulkan juga state workspace aktual yang relevan (`git status`, branch atau worktree aktif, issue/PR terkait).
   - **Step 2 (Mandatory User Confirmation via `ask_question`):** Tampilkan seluruh daftar poin potensial ke pengguna menggunakan `ask_question` (`is_multi_select: true`, dikelompokkan per batch bila poin banyak) agar pengguna memilih poin yang wajib masuk ke handoff prompt, ditambah konfirmasi langkah pertama atau tujuan sesi baru bila belum eksplisit.
   - **Step 3 (Build Clean Handoff Prompt):** Susun satu blok markdown siap salin mengikuti `resources/prompt-template.md` hanya dari poin-poin terpilih pengguna dan delta state workspace terkait.
   - Cantumkan **Explicit Invariants**: `NEVER` menyaring atau membuang pasangan percakapan sebelum konfirmasi pengguna; `NEVER` menyertakan secret, token, password, atau stack trace mentah; `NEVER` menyalin ulang aturan global `AGENTS.md`.
2. Buat `plugin/skills/session-handoff/resources/prompt-template.md` berisi struktur 5 bagian (*Objective*, *Current Technical State*, *Confirmed Key Points & Locked Decisions*, *Pitfalls / Avoid*, *Immediate First Action*) dengan label eksplisit bahwa seluruh contoh di dalamnya bersifat ilustratif dan harus diadaptasi ke proyek aktif.
3. Daftarkan `session-handoff` di `plugin/README.md` pada bagian *Bundled Skills -> Workflow & Orchestration*.

## Acceptance Criteria

- [ ] `plugin/skills/session-handoff/SKILL.md` memiliki frontmatter YAML valid, ukuran `<= 24000` bytes, mewajibkan ekstraksi seluruh pasangan percakapan (termasuk membaca `transcript.jsonl` bila perlu) tanpa pre-filtering judgement agent, dan mewajibkan konfirmasi lewat `ask_question`.
- [ ] `plugin/skills/session-handoff/resources/prompt-template.md` tersedia dan menandai seluruh contoh sebagai ilustratif.
- [ ] `plugin/README.md` mencantumkan `session-handoff`.
- [ ] `npm run test:plugin`, `node scripts/lint-docs.mjs`, dan `npm run test:docs` lulus seluruhnya.

## Verification

```bash
npm run test:plugin
node scripts/lint-docs.mjs
npm run test:docs
```
