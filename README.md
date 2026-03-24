# Demo_Public — Star Blaster 3D

A simple **3D space-shooter game** built with pure **HTML + CSS + JavaScript** — no external libraries or frameworks.

## How to play

Open `index.html` in any modern browser (or serve the folder with a local web server).

| Key | Action |
|---|---|
| Arrow Keys / WASD | Move your ship |
| Space | Shoot laser |
| Escape | Pause / Resume |

## Features

- **3D perspective projection** — enemies spawn deep in space and fly toward you, growing in size
- **Animated 3D star-field** with parallax depth
- **Three enemy types** — Fighter, Gunship, Dreadnought (with HP bars)
- **Particle explosion effects** for every kill
- **Thruster flame** on the player ship
- **Difficulty scaling** — speed and spawn rate increase each level
- **HUD** with live score, level, and hearts
- **Menu / Pause / Game Over** screens with CSS glow animations

## Files

| File | Purpose |
|---|---|
| `index.html` | Game structure, HUD, overlay screens |
| `style.css` | Full visual styling, glows, animations |
| `game.js` | Game engine — rendering, physics, input, UI |
