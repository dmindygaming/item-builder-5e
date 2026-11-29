/**
 * Weapon forms: one item that turns into different weapons (the Rod of Lordly Might's buttons, a
 * shape-shifting blade, …).
 *
 * D&D5e keeps weapon properties, mastery and the base weapon on the item, not on each attack. So each
 * form becomes an enchantment on the item itself that sets the form's real properties (Heavy,
 * Two-Handed, Versatile, …), mastery, base weapon and weapon category. Using a form's attack switches
 * the item into that form; using one of the item's own attacks switches it back. Feats, rules and
 * other modules then see the right weapon, because the item's data really changes.
 */
import { MODULE_ID, withEffectChanges } from "./compat.mjs";

/** Properties that come from a weapon's shape. Material and magic properties (mgc, sil, ada, foc) stay. */
export const SHAPE_PROPS = new Set(["amm", "fin", "fir", "hvy", "lgt", "lod", "rch", "rel", "ret", "spc", "thr", "two", "ver"]);
export const PROP_NAMES = { amm: "Ammunition", fin: "Finesse", fir: "Firearm", hvy: "Heavy", lgt: "Light", lod: "Loading", rch: "Reach",
  rel: "Reload", ret: "Returning", spc: "Special", thr: "Thrown", two: "Two-Handed", ver: "Versatile" };

const textOf = html => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const norm = s => String(s ?? "").toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const listOf = v => Array.isArray(v) ? v : v instanceof Set ? [...v] : v && typeof v === "object" ? Object.keys(v).filter(k => v[k]) : [];
const activitiesOf = data => {
  const acts = data?.system?.activities ?? {};
  return Array.isArray(acts) ? acts.map(a => [a._id, a]) : Object.entries(acts);
};

