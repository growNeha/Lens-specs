# Museum Guide: a Snap Specs Lens

An AR museum guide for Snap Specs. A visitor looks at an artifact and pinches **Scan**, and a card appears beside the object with its name, era, origin and story. They can pinch **Ask** to ask a spoken follow-up question, and switch the card's language with the language button.

```
 look at artifact ──► pinch Scan ──► camera frame ──► vision model (via Snap Remote Service Gateway)
                                                          │
                     ┌────────────────────────────────────┴──────────────────────┐
              matches a catalog entry                                    not in the catalog
                     │                                                           │
        museum's curated text (or a                                AI-written description,
        machine translation of it)                                 marked "AI-generated"
                     └──────────────► floating card beside the artifact ◄───────┘
                                        │                    │
                                  pinch Ask             pinch language
                              (speak a question)     (en/es/fr/de/hi/ja/zh)
```

## What's in this repo

| Path | What it is |
| --- | --- |
| `Assets/Scripts/MuseumGuide/core/` | Plain TypeScript with no Lens Studio APIs: catalog, languages, prompts, response parsing and the `GuideSession` state machine. Unit-tested. |
| `Assets/Scripts/MuseumGuide/core/ArtifactCatalog.ts` | **Chooses which museum's catalog the Lens uses.** |
| `Assets/Scripts/MuseumGuide/core/catalogs/` | Catalogs: 36 real objects on view at the Art Institute of Chicago (generated, the default), and generic sample artifacts. |
| `tools/fetch-aic-catalog.mjs` | Rebuilds the Chicago catalog from the museum's open API. |
| `Assets/Scripts/MuseumGuide/services/` | Thin wrappers over Specs APIs: camera (`CameraModule`), model (`Remote Service Gateway`), speech (`AsrModule`), surface hit tests (`WorldQueryModule`). |
| `Assets/Scripts/MuseumGuide/components/` | The two Lens Studio components you attach in the scene: `MuseumGuideController` and `InfoCard`. |
| `tests/` | Node tests for `core/` (`npm install && npm test`). |
| `CLAUDE.md` | Context for Claude Code when you build the scene with CLAD. |

## Set up in Lens Studio

You need Lens Studio 5.15 or later and a Specs device, or the Lens Studio preview.

### Option A: let Claude build the scene with CLAD

1. In Lens Studio, create a new **Specs** project from the CLAD template, following Snap's CLAD guide.
2. Copy this repo's `Assets/Scripts/MuseumGuide` folder into the project's `Assets/Scripts/`.
3. Connect Claude Code to Lens Studio as the CLAD guide describes, then open Claude Code in the project folder and copy this repo's `CLAUDE.md` there.
4. Ask Claude:
   > Set up the Museum Guide scene described in CLAUDE.md: install Remote Service Gateway, build the info card with Scan, Ask and language buttons using SIK, wire MuseumGuideController and InfoCard, then run it in the preview.

### Option B: by hand

1. **New project:** Home → *Spectacles* template (it includes the Spectacles Interaction Kit, SIK).
2. **Packages** (Asset Library): install **Remote Service Gateway**. If the template doesn't already include it, also install **Spectacles Interaction Kit**.
3. **API token:** Window → *Remote Service Gateway Token* → generate a token, then add a `RemoteServiceGatewayCredentials` object to the scene and paste the token into it.
4. **Scripts:** copy `Assets/Scripts/MuseumGuide` into your project's `Assets/Scripts/`.
5. **Card:** build this hierarchy (sizes in cm):

   ```
   MuseumGuide                      ← MuseumGuideController
   └── InfoCard                     ← InfoCard (≈ 32 × 26 panel, front faces +Z)
       ├── Background               ← rounded-rectangle image or SIK ContainerFrame
       ├── Title        (Text, 2.4)
       ├── Meta         (Text, 1.4)  era · origin · gallery
       ├── Body         (Text, 1.6)  description / answer, wrap on, ~28 wide
       ├── Status       (Text, 1.4)
       ├── Notice       (Text, 1.1)  small grey print
       └── Buttons (row along the bottom)
           ├── ScanButton           ← SIK PinchButton/Interactable + collider
           │   └── Label (Text)
           ├── AskButton            ← SIK PinchButton/Interactable + collider
           │   └── Label (Text)
           └── LanguageButton       ← SIK PinchButton/Interactable + collider
               └── Label (Text)
   ```

   Each button needs an `Interactable` component (SIK) and a `ColliderComponent`. SIK's `PinchButton` prefab already has both.
