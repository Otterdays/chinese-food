# The Lazy Susan

A tiny Chinese takeout menu you can spin. Five dishes on a turning tray, built with [three.js](https://threejs.org/).

![Pork fried rice on the lazy susan](preview.jpg)

## Controls

| Do this | And |
| --- | --- |
| Drag or swipe | spin the tray |
| Click or tap a dish, or a menu line | turn it to the front and lean in |
| `←` `→` or `1`–`5` | step through the dishes |
| `Esc` or **Whole table** | step back |

## What's in the kitchen

- `WebGPURenderer` with an automatic WebGL 2 fallback (`?webgl` forces it)
- TSL nodes for the steam, depth blur and vignette
- No model or image files: every grain of rice, noodle, dumpling pleat and porcelain pattern is generated in code
- No build step, just static files

## Run it locally

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Change the menu

Names and prices live in [`src/menu.js`](src/menu.js). The dishes themselves are in [`src/food.js`](src/food.js).

The restaurant and its prices are made up.
