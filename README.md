# Japanese Village — Interactive 3D Voxel Diorama

An interactive 3D voxel Japanese countryside diorama modeled and animated in **Blender** (via MCP for Blender) and rendered on the web with **Three.js** and **Vite**.

## Features

- **Animated Voxel 3D Scene** — Seamless 5-second looping animations exported as a single `.glb`:
  - Walking ginger-and-white village cat patrolling the meadow
  - Swimming *Kohaku* and *Yamabuki* koi fish with wagging tails
  - Flowing bamboo water fountain (*kakehi*) with parabolic droplets and splash ripples
  - Swaying red paper lantern (*chōchin*), flickering stone lantern (*tōrō*), and drifting sakura petals
- **Touch & Click Raycasting** — Tap or click any hero object directly in the 3D viewport to trigger an animation, play a subtle synthesized Web Audio sound effect, and open a detailed cultural explanation dialog.
- **Day ↔ Dusk Theme** — Warm paper-beige daylight mode (`#f0e7db`) and cozy charcoal twilight mode (`#202023`) synced with 3D lighting, glowing lanterns/*shoji* screens, and animated dusk fireflies.
- **Orthographic Isometric Viewer** — Smooth ease-out spin-in on load, orbit drag, scroll zoom, auto-rotate, pause/play, and sound toggle.

## Interactive Objects

| Object | Japanese | Interaction |
| :--- | :--- | :--- |
| **Sakura Tree** | 桜 (*Sakura*) | Shakes canopy + bursts falling voxel petals |
| **Minka Tea-House** | 民家 (*Minka*) | Toggles warm interior *shoji* lights + *fūrin* chime |
| **Koi Pond & Fountain** | 鯉池と筧 (*Koi-ike*) | Creates a water splash ripple + speeds up koi |
| **Stone Lantern** | 石灯籠 (*Ishi-dōrō*) | Toggles carved stone lantern glow |
| **Paper Lantern** | 提灯 (*Chōchin*) | Toggles vermilion lantern glow + extra sway |
| **Village Cat** | 村の猫 (*Mura no Neko*) | Happy hop + floating *"nya~"* bubble |

## Getting Started

```bash
pnpm install
pnpm dev
```

Open `http://localhost:5173/` in your browser.

### Production Build

```bash
pnpm build
pnpm preview
```

## Project Structure

```text
├── public/diorama.glb   # Exported animated voxel diorama
├── index.html           # App shell & native modal <dialog>
├── src/
│   ├── main.js          # UI controls, guide chips & dialog logic
│   ├── diorama.js       # Three.js orthographic scene, raycasting & fireflies
│   ├── lore.js          # Cultural descriptions & facts for each object
│   ├── sound.js         # Synthesized Web Audio API sound effects
│   ├── theme.js         # Light/dark scheme toggle synced with 3D lighting
│   └── style.css        # Warm editorial styling & top-layer dialog transitions
└── package.json
```
