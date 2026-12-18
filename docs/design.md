# tweakcn.com — Exact Design System & UI Specification

> Extracted via **REA** (`capture_browser_scenario` + `export_web_scripts`) from live browser captures of `https://tweakcn.com/` (Light & Dark modes at `1440×900`) and `https://tweakcn.com/editor/theme`.
>
> **Provenance (Observed Artifacts):**
> - Primary capture Evidence ID: `ev_a388f4a29aea492e498a5f7764d9c69708ae0c39a3a6b28ed1f71625c10d3296`
> - Exported scripts manifest Evidence ID: `ev_c1f7db661d6a58ee3aa3aa6330c592b73ffce280c1049d659112655e320f17cc`
> - Compiled CSS asset: `/_next/static/chunks/f715b70c7608d5c7.css?dpl=dpl_E1vvek2VXVojAt6W49JiTrGaAJu2` (`246,570` bytes, SHA-256 `303d7beffe6d...`)
> - SSR HTML (`54,091` bytes, SHA-256 `d6316d4afde6...`), Light DOM (`398,705` bytes), Dark DOM (`398,429` bytes), Editor DOM (`486,689` bytes)

---

## 1. Visual Identity & Architectural Philosophy

**tweakcn** is a high-contrast, monochrome-anchored developer tool and visual theme studio built on **Next.js (App Router)**, **Tailwind CSS v4** (`@layer base` / CSS custom properties / OKLCH & HSL tokens), **shadcn/ui** (`data-slot` primitives on Radix UI), and **Motion / Framer Motion** scroll & marquee animations.

Key aesthetic pillars:
1. **Achromatic Editorial Canvas:** Pure white (`hsl(223.8136 -172.5242% 100.0000%)` / `#ffffff`) in light mode and near-black (`hsl(223.8136 0.0000% 3.9388%)` / `#0a0a0a`) in dark mode, with subtle neutral surfaces (`98%` / `96%` light, `9%` / `14.9%` dark) so user-previewed themes and colorful preset pills stand out without UI chrome fighting them.
2. **Mixed Sans + Italic Serif Display Voice:** Geometric/system sans-serif headlines paired with italic serif accents (`font-serif italic`) on key emotional words (*"Perfect"*, *"developers"*, *"Seconds"*).
3. **Subtle Architectural Grid & Radial Vignettes:** Low-opacity (`#80808012`) `24px × 24px` CSS background grid masked with an elliptical fade (`radial-gradient(ellipse 60% 50% at 50% 0%, #000 70%, transparent 100%)`), plus soft radial `--primary` glows (`3%` opacity) behind sections.
4. **Live Theme Injection Architecture:** The active theme's CSS custom properties are written inline onto `<html style="...">` and toggled via `.dark` class on `<html>` with a **View Transitions API** circular clip-path reveal centered at the click coordinates (`--x`, `--y`).

---

## 2. Exact Design Tokens (`<html style="...">`)

Because tweakcn applies themes dynamically on `<html>`, all semantic tokens live directly on `:root` / `<html style="...">` and swap when `.dark` is toggled.

### 2.1 Light Mode Tokens (`<html lang="en">`)

