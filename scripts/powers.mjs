/**
 * Charged powers: "You can expend a charge to deal an extra 1d6 Force damage to all creatures within 5 feet of the
 * target. Each additional charge adds 1d6 and 5 feet to the radius. If you use at least 5 charges, …"
 *
 * Each Charged Power component becomes a D&D5e Damage (or Save) activity that spends the item's charges.
 * Spending more charges is D&D5e's own consumption scaling: the use dialog asks how many charges to spend,
 * each one past the first adds the extra dice (damage part scaling) and grows the area (the template size is a
 * formula using @scaling, the number of charges spent). A threshold ("at least 5 charges") is its own power.
 * "Ignores resistance and immunity" is applied by Item Builder's damage rules, only to that power's damage.
 */
import { MODULE_ID } from "./compat.mjs";

export const POWER_ACTIVATIONS = { action: "Action", bonus: "Bonus Action", reaction: "Reaction", special: "Special (on a hit, etc.)" };
export const POWER_AREAS = { "": "None (one target)", radius: "Radius", sphere: "Sphere", cone: "Cone", line: "Line", cube: "Cube", emanation: "Emanation" };
export const POWER_IGNORES = { "": "Nothing", resistance: "Resistance", immunity: "Immunity", both: "Resistance and Immunity" };
export const POWER_RECOVERY = { "": "Doesn't regain", dawn: "At dawn", dusk: "At dusk", lr: "Long rest", sr: "Short or long rest", day: "Each day" };

export const DEFAULT_POWER = {
  name: "Charged Power", activationType: "action", activationCondition: "", cost: "1", maxCharges: "",
  damageFormula: "1d6", damageType: "force", extraDamage: "", area: "", areaSize: "", extraArea: "", areaOn: "self",
  saveAbility: "", saveDC: "", onSave: "half", ignore: "", poolMax: "", poolRecovery: "", poolFormula: "", text: ""
};

const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20 };
const NUMW = "(\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty)";
const num = w => /^\d+$/.test(String(w)) ? Number(w) : NUMBERS[String(w).toLowerCase()] ?? null;
const cap = s => String(s).replace(/\b[a-z]/g, m => m.toUpperCase());
const clean = s => String(s ?? "").toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, "\"").replace(/\s+/g, " ").trim();
const DICE = "(\\d*d\\d+(?:\\s*[+-]\\s*\\d+)?)";

/** The sentences of a description, as written. */
export function powerSentences(text) {
  return String(text ?? "").split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
}

function damageIn(s, types) {
  const re = new RegExp(`${DICE}\\s+(${types.join("|")})\\s+damage`);
  const m = s.match(re);
  return m ? { formula: m[1].replace(/\s+/g, ""), type: m[2] } : null;
}

function areaIn(s) {
  let m = s.match(/(?:all |each |every |any )?(?:other )?(?:creatures?|targets?|enem(?:y|ies)|foes?)(?: of your choice)?(?: that you can see)? within (\d+) (?:feet|foot|ft\.?) of (the target|it|them|that (?:creature|target)|the (?:creature|struck creature)|you|yourself|a point|that point|the point)/);
  if ( m ) return { area: "radius", size: m[1], on: /^(?:you|yourself)$/.test(m[2]) ? "self" : /point/.test(m[2]) ? "point" : "target" };
  m = s.match(/(\d+)[- ](?:foot|ft\.?|feet)[- ]radius[- ](sphere|emanation|cylinder)/);
  if ( m ) return { area: m[2] === "cylinder" ? "radius" : m[2], size: m[1], on: /\bcentered on (?:the target|it)\b/.test(s) ? "target" : /\bfrom you\b|\bemanat/.test(s) ? "self" : "point" };
  m = s.match(/(\d+)[- ](?:foot|ft\.?|feet)[- ](radius|sphere|cone|line|cube|emanation)/);
  if ( m ) return { area: m[2], size: m[1], on: /\bcentered on (?:the target|it)\b/.test(s) ? "target" : /\bfrom you\b|\bemanat/.test(s) ? "self" : "point" };
  return null;
}

function saveIn(s, abilities) {
  const names = Object.entries(abilities).map(([k, v]) => [k, String(v?.label ?? v ?? k).toLowerCase()]);
  const m = s.match(/\bdc (\d+|equal to [^,.]+?) ([a-z]+) saving throw/);
  if ( !m ) return null;
  const ab = names.find(([k, l]) => l === m[2] || l.startsWith(m[2]) || k === m[2].slice(0, 3))?.[0] ?? m[2].slice(0, 3);
  const dc = /^\d+$/.test(m[1]) ? m[1] : "";
  const onSave = /\bhalf (?:as much )?damage\b|\bhalf as much\b/.test(s) ? "half" : "none";
  return { saveAbility: ab, saveDC: dc, onSave };
}

