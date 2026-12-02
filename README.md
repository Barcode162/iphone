# Ripple

You're looking straight down into a creek in the hills, running from the top of the screen to the bottom.
Tap it, drag through it, press and lift out. That's all it does.

The water follows the real physics of water waves: gravity, surface tension, viscosity and depth.
Each wave size travels at the speed it would in real water, and the current carries everything downstream.

- **The current isn't one solid sheet.** It runs faster over shallow riffles and slower through deep pools.
  It wanders and curls into eddies that drift downstream. It gets choppy where it's fast and shallow,
  and water humps over stones close under the surface. Bubbles and foam ride along with it.
- **The bed is a real stream bed.** It has a winding deeper channel with pools and riffles, and sand with ripple marks in the pools.
  There's gravel, pebbles, cobbles and boulders of different rock, algae in the shallows, and sunken leaves and twigs.
- **Depth shows.** Deep water looks darker, greener and softer, and bends your view of the bed more. Shallow water is clear.
- **The light is dappled.** Sunlight comes down through the leaves overhead, and the waves focus it into bright moving
  patterns on the bed (caustics). The surface reflects the sky, and sun glints sparkle on the ripples.

Whatever touches the water is as big as your touch on the glass, whether that's a fingertip, a flat thumb or a palm,
and it follows as that size changes. A finger held still makes a wake as the stream flows past it.
Lifting off pulls a little water up with it before the hole fills back in.

It's a web app: GitHub Pages hosts it, and you add it to your iPhone home screen.
It opens full screen like a normal app, and it updates itself whenever you push to GitHub.

**App address:** https://barcode162.github.io/iphone/

---

## Put it on your iPhone

1. Open **https://barcode162.github.io/iphone/** in **Safari**.
2. Tap **Share** (the square with the arrow), then **Add to Home Screen**, then **Add**.
3. Open **Ripple** from your home screen. It runs full screen with no browser bars.
   The iPhone still shows its clock, battery and home bar on top, because websites can't hide those.

GitHub Pages must be set to **Settings → Pages → Source: GitHub Actions**. It already is.

## How updates reach your phone

- Every push to `main` runs the **Deploy to GitHub Pages** action, which publishes the new version in about a minute.
- Each time you open the app, or switch back to it, it checks GitHub Pages for a newer version and reloads itself if there is one.
  You never need to add it to the home screen again.
- You can watch a deploy on the **Actions** tab. A green check means it's live.

## Working on it

All of the app is in **`app/index.html`**. The `SETTINGS` block at the top is the easy place to start:

| Setting | What it changes |
| --- | --- |
| `width` | how many centimetres of stream the screen shows across |
| `depth` | average depth in centimetres (pools go deeper, riffles shallower) |
| `flow` | how fast the water runs down the screen, in centimetres per second |
| `swirl` | how much the current wanders and eddies (`0` makes it smooth and even) |
| `rough` | how choppy it gets over shallow stones |
| `foam` | bubbles and foam carried by the current |
| `breeze` | a gentle wind on the water |
| `slowMotion` | `1` is real time, `0.5` is half speed |
| `fade` | how quickly the water calms down |
| `daylight` | `0` gives the original black screen with only the ripples' reflections |
| `sun`, `caustics`, `clarity` | the dappled sunlight, how strongly waves focus it on the bed, and how clear the water is |
| `stoneSize` | size of the cobbles on the bed |
| `touchScale`, `fingerSize` | how big the object in the water is compared with your touch on the glass |
| `tapStrength`, `dragStrength`, `liftStrength` | how hard it hits the water, pushes while dragging, and pulls water up as it comes out |
| `bend`, `shine`, `glow`, `color` | how the light looks on the water |

### Test on a computer

- The quickest way is to double-click `app/index.html` to open it in a browser. Click to make ripples, or click and drag.
- To try it on your phone before you push, run a small server on your computer:
  ```
  python3 -m http.server 8000 --directory app
  ```
  Then open `http://<your-computer's-IP>:8000` in Safari on your phone, on the same Wi-Fi network.

### Test on your phone

Push your change to `main`, wait for the green check on the **Actions** tab, then open the app.

### Other files

- `app/manifest.webmanifest`, `app/apple-touch-icon.png`, `app/icon-*.png`: the home-screen name and icon.
- `.github/workflows/deploy.yml`: publishes `app/` to GitHub Pages and stamps each build with its commit ID, which is how the app knows when to update.
- The app needs WebGL 2 with float textures, which means iOS 15 or later. Older phones show a short message instead.