| Token | Exact Value | Approximate Hex / Role |
| :--- | :--- | :--- |
| `--background` | `hsl(223.8136 -172.5242% 100.0000%)` | `#ffffff` — Page background |
| `--foreground` | `hsl(223.8136 0.0000% 3.9388%)` | `#0a0a0a` — Primary text |
| `--card` | `hsl(223.8136 -172.5242% 100.0000%)` | `#ffffff` — Card surface |
| `--card-foreground` | `hsl(223.8136 0.0000% 3.9388%)` | `#0a0a0a` — Card text |
| `--popover` | `hsl(223.8136 -172.5242% 100.0000%)` | `#ffffff` — Popover surface |
| `--popover-foreground` | `hsl(223.8136 0.0000% 3.9388%)` | `#0a0a0a` — Popover text |
| `--primary` | `hsl(223.8136 0.0000% 9.0527%)` | `#171717` — Primary buttons, brand accent |
| `--primary-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` — Text on primary |
| `--secondary` | `hsl(223.8136 0.0002% 96.0587%)` | `#f5f5f5` — Secondary pills/buttons |
| `--secondary-foreground` | `hsl(223.8136 0.0000% 9.0527%)` | `#171717` — Text on secondary |
| `--muted` | `hsl(223.8136 0.0002% 96.0587%)` | `#f5f5f5` — Muted containers (`bg-muted/20`, `bg-muted/35`) |
| `--muted-foreground` | `hsl(223.8136 0.0000% 45.1519%)` | `#737373` — Subtitles, nav links, captions |
| `--accent` | `hsl(223.8136 0.0002% 96.0587%)` | `#f5f5f5` — Hover/active fill |
| `--accent-foreground` | `hsl(223.8136 0.0000% 9.0527%)` | `#171717` — Text on accent |
| `--destructive` | `hsl(351.7303 123.6748% 40.5257%)` | Deep crimson — Destructive states |
| `--destructive-foreground` | `hsl(223.8136 -172.5242% 100.0000%)` | `#ffffff` — Text on destructive |
| `--border` | `hsl(223.8136 0.0001% 89.8161%)` | `#e5e5e5` — Default border |
| `--input` | `hsl(223.8136 0.0001% 89.8161%)` | `#e5e5e5` — Input border |
| `--ring` | `hsl(223.8136 0.0000% 63.0163%)` | `#a1a1a1` — Focus ring (`ring-[3px] ring-ring/50`) |
| `--chart-1` | `hsl(211.7880 101.9718% 78.6759%)` | Soft sky blue |
| `--chart-2` | `hsl(217.4076 91.3672% 59.5787%)` | Bright blue (`#3b82f6` range) |
| `--chart-3` | `hsl(221.4336 86.3731% 54.0624%)` | Royal blue |
| `--chart-4` | `hsl(223.6587 78.7180% 47.8635%)` | Deep cobalt |
| `--chart-5` | `hsl(226.5426 70.0108% 39.9224%)` | Navy indigo |
| `--sidebar` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--sidebar-foreground` | `hsl(223.8136 0.0000% 3.9388%)` | `#0a0a0a` |
| `--sidebar-primary` | `hsl(223.8136 0.0000% 9.0527%)` | `#171717` |
| `--sidebar-primary-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--sidebar-accent` | `hsl(223.8136 0.0002% 96.0587%)` | `#f5f5f5` |
| `--sidebar-accent-foreground` | `hsl(223.8136 0.0000% 9.0527%)` | `#171717` |
| `--sidebar-border` | `hsl(223.8136 0.0001% 89.8161%)` | `#e5e5e5` |
| `--sidebar-ring` | `hsl(223.8136 0.0000% 63.0163%)` | `#a1a1a1` |

### 2.2 Dark Mode Tokens (`<html lang="en" class="dark">`)

| Token | Exact Value | Approximate Hex / Role |
| :--- | :--- | :--- |
| `--background` | `hsl(223.8136 0.0000% 3.9388%)` | `#0a0a0a` — Page background |
| `--foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` — Primary text |
| `--card` | `hsl(223.8136 0.0000% 9.0527%)` | `#171717` — Card surface |
| `--card-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--popover` | `hsl(223.8136 0.0000% 14.9382%)` | `#262626` |
| `--popover-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--primary` | `hsl(223.8136 0.0001% 89.8161%)` | `#e5e5e5` — High-contrast inverted primary |
| `--primary-foreground` | `hsl(223.8136 0.0000% 9.0527%)` | `#171717` — Dark text on inverted primary |
| `--secondary` | `hsl(223.8136 0.0000% 14.9382%)` | `#262626` |
| `--secondary-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--muted` | `hsl(223.8136 0.0000% 14.9382%)` | `#262626` |
| `--muted-foreground` | `hsl(223.8136 0.0000% 63.0163%)` | `#a1a1a1` |
| `--accent` | `hsl(223.8136 0.0000% 25.0471%)` | `#404040` |
| `--accent-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--destructive` | `hsl(358.7594 101.8439% 69.8357%)` | Soft coral red |
| `--destructive-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--border` | `hsl(223.8136 0.0000% 15.5096%)` | `#272727` |
| `--input` | `hsl(223.8136 0.0000% 20.3885%)` | `#343434` |
| `--ring` | `hsl(223.8136 0.0000% 45.1519%)` | `#737373` |
| `--chart-1`..`--chart-5` | Same as light mode (`78.68%` down to `39.92%` blue ramp) | Consistent chart ramp |
| `--sidebar` | `hsl(223.8136 0.0000% 9.0527%)` | `#171717` |
| `--sidebar-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--sidebar-primary` | `hsl(225.3451 84.0953% 48.9841%)` | Vivid blue sidebar accent |
| `--sidebar-primary-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--sidebar-accent` | `hsl(223.8136 0.0000% 14.9382%)` | `#262626` |
| `--sidebar-accent-foreground` | `hsl(223.8136 0.0004% 98.0256%)` | `#fafafa` |
| `--sidebar-border` | `hsl(223.8136 0.0000% 15.5096%)` | `#272727` |
| `--sidebar-ring` | `hsl(223.8136 0.0000% 32.1993%)` | `#525252` |

> **Tailwind CSS v4 Built-in Palette Accents (in `:root, :host`):**
> Standard Tailwind v4 `oklch` / `display-p3` / `lab` / hex fallbacks are also emitted for `--color-red-{50,100,300..800}`, `--color-yellow-500`, `--color-green-{400,500,600}`, `--color-sky-400`, `--color-blue-{500,600}`.

---

## 3. Typography System

### 3.1 Base Font Stacks (Default Active Theme)
Applied via CSS variables on `<html style="...">` and mapped in Tailwind v4 (`--default-font-family: var(--font-sans)`):

