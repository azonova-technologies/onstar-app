# OnStar Brand Guidelines

## About this guide

This is the single brand book for product, design, and agents building OnStar. Visual tokens live in `src/constants/theme.ts` and are summarised in `DESIGN.md`. Strategic DNA lives in this `brand/` package. If code and this guide disagree, update both — do not invent a third palette.

---

## Part 1 — Brand foundation

**Mission** — Put studio-feeling short drama in anyone’s pocket, under one clear star, without turning the UI into noise.

**Vision** — The default night-time destination for vertical micro-drama: cinematic, bingeable, unmistakable.

**Values** — Story first · Respect the thumb · One visual world · Earn the next episode · Dark by design

**Personality** — Cinematic, intimate, swift, magnetic, confident

**Positioning** — Accessible-premium vertical short-drama streaming: dark cinema stage, blue-star identity, VIP for unlocks — not a loud social feed and not a generic purple OTT skin.

---

## Part 2 — Visual identity

### Logo

- **Primary (full)** — `brand/assets/onstar-logo.png` — 3D play-triangle + six-point star.
- **App mark** — `assets/brand/onstar-mark-96.png` (and larger marks in `assets/brand/`).
- **Wordmark component** — `src/components/ui/Wordmark.tsx` — On (Paper) + Star (Glacier); optional mark.
- **Clear space** — ≥ ¼ of mark width on all sides.
- **Minimum size** — Mark ≥ 24px digital; full logo ≥ 48px.
- **Incorrect usage** — Don’t stretch; don’t recolour star to gold/red; don’t add drop shadows; don’t place full 3D logo on busy posters without a Charcoal plate; don’t outline; don’t rotate beyond subtle motion in approved splash only.

### Color palette

#### Primary

| Name | Hex | RGB | Role |
|------|-----|-----|------|
| Charcoal | `#16181A` | 22, 24, 26 | Background / void |
| Harbor | `#3368A0` | 51, 104, 160 | Primary accent / CTA |
| Glacier | `#66A3BF` | 102, 163, 191 | Accent text / icons / focus |
| Seafoam | `#C8DFDB` | 200, 223, 219 | Soft accent / calm chrome |
| Paper | `#F2EFE7` | 242, 239, 231 | Primary text / logo cream |

#### Product chrome (charcoal — not navy page fills)

| Hex | Role |
|-----|------|
| `#1A1C1E` | Raised surface / `backgroundElement` |
| `#222528` | Selected surface |
| `#2A2E32` | Higher surface / border tone |

#### Extended (kept)

| Hex | Role |
|-----|------|
| `#0A1A2F` | Deep navy (poster/genre art only — never page chrome) |
| `#12294A` | Genre tile neighbour |
| `#1E4370` | Harbor pressed / accent neighbour |
| `#4A9E9F` | Teal support |
| `#93C7C3` | Light teal |
| `#E3DCCD` | Warm cream alt |
| `#5B6B7A` | Slate tertiary |
| `#D9A76A` | VIP / Hot gold |

#### Skipped (too close to primary)

`#4F8CC9`, `#DFEBF1` — use Glacier / Seafoam instead.

#### Semantic tags

See `identity.md` §03 — coral, terracotta, honey, sage, lavender, rose triads for genre/status only.

**Accessibility** — Paper on Charcoal for body; Glacier for interactive text on dark; Harbor fills with Paper/white label text (≥ AA). Focus ring on web: Glacier.

### Typography

**Product UI (mandatory):** Quicksand for every shell surface — wordmark type, nav, rail titles, heroes in-app, body, captions, buttons.

| Level | Typeface | Weight | Size (app) | Usage |
|-------|----------|--------|------------|-------|
| Display / Title 1–2 | Quicksand | 700 | 34–20 | Heroes, section titles, wordmark type |
| Title 3 | Quicksand | 600 | 17 / 22 | Subheads |
| Body | Quicksand | 400–600 | 15 / 22 | UI copy |
| Caption / micro | Quicksand | 500–600 | 13–11 | Meta, chips |
| Button | Quicksand | 600 | 16 / 20 | CTAs |
| Marketing italic | Castoro | italic | as needed | Taglines, brand essays (off-shell) |
| Legal / long serif | Noto Serif | 400 | 15+ | Policies |

**Fallbacks** — Quicksand → system-ui.

### Imagery

Night cinema, cool grade, warm skin, emotional close-ups. Scrims from `theme.ts` keep type readable.

### Iconography

**Library (mandatory):** `lucide-react-native` only — see `.cursor/rules/icons-lucide.mdc`. Rounded line icons; active / liked / saved = Glacier (or semantic) fill. No skeuomorphic gold icons except VIP. No `@expo/vector-icons` / Phosphor / hand-drawn View borders for product UI.

---

## Part 3 — Verbal identity (essentials)

- Speak like a sharp friend who loves drama, not a corporate OTT.
- Short sentences in UI. Verbs first: “Continue”, “Unlock episode”, “Save”.
- Never “utilize”, “synergy”, “content ecosystem”.
- Empty states explain what happened and offer one next step.

Full voice: `brand/voice.md`.

---

## Part 4 — Application

| Surface | Rule |
|---------|------|
| Product UI | Tokens only from `src/constants/theme.ts` |
| DESIGN.md | Human-readable mirror of tokens |
| Agents / Cursor | Read `brand/` before visual or copy work |
| New features | Match Charcoal stage + Harbor CTA + Quicksand/Noto hierarchy |
| VIP | Honey gold only |
| Genre chips | Semantic tag triads |

---

## Part 5 — Do / Don’t

**Do** — Dark-only; one blue family for brand; cream text; star mark consistent; Quicksand UI + serif display.

**Don’t** — Light theme; purple page chrome; Harbor for tiny text; gold primary buttons; invent new hexes in screens; swap fonts per screen.
