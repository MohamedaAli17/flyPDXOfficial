# Handoff: PDX Airport Splash Screen

## Overview
An animated splash screen that plays once when the app loads. Features a Pacific Northwest dawn scene (Mt. Hood, evergreen ridge, mist, glow), a plane taking off with contrail, and the "Fly PDX" wordmark assembling in over PDX-carpet color accents. The animation is ~5 seconds and then hands off to the main app.

## About the Design Files
The bundled HTML files (`Fly PDX Splash.dc.html`, `animations.jsx`, `SplashScene.jsx`) are **design prototypes** — high-fidelity references showing the intended look, motion, and timing. They are **not production code to ship directly**.

To integrate into your codebase:
1. **Study the animation sequence** in the prototype to understand timing, easing, and visual progression
2. **Recreate the splash screen** in your app's existing framework (React Native, Flutter, native iOS/Android, etc.) using your established build patterns and libraries
3. **Reuse the color palette and animation timings** from the design to match intent

## Fidelity
**High-fidelity (hifi)**: This is a pixel-perfect animated prototype. Recreate the visual design, motion curves, colors, and typography as closely as possible in your target environment.

## Animation Sequence

### Timeline (0–5 seconds)

| Time | Event | Duration | Easing |
|------|-------|----------|--------|
| 0.0s | Sky gradient fades in | 0.7s | — |
| 0.2s | Stars twinkle (continuous) | 0.9s–end | sine |
| 0.3s | Glow bloom (behind Mt. Hood) | 1.3s | easeOutCubic |
| 0.4s | Far mountain range (Mt. Hood) slides up | 1.1s | easeOutCubic |
| 0.6s | Mid-range ridge slides up | 1.1s | easeOutCubic |
| 0.8s | Evergreen tree line slides up | 1.0s | easeOutCubic |
| 1.0s | Mist layers drift in | 1.2s | — |
| 1.0s | Plane takes off (lower left → upper right) | 2.1s | easeInOutCubic |
| 1.9s | "FLY" kicker assembles | 0.5s | — |
| 2.0s | "PDX" wordmark letters pop in (staggered) | 3 × 0.16s offset, 0.55s each | easeOutBack |
| 2.55s | PDX-carpet accent bars sweep out (5 colors) | 5 × 0.07s offset, 0.45s each | easeOutCubic |
| 3.0s | Tagline fades in | 0.6s | — |
| 3.3s | Pulsing loader appears | 0.5s | — |
| ~5.0s | **Splash ends; hand off to main app** | — | — |

### Layer Order (back to front)
1. Sky gradient
2. Stars (twinkling)
3. Glow bloom (radial)
4. Far mountain range (Mt. Hood detail)
5. Mid-range ridge
6. Near evergreen tree line
7. Mist layers (drifting)
8. Plane + contrail
9. Vignette (soft edges)
10. Logo, kicker, wordmark, accent bars, tagline, loader

## Layout & Dimensions

**Canvas**: 1080px (W) × 1920px (H) — **9:16 portrait**

**All elements are positioned absolutely within this 1080×1920 canvas.**

### Sky & Background
- **Position**: Full bleed (0, 0, 1080, 1920)
- **Gradient**: 
  - Top (0%): `#080c28` (midnight blue)
  - 46%: `#2a1a54` (deep purple)
  - 74%: `#7a2d6e` (magenta-purple)
  - 90%: `#e0577f` (warm magenta)
- **Stars**: Scattered points at y < 1300px, twinkling (opacity pulse ~0.4–1.0, sin-wave)

### Mountains & Scenery

**Horizon line**: y = 1300px

**Far range (Mt. Hood)**:
- Slides up from y +90px (off-screen) to y 0 over 1.1s (start 0.4s)
- Polygon shape simulating Mt. Hood peak + base ridge
- Color: `#3a2b66` (deep purple-brown)
- Snow highlight on peak: `#cdbceb` (pale lavender), opacity 0.5–0.92

**Mid-range ridge**:
- Slides up from y +70px (off-screen) to y 0 over 1.1s (start 0.6s)
- Gentle wavy polygon
- Color: `#1f1746` (dark purple)