- **Sans (`--font-sans`):**
  `ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'`
- **Serif (`--font-serif`):**
  `ui-serif, Georgia, Cambria, "Times New Roman", Times, serif`
- **Mono (`--font-mono`):**
  `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`
- **Base Tracking & Smoothing:**
  `--letter-spacing: 0em`, `-webkit-font-smoothing: antialiased` on `body`.

### 3.2 Google Fonts Preloaded for Preset Pills & Editor
The page loads a single multi-family Google Fonts stylesheet (`fonts.googleapis.com/css2?...`) containing:
- **Sans-serifs:** `DM Sans`, `Geist`, `IBM Plex Sans`, `Inter`, `Montserrat`, `Open Sans`, `Outfit`, `Oxanium`, `Plus Jakarta Sans`, `Poppins`, `Roboto`, `Space Grotesk`
- **Serifs:** `Libre Baskerville`, `Lora`, `Merriweather`, `Playfair Display`, `Source Serif 4`
- **Monospace:** `Fira Code`, `Geist Mono`, `IBM Plex Mono`, `JetBrains Mono`, `Roboto Mono`, `Space Mono`
- **Display/Handwritten:** `Architects Daughter` (used on the *Notebook* preset pill)

### 3.3 Type Scale & Hierarchy

| Element | Classes / Tokens | Size (`rem` / `px`) | Weight | Tracking / Leading |
| :--- | :--- | :--- | :--- | :--- |
| **Hero H1** | `text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight` | `3rem` → `6rem` (`48px` → `96px`) | `700` (`bold`) | `tracking-tight` (`-0.025em`) |
| **Hero Italic Accent** | `font-serif italic font-light text-foreground` | Inherited (`96px` on `lg`) | `300` (`light`) | Serif italic contrast |
| **Section H2 (Large)** | `text-3xl md:text-5xl lg:text-6xl font-bold tracking-tight` | `1.875rem` → `3.75rem` (`30px` → `60px`) | `700` | `tracking-tight` |
| **Section H2 (Split)** | `text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight` | `1.875rem` → `3rem` (`30px` → `48px`) | `700` | `tracking-tight` |
| **Step Watermark** | `text-8xl font-bold` | `6rem` (`96px`) | `700` | — |
| **Step / Feature H3** | `text-xl font-bold` (features) / `text-2xl font-bold` (steps) | `1.25rem` (`20px`) / `1.5rem` (`24px`) | `700` | — |
| **Lead Paragraph** | `text-lg md:text-xl leading-relaxed text-muted-foreground` | `1.125rem` → `1.25rem` (`18px` → `20px`) | `400` | `leading-relaxed` (`1.625`) |
| **Nav / Body / Button** | `text-sm` (`lg:text-sm`, `text-xs` on `md` nav) | `0.875rem` (`14px`) / `0.75rem` (`12px`) | `500` (`medium`) | — |
| **CTA Button (lg)** | `text-base` (Hero) / `text-lg` (AI CTA) | `1rem` (`16px`) / `1.125rem` (`18px`) | `500` | — |
| **Badge / Caption** | `text-xs` | `0.75rem` (`12px`) | `400` / `600` | — |

---

## 4. Spacing, Radii, Shadows & Layout Grid

### 4.1 Spacing & Container Breakpoints
Base spacing unit: `--spacing: 0.25rem` (`4px`).

`.container` responsive `max-width` rules (centered with `mx-auto px-4 md:px-6`):
- `< 40rem` (`640px`): `width: 100%`
- `>= 40rem` (`640px`): `max-width: 40rem` (`640px`)
- `>= 48rem` (`768px`): `max-width: 48rem` (`768px`)
- `>= 64rem` (`1024px`): `max-width: 64rem` (`1024px`)
- `>= 80rem` (`1280px`): `max-width: 80rem` (`1280px`)
- `>= 96rem` (`1536px`): `max-width: 96rem` (`1536px`)

### 4.2 Border Radius Scale
Base radius token: `--radius: 0.625rem` (`10px`).

- `--radius-xs`: `0.125rem` (`2px`)
- `--radius-sm`: `calc(var(--radius) - 4px)` (`6px`)
- `--radius-md`: `calc(var(--radius) - 2px)` (`8px`)
- `--radius-lg`: `var(--radius)` (`10px`)
- `--radius-xl`: `calc(var(--radius) + 4px)` (`14px`)
- `--radius-2xl`: `1rem` (`16px`) — Feature cards, AI showcase shell
- `--radius-3xl`: `1.5rem` (`24px`)
- `--radius-4xl`: `2rem` (`32px`)
- `rounded-full`: Primary/secondary hero & header CTA buttons, theme toggle button, check icon badges

### 4.3 Shadow Tokens
All shadows share a sharp, crisp multi-layer specification driven by `--shadow-color: hsl(0 0% 0%)`, `--shadow-opacity: 0.1`, `--shadow-blur: 3px`, `--shadow-spread: 0px`, `--shadow-offset-x: 0`, `--shadow-offset-y: 1px`:

