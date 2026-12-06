import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ALL_CATALOGS,
  ARTIFACT_CATALOG,
  SAMPLE_CATALOG,
  SAMPLE_MUSEUM_NAME as MUSEUM_NAME,
} from "../Assets/Scripts/MuseumGuide/core/ArtifactCatalog";
import { GuideSession, GuideView } from "../Assets/Scripts/MuseumGuide/core/GuideSession";
import { LANGUAGES, nextLanguage, uiStrings } from "../Assets/Scripts/MuseumGuide/core/Languages";
import {
  buildFollowUpMessages,
  buildRecognitionMessages,
  ChatMessage,
  extractJsonObject,
  MAX_HISTORY_TURNS,
  parseRecognition,
  resolveRecognition,
} from "../Assets/Scripts/MuseumGuide/core/Prompts";

// Behaviour tests use the hand-written sample catalog, whose ids and translations are stable.
const catalog = SAMPLE_CATALOG;

// ---------------------------------------------------------------------------
// Catalog and languages
// ---------------------------------------------------------------------------

for (const [name, entries] of Object.entries(ALL_CATALOGS)) {
  test(`${name} catalog: ids unique, every entry complete and card-sized`, () => {
    assert.ok(entries.length > 0);
    const ids = entries.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const a of entries) {
      assert.ok(a.gallery && a.visualHints, a.id);
      assert.ok(a.en.title && a.en.era && a.en.origin && a.en.description, a.id);
      assert.ok(a.en.description.split(" ").length <= 100, `${a.id} description too long for the card`);
      assert.ok(!/<[a-z]/i.test(a.en.description), `${a.id} has HTML`);
    }
  });
}

test("the active catalog is one of the known catalogs", () => {
  assert.ok(Object.values(ALL_CATALOGS).includes(ARTIFACT_CATALOG));
});

test("recognition prompt for the full active catalog stays a reasonable size", () => {
  const msgs = buildRecognitionMessages(ARTIFACT_CATALOG, "QUJD", "en", "Museum");
  const words = (msgs[0].content as string).split(/\s+/).length;
  assert.ok(words < 4000, `${words} words`);
});

test("every language has every UI string", () => {
  const keys = Object.keys(uiStrings("en"));
  for (const l of LANGUAGES) {
    const ui = uiStrings(l.code) as unknown as Record<string, string>;
    for (const k of keys) {
      assert.ok(ui[k], `${l.code}.${k}`);
    }
  }
});

test("nextLanguage cycles through enabled languages and wraps", () => {
  assert.equal(nextLanguage("en", ["en", "es", "fr"]), "es");
  assert.equal(nextLanguage("fr", ["en", "es", "fr"]), "en");
  // A language that isn't enabled goes to the first enabled one.
  assert.equal(nextLanguage("de", ["en", "es"]), "en");
});

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

test("extractJsonObject handles fences, prose and braces inside strings", () => {
  assert.deepEqual(extractJsonObject('```json\n{"a": 1}\n```'), { a: 1 });
  assert.deepEqual(extractJsonObject('Sure! {"a": "x } y", "b": {"c": 2}} done'), { a: "x } y", b: { c: 2 } });
  assert.throws(() => extractJsonObject("no json here"));
});

test("parseRecognition keeps known ids, drops invented ones and clamps confidence", () => {
  const ok = parseRecognition('{"catalogId": "mes-cuneiform-tablet", "confidence": 0.9, "ai": null}', catalog);
  assert.equal(ok.catalogId, "mes-cuneiform-tablet");
  assert.equal(ok.confidence, 0.9);

  const invented = parseRecognition('{"catalogId": "made-up", "confidence": 3, "ai": null}', catalog);
  assert.equal(invented.catalogId, null);
  assert.equal(invented.confidence, 1);
});