function activationIn(s) {
  if ( /\bas a bonus action\b/.test(s) ) return { activationType: "bonus", activationCondition: "" };
  if ( /\bas a reaction\b/.test(s) ) return { activationType: "reaction", activationCondition: "" };
  if ( /\bas (?:an|a magic|a utilize) action\b|\bas an action\b/.test(s) ) return { activationType: "action", activationCondition: "" };
  const hit = s.match(/\b(when(?:ever)? you hit [^,]+)/);
  if ( hit ) return { activationType: "special", activationCondition: cap(hit[1]) };
  // "expend a charge to do an additional 1d6 … to all creatures within 5 feet of the target": part of a hit.
  if ( /\bof the target\b|\bthe target\b/.test(s) ) return { activationType: "special", activationCondition: "When you hit with this weapon" };
  return { activationType: "action", activationCondition: "" };
}

function ignoreIn(s) {
  const res = /\bignores? [^.;]*\bresistance\b/.test(s) || /\bresistance and immunity\b|\bimmunity and resistance\b/.test(s);
  const imm = /\bignores? [^.;]*\bimmunity\b/.test(s);
  return res && imm ? "both" : res ? "resistance" : imm ? "immunity" : "";
}

function powerName(c) {
  const t = cap(c.damageType || "Charged");
  return c.area ? `${t} Burst` : `${t} Strike`;
}

/**
 * Find charged powers in a description. Returns the powers (Charged Power components), the item's charge pool
 * ("It has 6 charges … regains all charges at dawn") and the sentences they used (so nothing else reads them).
 * @param {string} text
 * @param {object} ctx  { damageTypes: {key: label}, abilities: {key: label} }
 * @returns {{powers: object[], pool: object|null, used: string[], usedPool: string[]}}
 */