- `--shadow-2xs`: `0 1px 3px 0px hsl(0 0% 0% / 0.05)`
- `--shadow-xs`: `0 1px 3px 0px hsl(0 0% 0% / 0.05)`
- `--shadow-sm`: `0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 1px 2px -1px hsl(0 0% 0% / 0.10)`
- `--shadow`: `0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 1px 2px -1px hsl(0 0% 0% / 0.10)`
- `--shadow-md`: `0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 2px 4px -1px hsl(0 0% 0% / 0.10)`
- `--shadow-lg`: `0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 4px 6px -1px hsl(0 0% 0% / 0.10)`
- `--shadow-xl`: `0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 8px 10px -1px hsl(0 0% 0% / 0.10)`
- `--shadow-2xl`: `0 1px 3px 0px hsl(0 0% 0% / 0.25)`

### 4.4 Global Base Rules & Custom Scrollbar
- `@layer base`: `*, ::before, ::after { box-sizing: border-box; border: 0 solid; margin: 0; padding: 0; border-color: var(--border); outline-color: color-mix(in oklab, var(--ring) 50%, transparent); }`
- `body { background-color: var(--background); color: var(--foreground); -webkit-font-smoothing: antialiased; letter-spacing: var(--letter-spacing); }`
- `button:not(:disabled), [role="button"]:not(:disabled) { cursor: pointer; }`
- `.scrollbar-thin`: `scrollbar-width: thin; scrollbar-color: var(--color-border) transparent;` (`::-webkit-scrollbar { width: 8px; }`)

---

## 5. Motion, Transitions & Theme Reveal Animation

### 5.1 View Transition Theme Toggle
Clicking the sun/moon toggle records the click coordinates as `--x` and `--y` percentages on `<html>` (e.g., `--x: 81.458%; --y: 3.556%`) and animates the root view transition:
```css
::view-transition-old(root) { mix-blend-mode: normal; animation: none; z-index: 0; }
::view-transition-new(root) {
  mix-blend-mode: normal;
  z-index: 1;
  animation: 0.4s ease-in-out forwards reveal;
}
@keyframes reveal {
  0% { clip-path: circle(0% at var(--x, 50%) var(--y, 50%)); opacity: 0.7; }
  to { clip-path: circle(150% at var(--x, 50%) var(--y, 50%)); opacity: 1; }
}
```

### 5.2 Keyframes & Micro-interactions
- **Default Tailwind transition:** `0.15s cubic-bezier(0.4, 0, 0.2, 1)`.
- **Navigation link underline:** `<span class="bg-primary absolute -bottom-1 left-0 h-0.5 w-0 transition-all duration-300 group-hover:w-full">`
- **CTA buttons:** `transition-all hover:scale-105` (hero/header) or `transition-all duration-300 hover:translate-y-[-2px]` (bottom CTA).
- **Accordion:** Radix `animate-accordion-down` / `animate-accordion-up` with chevron `transition-transform duration-200` rotating `180deg` when `[data-state=open]`.
- **Scroll-triggered reveals:** Headings, cards, and FAQ items mount with `opacity: 0; transform: translateY(20px)` (or `translateX(±20px)` / `translateY(10px)`) and animate into view (`opacity: 1; transform: none`).
- **Continuous Marquees:** Horizontal `transform: translateX(...)` motion loops for both the 3-row Hero theme preset marquee and the Testimonials marquee, faded at edges via `mask-image: linear-gradient(...)`.
- **Pulsing ambient orbs:** `animate-pulse` (with `animation-delay: 1.5s` on bottom-right orb) in the bottom CTA section.

---

## 6. Landing Page Section-by-Section Anatomy (`https://tweakcn.com/`)

### 6.1 Sticky Header (`<header>`)
- **Wrapper:** `sticky top-0 z-50 w-full backdrop-blur-lg bg-transparent`
- **Inner bar:** `container mx-auto relative flex h-16 items-center justify-between px-4 md:px-6` (`64px` height).
- **Left — Brand Mark:**
  - `flex items-center gap-2 font-bold`
  - **Exact SVG Logo (`viewBox="0 0 256 256"`, `class="size-6"`):**
    ```xml
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="1em" height="1em" class="size-6">
      <path fill="none" d="M0 0h256v256H0z"/>
      <path stroke="currentColor" stroke-linecap="round" stroke-width="24"
            d="m208 128-.2.2M168.2 167.8 128 208M192 40l-76.2 76.2M76.2 155.8 40 192"/>
      <circle cx="188" cy="148" r="24" fill="none" stroke="currentColor" stroke-width="24"/>
      <circle cx="96" cy="136" r="24" fill="none" stroke="currentColor" stroke-width="24"/>
    </svg>
    ```
  - Text `"tweakcn"` (`hidden lg:block`).