/** Paragraphs (and list items) of a description, with their bold lead-in ("Button 2"). */
function blocksOf(html) {
  // Lines inside one paragraph (<br>) count as their own blocks too: "Button 1. …<br>Button 2. …".
  const parts = [...String(html ?? "").matchAll(/<(p|li|tr|h[1-6]|div)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
    .flatMap(m => m[2].split(/<br\s*\/?>/i).map(x => `<${m[1]}>${x}</${m[1]}>`));
  return parts.map(part => {
    const text = textOf(part);
    const bold = part.match(/<(strong|b|em|i)\b[^>]*>([\s\S]*?)<\/\1>/i);
    let heading = textOf(bold?.[2] ?? "").replace(/[.:]+$/, "").trim();
    if ( !heading || heading.length > 40 || !text.startsWith(heading) ) heading = text.match(/^([A-Z][\w' ]{1,30}?)[.:]\s/)?.[1] ?? "";
    return { text, heading };
  });
}

/** Weapons named in a text, in the order they appear: "a magic Longsword or Shortsword" -> [longsword, shortsword]. */
function weaponsIn(text, names) {
  const found = [];
  for ( const name of names ) {
    const re = new RegExp(`\\b${reEsc(norm(name)).replace(/ /g, "[ -]?")}(?:e?s)?\\b`, "i");
    const m = norm(text).match(re);
    if ( m ) found.push({ name, index: m.index, length: name.length });
  }
  // Earliest first; at the same place the longer name wins ("light crossbow" over "crossbow").
  found.sort((a, b) => a.index - b.index || b.length - a.length);
  const out = [];
  for ( const f of found ) if ( !out.some(o => f.index >= o.index && f.index < o.index + o.length) ) out.push(f);
  return out.map(f => f.name);
}

/**
 * Find an item's weapon forms from its description and attacks.
 * An attack belongs to a form when the paragraph it is named after ("Button 2 Attack" -> "Button 2. …
 * transforming the rod into a magic Greataxe") or its own name names a weapon other than the item's own.
 * @param {object} data            Item source data.
 * @param {string[]} weaponNames   Base weapon names ("Greataxe", "Light Crossbow", …).
 * @returns {{forms: {weapon:string, activities:string[], headings:string[], alternatives:string[]}[], base: string[]}}
 */
export function detectForms(data, weaponNames=[]) {
  const out = { forms: [], base: [] };
  if ( data?.type !== "weapon" ) return out;
  const names = [...new Set(weaponNames.filter(Boolean))];
  const own = norm(data.system?.type?.baseItem ?? "").replace(/ /g, "");
  const isOwn = n => norm(n).replace(/ /g, "") === own;
  const blocks = blocksOf(data.system?.description?.value).filter(b => b.heading);
  const attacks = activitiesOf(data).filter(([, a]) => a?.type === "attack");
  // Forms Item Builder added ("one side is a greataxe, the other a maul"): their attacks are recorded.
  const added = data.flags?.[MODULE_ID]?.formWeapons ?? {};
  for ( const [id, a] of attacks ) {
    const name = norm(a.name ?? "");
    let weapon = null, heading = "", alternatives = [];
    if ( added[id] ) weapon = names.find(n => norm(n).replace(/ /g, "") === norm(added[id]).replace(/ /g, "")) ?? added[id];
    // The paragraph the attack is named after; the longest heading wins ("Button 12" over "Button 1").
    const block = name ? blocks.filter(b => new RegExp(`(?:^|\\s)${reEsc(norm(b.heading))}(?:\\s|$)`).test(name))
      .sort((x, y) => y.heading.length - x.heading.length)[0] : null;
    if ( !weapon && block ) {
      const named = weaponsIn(block.text, names);
      if ( named.length ) { weapon = named[0]; heading = block.heading; alternatives = named.slice(1).filter(n => !isOwn(n)); }
    }
    // Or the attack's own name: "Greataxe Attack".
    if ( !weapon && name ) weapon = weaponsIn(name, names)[0] ?? null;
    if ( !weapon || isOwn(weapon) ) { out.base.push(id); continue; }
    let form = out.forms.find(f => norm(f.weapon) === norm(weapon));
    if ( !form ) out.forms.push(form = { weapon, activities: [], headings: [], alternatives: [] });
    form.activities.push(id);
    if ( heading && !form.headings.includes(heading) ) form.headings.push(heading);
    for ( const alt of alternatives ) if ( !form.alternatives.includes(alt) ) form.alternatives.push(alt);
  }
  // A single "form" that is every attack is not a form: the item simply is that weapon (left as it is).
  if ( !out.base.length && out.forms.length === 1 ) return { forms: [], base: attacks.map(([id]) => id) };
  return out;
}

/**
 * What changes while the item is in a weapon's form.
 * @param {object} itemSystem    The item's own system data.
 * @param {object} weaponSystem  The base weapon's system data.
 * @returns {{changes: object[], summary: string[]}}  Canonical changes and readable parts.
 */
export function formChanges(itemSystem={}, weaponSystem={}) {
  const changes = [], summary = [];
  const cur = new Set(listOf(itemSystem.properties));
  const want = new Set(listOf(weaponSystem.properties).filter(p => SHAPE_PROPS.has(p)));
  const add = [...want].filter(p => !cur.has(p));
  const drop = [...cur].filter(p => SHAPE_PROPS.has(p) && !want.has(p));
  for ( const p of add ) changes.push({ key: "system.properties", type: "add", value: p });
  for ( const p of drop ) changes.push({ key: "system.properties", type: "add", value: `-${p}` });
  const props = [...want].map(p => PROP_NAMES[p] ?? p);
  summary.push(props.length ? props.join(", ") : "no weapon properties");
  const mastery = weaponSystem.mastery ?? "";
  if ( mastery && mastery !== (itemSystem.mastery ?? "") ) {
    changes.push({ key: "system.mastery", type: "override", value: mastery });
    summary.push(`${cap(mastery)} mastery`);
  }
  // The form's damage dice (and type, unless the item deals a special type such as radiant).
  const wd = weaponSystem.damage?.base ?? {}, idmg = itemSystem.damage?.base ?? {};
  if ( wd.number && wd.denomination ) {
    if ( Number(wd.number) !== Number(idmg.number) ) changes.push({ key: "system.damage.base.number", type: "override", value: String(wd.number) });
    if ( Number(wd.denomination) !== Number(idmg.denomination) ) changes.push({ key: "system.damage.base.denomination", type: "override", value: String(wd.denomination) });
    const physical = new Set(["bludgeoning", "piercing", "slashing"]);
    const have = listOf(idmg.types), wantTypes = listOf(wd.types);
    let shown = have;
    if ( wantTypes.length && have.every(t => physical.has(t)) ) {
      for ( const t of wantTypes.filter(t => !have.includes(t)) ) changes.push({ key: "system.damage.base.types", type: "add", value: t });
      for ( const t of have.filter(t => !wantTypes.includes(t)) ) changes.push({ key: "system.damage.base.types", type: "add", value: `-${t}` });
      shown = wantTypes;
    }
    summary.push(`${wd.number}d${wd.denomination}${shown.length ? ` ${shown.join("/")}` : ""}`);
  }
  // Versatile damage, when both say what it is.
  const wv = weaponSystem.damage?.versatile ?? {}, iv = itemSystem.damage?.versatile ?? {};
  if ( want.has("ver") && wv.denomination && Number(wv.denomination) !== Number(iv.denomination) ) {
    changes.push({ key: "system.damage.versatile.denomination", type: "override", value: String(wv.denomination) });
    if ( wv.number ) changes.push({ key: "system.damage.versatile.number", type: "override", value: String(wv.number) });
  }
  const base = weaponSystem.type?.baseItem ?? "";
  if ( base && base !== (itemSystem.type?.baseItem ?? "") ) changes.push({ key: "system.type.baseItem", type: "override", value: base });
  const kind = weaponSystem.type?.value ?? "";
  if ( kind && kind !== (itemSystem.type?.value ?? "") ) changes.push({ key: "system.type.value", type: "override", value: kind });
  return { changes, summary };
}

/** The enchantment that puts the item into one form. */
export function formEffectData(form, changes, { img, summary=[] }={}) {
  const where = form.headings.length ? ` (${form.headings.join(", ")})` : "";
  const data = {
    name: `${form.weapon} Form`,
    img: img || "icons/svg/sword.svg",
    type: "enchantment",
    transfer: true,
    disabled: true,
    description: `<p>While the item is in its ${form.weapon} form${where}, it counts as a ${form.weapon}: ${summary.join("; ")}. Item Builder switches this on when you use that form's attack, and off when you use another form or the item's own attacks.</p>`,
    flags: { [MODULE_ID]: { form: { weapon: form.weapon, activities: [...form.activities] } } }
  };
  return withEffectChanges(data, changes, { remapKeys: false });
}

const formOf = effect => effect?.getFlag?.(MODULE_ID, "form") ?? effect?.flags?.[MODULE_ID]?.form ?? null;

/**
 * Rebuild an item's form enchantments from its current description and attacks.
 * @param {Item} item
 * @param {object} helpers
 * @param {string[]} helpers.names      Base weapon names.
 * @param {Function} helpers.weapon     async (name) => the base weapon's data.
 * @returns {Promise<string[]>}         One line per form, for the GM.
 */
export async function syncForms(item, { names=[], weapon=async () => null }={}) {
  const old = item.effects.filter(e => formOf(e)).map(e => e.id);
  if ( old.length ) await item.deleteEmbeddedDocuments("ActiveEffect", old);
  const { lines, effects, base } = await planForms(item.toObject(), { names, weapon });
  if ( effects.length ) {
    // D&D5e switches an enchantment on when it is created on an item, so start every form switched off.
    const made = await item.createEmbeddedDocuments("ActiveEffect", effects);
    const off = made.filter(e => !e.disabled).map(e => ({ _id: e.id, disabled: true }));
    if ( off.length ) await item.updateEmbeddedDocuments("ActiveEffect", off, { [MODULE_ID]: { formSwitch: true } });
    await item.setFlag(MODULE_ID, "forms", { base });
  }
  else if ( item.getFlag(MODULE_ID, "forms") ) await item.unsetFlag(MODULE_ID, "forms");
  return lines;
}

/**
 * The forms an item's data would get, without saving anything (also used for the builder's preview).
 * @returns {Promise<{lines: string[], effects: object[], base: string[], notes: string[]}>}
 */
export async function planForms(data, { names=[], weapon=async () => null }={}) {
  const found = detectForms(data, names);
  const lines = [], effects = [], notes = [];
  for ( const form of found.forms ) {
    const w = await weapon(form.weapon);
    if ( !w?.system ) continue;
    const { changes, summary } = formChanges(data.system, w.system);
    if ( !changes.length ) { found.base.push(...form.activities); continue; }
    effects.push(formEffectData(form, changes, { img: w.img, summary }));
    const acts = form.activities.map(id => activitiesOf(data).find(([i]) => i === id)?.[1]?.name || "Attack");
    lines.push(`${form.weapon} form (${acts.join(", ")}): ${summary.join("; ")}. Switches on when that attack is used.`);
    if ( form.alternatives.length ) notes.push(`${form.headings[0] ?? form.weapon} can also be a ${form.alternatives.join(" or ")}; Item Builder used the ${form.weapon}. Edit the "${form.weapon} Form" effect to change it.`);
  }
  return { lines, effects, base: found.base, notes };
}

/**
 * Put an item into the form of the attack being used. Returns the effect switches made (for a clone).
 * @param {Item} item
 * @param {string} activityId
 * @returns {Promise<{_id:string, disabled:boolean}[]>}
 */
export async function switchForm(item, activityId) {
  const updates = formSwitches(item, activityId);
  if ( updates.length && item.isOwner ) await item.updateEmbeddedDocuments("ActiveEffect", updates, { [MODULE_ID]: { formSwitch: true } });
  return updates;
}

/** The effect switches needed to put an item into the form of an attack. */
export function formSwitches(item, activityId) {
  const effects = item?.effects?.filter?.(e => formOf(e)) ?? [];
  if ( !effects.length ) return [];
  const target = effects.find(e => formOf(e).activities?.includes(activityId));
  const base = item.getFlag?.(MODULE_ID, "forms")?.base ?? [];
  if ( !target && !base.includes(activityId) ) return [];
  return effects.filter(e => e.disabled !== (e !== target)).map(e => ({ _id: e.id, disabled: e !== target }));
}

const wrapped = new WeakSet();

/** Wrap attack use so the item changes form before D&D5e copies it for the attack. */
export function patchAttackUse() {
  const cls = CONFIG.DND5E?.activityTypes?.attack?.documentClass;
  if ( !cls?.prototype?.use || wrapped.has(cls) ) return;
  wrapped.add(cls);
  const before = async function() {
    try { if ( this.item?.isEmbedded ) await switchForm(this.item, this.id); }
    catch(err) { console.warn(`${MODULE_ID} | could not switch weapon form`, err); }
  };
  if ( globalThis.libWrapper ) {
    libWrapper.register(MODULE_ID, "CONFIG.DND5E.activityTypes.attack.documentClass.prototype.use", async function(fn, ...args) {
      await before.call(this);
      return fn(...args);
    }, "WRAPPER");
  } else {
    const original = cls.prototype.use;
    cls.prototype.use = async function(...args) {
      await before.call(this);
      return original.apply(this, args);
    };
  }
}

/** Switch weapon forms when their attacks are used, and keep only one form on at a time. */
export function registerFormHooks() {
  const patch = patchAttackUse;
  // Other modules (Midi-QOL, …) may replace the attack class during their own setup.
  Hooks.once("ready", () => { try { patch(); } catch(err) { console.error(`${MODULE_ID} | could not set up weapon forms`, err); } });

  // Backup for attack classes that skip the wrapped method: switch the copy D&D5e is about to use too.
  Hooks.on("dnd5e.preUseActivity", activity => {
    try {
      if ( activity?.type !== "attack" ) return;
      const real = activity.item?.actor?.items?.get(activity.item.id) ?? null;
      if ( !real ) return;
      const updates = formSwitches(real, activity.id);
      if ( !updates.length ) return;
      void switchForm(real, activity.id);
      const copy = activity.item;
      if ( copy === real ) return;
      for ( const u of updates ) copy.effects.get(u._id)?.updateSource({ disabled: u.disabled });
      if ( copy.parent ) copy.parent._embeddedPreparation = true;
      copy.reset();
      if ( copy.parent ) { delete copy.parent._embeddedPreparation; copy.prepareFinalAttributes?.(); }
    } catch(err) { console.warn(`${MODULE_ID} | could not switch weapon form`, err); }
  });

  // Turning one form on by hand (in the item's Effects tab) turns the others off.
  Hooks.on("updateActiveEffect", (effect, change, options, userId) => {
    if ( userId !== game.user.id || options?.[MODULE_ID]?.formSwitch ) return;
    if ( change?.disabled !== false || !formOf(effect) ) return;
    const item = effect.parent;
    const others = item?.effects?.filter(e => e !== effect && formOf(e) && !e.disabled).map(e => ({ _id: e.id, disabled: true })) ?? [];
    if ( others.length ) void item.updateEmbeddedDocuments("ActiveEffect", others, { [MODULE_ID]: { formSwitch: true } });
  });
}