export function readPowers(text, { damageTypes={}, abilities={} }={}) {
  const list = powerSentences(text);
  const types = Object.keys(damageTypes).length ? Object.keys(damageTypes) : ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];
  const powers = [], used = new Set(), usedPool = new Set();
  let pool = null, current = null;
  list.forEach((raw, i) => {
    const s = clean(raw);
    // "You can expend 1 charge to …" with damage (spells cast with charges are read elsewhere).
    const lead = s.match(new RegExp(`\\b(?:expend|spend|use) ${NUMW}(?: or more)? (?:of (?:its|the [a-z' ]+?'s) )?charges? (?:to|and|for)\\b(.*)$`));
    const more = /\b(?:one|an?|1) (?:additional|extra|more) charges?\b|\beach (?:additional|extra) charges?\b|\bper (?:additional |extra )?charge\b|\bfor each charge\b/.test(s);
    const threshold = s.match(new RegExp(`\\bif you (?:use|expend|spend)(?: at least| a total of)? ${NUMW}(?: or more)? charges?,?\\s+(.*)$`));
    if ( lead && !more && !threshold && !/\bcast\b/.test(lead[2]) ) {
      // The damage can be in the next sentence or two ("Each creature in the area … taking 3d6 fire damage").
      let dmg = damageIn(s, types), whole = s, rawAll = raw;
      for ( let j = i + 1; !dmg && j <= i + 2 && j < list.length; j++ ) {
        const n = clean(list[j]);
        if ( /\b(?:expend|spend)\b.*\bcharges?\b/.test(n) && !/\beach (?:additional|extra)\b/.test(n) ) break;
        whole += ` ${n}`; rawAll += ` ${list[j]}`;
        dmg = damageIn(n, types);
        if ( dmg ) for ( let k = i + 1; k <= j; k++ ) used.add(list[k]);
      }
      if ( !dmg ) return;
      const c = { ...structuredClone(DEFAULT_POWER), type: "power", cost: String(num(lead[1]) ?? 1),
        damageFormula: dmg.formula, damageType: dmg.type, ...activationIn(s), text: rawAll };
      const area = areaIn(whole);
      if ( area ) Object.assign(c, { area: area.area, areaSize: area.size, areaOn: area.on });
      Object.assign(c, saveIn(whole, abilities) ?? {});
      c.ignore = ignoreIn(whole);
      c.name = powerName(c);
      powers.push(c); current = c; used.add(raw);
      return;
    }
    if ( current && more && !threshold ) {
      // "You can expend one additional charge for an additional 1d6 Force damage and this expands the radius by 5 feet per charge."
      const extra = s.match(new RegExp(`\\b(?:additional|extra|another) ${DICE}\\b`)) ?? s.match(new RegExp(`\\b(?:adds?|increases? by|increases by an additional) ${DICE}\\b`)) ?? s.match(new RegExp(`${DICE}\\s+(?:${types.join("|")})?\\s*damage (?:for each|per)\\b`));
      if ( extra ) current.extraDamage = extra[1].replace(/\s+/g, "");
      const grow = s.match(/\b(?:radius|area|size|range|reach|distance|sphere|cone|line|cube|emanation)\b[^.;]*?\bby (\d+) (?:feet|foot|ft)/) ?? s.match(/\b(?:expands?|increases?|grows?|extends?) [^.;]*?(\d+) (?:feet|foot|ft)\b/);
      if ( grow && current.area ) current.extraArea = grow[1];
      const max = s.match(new RegExp(`\\bup to (?:a (?:maximum|total) of )?${NUMW}(?: (?:additional|extra))? charges?`)) ?? s.match(new RegExp(`\\bmaximum of ${NUMW} charges?`));
      if ( max ) {
        const n = num(max[1]);
        if ( n ) current.maxCharges = String(/additional|extra/.test(max[0]) ? n + Number(current.cost) : n);
      }
      current.text += ` ${raw}`;
      used.add(raw);
      return;
    }
    // "Each creature must succeed on a DC 15 Constitution saving throw …" right after a power.
    if ( current && !lead && !threshold && /\bsaving throw\b/.test(s) && !current.saveAbility && list[i - 1] && current.text.includes(list[i - 1]) ) {
      const sv = saveIn(s, abilities);
      if ( sv ) { Object.assign(current, sv); current.text += ` ${raw}`; used.add(raw); return; }
    }
    if ( current && threshold ) {
      // "If you use at least 5 charges, this damage becomes 10d6 Force damage, the radius becomes 30 feet, and …"
      const n = num(threshold[1]);
      const rest = threshold[2];
      const t = { ...structuredClone(current), cost: String(n), maxCharges: "", extraDamage: "", extraArea: "", text: raw };
      const dmg = damageIn(rest, types);
      if ( dmg ) Object.assign(t, { damageFormula: dmg.formula, damageType: dmg.type });
      const size = rest.match(/\b(?:radius|area|size|sphere|cone|line|cube|emanation) (?:becomes|is|increases to|grows to|expands to) (\d+) (?:feet|foot|ft)/);
      if ( size ) { t.areaSize = size[1]; t.area ||= "radius"; }
      const area = areaIn(rest);
      if ( area ) Object.assign(t, { area: area.area, areaSize: area.size, areaOn: area.on });
      Object.assign(t, saveIn(rest, abilities) ?? {});
      t.ignore = ignoreIn(rest) || current.ignore;
      t.name = `${current.name} (${n}+ Charges)`;
      // The smaller power stops one charge short of the threshold.
      if ( n > Number(current.cost) ) {
        const below = n - 1;
        current.maxCharges = String(current.maxCharges ? Math.min(Number(current.maxCharges), below) : below);
      }
      powers.push(t); used.add(raw);
      return;
    }
    // The item's charges: "It has 6 charges", "It regains all charges at dawn", "regains 1d6 + 1 expended charges daily at dawn".
    const has = s.match(new RegExp(`\\b(?:has|have|holds?|contains?|with) ${NUMW} charges?\\b`));
    if ( has && !/\bexpend|\bspend/.test(s) ) {
      pool ??= {};
      pool.max = String(num(has[1]));
      usedPool.add(raw);
    }
    const regain = s.match(/\bregains? (all|\d*d\d+(?:\s*[+-]\s*\d+)?|\d+) (?:of its |its )?(?:expended |spent )?charges?(?: daily)?(?: at| each)? ?(dawn|dusk|day|long rest|short rest)?/)
      ?? s.match(/\b(?:all )?(?:its |of its )?charges? (?:are |is )?(?:restored|regained|recharge|recharges)(?: daily)? at (dawn|dusk)/);
    if ( regain && /charge/.test(s) ) {
      pool ??= {};
      const when = s.match(/\b(dawn|dusk|long rest|short rest|each day|daily)\b/)?.[1] ?? "dawn";
      pool.recovery = { dawn: "dawn", dusk: "dusk", "long rest": "lr", "short rest": "sr", "each day": "day", daily: "dawn" }[when] ?? "dawn";
      pool.formula = regain[1] && regain[1] !== "all" && !/dawn|dusk/.test(regain[1]) ? regain[1].replace(/\s+/g, "") : "";
      usedPool.add(raw);
    }
  });
  if ( !powers.length ) return { powers: [], pool: null, used: [], usedPool: [] };
  if ( pool ) for ( const p of powers ) Object.assign(p, { poolMax: pool.max ?? "", poolRecovery: pool.recovery ?? "", poolFormula: pool.formula ?? "" });
  return { powers, pool, used: [...used], usedPool: [...usedPool] };
}