- **Center — Primary Nav (`<nav>`):**
  - Absolutely centered: `absolute left-1/2 hidden -translate-x-1/2 items-center gap-4 md:flex lg:gap-8`
  - 5 items: `Features` (`#features`), `AI` (`/ai`), `Pricing` (`/pricing`), `Community` (`/community`), `FAQ` (`#faq`)
  - Styling: `text-muted-foreground hover:text-foreground group relative text-xs font-medium transition-colors lg:text-sm` + `h-0.5` animated underline span.
- **Right — Actions (`hidden md:flex items-center gap-4`):**
  1. **GitHub Star Pill Link:** Ghost button (`h-9 px-4 py-2 font-semibold`) with `size-5` GitHub Octocat SVG + live star count (`10.7k`).
  2. **Theme Toggle Button:** `size-9 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-transform hover:scale-105` with Lucide `sun` / `moon` icon.
  3. **Primary CTA (`Try It Now >`):** `h-9 px-4 py-2 rounded-full bg-primary text-primary-foreground font-medium transition-transform hover:scale-105` + `lucide-chevron-right size-4`.
- **Mobile (`md:hidden`):** Theme toggle ghost icon button + `lucide-menu size-5` hamburger button.

---

### 6.2 Section 1 — Hero & Preset Marquee
- **Container:** `<section class="relative isolate w-full overflow-hidden bg-background pt-20 pb-32 md:pt-32 md:pb-40">`
- **Architectural Grid Backdrop:**
  `absolute inset-0 -z-10 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]`
- **Content Stack:** `container relative z-20 mx-auto px-4 md:px-6` → `flex flex-col items-center text-center`
  1. **Headline (`<h1>`):**
     `max-w-4xl bg-gradient-to-br from-foreground via-foreground/90 to-foreground/70 bg-clip-text text-5xl font-bold tracking-tight text-transparent sm:text-6xl md:text-7xl lg:text-8xl`
     - `"Design Your "` (gradient text)
     - `"Perfect"` → `<span class="font-serif italic font-light text-foreground">`
     - `"shadcn/ui"` → `<span class="relative inline-block">` with ambient glow `<span class="absolute -inset-1 rounded-lg bg-primary/10 blur-xl opacity-50">` + `<span class="relative text-primary">`
     - `" Theme"`
  2. **Subheadline (`<p>`):**
     `mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl leading-relaxed`
     *"Customize colors, typography, and layouts with a real-time preview. No signup required."*
  3. **CTA Pair (`mt-10 flex flex-col sm:flex-row gap-4`):**
     - Primary (`Start Customizing ->` → `/editor/theme`): `h-12 min-w-[180px] rounded-full px-8 text-base bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:scale-105 hover:shadow-primary/40`
     - Secondary (`Browse Community` → `/community`): `h-12 min-w-[180px] rounded-full px-8 text-base border border-primary/20 bg-background/50 backdrop-blur-sm hover:bg-accent/50 hover:border-primary/50`
  4. **Trust Micro-badges (`mt-12 flex flex-wrap justify-center gap-x-8 gap-y-4 text-sm text-muted-foreground`):**
     3 items (`Real-time Preview`, `Export to Tailwind`, `Beautiful Presets`), each with a circular check icon (`rounded-full bg-primary/10 p-1`).
- **Hero Theme Preset Marquee (`mt-20 w-full max-w-[100vw] overflow-hidden`):**
  - Left & right gradient fade overlays (`w-20 md:w-40 bg-gradient-to-r from-background to-transparent`) + CSS mask (`mask-image: linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)`).
  - **3 horizontal rows** (`gap: 16px`), alternating initial offset (`-207.101px`, `-307.101px`, `-207.101px`).
  - **42 unique theme preset pills** (`w-[200px]` wrapper, `px-4 py-3`, `gap-2.5`). Each pill dynamically styles itself with its own theme's `background-color` (primary color at `10%` alpha), `color` (foreground RGB/OKLCH), `border-radius` (from `0px` on *Neo Brutalism* / *Doom 64* to `1.5rem` on *Pastel Dreams*), `font-family`, and **3 square-ish swatches** (`w-3 h-3 border`, `gap-1`, `border-radius` scaled proportionally to the theme radius):

