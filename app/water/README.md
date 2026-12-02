# Water module

A real-physics water surface for WebGL 2. It does the simulation only and draws nothing, so you can draw the water however your game looks.

- **Waves** travel at the speed real water gives each wave size (gravity, surface tension, depth), and viscosity calms the smallest ones.
- **The current** runs in any direction. It speeds up over shallow ground, slows in pools, wanders and curls into eddies, and carries every wave downstream.
- **Anything can touch it**: fingers, hands, feet, rocks. A push has a position, a size and a pressure. Held still in a current it leaves a wake; moved, it ploughs through the water.
- **Foam and silt** ride the current.

## Use

```js
import { createWater } from './water/water.js';

const gl = canvas.getContext('webgl2');
const water = createWater(gl, { width: 1.6, height: 0.75 }); // metres of water
water.settings.flowDir = [1, 0];      // left to right
water.settings.flowSpeed = 0.3;       // m/s
water.setBed(bedTexture, 0.03, 0.8);  // optional: alpha = depth, 0 = 3 cm .. 1 = 80 cm (mipmapped)

// every frame
water.step(dt, [
  // a hand: x, y, radius in metres; pressure in pascals
  { x: 0.8, y: 0.3, radius: 0.04, pressure: 20, duration: dt, before: 0, bubbles: 0.5, silt: 0.2 },
]);

const { slope, flow, tracers } = water.textures; // draw with these
const [u0, v0, u1, v1] = water.view;              // your area inside those textures
```

## Textures

| Texture | Channels |
| --- | --- |
| `slope` | r, g = surface slope (dh/dx, dh/dy); b = light focus on the bed (caustics, 1 = normal) |
| `flow` | r, g = current (m/s); b = chop; a = stone close under the surface |
| `tracers` | r = foam; g = silt |

The textures cover a grid a little bigger than your area. The extra border soaks up waves that leave, like open water. `view` gives the part that matches your area.

## Settings

All of `water.settings` can be changed at any time: `depth`, `flowSpeed`, `flowDir`, `swirl`, `eddySize`, `rough`, `fade`, `breeze`, `breezeWavelength`, `caustics`, `foamRate`, `foamLife`, `siltLife`, `soak`.

## Drawing tips

- **Refraction:** sample your bed at `uv + slope * depth * WATER.bend / areaSizeInMetres`.
- **Caustics:** multiply direct light on the bed by `slope.b`, scaled by the bed's depth relative to `settings.depth`.
- **Murk:** fade the bed toward a mud colour by `tracers.g`.

`app/game/scene.js` shows all of these.
