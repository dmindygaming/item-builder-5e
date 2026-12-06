/**
 * Species and subclasses, written the way D&D5e's own 2024 ones are:
 *
 * Species (item type "race")
 *   - creature type, walking and other speeds, and senses in the species' own fields
 *   - Size advancement (one size, or the player's choice of several)
 *   - Item Grant advancement for its traits (feature items of type "Species Feature")
 *   - Item Choice advancement for "choose one" traits, such as a lineage
 *
 * Subclass (item type "subclass")
 *   - the class it belongs to (D&D5e offers it when that class reaches its subclass level)
 *   - Item Grant advancement for its features at each level, Item Choice for "choose one" features
 *   - Scale Value advancement for numbers and dice that grow with level (@scale.<subclass>.<name>)
 *   - Item Grant advancement for always-prepared spells at each level
 *   - optional spellcasting (a third-caster such as the Eldritch Knight)
 *
 * D&D5e runs all of it when the species or subclass is added to a character, Item Builder or not.
 * Everything here is plain data in, plain data out, so it can be tested without Foundry.
 */
import { advancementObject } from "./asi.mjs";

const MODULE_ID = "item-builder-5e";

export const SIZE_KEYS = ["tiny", "sm", "med", "lg", "huge", "grg"];
const SIZE_WORDS = { tiny: "tiny", small: "sm", medium: "med", large: "lg", huge: "huge", gargantuan: "grg" };
export const SPEED_KEYS = ["walk", "fly", "swim", "climb", "burrow"];
export const SENSE_KEYS = ["darkvision", "blindsight", "tremorsense", "truesight"];
export const SCALE_TYPES = { number: "Number", dice: "Dice", distance: "Distance" };
export const CASTER_PROGRESSIONS = { none: "None", third: "One-Third Caster", half: "Half Caster", full: "Full Caster", pact: "Pact Magic" };

export const DEFAULT_SPECIES = {
  creatureType: "humanoid", subtype: "", sizes: ["med"], sizeHint: "",
  speeds: { walk: "30", fly: "", swim: "", climb: "", burrow: "" }, hover: false,
  senses: { darkvision: "", blindsight: "", tremorsense: "", truesight: "" }
};
export const DEFAULT_SUBCLASS = { classIdentifier: "", spellcasting: { progression: "none", ability: "" }, scales: [], spells: [] };

export function rid() {
  if ( globalThis.foundry?.utils?.randomID ) return foundry.utils.randomID();
  const c = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return Array.from({ length: 16 }, () => c[Math.floor(Math.random() * c.length)]).join("");
}