| Preset Name | Swatch Colors | Pill Tint & Text | Radius | Font Family |
| :--- | :--- | :--- | :--- | :--- |
| Modern Minimal | `#3b82f6`, `#f3f4f6`, `#e0f2fe` | `rgba(59,130,246,0.1)` / `#333` | `0.375rem` | `Inter, sans-serif` |
| Twitter | `#1e9df1`, `#0f1419`, `#e3ecf6` | `rgba(30,157,241,0.1)` / `#0f1419` | `1.3rem` | `"Open Sans", sans-serif` |
| Amethyst Haze | `#8a79ab`, `#dfd9ec`, `#e6a5b8` | `rgba(138,121,171,0.1)` / `#3d3c4f` | `0.5rem` | `Geist, sans-serif` |
| Catppuccin | `#8839ef`, `#ccd0da`, `#04a5e5` | `rgba(136,57,239,0.1)` / `#4c4f69` | `0.35rem` | `Montserrat, sans-serif` |
| Kodama Grove | `#8d9d4f`, `#decea0`, `#dbc894` | `rgba(141,157,79,0.1)` / `#5c4b3e` | `0.425rem` | `Merriweather, serif` |
| Quantum Rose | `#e6067a`, `#ffd6ff`, `#ffc1e3` | `rgba(230,6,122,0.1)` / `#91185c` | `0.5rem` | `Poppins, sans-serif` |
| Elegant Luxury | `#9b2c2c`, `#fdf2d6`, `#fef3c7` | `rgba(155,44,44,0.1)` / `#1a1a1a` | `0.375rem` | `Poppins, sans-serif` |
| Neo Brutalism | `#ff3333`, `#ffff00`, `#0066ff` | `rgba(255,51,51,0.1)` / `#000` | `0px` | `"DM Sans", sans-serif` |
| Cyberpunk | `#ff00c8`, `#f0f0ff`, `#00ffcc` | `rgba(255,0,200,0.1)` / `#0c0c1d` | `0.5rem` | `Outfit, sans-serif` |
| Notebook | `#606060`, `#dedede`, `#f3eac8` | `rgba(96,96,96,0.1)` / `#3a3a3a` | `0.625rem` | `"Architects Daughter", sans-serif` |
| Vintage Paper | `#a67c52`, `#e2d8c3`, `#d4c8aa` | `rgba(166,124,82,0.1)` / `#4a3f35` | `0.25rem` | `"Libre Baskerville", serif` |
| Vercel | `oklch(0 0 0)`, `oklch(0.94 0 0)`, `oklch(0.94 0 0)` | `rgba(0,0,0,0.1)` / `oklch(0 0 0)` | `0.5rem` | `Geist, sans-serif` |
| Supabase | `#72e3ad`, `#fdfdfd`, `#ededed` | `rgba(114,227,173,0.1)` / `#171717` | `0.5rem` | `Outfit, sans-serif` |
| Doom 64 | `#b71c1c`, `#556b2f`, `#4682b4` | `rgba(183,28,28,0.1)` / `#1f1f1f` | `0px` | `Oxanium, sans-serif` |
| Perpetuity | `#06858e`, `#d9eaea`, `#c9e5e7` | `rgba(6,133,142,0.1)` / `#0a4a55` | `0.125rem` | `"Courier New", monospace` |
| *(+ 27 more)* | Caffeine, Midnight Bloom, Claude, Mono, Violet Bloom, Mocha Mousse, Graphite, Cosmic Night, Nature, Amber Minimal, Solar Dusk, Pastel Dreams, Ocean Breeze, Candyland, Sunset Horizon, Soft Pop, T3 Chat, Bubblegum, Tangerine, Bold Tech, Claymorphism, Clean Slate, Retro Arcade, Northern Lights, Starry Night, Darkmatter, Sage Garden | Same `10%` primary tint + foreground text + scaled radius & font | `0rem`–`1.5rem` | Preset-matched |

Clicking any pill applies that preset live onto the landing page (`<html style="...">`), turning the hero into an instant interactive preview.

---

### 6.3 Section 2 — Testimonials (`#testimonials`)
- **Section:** `relative isolate w-full py-20 md:py-32`
- **Ambient Backdrop:** `bg-[radial-gradient(ellipse_at_center,rgba(from_var(--primary)_r_g_b_/_0.03),transparent_70%)]`
- **Header (`mb-16 text-center space-y-4`):**
  - `h2`: `text-3xl font-bold tracking-tight md:text-5xl lg:text-6xl` → `Loved by <span class="text-primary font-serif italic">developers</span>`
  - Subtitle: `text-muted-foreground max-w-[600px] text-lg md:text-xl`
- **Testimonial Marquee:**
  - Horizontal edge-masked strip (`mask-image: linear-gradient(to right, transparent 0%, black 15%, black 85%, transparent 100%)`), rendered across two staggered rows (observable in screenshot: top row e.g. Guillermo Rauch, shadcn, Kevin Kern; bottom row e.g. Ciara Wearen, Matt Silverlock, Emir).
  - **Card Spec:**
    - `rounded-xl border border-border/40 bg-gradient-to-b from-card to-card/50 backdrop-blur shadow-sm`
    - `hover:border-primary/20 hover:shadow-lg transition-all`
    - Sizing: `max-h-[240px] min-w-[260px] max-w-[420px] sm:min-w-[300px] sm:max-w-[400px]` (`w-[300px] md:w-[400px]` content, `p-4 gap-4`)
    - Header row: `size-8` circular avatar (`rounded-full`) + bold display name + `@handle` in `text-muted-foreground` + social quote body.

---

