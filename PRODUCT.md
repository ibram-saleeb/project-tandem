# Product Context — Project Tandem

## What It Is
Project Tandem is a free, 100% local-first household financial clarity web app (PWA) and Android Trusted Web Activity (TWA) built for Australian dual-income couples, families, and prospective property buyers.

## Core Audience & Moment of Use
- **Audience**: Australian couples managing shared post-tax income, household bills, superannuation salary sacrifice, HECS/HELP repayments, mortgage offsets, and property purchase planning without sharing bank credentials.
- **Mode of Use**: **Operate & Read** — calm monthly "money dates" on desktop (`1280×800`) and quick mobile checks (`390×844`). Precision, restraint, legibility, and zero visual clutter matter more than hype or decoration.

## Product Truths & Guardrails
- **100% Local-First / Zero Backend**: All household data stays in `localStorage` on the user's device. Zero user accounts, zero bank logins, zero analytics trackers, zero external runtime APIs.
- **FY 2026-27 Statutory Australian Engine**: All tax, Medicare levy, HECS/HELP, Super Guarantee (12%), concessional cap ($32,500), offset amortization, and 8-state stamp duty figures come deterministically from `src/config/atoTaxConfig.ts`, `src/config/stampDutyConfig.ts`, and pure domain calculators.
- **ASIC / TPB General Information Safe Harbor**: Neutral calculator only. Never provide personal financial, superannuation, credit, or tax advice; never gamify superannuation or tax strategies.
- **Brand Hygiene**: Always use `"Project Tandem"` publicly (avoid standalone `"Tandem"`).
- **Platform Billing Parity**: Web-only Lifetime Pro (`A$19.99` AUD GST-inclusive one-time) is staged behind default-off feature flags while Google Play Production Access is under review. Android TWA stays 100% free with zero Stripe UI (`isAndroidTwaContext()`).

## Aesthetic Direction (Pinned)
- **Editorial Warm Paper** (Light) and **Editorial Forest-Obsidian** (Dark) — inspired by Mercury × Monarch Money × Financial Times Wealth.
- Matte tactile surfaces, serif editorial display headings (`Newsreader`), clean sans body (`Plus Jakarta Sans`), and tabular monospace figures (`IBM Plex Mono`).
- No purple/neon gradients, no glassmorphic SaaS clichés, no emojis as UI icons, and no exclamation marks or em dashes in UI prose.