test("recognition prompt lists the catalog, the language and the image", () => {
  const msgs = buildRecognitionMessages(catalog, "QUJD", "fr", MUSEUM_NAME);
  const system = msgs[0].content as string;
  for (const a of catalog) {
    assert.ok(system.includes(a.id));
  }
  assert.ok(system.includes("French"));
  const user = msgs[1].content as Array<{ type: string; image_url?: { url: string } }>;
  assert.equal(user[1].image_url?.url, "data:image/jpeg;base64,QUJD");
});

// ---------------------------------------------------------------------------
// Resolution rules
// ---------------------------------------------------------------------------

const aiText = { title: "Bronze mirror", era: "Probably Han dynasty", origin: "China", description: "A polished mirror." };

test("confident catalog match shows curated text", () => {
  const r = resolveRecognition({ catalogId: "jpn-samurai-armor", confidence: 0.8, ai: null }, catalog, "en");
  assert.equal(r.kind, "info");
  assert.equal(r.kind === "info" && r.info.source, "catalog");
});

test("catalog match uses a curated translation when one exists", () => {
  const r = resolveRecognition({ catalogId: "egy-canopic-jar", confidence: 0.8, ai: null }, catalog, "es");
  assert.equal(r.kind === "info" && r.info.text.title, "Vaso canopo");
});

test("catalog match without a curated translation needs translating", () => {
  const r = resolveRecognition({ catalogId: "egy-canopic-jar", confidence: 0.8, ai: null }, catalog, "de");
  assert.equal(r.kind, "needsTranslation");
});

test("weak catalog match falls back to AI text, and nothing usable is not recognised", () => {
  const weak = resolveRecognition({ catalogId: "egy-canopic-jar", confidence: 0.4, ai: aiText }, catalog, "en");
  assert.equal(weak.kind === "info" && weak.info.source, "ai");

  const none = resolveRecognition({ catalogId: null, confidence: 0.1, ai: aiText }, catalog, "en");
  assert.equal(none.kind, "notRecognized");
});

test("follow-up prompt keeps only recent history and asks for the visitor's language", () => {
  const info = { catalogId: null, gallery: null, text: aiText, source: "ai" as const, language: "ja" as const };
  const history = Array.from({ length: 20 }, (_, i) => ({
    role: (i % 2 ? "assistant" : "user") as "user" | "assistant",
    content: `turn ${i}`,
  }));
  const msgs = buildFollowUpMessages(info, history, "How old is it?", MUSEUM_NAME);
  assert.equal(msgs.length, 1 + MAX_HISTORY_TURNS + 1);
  assert.ok((msgs[0].content as string).includes("Japanese"));
  assert.ok((msgs[0].content as string).includes("may be wrong"));
  assert.equal(msgs[msgs.length - 1].content, "How old is it?");
});

// ---------------------------------------------------------------------------
// GuideSession end to end, with a fake camera and model
// ---------------------------------------------------------------------------

function fakeModel(replies: Array<string | ((m: ChatMessage[]) => string)>) {
  const calls: ChatMessage[][] = [];
  return {
    calls,
    chat: async (messages: ChatMessage[]) => {
      calls.push(messages);
      const next = replies.shift();
      if (next === undefined) {
        throw new Error("unexpected model call");
      }
      return typeof next === "function" ? next(messages) : next;
    },
  };
}

function makeSession(replies: Array<string | ((m: ChatMessage[]) => string)>, language: "en" | "es" | "de" = "en") {
  const model = fakeModel(replies);
  const session = new GuideSession(
    { captureJpegBase64: async () => "IMG", chat: model.chat },
    { catalog, museumName: MUSEUM_NAME, language, enabledLanguages: ["en", "es", "de"] },
  );
  const views: GuideView[] = [];
  session.onChange((v) => views.push(v));
  return { session, model, views };
}