### 6.4 Section 3 — Features (`#features`)
- **Section:** `relative isolate w-full py-20 md:py-32` with `radial-gradient(ellipse_at_center, rgba(from var(--primary) r g b / 0.03), transparent 70%)`
- **Asymmetric Split Grid:** `grid gap-12 lg:grid-cols-[1fr_2fr]`
  - **Left Sticky-style Intro Column (`flex flex-col justify-center space-y-4`):**
    - `h2`: `text-3xl font-bold tracking-tight md:text-4xl lg:text-5xl text-left` → `"Powerful Tools"` + muted second line `<span class="text-muted-foreground">For Total Control</span>`
    - Copy: `text-muted-foreground max-w-[400px] text-lg`
  - **Right 2×3 Bento Card Grid (`grid gap-6 sm:grid-cols-2`):**
    - **Card Spec:** `group h-full rounded-2xl border border-border/40 bg-card/50 p-6 transition-all hover:bg-card hover:shadow-lg`
    - **Icon Well:** `mb-4 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground` (`size-6` Lucide icons)
    - **Title:** `mb-2 flex items-center gap-2 text-xl font-bold`
    - **6 Feature Cards:**
      1. **Color Control** (`lucide-paintbrush`)
      2. **Typography Settings** (`lucide-file-code`)
      3. **Tailwind v4 & v3** (`lucide-code`)
      4. **Detailed Properties** (`lucide-layers`)
      5. **Contrast Checker** (`lucide-contrast`)
      6. **AI Theme Generation** (`lucide-brain-circuit`) + **`Pro` Badge** (`bg-primary/10 text-primary inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold` with `lucide-gem size-3`)

---

### 6.5 Section 4 — AI Generation CTA (`#ai-generation-cta`)
- **Section:** `bg-muted/35 relative isolate w-full overflow-hidden py-24 md:py-32 lg:py-40`
- **2-Column Grid (`grid items-center gap-16 lg:grid-cols-2`):**
  - **Left Column (`mx-auto max-w-2xl lg:mx-0 space-y-8`):**
    - `h2`: `text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl` → `Generate Themes in <br><span class="text-primary font-serif italic">Seconds</span>`
    - Subtitle: `text-muted-foreground max-w-lg text-lg leading-relaxed md:text-xl`
    - Buttons (`h-14 rounded-full px-8 text-lg`):
      - `Generate with AI ->` (`/ai`): `bg-primary text-primary-foreground shadow-lg hover:shadow-primary/25 hover:scale-105`
      - `View Pricing` (`/pricing`): `border border-primary/20 bg-background/50 hover:bg-accent/50 backdrop-blur-sm`
    - **2×2 Feature Checklist (`grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4`):**
      `Theme Preview`, `Checkpoint Restoration`, `Image Extraction`, `Text-to-Theme`, each with a `size-6 rounded-full bg-primary/10` check badge (`size-3.5 text-primary`).
  - **Right Column (`hidden lg:block` — Simulated AI Chat Window):**
    - Frosted glass shell: `rounded-2xl border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl dark:border-white/5 dark:bg-black/5`
    - Fixed height viewport: `relative h-[550px] w-full p-6` inside a Radix `ScrollArea` (`select-none`)
    - Shows an uploaded theme screenshot (`max-h-[250px] max-w-[250px] rounded-xl border border-border/20 shadow-sm`), right-aligned light user prompt bubbles (`"Generate a theme from this image."`, `"Can you generate a theme inspired by @Twitter?"`), and left-aligned assistant reply with the circular `tweakcn` mark badge.

---

### 6.6 Section 5 — Three Steps to Perfection (`#how-it-works`)
- **Section:** `w-full py-24 md:py-32 relative overflow-hidden isolate`
- **Header (`mb-16 max-w-2xl`):**
  - `h2`: `text-3xl md:text-5xl font-bold tracking-tight mb-4` → `Three Steps to <br><span class="text-primary">Perfection</span>`
- **3-Column Horizontal Grid (`grid md:grid-cols-3 gap-8`):**
  - Steps: `01 Select Preset`, `02 Customize`, `03 Export Code`
  - **Step Numeral Treatment:** `<span class="text-8xl font-bold text-muted/20 group-hover:text-primary/10 transition-colors duration-500 block">01</span>`
  - **Accent Bar Overlay:** `<div class="absolute bottom-4 left-2 w-12 h-1 bg-primary rounded-full"></div>`
  - **Title & Copy:** `text-2xl font-bold mb-3` + `text-muted-foreground text-lg leading-relaxed`

---

### 6.7 Section 6 — FAQ (`#faq`)
- **Section:** `w-full py-24 md:py-32`
- **12-Column Split (`grid lg:grid-cols-12 gap-12`):**
  - **Left (`lg:col-span-4`):** `h2` (`text-3xl md:text-5xl font-bold tracking-tight mb-6`), muted intro, contact link (`sahaj@tweakcn.com` in `text-primary underline`).
  - **Right (`lg:col-span-8`):** Radix Accordion (`space-y-4`) with 5 items:
    1. `What is tweakcn?`
    2. `Is it free?`
    3. `What's included in Pro?`
    4. `Supports Tailwind v4?`
    5. `Can I use with existing projects?`
  - **Accordion Item Spec:** `border rounded-lg px-4 bg-muted/20`, trigger `text-lg font-medium py-6`, `lucide-chevron-down size-4 text-muted-foreground`.

