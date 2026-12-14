# OnStar — Visual Identity Brief

## 01 — Identity strategy statement

OnStar is a dark cinema for the thumb: charcoal void, cool blue light, one star that means “play / watch / belonging.” Every surface should feel like a night theatre — not a dashboard, not a social feed. Blues and charcoal are mandatory and primary; warmer cream and soft mint exist only as breath and contrast so the star and posters stay the heroes. Teal and honey appear as supporting cast (secondary accent, VIP), never competing with the logo blues. The mark is a rounded play-triangle cradling a six-point star — geometry that says motion and destiny in one glyph.

## 02 — Logo direction

**Primary mark** — 3D interlocking rounded triangle (play wedge) in cream / mid-blue / cyan segments, bright blue six-point star in the negative space. Source: `brand/assets/onstar-logo.png` (also `public/OnStarTV/OnStar Logo..png`). App lockup uses the flat/mark export at `assets/brand/onstar-mark-96.png` beside the wordmark.

**Wordmark** — “On” in warm off-white (`#F2EFE7`), “Star” in accent-text blue (`#66A3BF`). Never all-caps; never outline; never rainbow.

**Character** — Magnetic, slightly precious, cinematic. Constructed geometry with soft corners — not hand-drawn, not neon cyberpunk.

**Avoid** — Violet/purple gradients, flat generic play buttons, drop shadows under the mark, stretching the triangle, recolouring the star to gold or red, placing the full 3D logo on busy poster art without a dark plate.

**References (qualities only)** — Apple TV+ (quiet dark frame), Paramount+ mountain simplicity (one symbol = the brand), Discord Clyde sharpness (readable small).

## 03 — Color palette

### Primary (mandatory — always on stage)

| Role | Name | Hex | Use |
|------|------|-----|-----|
| Void / charcoal | Charcoal | `#16181A` | App background, scrims base, splash |
| Brand blue | Harbor | `#3368A0` | Primary buttons, selected chips, active states |
| Sky blue | Glacier | `#66A3BF` | Links, icons on dark, “Star” in wordmark, focus rings |
| Mist | Seafoam | `#C8DFDB` | Soft chips, subtle borders, calm secondary text accents |
| Cream | Paper | `#F2EFE7` | Primary text on dark, cream bar of the logo, light-on-dark labels |

**Palette type** — Analogous cool (charcoal → navy → blue → cyan mist) with one warm cream complement from the logo.

### Extended (same family — use for depth & accents)

Keep these; they deepen the primary story without introducing a new hue family:

| Hex | Role |
|-----|------|
| `#0A1A2F` | Deep navy surface (below charcoal bloom) |
| `#12294A` | Raised navy / selected rows |
| `#1E4370` | Strong navy border / pressed blue neighbour |
| `#4A9E9F` | Teal support (progress, “live/stream” moments) |
| `#93C7C3` | Light teal (tags, soft fills with seafoam) |
| `#E3DCCD` | Warm cream alt (sheets that need paper feel; skip if `#F2EFE7` already does the job) |
| `#5B6B7A` | Slate (tertiary text, disabled chrome) |
| `#D9A76A` | Honey gold — **VIP / Hot only** (never brand CTAs) |

**Skipped as redundant to primary** — `#4F8CC9` (too close to Glacier), `#DFEBF1` (too close to Seafoam). Prefer Harbor / Glacier / Seafoam instead.

### Semantic tag families (genre chips, status, alerts)

| Family | Dark (tag bg) | Mid (icons/badges) | Light (tag text) |
|--------|---------------|--------------------|------------------|
| Red · coral | `#6B342E` | `#C76257` | `#EACFCC` |
| Orange · terracotta | `#6B462E` | `#C78457` | `#EAD8CC` |
| Yellow · honey | `#6B592E` | `#C7A557` | `#EAE1CC` |
| Green · sage | `#2C5E49` | `#4EA682` | `#CDE5DB` |
| Purple · lavender | `#43346F` | `#846EC4` | `#D8D1EA` |
| Pink · rose | `#6B2E47` | `#C75785` | `#EACCD9` |

Purple/lavender is **tag-only** — never page chrome or primary CTAs (avoids “AI purple” skin).

### Usage rules
- Screens read colour only from `src/constants/theme.ts` — no hex literals in features.
- Primary CTA = Harbor fill + Paper/`onAccent` text.
- Small blue text/icons on dark = Glacier (`accentText`), not Harbor.
- VIP/Hot = honey gold `#D9A76A` and its gradient — never Harbor blue.
- Liked heart = rose mid `#C75785`; destructive = coral mid / dark.
- Contrast: Paper on Charcoal for body; Glacier for interactive text; never Harbor for ≤14px text on Charcoal.

## 04 — Typography

| Role | Face | Why |
|------|------|-----|
| UI / body / buttons | **Quicksand** (300–700) | Soft geometric sans; matches rounded triangle logo; readable on phone |
| Display / heroes / series titles | **Noto Serif Display** | Editorial cinema posters; contrast to rounded UI |
| Long-form / legal / serif body | **Noto Serif** | Same family as display; quieter optical size |
| Alternate display (marketing/web moments) | **Castoro** | Classic bookish italic for taglines and brand essays |

**Hierarchy (app)** — Display/title → Noto Serif Display; title3/body/caption/button → Quicksand.

**Avoid** — Plus Jakarta / Inter going forward (legacy until migrated); Inter-like generic SaaS stacks; ultra-condensed display; comic or script faces.

## 05 — Imagery & photography

**Aesthetic** — Cinematic night: faces half-lit, rain, neon bleed into charcoal, poster crops tight on emotion. Saturation pulled toward cool blues; skin stays warm.

**Avoid** — Overexposed daylight stock, purple grade overlays, collage UI frames, fake 3D device mockups with white bezels.

## 06 — Iconography

Lucide-style line icons, 1.5–2px stroke, rounded joins to echo the logo triangle. Filled only for selected/tab active (Harbor or Glacier). Genre tiles may use soft filled shapes from the semantic families.

## 07 — Design principles

1. **One stage** — Charcoal void first; lift with navy layers, never with white cards.
2. **One star** — Harbor/Glacier for brand action; gold for VIP; coral for danger; no fourth “brand” hue.
3. **Poster is the hero** — UI gets out of the way; scrims protect type over art.
4. **Thumb clarity** — 44/48 touch targets, pill CTAs, visible focus (Glacier ring on web).

## 08 — Brand expressions

| Touchpoint | Direction |
|------------|-----------|
| App (iOS/Android/Web) | Dark-only; tokens in `theme.ts`; Wordmark + mark lockup |
| Marketing / splash | Full 3D logo on Charcoal; Castoro or Noto Serif Display headline |
| Social avatar | Mark-only on Charcoal or Harbor plate |
| VIP upsell | Honey gold gradient, never blue |
| Admin | Same primary blues; denser Quicksand UI |
