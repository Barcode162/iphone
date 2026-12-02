# Ripple

A black screen that ripples like water wherever you tap. That's all it does.

It's a web app: GitHub Pages hosts it, and you add it to your iPhone home screen.
It opens full screen like a normal app, and it updates itself whenever you push to GitHub.

**App address:** https://barcode162.github.io/iphone/

---

## One-time setup on GitHub

1. **Make the repo public** (only if you're on the free GitHub plan, which can't publish private repos):
   **Settings → General → Danger Zone → Change visibility → Public**.
2. **Turn on GitHub Pages:** **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Publish it:** **Actions → Deploy to GitHub Pages → Run workflow**.
   Wait for the green check (about a minute).

## Put it on your iPhone

1. Open **https://barcode162.github.io/iphone/** in **Safari**.
2. Tap **Share** (the square with the arrow), then **Add to Home Screen**, then **Add**.
3. Open **Ripple** from your home screen. It runs full screen.

## How updates reach your phone

- Every push to `main` runs the **Deploy to GitHub Pages** action, which publishes the new version in about a minute.
- Each time you open the app, or switch back to it, it checks GitHub Pages for a newer version and reloads itself if there is one.
  You never need to add it to the home screen again.
- You can watch a deploy on the **Actions** tab. A green check means it's live.

## Working on it

All of the app is in **`app/index.html`**. The `SETTINGS` block at the top is the easy place to start:

| Setting | What it changes |
| --- | --- |
| `speed` | how fast ripples travel |
| `damping` | how long ripples last (closer to 1 = longer) |
| `stoneSize`, `stoneStrength` | how big and hard each tap hits the water |
| `bounces`, `splashTime` | how many rings each tap makes |
| `edgeFade` | ripples fade out near the screen edge (`0` makes them bounce back) |
| `bend`, `shine`, `glow`, `color` | how the light looks on the water |

### Test on a computer

- The quickest way is to double-click `app/index.html` to open it in a browser, then click to make ripples.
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
- Add `?simple` to the address to force the backup version for old phones without WebGL 2.