---

### 6.8 Section 7 — Bottom High-Contrast CTA Banner
- **Section:** `w-full py-20 md:py-32 bg-gradient-to-br from-primary to-primary/80 text-primary-foreground relative overflow-hidden isolate`
  - *Behavioral note:* Because `--primary` flips from `#171717` (light mode) to `#e5e5e5` (dark mode), this banner is dark-on-white-page in light mode and bright-white-on-dark-page in dark mode.
- **Background Grid + Orbs:**
  - Grid: `bg-[linear-gradient(to_right,rgba(from_var(--primary-foreground)_r_g_b_/_0.075)_1px,transparent_1px),linear-gradient(to_bottom,rgba(from_var(--primary-foreground)_r_g_b_/_0.075)_1px,transparent_1px)] bg-[size:4rem_4rem]` (`64px × 64px` grid)
  - Blurred corner orbs: `w-64 h-64 bg-foreground/15 rounded-full blur-3xl animate-pulse` at `-top-24 -left-24` and `-bottom-24 -right-24` (`animation-delay: 1.5s`).
- **Content (`text-center space-y-6`):**
  - `h2`: `text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight` (*"Ready to Make Your Components Stand Out?"*)
  - Subtitle: `max-w-[700px] text-primary-foreground/80 md:text-xl`
  - Buttons (`h-12 px-8 rounded-full text-base`): `Try It Now ->` (`variant="secondary"`, `shadow-md hover:shadow-lg hover:translate-y-[-2px]`) + `View on GitHub` (`variant="outline"`, `bg-transparent`).
  - Micro-copy: `text-sm text-primary-foreground/80` (*"No login required. Free to use. Open source."*)

---

### 6.9 Footer (`<footer>`)
- **Wrapper:** `bg-background/95 w-full border-t backdrop-blur-sm`
- **Inner:** `container mx-auto flex flex-col gap-8 px-4 py-10 md:px-6 lg:py-16`
- **4-Column Grid (`grid gap-8 sm:grid-cols-2 md:grid-cols-4`):**
  - Columns 1–2 (`col-span-2 max-w-md space-y-4`): Logo + tagline + social icon row (GitHub, Discord, X/Twitter, `size-5 text-muted-foreground hover:text-foreground`).
  - Column 3 (`Product`): `h4 text-sm font-bold` + links (`Features`, `Examples`, `Roadmap`).
  - Column 4 (`Resources`): `h4 text-sm font-bold` + links (`GitHub`, `Discord`, `Contact`).
- **Bottom Legal Row:** `border-border/40 border-t pt-8 flex flex-col sm:flex-row justify-between` → `© 2026 tweakcn. All rights reserved.` + `Privacy Policy` (`text-xs text-muted-foreground`).

---

## 7. Core App Route Architecture (`/editor/theme`)

Observed at `https://tweakcn.com/editor/theme` (`1440×900`):

- **Top App Bar (`<header class="border-b"><div class="flex items-center justify-between gap-2 p-4">`):**
  - Left: `tweakcn` mark + wordmark.
  - Right: GitHub star counter (`10.7k`), Discord & X icon links, `Export to Figma` pill button (`border`), `Sign In` ghost button, `Sign Up` primary solid button.
- **Full-Height Resizable Split Workspace (`<main class="isolate flex flex-1 flex-col overflow-hidden">`):**
  - Uses a horizontal `resizable-panel-group` (`display: flex; flex-direction: row`) split **`30%` / `70%`** (`flex: 30 1 0px` left, `flex: 70 1 0px` right):
  - **Left Inspector Panel (`30%` width):**
    - Preset selector dropdown (`Default` with 4-dot swatch preview).
    - Top category tabs (`role="tab"`): `Colors` (pill active state), `Typography`, `Other`, `Generate`.
    - Search input (`Search colors...`).
    - Collapsible accordion token groups with inline color swatch + monospace `oklch(...)` input + contrast/reset trigger:
      - `PRIMARY` (Background, Foreground)
      - `SECONDARY` (Background, Foreground)
      - `ACCENT`, `BASE`, `CARD`, `POPOVER`, `MUTED`, `DESTRUCTIVE`, `BORDER & INPUT`, `CHART`, `SIDEBAR` (with `SYNC` toggle).
  - **Right Preview Canvas (`70%` width):**
    - Action toolbar: overflow menu, light/dark switch, undo/redo, `Reset`, `Import`, `Share`, `Save`, `{} Code`.
    - Sub-navigation tabs (`role="tab"`): `Custom`, `Cards` (active pill), `Dashboard`, `Application`, `Marketing`, plus `Open in v0`, responsive preview toggle, and fullscreen toggle.
    - Live shadcn/ui component showcase grid (metric sparkline cards, subscription upgrade form with radio cards, authentication card with OAuth buttons).
