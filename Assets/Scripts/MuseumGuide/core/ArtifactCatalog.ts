import { CatalogArtifact } from "./Types";

/**
 * SAMPLE CATALOG. Replace with your museum's collection.
 *
 * These entries describe common artifact types in general terms so the Lens can
 * be tried in any museum with similar objects. For a real deployment, give each
 * object its own entry with the museum's accession details and wall text.
 *
 * Tips for `visualHints`: describe shape, material, colour and any distinctive
 * marks the camera can see. The vision model uses these hints to pick the
 * entry, so two objects with similar hints may be confused.
 */
export const MUSEUM_NAME = "Sample Museum of World Cultures";

export const ARTIFACT_CATALOG: CatalogArtifact[] = [
  {
    id: "egy-canopic-jar",
    gallery: "Gallery 1 · Ancient Egypt",
    visualHints:
      "Small stone or pottery jar with a lid carved as a human, baboon, jackal or falcon head; often has hieroglyph columns on the body.",
    en: {
      title: "Canopic Jar",
      era: "Ancient Egypt, c. 2600–30 BCE",
      origin: "Egypt",
      description:
        "Canopic jars held the internal organs removed during mummification. Their lids often show the four Sons of Horus, each guarding one organ: Imsety (liver), Hapy (lungs), Duamutef (stomach) and Qebehsenuef (intestines).",
    },
    translations: {
      es: {
        title: "Vaso canopo",
        era: "Antiguo Egipto, c. 2600–30 a. C.",
        origin: "Egipto",
        description:
          "Los vasos canopos guardaban los órganos internos extraídos durante la momificación. Sus tapas suelen representar a los cuatro Hijos de Horus, cada uno protector de un órgano: Amset (hígado), Hapy (pulmones), Duamutef (estómago) y Qebehsenuf (intestinos).",
      },
    },
  },
  {
    id: "gre-red-figure-amphora",
    gallery: "Gallery 2 · Ancient Greece",
    visualHints:
      "Tall two-handled ceramic vessel with a narrow neck; figures left in orange-red clay against a glossy black background.",
    en: {
      title: "Red-Figure Amphora",
      era: "Classical Greece, c. 530–300 BCE",
      origin: "Athens, Greece",
      description:
        "Amphorae stored and carried wine and oil. In the red-figure technique, painters left the figures in the natural colour of the clay and filled the background with black slip, which let them draw fine details such as muscles and drapery with a brush.",
    },
  },
  {
    id: "ind-chola-nataraja",
    gallery: "Gallery 3 · South Asia",
    visualHints:
      "Bronze statue of a four-armed dancing figure inside a ring of flames, one leg raised, standing on a small crouching figure.",
    en: {
      title: "Shiva as Nataraja, Lord of the Dance",
      era: "Chola period, c. 10th–13th century CE",
      origin: "Tamil Nadu, India",
      description:
        "Chola bronzes were cast by the lost-wax method. Shiva dances inside a ring of fire that stands for the cycle of creation and destruction, while trampling a dwarf figure who represents ignorance. Such statues were carried in temple processions.",
    },
  },
  {
    id: "chn-ming-blue-white-vase",
    gallery: "Gallery 4 · East Asia",
    visualHints:
      "White porcelain vase or jar decorated in cobalt blue with dragons, flowers, clouds or scrolling vines.",
    en: {
      title: "Blue-and-White Porcelain Vase",
      era: "Ming dynasty, 1368–1644",
      origin: "Jingdezhen, China",
      description:
        "Painted with cobalt blue under a clear glaze and fired at high temperature, blue-and-white porcelain from the kilns of Jingdezhen was traded across Asia, the Middle East and Europe, and was widely imitated.",
    },
  },
  {
    id: "jpn-samurai-armor",
    gallery: "Gallery 4 · East Asia",
    visualHints:
      "Full suit of armour made of laced lacquered plates, with a helmet, face mask and flared shoulder guards; often displayed seated.",
    en: {
      title: "Samurai Armour (Gusoku)",
      era: "Edo period, 1603–1868",
      origin: "Japan",
      description:
        "Made from small lacquered iron or leather plates laced together with silk cord, this style of armour was flexible and light. In the peaceful Edo period, many suits were made for display and ceremony as much as for battle.",
    },
  },
  {
    id: "rom-marble-portrait-bust",
    gallery: "Gallery 2 · Ancient Rome",
    visualHints:
      "White or grey marble head and shoulders of a man or woman, realistic face, sometimes with blank eyes or a carved hairstyle.",
    en: {
      title: "Roman Portrait Bust",
      era: "Roman Empire, c. 1st century BCE – 3rd century CE",
      origin: "Roman Empire",
      description:
        "Roman portraits often show age and individual features in a realistic way. Hairstyles changed with imperial fashion, which helps historians date busts. Many were originally painted, but the colour has mostly worn away.",
    },
  },
  {
    id: "mes-cuneiform-tablet",
    gallery: "Gallery 1 · Ancient Near East",
    visualHints:
      "Small flat or pillow-shaped clay tablet covered in rows of tiny wedge-shaped marks.",
    en: {
      title: "Cuneiform Tablet",
      era: "Mesopotamia, c. 3200 BCE – 1st century CE",
      origin: "Mesopotamia (modern Iraq)",
      description:
        "Scribes pressed a cut reed into damp clay to make wedge-shaped signs. Cuneiform was used for more than 3,000 years to write languages such as Sumerian and Akkadian, recording everything from receipts and letters to laws and literature.",
    },
  },
  {
    id: "may-jade-mask",
    gallery: "Gallery 5 · The Americas",
    visualHints:
      "Face mask made from a mosaic of green jade pieces, with shell or obsidian eyes.",
    en: {
      title: "Maya Jade Mosaic Mask",
      era: "Classic Maya, c. 250–900 CE",
      origin: "Southern Mexico and Central America",
      description:
        "Jade was more precious than gold to the Maya and was linked to life, maize and breath. Mosaic masks like this were placed over the faces of rulers at burial to help them become divine ancestors.",
    },
  },
];

export function findArtifact(id: string | null | undefined): CatalogArtifact | null {
  if (!id) {
    return null;
  }
  return ARTIFACT_CATALOG.find((a) => a.id === id) ?? null;
}
