# Third-party resources

Everything here is free to use in this game. Only the files the game loads were copied into `art/`
(or will be into `sfx/`); the rest stays here for reference.

| Folder | What | Licence | Used for |
|---|---|---|---|
| `kenney-casino-audio/` | Kenney "Casino Audio" 1.1: 54 card, chip and dice sounds (OGG) | CC0 (credit optional: Kenney.nl) | card slides, places, chip stacks layered under the synth hits |
| `ambientcg/Paper001`, `Paper003` | ambientCG paper materials (colour, normal, roughness) | CC0 | paper grain and crease normals for the lit banknote board (`art/board/grain-n.jpg`, `crease-n.jpg`) |
| `webgl-noise/` | Ashima Arts / Stefan Gustavson GLSL noise | MIT | reference for the board shader's noise |
| `shockwave/` | GameMaker Discord "Shockwave" shader | MIT | technique reference for the ripple when a card slams |

Sources: kenney.nl/assets/casino-audio (via opengameart.org), ambientcg.com, github.com/ashima/webgl-noise, github.com/JujuAdams/Shockwave.

Local font files in `art/fonts` are Latin WOFF2 subsets from Fontsource. IM Fell English (regular and italic) and IM Fell English SC by Igino Marini are distributed under the SIL Open Font License 1.1. Ultra by Astigmatic is distributed under the Apache License 2.0. The corresponding license files are alongside the fonts.

Three.js r180 (MIT, see `vendor/three/LICENSE`) supplies the 3D renderer and geometry utilities. To reproduce the classic-script bundle, install `three@0.180.0` and `esbuild@0.25.12` in a scratch directory. In that directory run

```sh
echo "export * from 'three'; export * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';" > vendor.js
./node_modules/.bin/esbuild vendor.js --minify --bundle --global-name=THREE --format=iife --outfile=three.min.js --legal-comments=inline
```

Copy the resulting bundle and the package's LICENSE to `vendor/three/`.

[seedrandom 3.0.5](https://github.com/davidbau/seedrandom/tree/4460ad325a0a15273a211e509f03ae0beb99511a) by David Bau supplies the local seeded random number generator for Midnight Match. The minified release file is unchanged. Its MIT notice appears in `vendor/seedrandom/LICENSE`. Each daily shuffle uses a private generator, leaving the main game and animation streams independent.