**Near evergreen tree line**:
- Slides up from y +60px (off-screen) to y 0 over 1.0s (start 0.8s)
- Solid base fill + individual tree shapes (triangles)
- Color: `#060a20` (near black)
- ~20 trees across the width, heights 120–270px, widths 44–70px, pseudo-randomly positioned

**Mist layers**:
- 3 soft circular gradient blurs at y 1180–1290
- Colors: `rgba(206, 225, 235, 0.35–0.45)` (cool white with transparency)
- Blur: 14px; gentle horizontal drift (sin/cos waves, ±60–80px)

### Plane & Contrail

**Position**: Starts at (150, 1470) → (1190, 330) over 2.1s (start 1.0s)

**Plane body**:
- SVG polygon (fuselage, wings, tail)
- Size: ~74×42px
- Colors: white fuselage, pale gray/blue wings

**Contrail**:
- Starts behind the nose, length grows from 20px → 470px
- Linear gradient: transparent left → white right
- Blur: 1.5px
- Opacity: 0.55 ramp-up + 0.9 max

**Rotation**: Angle from (150, 1470) to (1190, 330) ≈ 59° (computed per frame)

### Logo & Wordmark

**Container**: Centered horizontally, y = 1380px

**"FLY" kicker**:
- Font: Archivo, 900 weight, 58px
- Color: `#34d6c6` (teal/cyan)
- Letter-spacing: 0.62em
- Text-shadow: `0 0 24px rgba(52, 214, 198, 0.45)`
- Entrance: Slides up + fades in over 0.5s (start 1.9s)
- Opacity curve: 0 → 1

**"PDX" wordmark**:
- Font: Archivo, 900 weight, **340px** (very large)
- Color: `#ffffff` (white)
- Letter-spacing: −0.02em
- Line-height: 0.92
- Text-shadow: `0 12px 50px rgba(0,0,0,0.45)`
- Each letter (P, D, X) enters staggered:
  - P: start 2.0s, duration 0.55s
  - D: start 2.16s, duration 0.55s
  - X: start 2.32s, duration 0.55s
  - Easing: easeOutBack (slight overshoot)
  - Transform: Scale 0.6 → 1.0, translateY 60px → 0px
  - Opacity: 0 → 1 (overshoot to 1.4, clamped to 1.0)

**Accent bars** (PDX-carpet colors):
- 5 colored bars in a horizontal row, y = 1500px (below wordmark)
- Gap between bars: 12px
- Height: 12px, border-radius: 6px
- Colors (left to right):
  1. `#34d6c6` (teal)
  2. `#e0218a` (magenta)
  3. `#7b4fd0` (purple)
  4. `#e0577f` (ember/coral)
  5. `#0e8f8f` (deep teal)
- Each bar animates width: 0 → 56px (staggered, 0.07s offset)
- Box-shadow glow matching bar color

**Tagline**:
- Font: Archivo, 500 weight, 46px
- Color: `rgba(255, 255, 255, 0.82)`
- Letter-spacing: 0.01em
- y = 1540px (below accent bars)
- Entrance: Fades in + slides up 14px over 0.6s (start 3.0s)
- Text: "Find your gate. Find your plate."

### Loader (pulse animation)

**Position**: Centered horizontally, y = 1812px (bottom)

**3 circles** (0.4s–0.6s stagger):
- Width/height: 18px, border-radius: 50%
- Colors: `#34d6c6` (teal), `#e0218a` (magenta), `#7b4fd0` (purple)
- Opacity pulse: sine wave @ 4.2 rad/s (0.4 → 1.0)
- Scale pulse: 0.7 → 1.1
- Box-shadow glow matching color
- Appears at start 3.3s, fades in over 0.5s

## Color Palette

