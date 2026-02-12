# Neo-Retro Command Center Design System

The Lite CRM has been upgraded to a **Neo-Retro / Hi-Bit** aesthetic.
This design combines the nostalgia of 8-bit interfaces with the sharpness and readability of modern "Cyberpunk" UIs.

## 🌌 Design Philosophy

1.  **HI-BIT VISUALS**: We use cleaner lines (2px borders), subtle grids, and "glass" HUD elements instead of chunky blocks.
2.  **THE VOID (`#050505`)**: A near-black canvas that allows neon accents to glow without the harshness of pure #000.
3.  **PROFESSIONAL MONOSPACE**: Text is rendered in **Space Mono**, offering the "terminal" feel but with high legibility.

## 🎨 strict_color_palette.sys

| Meaning | Color | Variable | Usage |
|---------|-------|----------|-------|
| **INTERACTION** | `CYAN` (#00FFFF) | `--retro-interact` | Buttons, Inputs, Active Links |
| **RESOURCE** | `MINT` (#00FF99) | `--retro-resource` | Money, Leads, Success (Modern Green) |
| **ALERT** | `NEON RED` (#FF3366) | `--retro-alert` | Errors, Danger (Pinkish Red) |
| **STATUS** | `YELLOW` (#FFDD00) | `--retro-status` | Warnings, Highlights |
| **ACCENT** | `PURPLE` (#BD00FF) | `--retro-purple` | Secondary Data Points |
| **TEXT** | `OFF-WHITE` (#EEEEEE) | `--retro-text-main` | Primary Content |

## ⌨️ Typography

- **Headers (H1)**: 'Press Start 2P' (Legacy 8-bit). Used sparingly for impact.
- **Body & UI**: 'Space Mono' (Modern Monospace). Used for data tables, labels, and buttons.
  - *Why?* It aligns characters vertically like code but is readable like prose.

## 🕹️ Interface Components

- **HUD Bar**: Frosted glass effect (`backdrop-filter: blur`) for a modern touch.
- **Panels**: Rounded corners (4px) and smoother hover transitions.
- **Grid Background**: A subtle dotted grid replaces the CRT scanlines for a cleaner look.
