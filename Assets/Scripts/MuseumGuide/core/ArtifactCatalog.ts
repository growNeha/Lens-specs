import { AIC_CATALOG, AIC_MUSEUM_NAME } from "./catalogs/ArtInstituteChicagoCatalog";
import { SAMPLE_CATALOG, SAMPLE_MUSEUM_NAME } from "./catalogs/SampleCatalog";
import { CatalogArtifact } from "./Types";

/**
 * The catalog the Lens uses. Switch museums here.
 *
 * - AIC_CATALOG: 36 objects on view at the Art Institute of Chicago, built from
 *   its open-access API by tools/fetch-aic-catalog.mjs (CC0 data).
 * - SAMPLE_CATALOG: generic artifact types (canopic jar, amphora, …) for trying
 *   the Lens in any museum, with one Spanish translation as an example.
 *
 * For your own museum, add catalogs/YourMuseumCatalog.ts in the same shape and
 * point these two constants at it.
 */
export const MUSEUM_NAME = AIC_MUSEUM_NAME;
export const ARTIFACT_CATALOG: CatalogArtifact[] = AIC_CATALOG;

export const ALL_CATALOGS: Record<string, CatalogArtifact[]> = {
  aic: AIC_CATALOG,
  sample: SAMPLE_CATALOG,
};

export { SAMPLE_CATALOG, SAMPLE_MUSEUM_NAME, AIC_CATALOG, AIC_MUSEUM_NAME };

export function findArtifact(id: string | null | undefined): CatalogArtifact | null {
  if (!id) {
    return null;
  }
  return ARTIFACT_CATALOG.find((a) => a.id === id) ?? null;
}
