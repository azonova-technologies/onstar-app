# Third-party notices

Everything below is bundled in, or used to build, the OnStar app. Licences are checked against each package's own `package.json` or the upstream project on 2026-12-07. Update this file in the same change that adds or removes an item.

## Fonts (SIL Open Font License 1.1)

| Item | Used for | Source | Licence |
|---|---|---|---|
| Plus Jakarta Sans (700, 800) | Display and titles | `@expo-google-fonts/plus-jakarta-sans`; design by Tokotype | SIL OFL 1.1 |
| Inter (400, 500, 600, 700) | Body, buttons, labels | `@expo-google-fonts/inter`; design by Rasmus Andersson | SIL OFL 1.1 |

## Icons

| Item | Source | Licence |
|---|---|---|
| Lucide icons (`lucide-react-native`) | https://lucide.dev | ISC (parts derived from Feather: MIT) |
| Sign in with Apple button | `expo-apple-authentication`, drawn by Apple's own control, used per Apple's guidelines | Apple Human Interface Guidelines |
| Google "G" mark | Official Google brand asset, used per Google's sign-in branding guidelines. **Not added yet** (Phase 3). | Google brand guidelines |

The existing hand-drawn icons in `src/components/icons/` are first-party and are replaced by Lucide as screens are redesigned.

## Libraries added for the design system

| Package | Licence |
|---|---|
| `react-native-svg` | MIT |
| `expo-linear-gradient` | MIT |
| `expo-navigation-bar` | MIT |
| `expo-font` | MIT |
| `lucide-react-native` | ISC |

All other runtime dependencies are listed in `package.json` (Expo, React Native, Supabase client, TanStack Query, Zustand, Reanimated, Gesture Handler, and so on); they are MIT or Apache-2.0 licensed, and a full machine-generated inventory is produced at release time.

## Artwork and sample data

- Posters are generated as gradients and type, or are files supplied by the client. No stock or AI images of real people.
- Sample titles and synopses in `src/features/design-lab/` are invented.
- Existing sample titles in `src/data/mock-*.ts` are invented by the project.

## Reference videos (not licensed for distribution)

The files below are **not assumed to be licensed** for a public or client build. They must stay out of the repository and out of release builds. Current state and where they are used:

| File | Used in |
|---|---|
| `assets/videos/mixkit-101627-vertical-720.mp4` | `src/data/mock-for-you.ts` (sample mode) |
| `assets/videos/mixkit-101411-landscape-720.mp4` | `src/data/mock-for-you.ts` (sample mode) |
| `101627-video-720.mp4`, `12618444_1080_1920_60fps.mp4` (local folder, not in git) | `src/lib/video-source.ts` (`REFERENCE_VIDEO_FILES`), served by `scripts/serve-videos.mjs` |
| Mux public test stream `test-streams.mux.dev/x36xhzz` | `src/data/mock-for-you.ts` (HLS test) |

Status: the two `assets/videos` files are still tracked and bundled; removing them is scheduled for Phase 2 (decision: untrack, keep history).