/** "Dragon's Breath (Gold)" → "dragons-breath-gold": D&D5e's identifier style. */
export function slug(name) {
  return String(name ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function speciesSettings(s) {
  const d = structuredClone(DEFAULT_SPECIES);
  const out = { ...d, ...(s ?? {}) };
  out.speeds = { ...d.speeds, ...(s?.speeds ?? {}) };
  out.senses = { ...d.senses, ...(s?.senses ?? {}) };
  out.sizes = [...new Set((out.sizes ?? []).filter(k => SIZE_KEYS.includes(k)))];
  if ( !out.sizes.length ) out.sizes = ["med"];
  return out;
}

export function subclassSettings(s) {
  const out = { ...structuredClone(DEFAULT_SUBCLASS), ...(s ?? {}) };
  out.spellcasting = { progression: "none", ability: "", ...(s?.spellcasting ?? {}) };
  out.scales = (out.scales ?? []).map(x => ({ id: x.id || rid(), title: x.title ?? "", identifier: x.identifier ?? "", type: SCALE_TYPES[x.type] ? x.type : "number", values: { ...(x.values ?? {}) } }));
  out.spells = (out.spells ?? []).map(x => ({ id: x.id || rid(), level: Number(x.level) || 3, uuids: [...new Set((x.uuids ?? []).filter(Boolean))] }));
  return out;
}

/** One feature row: written here (text) or an existing feature item (uuid); a choice row holds options. */
export function featureSettings(list, { kind="species" }={}) {
  const lvl = v => kind === "species" ? 0 : Math.max(1, Math.min(20, Number(v) || 3));
  const one = f => ({
    id: f?.id || rid(), name: String(f?.name ?? ""), text: String(f?.text ?? ""),
    uuid: String(f?.uuid ?? ""), madeUuid: String(f?.madeUuid ?? ""), madeText: String(f?.madeText ?? ""), madeName: String(f?.madeName ?? "")
  });
  return (list ?? []).map(f => f?.kind === "choice"
    ? { kind: "choice", id: f.id || rid(), level: lvl(f.level), name: String(f.name ?? ""), count: Math.max(1, Number(f.count) || 1), options: (f.options ?? []).map(one) }
    : { kind: "feature", level: lvl(f?.level), ...one(f) });
}

/** The uuid a feature row grants: its own item, or the one Item Builder made from its text. */
export function featureUuid(f) { return f.uuid || f.madeUuid || ""; }

const levelList = features => [...new Set(features.map(f => f.level))].sort((a, b) => a - b);

/** "d8" → { faces: 8 }, "2d6" → { number: 2, faces: 6 }; numbers and distances → { value }. */
export function scaleEntry(type, raw) {
  const t = String(raw ?? "").trim();
  if ( !t ) return null;
  if ( type === "dice" ) {
    const m = t.match(/^(\d*)\s*d\s*(\d+)$/i);
    if ( !m ) return null;
    return m[1] && Number(m[1]) !== 1 ? { number: Number(m[1]), faces: Number(m[2]) } : { faces: Number(m[2]) };
  }
  const n = Number(t.replace(/\s*(?:ft|feet|foot)\.?$/i, ""));
  return Number.isFinite(n) ? { value: n } : null;
}

/**
 * The advancement a species or subclass needs, keyed by role (so re-saving keeps the same IDs and
 * the choices characters already made). `grant(uuid)` may swap a uuid for its compendium copy.
 */
export function originAdvancementData(kind, { name="", species, subclass, features=[], grant=u => u }={}) {
  const out = {};
  const rows = featureSettings(features, { kind });
  const restrictType = kind === "species" ? "race" : "class";
  if ( kind === "species" ) {
    const s = speciesSettings(species);
    out.size = { type: "Size", level: 0, name: "", title: "",
      hint: s.sizeHint || "", configuration: { sizes: s.sizes } };
  }
  for ( const level of levelList(rows.filter(f => f.kind === "feature")) ) {
    const items = rows.filter(f => f.kind === "feature" && f.level === level).map(featureUuid).filter(Boolean).map(grant)
      .map(uuid => ({ uuid, optional: false }));
    if ( !items.length ) continue;
    const title = kind === "species" ? `${name || "Species"} Traits` : "Subclass Features";
    out[kind === "species" ? "traits" : `grant:${level}`] = { type: "ItemGrant", level, name: title, title,
      hint: "", configuration: { items, optional: false, spell: null } };
  }
  for ( const c of rows.filter(f => f.kind === "choice") ) {
    const pool = c.options.map(featureUuid).filter(Boolean).map(grant).map(uuid => ({ uuid }));
    if ( !pool.length ) continue;
    const title = c.name || "Choose a Feature";
    out[`choice:${c.id}`] = { type: "ItemChoice", level: c.level, name: title, title, hint: "",
      configuration: { allowDrops: false, choices: { [String(c.level)]: { count: Math.min(c.count, pool.length), replacement: false } },
        pool, restriction: { list: [], type: restrictType, subtype: "" }, type: "feat", spell: null } };
  }
  if ( kind === "subclass" ) {
    const sc = subclassSettings(subclass);
    for ( const s of sc.scales ) {
      const scale = {};
      for ( const [lvl, raw] of Object.entries(s.values) ) {
        const e = scaleEntry(s.type, raw);
        if ( e && Number(lvl) >= 1 && Number(lvl) <= 20 ) scale[String(Number(lvl))] = e;
      }
      if ( !Object.keys(scale).length || !s.title.trim() ) continue;
      out[`scale:${s.id}`] = { type: "ScaleValue", level: null, name: s.title, title: s.title, hint: "",
        configuration: { identifier: s.identifier || slug(s.title), type: s.type, distance: { units: s.type === "distance" ? "ft" : "" }, scale } };
    }
    for ( const sp of sc.spells ) {
      if ( !sp.uuids.length ) continue;
      const title = `${name || "Subclass"} Spells`;
      out[`spells:${sp.id}`] = { type: "ItemGrant", level: sp.level, name: title, title, hint: "",
        configuration: { items: sp.uuids.map(uuid => ({ uuid, optional: false })), optional: false,
          spell: { ability: [], uses: { max: "", per: "", requireSlot: false }, method: "spell", prepared: 2 } } };
    }
  }
  return out;
}

/** Write the advancement into item data, reusing earlier IDs. Returns { ids, removed }. */
export function applyOriginAdvancement(data, kind, opts, randomId=rid) {
  data.system ??= {};
  const adv = advancementObject(data.system.advancement);
  const prev = { ...(data.flags?.[MODULE_ID]?.nativeOriginIds ?? {}) };
  const next = {};
  for ( const [role, a] of Object.entries(originAdvancementData(kind, opts)) ) {
    const id = prev[role] && (prev[role] in adv) ? prev[role] : (prev[role] || randomId());
    const old = adv[id];
    const keep = old?.type === a.type ? (old.value ?? {}) : (a.type === "ItemChoice" ? { added: {}, replaced: {} } : {});
    adv[id] = { _id: id, ...a, value: keep, flags: old?.flags ?? {} };
    next[role] = id;
  }
  const removed = Object.values(prev).filter(id => !Object.values(next).includes(id) && (id in adv));
  for ( const id of removed ) delete adv[id];
  data.system.advancement = adv;
  return { ids: next, removed };
}

/**
 * The species' own fields. `paths.speeds` / `paths.ranges` say whether this D&D5e keeps speeds under
 * movement.speeds and senses under senses.ranges (6.x) or directly under movement / senses (5.x).
 */
export function applySpeciesSystem(system, name, species, { speeds=true, ranges=true }={}) {
  const s = speciesSettings(species);
  system.identifier = system.identifier || slug(name);
  system.type = { value: s.creatureType || "humanoid", subtype: s.subtype || "", custom: "" };
  const mv = { ...(system.movement ?? {}) };
  const speedVals = Object.fromEntries(SPEED_KEYS.map(k => [k, s.speeds[k] === "" || s.speeds[k] == null ? null : Number(s.speeds[k]) || 0]));
  if ( speeds ) mv.speeds = Object.fromEntries(SPEED_KEYS.map(k => [k, speedVals[k] === null ? null : String(speedVals[k])]));
  else Object.assign(mv, speedVals);
  mv.hover = !!s.hover;
  mv.units ??= null;
  system.movement = mv;
  const sn = { ...(system.senses ?? {}) };
  const senseVals = Object.fromEntries(SENSE_KEYS.map(k => [k, s.senses[k] === "" || s.senses[k] == null ? null : Number(s.senses[k]) || 0]));
  if ( ranges ) sn.ranges = { ...(sn.ranges ?? {}), ...senseVals };
  else Object.assign(sn, senseVals);
  sn.units ??= null;
  sn.special ??= "";
  system.senses = sn;
  return system;
}

export function applySubclassSystem(system, name, subclass) {
  const sc = subclassSettings(subclass);
  system.identifier = system.identifier || slug(name);
  system.classIdentifier = sc.classIdentifier || "";
  const sp = system.spellcasting ?? {};
  system.spellcasting = { ...sp, progression: sc.spellcasting.progression || "none", ability: sc.spellcasting.progression === "none" ? "" : (sc.spellcasting.ability || "") };
  return system;
}

/** Player-facing summary lines for the preview. */
export function originLines(kind, { species, subclass, features=[], label={} }={}) {
  const L = { size: k => k, type: k => k, cls: k => k, spell: u => u, ability: k => k, ...label };
  const lines = [];
  const list = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} or ${a.at(-1)}`;
  const rows = featureSettings(features, { kind });
  const rowName = f => f.name || "(unnamed)";
  if ( kind === "species" ) {
    const s = speciesSettings(species);
    lines.push(`Creature Type: ${L.type(s.creatureType)}${s.subtype ? ` (${s.subtype})` : ""}`);
    lines.push(`Size: ${list(s.sizes.map(L.size))}${s.sizes.length > 1 ? ", chosen by the player" : ""}`);
    const sp = SPEED_KEYS.filter(k => Number(s.speeds[k])).map(k => k === "walk" ? `${Number(s.speeds[k])} ft.` : `${k[0].toUpperCase()}${k.slice(1)} ${Number(s.speeds[k])} ft.`);
    if ( sp.length ) lines.push(`Speed: ${sp.join(", ")}${s.hover ? " (hover)" : ""}`);
    const se = SENSE_KEYS.filter(k => Number(s.senses[k])).map(k => `${k[0].toUpperCase()}${k.slice(1)} ${Number(s.senses[k])} ft.`);
    if ( se.length ) lines.push(`Senses: ${se.join(", ")}`);
    const traits = rows.filter(f => f.kind === "feature").map(rowName);
    if ( traits.length ) lines.push(`Traits: ${traits.join(", ")}`);
    for ( const c of rows.filter(f => f.kind === "choice") ) lines.push(`${c.name || "Choice"}: choose ${c.count} of ${c.options.map(rowName).join(", ")}`);
    return lines;
  }
  const sc = subclassSettings(subclass);
  if ( sc.classIdentifier ) lines.push(`Class: ${L.cls(sc.classIdentifier)}`);
  if ( sc.spellcasting.progression !== "none" ) lines.push(`Spellcasting: ${CASTER_PROGRESSIONS[sc.spellcasting.progression]}${sc.spellcasting.ability ? ` (${L.ability(sc.spellcasting.ability)})` : ""}`);
  const levels = [...new Set([...rows.map(f => f.level), ...sc.spells.filter(s => s.uuids.length).map(s => s.level)])].sort((a, b) => a - b);
  for ( const lvl of levels ) {
    const parts = rows.filter(f => f.level === lvl).map(f => f.kind === "choice" ? `${f.name || "Choice"} (choose ${f.count})` : rowName(f));
    const spells = sc.spells.filter(s => s.level === lvl).flatMap(s => s.uuids.map(L.spell));
    if ( spells.length ) parts.push(`always prepared: ${spells.join(", ")}`);
    lines.push(`Level ${lvl}: ${parts.join("; ")}`);
  }
  for ( const s of sc.scales.filter(s => s.title) ) {
    const vals = Object.entries(s.values).filter(([, v]) => String(v).trim()).sort((a, b) => a[0] - b[0]).map(([l, v]) => `${v} at ${l}`);
    if ( vals.length ) lines.push(`${s.title}: ${vals.join(", ")} (@scale.${"{subclass}"}.${s.identifier || slug(s.title)})`);
  }
  return lines;
}

/* -------------------------------------------- */
/*  Describe It                                 */
/* -------------------------------------------- */

const clean = s => String(s ?? "").replace(/\r/g, "").replace(/[ \t]+/g, " ").trim();
const lines = text => String(text ?? "").replace(/\r/g, "").split(/\n+/).map(clean).filter(Boolean);
const TRAIT_HEAD = /^([A-Z][\w'’-]*(?:\s+(?:[A-Z][\w'’()-]*|of|the|and|in|to|a|an)){0,5})\.\s+(\S.*)$/;

/**
 * Read a species written the way the 2024 rules print it:
 *   Creature Type: Humanoid / Size: Medium (about 4–5 feet tall) / Speed: 30 feet
 *   As a Dwarf, you have these special traits.
 *   Darkvision. You have Darkvision with a range of 120 feet.
 *   Dwarven Resilience. You have Resistance to Poison damage. …
 * Returns { findings, leftovers } in Describe It's shape; each finding has an `origin` payload.
 */
export function parseSpecies(text, { creatureTypes={}, summarize=() => "" }={}) {
  const findings = [], leftovers = [], intro = [];
  let ls = lines(text);
  // Pasted as one block: put each "Trait Name." on its own line after "… special traits."
  if ( ls.length === 1 || !ls.some(l => TRAIT_HEAD.test(l)) ) {
    ls = ls.flatMap(l => l.replace(/(Creature Type:|Size:|Speed:)/g, "\n$1")
      .replace(/(special traits\.)\s+/i, "$1\n")
      .replace(/\s+(As an? [^,.]{1,40}, you have)/, "\n$1")
      .split("\n")).map(clean).filter(Boolean);
    ls = ls.flatMap(l => /^[A-Z][\w'’-]*(?:\s+[A-Z][\w'’-]*){0,4}\.\s/.test(l) && /special traits/i.test(text)
      ? l.split(/(?<=\.)\s+(?=[A-Z][\w'’-]*(?:\s+(?:[A-Z][\w'’()-]*|of|the)){0,4}\.\s)/) : [l]);
  }
  const species = {};
  let traits = false, current = null;
  const typeKeys = Object.entries(creatureTypes).map(([k, v]) => [k, String(v?.label ?? v ?? k).toLowerCase()]);
  for ( const l of ls ) {
    let m;
    if ( (m = l.match(/^creature type\s*:\s*(.+)$/i)) ) {
      const word = m[1].toLowerCase();
      const hit = typeKeys.find(([k, lab]) => word.startsWith(lab) || word.startsWith(k));
      species.creatureType = hit?.[0] ?? "humanoid";
      const sub = m[1].match(/\(([^)]+)\)/);
      if ( sub ) species.subtype = sub[1];
      findings.push({ label: `Creature Type: ${m[1]}`, sentence: l, origin: { species: { creatureType: species.creatureType, ...(sub ? { subtype: sub[1] } : {}) } } });
      continue;
    }
    if ( (m = l.match(/^size\s*:\s*(.+)$/i)) ) {
      const sizes = [...new Set([...m[1].toLowerCase().matchAll(/\b(tiny|small|medium|large|huge|gargantuan)\b/g)].map(x => SIZE_WORDS[x[1]]))];
      if ( sizes.length ) findings.push({ label: `Size: ${m[1]}`, sentence: l, origin: { species: { sizes, sizeHint: m[1].replace(/,?\s*chosen when you select this species\.?$/i, "").trim() } } });
      else leftovers.push({ text: l });
      continue;
    }
    if ( (m = l.match(/^speed\s*:\s*(.+)$/i)) ) {
      const speeds = {};
      const walk = m[1].match(/^(\d+)\s*(?:feet|ft)/i);
      if ( walk ) speeds.walk = walk[1];
      for ( const x of m[1].matchAll(/\b(fly|flying|swim|swimming|climb|climbing|burrow|burrowing)\w*\s+(?:speed\s+(?:of\s+)?)?(\d+)\s*(?:feet|ft)/gi) ) speeds[x[1].toLowerCase().replace(/(?:ing)$/, "").replace(/^flyi?$/, "fly").replace("swimm", "swim")] = x[2];
      findings.push({ label: `Speed: ${m[1]}`, sentence: l, origin: { species: { speeds } } });
      continue;
    }
    if ( (m = l.match(/^as an?\s+(.+?),\s+you have (?:these|the following) (?:special )?traits/i)) ) {
      traits = true;
      findings.push({ label: `Name: ${m[1]}`, sentence: l, origin: { name: m[1] } });
      continue;
    }
    const head = l.match(TRAIT_HEAD);
    if ( head && (traits || findings.length) && !/^(?:you|your|as|if|when|while|this|the|it)\b/i.test(head[1]) ) {
      current = { name: head[1].trim(), text: head[2].trim(), sentence: l };
      // Darkvision is one of the species' own senses in D&D5e, not a separate feature.
      const dv = /^darkvision$/i.test(current.name) && current.text.match(/range of (\d+)\s*feet/i);
      if ( dv && current.text.split(/(?<=\.)\s+/).length <= 1 ) {
        findings.push({ label: `Darkvision ${dv[1]} ft.`, sentence: l, origin: { species: { senses: { darkvision: dv[1] } } } });
        current = null;
        continue;
      }
      findings.push(current.finding = { label: "", sentence: l, origin: { feature: { name: current.name, text: current.text } } });
      continue;
    }
    if ( current?.finding ) { current.finding.origin.feature.text += `\n${l}`; current.finding.sentence += `\n${l}`; continue; }
    if ( !findings.length ) intro.push(l);
    else leftovers.push({ text: l });
  }
  for ( const f of findings.filter(f => f.origin.feature) ) {
    const what = summarize(f.origin.feature.text);
    f.label = `Trait: ${f.origin.feature.name}${what ? ` (${what})` : " (rules text)"}`;
  }
  // A first line that is just a name ("Dwarf", "Dwarf Traits") names the species.
  const n = intro.length && intro[0].match(/^([A-Z][\w'’-]*(?:\s+(?:[A-Z][\w'’-]*|\([^)]{1,30}\))){0,3}?)(?:\s+traits)?$/i);
  if ( n ) {
    const named = findings.find(f => f.origin.name);
    if ( !named ) findings.unshift({ label: `Name: ${n[1]}`, sentence: intro[0], origin: { name: n[1] } });
    if ( !named || named.origin.name.toLowerCase() === n[1].toLowerCase() ) intro.shift();
  }
  if ( intro.length ) findings.push({ label: "Description", sentence: intro.join("\n"), origin: { description: intro.join("\n") } });
  return { findings: findings.map(f => ({ ...f, tier: 1 })), leftovers };
}

const FEATURE_HEADS = [
  /^level\s+(\d{1,2})\s*[:.\-–—]\s*(.+)$/i,
  /^(\d{1,2})(?:st|nd|rd|th)[- ]level(?:\s+(?:feature|ability))?\s*[:.\-–—]\s*(.+)$/i,
  /^(.+?)\s*\((?:level\s*(\d{1,2})|(\d{1,2})(?:st|nd|rd|th)[- ]level)\)\s*[.:]?\s*(.*)$/i
];

function featureHead(l) {
  for ( const [i, re] of FEATURE_HEADS.entries() ) {
    const m = l.match(re);
    if ( !m ) continue;
    let level, rest;
    if ( i < 2 ) { level = Number(m[1]); rest = m[2]; }
    else { level = Number(m[2] || m[3]); rest = m[4] ? `${m[1]}. ${m[4]}` : m[1]; }
    if ( level < 1 || level > 20 ) continue;
    const split = rest.match(/^(.{1,60}?)[.:]\s+(\S.*)$/);
    return split && !/^(?:you|your|when|while|if)\b/i.test(split[1]) ? { level, name: split[1].trim(), text: split[2].trim() } : { level, name: rest.replace(/[.:]$/, "").trim(), text: "" };
  }
  return null;
}

/**
 * Read a subclass written the way the 2024 rules print it:
 *   Fighter Subclass: Champion   (or "Champion — Fighter Subclass")
 *   Level 3: Improved Critical
 *   Your attack rolls with weapons … can score a Critical Hit on a roll of 19 or 20.
 *   Level 3: Life Domain Spells … with a table of "3 Aid, Bless, Cure Wounds" rows
 */
export function parseSubclass(text, { classes=[], spells=[], summarize=() => "" }={}) {
  const findings = [], leftovers = [], intro = [];
  const ls = lines(text);
  const classNames = classes.map(c => [c.identifier, String(c.name).toLowerCase()]).sort((a, b) => b[1].length - a[1].length);
  const spellNames = spells.map(s => [s.uuid, String(s.name).toLowerCase().replace(/['’]/g, "")]).sort((a, b) => b[1].length - a[1].length);
  let current = null, named = false, cls = null;
  const findClass = s => classNames.find(([, n]) => new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(s));
  const spellRow = l => {
    const m = l.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+(?:level\s+)?[|:–-]?\s*(.+)$/i);
    if ( !m || Number(m[1]) < 1 || Number(m[1]) > 20 ) return null;
    const names = m[2].replace(/\|/g, ",").split(/\s*,\s*|\s+and\s+/).map(x => x.trim().toLowerCase().replace(/['’]/g, "").replace(/\*$/, "")).filter(Boolean);
    const uuids = names.map(n => spellNames.find(([, s]) => s === n)?.[0]).filter(Boolean);
    return uuids.length ? { level: Number(m[1]), uuids, names: m[2] } : null;
  };
  for ( const l of ls ) {
    let m;
    if ( !named && ((m = l.match(/^(.+?)\s+subclass\s*[:.\-–—]\s*(.+)$/i)) || (m = l.match(/^(.+?)\s*[\-–—(]\s*(?:an?\s+)?(.+?)\s+subclass\)?$/i))) ) {
      // "Fighter Subclass: Champion" or "Champion — Fighter Subclass"
      const first = findClass(m[1]), second = findClass(m[2]);
      const c = first && !second ? first : second && !first ? second : first;
      const name = c === first ? m[2] : m[1];
      if ( c ) { cls = c; findings.push({ label: `Class: ${classes.find(x => x.identifier === c[0])?.name ?? c[0]}`, sentence: l, origin: { subclass: { classIdentifier: c[0] } } }); }
      findings.push({ label: `Name: ${name.trim()}`, sentence: l, origin: { name: name.trim() } });
      named = true;
      continue;
    }
    if ( !cls && (m = l.match(/\b(?:a|an)\s+(.+?)\s+subclass\b/i)) && findClass(m[1]) ) {
      cls = findClass(m[1]);
      findings.push({ label: `Class: ${classes.find(x => x.identifier === cls[0])?.name ?? cls[0]}`, sentence: l, origin: { subclass: { classIdentifier: cls[0] } } });
    }
    const head = featureHead(l);
    if ( head ) {
      current = { level: head.level, name: head.name, text: head.text, sentence: l };
      findings.push(current.finding = { label: "", sentence: l, origin: { feature: { level: head.level, name: head.name, text: head.text } } });
      continue;
    }
    const row = current && spellRow(l);
    if ( row ) {
      findings.push({ label: `Always-prepared spells at level ${row.level}: ${row.names}`, sentence: l, origin: { spells: { level: row.level, uuids: row.uuids } } });
      continue;
    }
    if ( current?.finding ) {
      // Table headings ("Cleric Level | Prepared Spells") are not rules text.
      if ( /\blevel\b.*\bspells\b/i.test(l) && l.length < 60 ) continue;
      const f = current.finding.origin.feature;
      f.text = f.text ? `${f.text}\n${l}` : l;
      current.finding.sentence += `\n${l}`;
      continue;
    }
    if ( !named && !findings.length && /^[A-Z][\w'’ -]{1,40}$/.test(l) ) { findings.push({ label: `Name: ${l}`, sentence: l, origin: { name: l } }); named = true; continue; }
    intro.push(l);
  }
  for ( const f of findings.filter(f => f.origin.feature) ) {
    const what = summarize(f.origin.feature.text);
    f.label = `Level ${f.origin.feature.level}: ${f.origin.feature.name}${what ? ` (${what})` : f.origin.feature.text ? " (rules text)" : ""}`;
  }
  if ( intro.length ) findings.push({ label: "Description", sentence: intro.join("\n"), origin: { description: intro.join("\n") } });
  return { findings: findings.map(f => ({ ...f, tier: 1 })), leftovers };
}

/**
 * Read a species or subclass Item Builder didn't make (D&D5e's own, or one made by hand) into the builder's
 * settings, so it can be edited here. `importedIds` are the advancement entries the settings now stand for:
 * they are replaced on save rather than kept alongside.
 */
export function readOrigin(data) {
  const sys = data?.system ?? {};
  const kind = data?.type === "race" ? "species" : "subclass";
  const adv = Object.values(advancementObject(sys.advancement));
  const features = [], importedIds = [];
  const out = { kind, features, importedIds };
  if ( kind === "species" ) {
    const mv = sys.movement ?? {}, sn = sys.senses ?? {};
    const speeds = mv.speeds ?? mv, ranges = sn.ranges ?? sn;
    const size = adv.find(a => a.type === "Size");
    out.species = speciesSettings({
      creatureType: sys.type?.value || "humanoid", subtype: sys.type?.subtype ?? "",
      sizes: size?.configuration?.sizes ?? ["med"], sizeHint: size?.hint ?? "",
      speeds: Object.fromEntries(SPEED_KEYS.map(k => [k, speeds[k] == null ? "" : String(speeds[k])])), hover: !!mv.hover,
      senses: Object.fromEntries(SENSE_KEYS.map(k => [k, ranges[k] == null ? "" : String(ranges[k])]))
    });
    if ( size ) importedIds.push(size._id);
  } else {
    out.subclass = subclassSettings({ classIdentifier: sys.classIdentifier ?? "", spellcasting: { progression: sys.spellcasting?.progression ?? "none", ability: sys.spellcasting?.ability ?? "" } });
  }
  const level = a => kind === "species" ? 0 : Number(a.level) || 3;
  for ( const a of adv ) {
    if ( a.type === "ItemGrant" ) {
      const items = (a.configuration?.items ?? []).map(i => i?.uuid ?? i).filter(Boolean);
      if ( a.configuration?.spell && kind === "subclass" ) out.subclass.spells.push({ id: rid(), level: level(a), uuids: items });
      else for ( const uuid of items ) features.push({ kind: "feature", level: level(a), name: "", text: "", uuid });
      importedIds.push(a._id);
    } else if ( a.type === "ItemChoice" ) {
      const lvl = kind === "species" ? 0 : Number(Object.keys(a.configuration?.choices ?? {})[0] ?? a.level) || 3;
      const count = Number(Object.values(a.configuration?.choices ?? {})[0]?.count) || 1;
      features.push({ kind: "choice", level: lvl, name: a.name || a.title || "", count,
        options: (a.configuration?.pool ?? []).map(p => ({ name: "", text: "", uuid: p?.uuid ?? p })).filter(o => o.uuid) });
      importedIds.push(a._id);
    } else if ( a.type === "ScaleValue" && kind === "subclass" ) {
      const type = SCALE_TYPES[a.configuration?.type] ? a.configuration.type : "number";
      const values = Object.fromEntries(Object.entries(a.configuration?.scale ?? {}).map(([l, v]) => [l,
        type === "dice" ? `${v.number && v.number !== 1 ? v.number : ""}d${v.faces}` : String(v.value ?? "")]));
      out.subclass.scales.push({ id: rid(), title: a.name || a.title || a.configuration?.identifier || "", identifier: a.configuration?.identifier ?? "", type, values });
      importedIds.push(a._id);
    }
  }
  out.subclass &&= subclassSettings(out.subclass);
  out.features = featureSettings(features, { kind });
  return out;
}

/** "3: d8, 10: d10" ⇄ { 3: "d8", 10: "d10" } for the Scale Value inputs. */
export function scaleText(values) {
  return Object.entries(values ?? {}).filter(([, v]) => String(v).trim()).sort((a, b) => a[0] - b[0]).map(([l, v]) => `${l}: ${v}`).join(", ");
}
export function parseScaleText(text) {
  const out = {};
  for ( const part of String(text ?? "").split(/[,;\n]+/) ) {
    const m = part.match(/^\s*(?:level\s*)?(\d{1,2})\s*[:=]\s*(.+?)\s*$/i);
    if ( m && Number(m[1]) >= 1 && Number(m[1]) <= 20 ) out[String(Number(m[1]))] = m[2];
  }
  return out;
}
