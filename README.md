# Tanrix Arcade

A growing collection of original, 60 FPS one-button browser micro-games by **Tanrix Games**—**1 new game every week**.

## Current Lineup

- **Week 01 — [One-Pixel Bridge](./games/one-pixel-bridge/):** Hold to grow a bridge, release to drop it, and land dead-center for *One-Pixel Perfect* combos.
- **Week 02 — [Paper Fold](./games/paper-fold/):** Hold to fold the left page onto the right along the center crease and shatter mirror-aligned shards.

## Adding a New Weekly Game

1. Create a self-contained folder under `games/<slug>/` with its own `index.html`.
2. Add an entry to `games.json`.

## Run Locally

```bash
python -m http.server 8765
```
