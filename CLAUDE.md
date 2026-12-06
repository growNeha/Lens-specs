# Museum Guide Lens (Snap Specs)

A Specs Lens that identifies the museum artifact the visitor is looking at, shows a floating info card beside it, answers spoken follow-up questions and switches languages. See README.md for the full design and setup.

## Layout

- `Assets/Scripts/MuseumGuide/core/`: pure TypeScript with NO Lens Studio globals. `GuideSession.ts` is the state machine (scan → recognise → show; ask; change language). Prompts and JSON parsing are in `Prompts.ts`. `ArtifactCatalog.ts` picks the active catalog from `core/catalogs/` (default: the generated Art Institute of Chicago catalog; regenerate it with `tools/fetch-aic-catalog.mjs`, never hand-edit it).
- `Assets/Scripts/MuseumGuide/services/`: Specs API wrappers. `ModelClient.ts` is the only file that knows the model provider (RSG OpenAI).
- `Assets/Scripts/MuseumGuide/components/`: `MuseumGuideController` (entry point) and `InfoCard` (rendering and gliding).

## Rules

- Keep `core/` free of Lens Studio APIs and run `npm test` after changing it.
- Camera frames may only leave the device through the Remote Service Gateway. Don't add InternetModule fetches that send camera data, because that needs Experimental APIs and blocks publishing.
- AI-generated or machine-translated text must keep its notice on the card (`InfoSource` in `core/Types.ts`).
- Don't call `CameraModule.requestCamera` in `onAwake`. It runs from `OnStartEvent`.

## Scene to build (when working through CLAD in Lens Studio)

1. Specs project with Spectacles Interaction Kit and Remote Service Gateway installed. Add a `RemoteServiceGatewayCredentials` object. The user pastes the token in themselves; never invent one.
2. `MuseumGuide` object with `MuseumGuideController`. Its child `InfoCard` (about 32 × 26 cm, front faces +Z) holds `InfoCard` and these Text children: Title, Meta, Body (wrapping, about 28 cm wide), Status, Notice.
3. A row of three SIK pinch buttons (Interactable + collider) on the card: ScanButton, AskButton and LanguageButton, each with a Text label.
4. Wire every `@input` on both components (see README "Wire inputs"), then run the preview and check the Logger for `[MuseumGuide]` messages.
5. If a Specs API or package import path differs from this code in the installed Lens Studio version, fix it in the affected `services/` or `components/` file and note it in README.