/** Short label for Describe It. */
export function powerLabel(c) {
  const bits = [`${c.cost} charge${Number(c.cost) === 1 ? "" : "s"}`, `${c.damageFormula} ${c.damageType}`];
  if ( c.extraDamage ) bits.push(`+${c.extraDamage} per extra charge`);
  if ( c.area ) bits.push(`${c.areaSize} ft. ${c.area}${c.extraArea ? ` +${c.extraArea} ft. per extra charge` : ""}`);
  if ( c.maxCharges ) bits.push(`up to ${c.maxCharges} charges`);
  if ( c.saveAbility ) bits.push(`DC ${c.saveDC || "?"} ${c.saveAbility.toUpperCase()} save`);
  if ( c.ignore ) bits.push(`ignores ${POWER_IGNORES[c.ignore].toLowerCase()}`);
  return `Charged power: ${c.name} (${bits.join(", ")})`;
}

/** Player-facing line for the item description. */
export function powerLine(c) {
  const cost = Number(c.cost) || 1;
  const parts = [`Spend ${cost} charge${cost === 1 ? "" : "s"}`];
  if ( c.activationCondition ) parts[0] = `${c.activationCondition}, spend ${cost} charge${cost === 1 ? "" : "s"}`;
  let what = `to deal ${c.damageFormula} ${c.damageType} damage`;
  if ( c.area ) what += ` to creatures in a ${c.areaSize}-foot ${c.area}${c.areaOn === "target" ? " around the target" : c.areaOn === "self" ? " around you" : ""}`;
  if ( c.saveAbility ) what += ` (DC ${c.saveDC || "?"} ${c.saveAbility.toUpperCase()} save${c.onSave === "half" ? ", half on a success" : ""})`;
  const more = [];
  if ( c.extraDamage ) more.push(`+${c.extraDamage}`);
  if ( c.extraArea && c.area ) more.push(`+${c.extraArea} ft.`);
  let line = `${parts[0]} ${what}`;
  if ( more.length ) line += `; each extra charge adds ${more.join(" and ")}${c.maxCharges ? ` (up to ${c.maxCharges} charges)` : ""}`;
  if ( c.ignore ) line += `; ignores ${POWER_IGNORES[c.ignore].toLowerCase()}`;
  return `${c.name}: ${line}.`;
}

/** Dice formula → damage part (DamageData), with per-extra-charge scaling. */
export function damagePart(formula, type, extra="") {
  const f = String(formula ?? "").replace(/\s+/g, "");
  const m = f.match(/^(\d*)d(\d+)([+-]\d+)?$/);
  const part = m
    ? { number: Number(m[1] || 1), denomination: Number(m[2]), bonus: m[3] ?? "", types: [type], custom: { enabled: false, formula: "" } }
    : { number: null, denomination: null, bonus: "", types: [type], custom: { enabled: true, formula: f } };
  part.scaling = { mode: "", number: null, formula: "" };
  const e = String(extra ?? "").replace(/\s+/g, "");
  if ( e ) {
    const em = e.match(/^(\d*)d(\d+)$/);
    if ( m && em && Number(em[2]) === part.denomination ) part.scaling = { mode: "whole", number: Number(em[1] || 1), formula: "" };
    else part.scaling = { mode: "whole", number: null, formula: e };
  }
  return part;
}

/** The area's size as a formula of the charges spent (@scaling = charges spent, 1 for the cheapest use). */
export function areaFormula(c) {
  const size = Number(c.areaSize) || 0, per = Number(c.extraArea) || 0;
  if ( !per ) return String(size || "");
  return `${size} + ${per} * (@scaling - 1)`;
}

