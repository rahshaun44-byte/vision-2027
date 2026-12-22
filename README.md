# 2027 — Proof, Not Promises.

An interactive, local-first **2027 Vision Board** built with ChatGPT for the **Handshake × OpenAI 2027 Vision Board Challenge**.

Every tile pairs a 2027 scene with a concrete **Proof Check** — the observable evidence that shows the milestone actually happened. The board runs 100% client-side with zero cloud telemetry.

## Features

- **Editorial 4-Column Bento Grid:** Deep obsidian (`#101311`), brushed brass (`#C5A46D`), warm paper ink (`#F2F0E8`), and emerald (`#63C995`), pairing *Newsreader* with *IBM Plex Sans* and *IBM Plex Mono*.
- **Interactive Proof Gate (Tile 03 — *No Record, No Execution*):** Expand `Inspect the Proof →` to run three fail-closed scenarios (`Allowed Call`, `Denied Call`, and `Unwritable Journal`) with live browser-side SHA-256 receipt digests.
- **3 Views:** Switch between `Editorial Grid`, `Freeform Canvas` (pointer drag-and-drop with saved positions), and `Phone Preview` (9:16 lock-screen preview).
- **Remix / Edit Mode:** Edit any tile, upload your own photos, add new 2027 goals, or export/import JSON snapshots — saved locally in `localStorage`.
- **1-Click PNG Export:** Client-side canvas exports for both a **16:9 cover / desktop PNG** (`1600×900`) and a **9:16 phone wallpaper PNG** (`1080×1920`).
- **Obsidian / Archival Paper Theme Toggle** and full `prefers-reduced-motion` support.

## Built with ChatGPT

Co-created on a free ChatGPT account:
1. Structured design sessions defined the 4-column Bento hierarchy (Tile 03 anchored at `2×2`), the obsidian/brass/emerald CSS palette, the *Newsreader* + *IBM Plex Sans* font pairing, and the Proof Gate interaction concept.
2. Image generation produced **3 bespoke editorial plates** in ChatGPT:
   - `assets/vision-2027-chatgpt.jpg` — Cover key visual & Tile 04 (*Community Release v1.0*)
   - `assets/tile-03-proof-gate.jpg` — Tile 03 hero (*No Record, No Execution*)
   - `assets/tile-01-developer-gate.jpg` — Tile 01 (*Default-Deny Becomes Normal*)

## Scope & Honesty Note

The interactive Proof Gate in this web app is an illustrative client-side model of [Deadstop](https://github.com/rahshaun44-byte/deadstop)'s fail-closed design, not a claim that any deployment has passed a full security assessment. Third-party verification currently referenced is ChalkBadger [`ASSAY-2026-0001`](https://assay.chalkbadger.com/assays/ASSAY-2026-0001/), which covers `deadstop wrap` in front of an MCP server on `v0.1.4` (`deadstop hook`, hash-chained journal/checkpoints, and glob rules are outside that assay).

## Local Preview

```bash
python3 -m http.server 8000
# Open http://127.0.0.1:8000
```

## License

Editorial board code and layout: Apache-2.0.