test("scan → catalog card → follow-up question", async () => {
  const { session, model, views } = makeSession([
    '{"catalogId": "gre-red-figure-amphora", "confidence": 0.92, "ai": null}',
    "Red-figure painting appeared in Athens around 530 BCE.",
  ]);

  await session.scan();
  assert.ok(views.some((v) => v.status === "scanning"));
  let v = session.view();
  assert.equal(v.status, "showing");
  assert.equal(v.info?.text.title, "Red-Figure Amphora");
  assert.equal(v.notice, "");
  assert.equal(v.canAsk, true);

  assert.equal(session.beginListening(), true);
  assert.equal(session.view().status, "listening");
  await session.ask("When was this style invented?");
  v = session.view();
  assert.equal(v.status, "showing");
  assert.equal(v.lastQuestion, "When was this style invented?");
  assert.match(v.lastAnswer ?? "", /530 BCE/);
  // The follow-up prompt carried the artifact's label text.
  assert.ok((model.calls[1][0].content as string).includes("Red-Figure Amphora"));
});

test("unknown object gets an AI card with a notice", async () => {
  const { session } = makeSession([JSON.stringify({ catalogId: null, confidence: 0.7, ai: aiText })]);
  await session.scan();
  const v = session.view();
  assert.equal(v.info?.source, "ai");
  assert.equal(v.notice, uiStrings("en").aiNotice);
});

test("nothing in view shows 'not recognised' and disables Ask", async () => {
  const { session } = makeSession(['{"catalogId": null, "confidence": 0, "ai": null}']);
  await session.scan();
  const v = session.view();
  assert.equal(v.status, "notRecognized");
  assert.equal(v.canAsk, false);
  assert.equal(session.beginListening(), false);
});

test("changing language uses curated text, then translates and caches", async () => {
  const translated = { title: "Kanopenkrug", era: "Altes Ägypten", origin: "Ägypten", description: "Eingeweidekrug." };
  const { session, model } = makeSession([
    '{"catalogId": "egy-canopic-jar", "confidence": 0.95, "ai": null}',
    JSON.stringify(translated),
  ]);
  await session.scan();

  await session.cycleLanguage(); // en → es: curated, no model call
  assert.equal(session.view().info?.text.title, "Vaso canopo");
  assert.equal(model.calls.length, 1);

  await session.cycleLanguage(); // es → de: translated by the model
  let v = session.view();
  assert.equal(v.info?.text.title, "Kanopenkrug");
  assert.equal(v.info?.source, "catalog-translated");
  assert.equal(v.notice, uiStrings("de").translatedNotice);
  assert.equal(model.calls.length, 2);

  await session.setLanguage("en");
  await session.setLanguage("de"); // cached: no third call
  v = session.view();
  assert.equal(v.info?.text.title, "Kanopenkrug");
  assert.equal(model.calls.length, 2);
});

test("a model failure shows an error and the visitor can scan again", async () => {
  const { session } = makeSession([
    () => {
      throw new Error("network down");
    },
    '{"catalogId": "may-jade-mask", "confidence": 0.9, "ai": null}',
  ]);
  await session.scan();
  assert.equal(session.view().status, "error");
  assert.equal(session.view().busy, false);

  await session.scan();
  assert.equal(session.view().info?.text.title, "Maya Jade Mosaic Mask");
});

test("a reply that arrives after the language changed is dropped", async () => {
  let release: (s: string) => void = () => {};
  const model = {
    chat: (_m: ChatMessage[]) => new Promise<string>((resolve) => (release = resolve)),
  };
  const session = new GuideSession(
    { captureJpegBase64: async () => "IMG", chat: model.chat },
    { catalog, museumName: MUSEUM_NAME, enabledLanguages: ["en", "es"] },
  );
  const scanning = session.scan();
  await new Promise((r) => setImmediate(r));
  await session.setLanguage("es");
  release('{"catalogId": "egy-canopic-jar", "confidence": 0.9, "ai": null}');
  await scanning;

  const v = session.view();
  assert.equal(v.info, null);
  assert.equal(v.busy, false);
  assert.equal(v.language, "es");
});