/** The D&D5e activity for one Charged Power component. */
export function powerActivityData(c, id) {
  const cost = String(Math.max(1, Number(c.cost) || 1));
  const max = Number(c.maxCharges) || 0;
  const scales = !!(c.extraDamage || c.extraArea) && max !== Number(cost);
  const data = {
    _id: id,
    name: c.name || "Charged Power",
    activation: { type: c.activationType || "action", value: ["action", "bonus", "reaction"].includes(c.activationType) ? 1 : null, condition: c.activationCondition || "", override: false },
    consumption: {
      targets: [{ type: "itemUses", target: "", value: cost, scaling: { mode: scales ? "amount" : "", formula: "" } }],
      scaling: { allowed: scales, max: scales && max ? String(max - Number(cost) + 1) : "" },
      spellSlot: false
    },
    damage: { parts: [damagePart(c.damageFormula, c.damageType || "force", scales ? c.extraDamage : "")] },
    description: { chatFlavor: powerLine(c) },
    range: { units: c.areaOn === "self" ? "self" : c.area ? "ft" : "", value: "" },
    target: {
      template: c.area ? { type: c.area, size: scales ? areaFormula(c) : String(Number(c.areaSize) || ""), units: "ft", count: "", contiguous: false } : { type: "", size: "", units: "ft", count: "", contiguous: false },
      affects: { type: c.area ? "creature" : "creature", count: c.area ? "" : "1", choice: false },
      prompt: !!c.area
    }
  };
  if ( c.saveAbility ) {
    data.save = { ability: [c.saveAbility], dc: c.saveDC ? { calculation: "", formula: String(c.saveDC) } : { calculation: "spellcasting", formula: "" } };
    data.damage.onSave = c.onSave === "none" ? "none" : "half";
  } else {
    data.damage.critical = { allow: false, bonus: "" };
  }
  return data;
}

/** Synthetic damage rules for powers that ignore resistance or immunity: only that power's damage. */
export function powerIgnoreRules(item) {
  const f = item?.flags?.[MODULE_ID];
  const tier = Number(f?.currentTier ?? 1) || 1;
  return (f?.components ?? []).filter(c => c.type === "power" && c.ignore && (Number(c.tier) || 1) <= tier).map(c => ({
    id: `power-${c.id}`, enabled: true, category: "offensive",
    effect: c.ignore === "both" ? "ignoreResistanceImmunity" : c.ignore === "resistance" ? "ignoreResistance" : "ignoreImmunity",
    damageTypes: c.damageType ? [c.damageType] : [], activityName: c.name || "Charged Power", minTier: Number(c.tier) || 1
  }));
}

const recordOf = item => {
  try { return JSON.parse(item?.getFlag?.(MODULE_ID, "powers") || "{}"); } catch { return {}; }
};

/** Charged Power components unlocked at the item's tier. */
function powerComponents(item) {
  const f = item?.flags?.[MODULE_ID];
  const tier = Number(f?.currentTier ?? 1) || 1;
  return (f?.components ?? []).filter(c => c.type === "power" && (Number(c.tier) || 1) <= tier);
}

/** The item's charges from its powers, when it has none of its own. */
export function powerPool(components=[]) {
  const p = components.find(c => c.type === "power" && Number(c.poolMax) > 0);
  if ( !p ) return null;
  const recovery = p.poolRecovery ? [p.poolFormula ? { period: p.poolRecovery, type: "formula", formula: p.poolFormula } : { period: p.poolRecovery, type: "recoverAll" }] : [];
  return { max: String(Number(p.poolMax)), spent: 0, recovery };
}

/** Make the item's power activities match its Charged Power components. */
export async function syncPowers(item) {
  if ( !item?.system?.activities ) return;
  const wanted = powerComponents(item);
  const record = recordOf(item);
  if ( !wanted.length && !Object.keys(record).length ) return;
  for ( const rec of Object.values(record) ) {
    if ( item.system.activities.get?.(rec) ) await item.deleteActivity(rec);
  }
  const next = {};
  for ( const c of wanted ) {
    const id = foundry.utils.randomID();
    try { await item.createActivity(c.saveAbility ? "save" : "damage", powerActivityData(c, id), { renderSheet: false }); next[c.id] = id; }
    catch (err) { console.warn(`${MODULE_ID} | could not add charged power ${c.name}`, err); }
  }
  // Powers spend the item's own charges: give it the charges the description named, if it has none.
  const pool = powerPool(wanted);
  if ( pool && !(Number(item.system.uses?.max) > 0) ) await item.update({ "system.uses": pool });
  await item.setFlag(MODULE_ID, "powers", JSON.stringify(next));
}
