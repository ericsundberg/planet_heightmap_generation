# Import

**Your own landmass, its climate:** [orogen.studio/import](https://orogen.studio/import)

Bring a heightmap, whether hand-drawn, from another tool or of a real planet, and Orogen wraps it onto a globe and runs
the full seasonal climate on it, with its rivers and lakes, its ice age, its land's cover and what it could feed, and
optional erosion and sculpting. It opens with Earth, so you can see how well the climate matches the real one. Use it to
check how a world you drew would really behave.

The view (the layer tabs, the map projections), the climate, the finish and the export panel are shared by every tool:
see [shared.md](shared.md). Back to the [README](../README.md).

## Your heightmap

- A 2 : 1 equirectangular greyscale image: PNG, JPEG or WebP.
- Grey values at or below the selected sea-level threshold become water. Brighter land represents higher elevation.
- The default sea-level threshold is 15, selected for the reference Earth image.
- White represents the configured maximum elevation before terrain sculpting.
- Images are decoded to 8-bit greyscale, even if the source file has higher precision. Lossless PNG is recommended.
- Your image stays on your device: nothing is uploaded.
- Generate's and Evolution's **Land heightmap** exports can be imported here, although exact elevation and coastline
  reproduction depends on the import settings.
- Imported worlds can't be shared with planet codes.

## What it does

1. The image is laid onto the sphere at the Detail chosen and shaped by the sculpting sliders that shape an image
   (Terrain warp, Smoothing, Ridge sharpening), plus the existing detail noise and soil creep passes: the first picture.
2. Evolution's finish then runs on it in the background (`v2/js/finish/finish.js`; plans/SHARED_CORE_PLAN.md U4): the
   climate, the rivers routed and carved as deep as the erosion sliders ask, lakes, the last ice age, dunes and loess,
   the land's cover (the Satellite view, with clouds) and its food. An imported map has no plates and no history,
   so no Plates or Geology view.

## Controls

- **Elevation encoding**: Orogen legacy uses the original nonlinear elevation scale. Linear elevation maps grey values
  above the sea-level threshold proportionally to physical elevation.
- **Sea level**: an integer from 0 to 254, defaulting to 15. Adjust using the slider or numeric input. Both controls
  remain synchronized. Switching encoding retains the selected threshold.
- **Maximum elevation**: the physical elevation represented by white, in metres. Fixed at 6,000 m in legacy mode
  and adjustable from 1 to 6,000 m in linear mode.
- **Choose image**: opens and prepares an image locally. A loading indicator and status message remain visible
  during preparation. Failed images produce an error and cannot be imported. Choose another image or retry.
- **Preview**: view the decoded grayscale image, land/water classification or physical elevation. The land/water
  preview is selected by default. Statistics use every source pixel, weighted by latitude, while the preview
  uses a bounded raster. Changes to elevation settings update the preview without running the simulation.
  Elevation brightness uses a fixed 0 to 6,000 m scale. Statistics describe the source before mesh sampling
  and terrain sculpting, not the finished planet.
- **Import seed**: an integer from 0 to 2,147,483,645, defaulting to 1234. The seed controls the sphere mesh
  and seeded terrain processing. Randomize selects a different seed. Changes apply on Import, while Reapply
  retains the original seed. The applied-seed label identifies the current imported terrain.
- **Detail**: how finely the image is laid onto the sphere, from Coarse to Fine (204,000 regions by default).
- **Import**: applies the selected image and elevation settings to a new simulation.
- **Preserve source terrain**: enabled by default. Disables all terrain sculpting and subsequent elevation
  modifications. Climate, runoff, conservative lake selection, river routing, ice diagnostics, vegetation and
  farming calculations continue on the fixed terrain. Procedural relief beyond the mesh is disabled.
  All sampled cells at or below sea level retain their source water classification.
  Hydrology uses a temporary routing surface to model narrow drainage channels without modifying physical elevations.
  Generated lakes must satisfy the existing minimum depth, area and discharge-dependent retention requirements.
  Virtual excavation is reported separately from physical terrain changes.
  The setting applies on Import or Reapply.
- **Terrain sculpting**: Terrain warp, Smoothing and Ridge sharpening shape the image; Glacial, Hydraulic and Thermal
  Erosion are read by the finish's carving. All at 0 by default; detail noise and soil creep run when terrain preservation is disabled.
  **Reapply** shapes and finishes the existing imported terrain again without changing its elevation encoding.
- **Climate**: Temperature (−30 to +30 W/m²) and Precipitation (±50 %); releasing either finishes the map again.
- The layer tabs are Terrain, Satellite, Climate, Food and Heightmap.

## Elevation limitations

Orogen's internal elevation conversion caps land heights at 6,000 m. This is a simulation limitation, not the actual
maximum elevation of Earth.

The maximum elevation setting corresponds to an input grey value of 255. Images whose brightest pixels are darker
than white will have a lower decoded maximum elevation.

Increasing the sea-level threshold also rescales the remaining land elevations. Matching Earth's land coverage does
not necessarily reproduce its exact coastlines or physical elevations.

Neither encoding reconstructs bathymetry or below-sea-level land. Ocean depth retains the existing simulation
behaviour. Mesh sampling and post-processing can alter the original coastline and elevation.

## Import implementation (fork)

The import worker accepts an optional `heightmapEncoding` settings object and a numeric `seed` on its
`importHeightmap` message. Omitting the seed now defaults to 1234 instead of selecting a random seed.

Repeating an import with the same decoded image, seed, Detail, elevation settings, sculpting settings, climate
settings and software version is intended to reproduce the same world. Exact equivalence across different
browsers, hardware and software versions is not guaranteed. Changing the seed does not change the source preview.

For backward compatibility, omitting the settings retains the original legacy interpretation with sea level 1.
The decoder's fallback sea-level threshold in linear mode is 0. The Import page explicitly supplies its selected
settings, initially using sea level 15.

The implementation is separated into:

- `js/heightmap-import/config.js`: configuration validation.
- `js/heightmap-import/elevation.js`: elevation decoding.
- `js/heightmap-import/sampling.js`: spherical raster sampling.
- `js/heightmap-import/controls.js`: interface controls and selected settings.
- `js/heightmap-import/image-raster.js`: grayscale extraction and preview preparation.
- `js/heightmap-import/image-loader.js`: image loading, progress feedback and error handling.
- `js/heightmap-import/preview-statistics.js`: weighted histograms and decoded elevation statistics.
- `js/heightmap-import/preview-raster.js`: bounded preview sampling and rendering.
- `js/heightmap-import/preview.js`: interactive preview coordination.
- `js/heightmap-import/seed.js`: import seed defaults, validation and random selection.
- `js/heightmap-import/seed-controls.js`: seed input and applied-seed feedback.
- `js/heightmap-import/shape.js`: initial terrain shaping and optional preservation.
- `js/heightmap-import/terrain-controls.js`: preservation toggle and terrain settings.
- `v2/js/finish/fixed-terrain.js`: fixed water classification and exact elevation auditing.
- `heightmap-encoding.css`: import-specific field styling.

## Testing

Run `node --test tuning/climate/test-heightmap-import.mjs` to test the conversion and sampling.

Run `node --test tuning/climate/test-heightmap-controls.mjs` to test the interface control logic.

Run `node --test tuning/climate/test-heightmap-image.mjs` to test image-loading behavior.

Run `node --test tuning/climate/test-heightmap-preview.mjs` to test preview behavior.

Run `node --test tuning/climate/test-heightmap-seed.mjs` to test seed behavior and reproducibility.

Run `node --test tuning/climate/test-heightmap-preservation.mjs` to test initial terrain preservation.

Preserved imports are checked for exact mesh-level elevation equality at the end of the finish pipeline.
Raster interpolation, mesh resolution and the source image encoding still limit geographic fidelity.
Lake selection and virtual drainage are approximate. A virtual channel represents drainage that the imported mesh
cannot necessarily resolve. The existing sea-seeded routing model has limitations on land-only worlds.

Run `node --test tuning/climate/test-heightmap-finish.mjs` for finished preservation tests.

Run `node --test tuning/climate/test-heightmap-hydrology.mjs` for conservative hydrology regression tests.
Run `node tuning/climate/diagnose-fixed-earth.mjs` to assess generated lake coverage on reference Earth.
