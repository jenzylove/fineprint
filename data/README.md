# Catalogue data

`catalog.json` is built from Open Beauty Facts (https://world.openbeautyfacts.org). Every product keeps its real ingredient text and a `sourceUrl` back to its page.
Open Beauty Facts data is available under the Open Database License (ODbL 1.0); contributors are credited at openbeautyfacts.org, and this derived dataset stays under ODbL.
Ingredient classes (fragrance, retinoids, darkSpotActives, exfoliants, soothing) are computed by `src/lib/ingredients.ts`, not supplied by the source.
Rebuild with `npx tsx scripts/build-catalog.ts` (sequential requests, about 1 second apart).
Product images are linked from Open Beauty Facts and are licensed CC BY-SA by their uploaders.