| Use | Color | Hex |
|-----|-------|-----|
| Sky top | Midnight blue | `#080c28` |
| Sky mid | Deep purple | `#2a1a54` |
| Sky low | Magenta-purple | `#7a2d6e` |
| Glow / Ember | Warm magenta | `#e0577f` |
| Teal accent | Teal / Cyan | `#34d6c6` |
| Teal deep | Deep teal | `#0e8f8f` |
| Magenta accent | Magenta | `#e0218a` |
| Purple accent | Purple | `#7b4fd0` |
| Mt. Hood | Deep purple-brown | `#3a2b66` |
| Mt. Hood snow | Pale lavender | `#cdbceb` |
| Mid-range | Dark purple | `#1f1746` |
| Trees | Near black | `#060a20` |
| Text | White | `#ffffff` |
| Mist | Cool white | `rgba(206, 225, 235, ...)` |

## Typography

- **Font family**: Archivo (Google Fonts: wght 500, 600, 700, 900)
- **Fallback**: system-ui, sans-serif
- **Line-height**: 1.1 (tight) for wordmark; 1.0 for other elements

## Animations & Easing

### Easing functions used:
- **linear**: constant speed
- **easeOutCubic**: fast start, gentle ease-out (for most elements)
- **easeOutBack**: overshoot (used for wordmark letters popping in)
- **easeInOutCubic**: smooth both directions

### Continuous motion (entire duration):
- **Camera zoom**: Gentle scale-up over 4.8s (1.0 → 1.045) — simulates approaching the scene
- **Star twinkle**: Sine wave @ 2.4 rad/s, opacity 0.4–1.0, phase-offset per star
- **Mist drift**: Separate sin/cos waves on X axis (±60–80px), independent per layer
- **Loader pulse**: Sine wave @ 4.2 rad/s, 3 circles with 0.07s phase offset

## Interactions

**App lifecycle**:
1. **Splash plays once** when app launches (0–5s)
2. **At ~5s**: Animation completes
3. **Transition**: Fade out splash OR directly show main app
4. **No user interaction**: The splash plays automatically; user cannot skip or pause

## Implementation Notes

### For React Native / Flutter / Native:
- Use native animation libraries (CABasicAnimation on iOS, Animated API on Android, etc.)
- Recreate the SVG plane as native shapes or pre-rendered frames
- Implement the timeline using scheduled callbacks or frame-based animation
- Persist playback state in `localStorage` or equivalent (optional, for dev preview)

### For Web (React):
- Use the `animations.jsx` engine as a reference for easing and interpolation
- Or: use a library like Framer Motion, React Spring, or plain CSS @keyframes
- Import Google Fonts via `<link>` or `@import`

### For the plane path:
- Compute the angle dynamically: `atan2(330 - 1470, 1190 - 150)` ≈ 59°
- Easing: easeInOutCubic over 2.1s

### Color & feel:
- The glow and mountain fog should feel like dawn breaking over the Cascades
- Emit soft box-shadow halos on glowing text and loader for depth
- Subtle vignette (dark edges) keeps focus on the center

## Handling auto-play in different environments

### Web:
```html
<!-- Splash plays immediately on page load -->
<SplashScreen autoplay={true} onComplete={() => {
  // Transition to main app
  showMainApp();
}} />
```

### React Native:
```js
useEffect(() => {
  const timer = setTimeout(() => {
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  }, 5000); // 5s animation duration
  return () => clearTimeout(timer);
}, []);
```

### Native iOS (SwiftUI):
```swift
ZStack {
  SplashView()
    .onAppear {
      DispatchQueue.main.asyncAfter(deadline: .now() + 5.0) {
        // Transition to main content
      }
    }
}
```

## Files in this handoff

- `Fly PDX Splash.dc.html` — Main splash screen Design Component (entrypoint)
- `animations.jsx` — Timeline animation engine (reference for easing/interpolation logic)
- `SplashScene.jsx` — Scene composition (mountains, plane, logo, loader)
- `README.md` — This document

## Next Steps

1. **Review the prototype** in `Fly PDX Splash.dc.html` to see the full animation
2. **Extract timings, colors, and easing curves** from this README
3. **Implement in your target framework** (React, React Native, Flutter, native, etc.)
4. **Test on the target device** to ensure smooth 60fps playback
5. **Adjust durations or easing** if needed based on app load time expectations
