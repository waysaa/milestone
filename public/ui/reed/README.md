# Pixel reed and hide UI

`panel-frame.svg` is an authored 24 × 24 pixel-grid nine-slice frame. Its six-pixel edges retain stepped reed corners and small tied bindings without gradients or soft shadows. Panels display the frame at 6 px; compact controls and scene labels use 4 px edges.

The hide, moss-green and clay-red faces are flat CSS colors. All town controls use the same frame and the native Town Pixel font. `src/TownIcons.tsx` contains original sixteen-pixel, square-edged SVG icons, including weather and seasons.

The previous four raster UI faces have been replaced and removed from the runtime assets. Scene sprites and their original PNG pixels are unchanged. Review captures stay outside Git.