6. **Wire inputs.** On `InfoCard`, assign the six Text fields, the three button label Texts and `askButton` (the AskButton object). On `MuseumGuideController`, assign `camera` (the template's Camera Object), `card` (the InfoCard component) and the three button objects.
7. **Fonts:** to use Hindi, Japanese or Chinese, give the card's Text components a font that has those glyphs. Otherwise remove those languages from the controller's `languages` input.
8. **Try it:** in the Preview, choose a Specs device and point the simulated camera at an object, or use **Send to Spectacles** to try it on the device.

### Settings on `MuseumGuideController`

| Input | Default | Meaning |
| --- | --- | --- |
| `model` | `gpt-4.1-mini` | Vision model used through the Remote Service Gateway |
| `startLanguage` | `en` | Card language at launch |
| `languages` | `en,es,fr,de,hi,ja,zh` | Languages the language button cycles through |

## Artifact catalogs

### Included: Art Institute of Chicago (default)

`core/catalogs/ArtInstituteChicagoCatalog.ts` lists 36 objects that were **on view** when the file was generated: 6 each from the Greek/Roman/Byzantine, African (including Egyptian), Asian, Americas, European decorative arts, and European painting and sculpture departments. Each entry has its gallery number and the museum's short label text. Highlights include Seurat's *A Sunday on La Grande Jatte*, Van Gogh's *The Bedroom*, Caillebotte's *Paris Street; Rainy Day*, a Greek amphora by the Achilles Painter, the Coronation Stone of Moctezuma, and a Chola-period Buddha.

It comes from the [Art Institute of Chicago API](https://api.artic.edu/docs/). The data used is CC0. The script deliberately uses `short_description` and not the CC-BY `description` field, and `visualHints` is built from the museum's own image alt text. Galleries change, so rebuild it before a visit:

```bash
NODE_USE_ENV_PROXY=1 node tools/fetch-aic-catalog.mjs      # 6 per department
NODE_USE_ENV_PROXY=1 node tools/fetch-aic-catalog.mjs 10   # 10 per department
npm test
```

(`NODE_USE_ENV_PROXY=1` is only needed behind an HTTPS proxy.)

Other museums with open collection data you could build a catalog from the same way: [The Met](https://metmuseum.github.io/) (CC0, no label text), [Cleveland Museum of Art](https://openaccess-api.clevelandart.org/) (CC0, includes descriptions), [Smithsonian](https://www.si.edu/openaccess) (CC0, free API key), and [Rijksmuseum](https://data.rijksmuseum.nl/) (free API key).

### Switching or adding a museum

Point the two constants in `core/ArtifactCatalog.ts` at another catalog, for example `SAMPLE_CATALOG` for generic artifact types. To add your own museum, create `core/catalogs/YourMuseumCatalog.ts` with entries like this, then add it to `ALL_CATALOGS` so the tests check it:

```ts
{
  id: "acc-1923-114",                       // unique, e.g. the accession number
  gallery: "Room 12 · Bronze Age",
  visualHints: "Green-patinated bronze axe head with a socket and a raised rib",
  en: { title: "...", era: "...", origin: "...", description: "..." },
  translations: { es: { ... } },            // optional; missing languages are machine-translated
}
```

- **`visualHints` is the main thing that decides matching.** Describe what the camera sees (shape, material, colour, markings) and make similar objects distinguishable.
- Keep descriptions to about 60–90 words so they fit the card. The tests fail above 100.
- The whole catalog goes into every scan request. A few dozen entries works well. For hundreds of objects, filter the list by gallery first, for example with a gallery picker or by location.

How confident a match must be is set by `MIN_MATCH_CONFIDENCE` (catalog match) and `MIN_RECOGNITION_CONFIDENCE` (any answer at all) in `core/Prompts.ts`.

## Privacy and accuracy

- On each Scan, one low-quality JPEG of the visitor's view goes to the model provider through Snap's Remote Service Gateway. Nothing is sent until the visitor pinches. Check that this fits the museum's photography and privacy rules, and tell visitors.
- Spoken questions are transcribed by Specs' speech module, and the text goes to the model.
- AI-written descriptions and translations are labelled on the card. Curated catalog text is shown as written.

## Development

```bash
npm install
npm test        # compiles core/ + tests with tsc, runs node:test
```

`core/` must not use Lens Studio globals (`print`, `require("LensStudio:…")`, `vec3`, …), so that it keeps running under Node.

The Lens Studio-specific files (`services/`, `components/`) are written against the Specs APIs (CameraModule, Remote Service Gateway, AsrModule, WorldQueryModule, SIK) but have **not yet been compiled in Lens Studio**. If an import path or API name differs in your Lens Studio version, the fix should be confined to that one file.
