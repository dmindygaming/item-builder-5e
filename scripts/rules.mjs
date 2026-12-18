/**
 * Item Builder 5e — rule effects.
 *
 * Every Offensive / Defensive / Healing / Utility rule is handled one of three ways:
 *
 *   native     An ordinary Active Effect (or native item data) is written to the item, so the
 *              effect is visible on the item's Effects tab and works without this module's code.
 *              Used whenever the rule has no creature / activity conditions and D&D5e has a field
 *              for it.
 *   runtime    The module applies the rule at the moment it matters (attack roll, damage roll,
 *              damage application, saving throw, ability check, hit die).
 *   reference  Shown in the item description only (no matching D&D5e mechanic).
 *
 * Works on D&D5e 5.3 and 6.0 under Foundry 13 and 14.
 */

import {
  MODE_TO_TYPE, MODULE_ID, isDnd5e6, movementKey, resolveUuidSync, rollBonusKeys, rollModeKeys, saveBonusKey, statusEffectList,
  withEffectChanges
} from "./compat.mjs";
import { powerIgnoreRules } from "./powers.mjs";

/* -------------------------------------------- */
/*  Metadata                                    */
/* -------------------------------------------- */

export const RULE_CATEGORIES = {
  offensive: { label: "Offensive Effect", icon: "fa-burst", effects: { extraDamage: "Extra Damage", sameTypeDamage: "Additional Same-Type Damage", attackBonus: "Attack Bonus", attackAdvantage: "Attack Advantage", reachBonus: "Increase Reach", ignoreHalfCover: "Ignore Half Cover", ignoreThreeQuartersCover: "Ignore Three-Quarters Cover", ignoreAllCover: "Ignore All Cover", ignoreResistance: "Ignore Damage Resistance", ignoreImmunity: "Ignore Damage Immunity", ignoreResistanceImmunity: "Ignore Resistance & Immunity", causeVulnerability: "Cause Damage Vulnerability" } },
  defensive: { label: "Defensive Effect", icon: "fa-shield-halved", effects: { resistance: "Resistance", immunity: "Immunity", vulnerability: "Vulnerability", acBonus: "AC Bonus", saveBonus: "Saving Throw Bonus", saveAdvantage: "Saving Throw Advantage" } },
  healing: { label: "Healing / Recovery Effect", icon: "fa-heart-pulse", effects: { bonusHealing: "Bonus Healing", healingReceived: "Healing Received Modifier", temporaryHp: "Temporary HP", recoveryBonus: "Recovery Roll Bonus" } },
  utility: { label: "Utility / Control Effect", icon: "fa-wand-magic-sparkles", effects: { movementControl: "Movement / Control", sizeChange: "Change Size", statusEffect: "Status / Condition", advantage: "Advantage", disadvantage: "Disadvantage", rollModifier: "Roll Bonus / Penalty (Dice)", acModifier: "AC Bonus / Penalty", activeEffect: "Apply Active Effect" } }
};
export const FORMULA_RULES = new Set(["extraDamage", "sameTypeDamage", "attackBonus", "reachBonus", "acBonus", "saveBonus", "bonusHealing", "healingReceived", "temporaryHp", "recoveryBonus", "movementControl", "rollModifier", "acModifier"]);
export const DAMAGE_RULES = new Set(["extraDamage", "sameTypeDamage", "resistance", "immunity", "vulnerability", "ignoreResistance", "ignoreImmunity", "ignoreResistanceImmunity", "causeVulnerability"]);
export const OFFENSIVE_DAMAGE_RULES = new Set(["ignoreResistance", "ignoreImmunity", "ignoreResistanceImmunity", "causeVulnerability"]);
export const DEFENSIVE_DAMAGE_RULES = new Set(["resistance", "immunity", "vulnerability"]);
export const COVER_RULES = { ignoreHalfCover: "half", ignoreThreeQuartersCover: "threeQuarters", ignoreAllCover: "all" };
export const DEFENSIVE_TRIGGERS = { damage: "When You Take Damage", struck: "When You Are Struck by an Attack", melee: "When Struck by a Melee Attack", ranged: "When Struck by a Ranged Attack", spell: "When Damaged by a Spell Attack", save: "When Damaged after a Saving Throw", saveAgainstSpell: "When Making a Save Against a Spell", saveAgainstMagic: "When Making a Save Against a Spell or Magical Effect", saveAgainstCondition: "When Making a Save Against a Condition" };
/** Save triggers that restrict which saves a rule applies to. */
export const SAVE_SOURCE_TRIGGERS = new Set(["saveAgainstSpell", "saveAgainstMagic", "saveAgainstCondition"]);

/* -------------------------------------------- */
/*  Conditions a creature currently has         */
/* -------------------------------------------- */

/** States that aren't D&D5e conditions but that rules often depend on. */
export const EXTRA_STATUSES = { bloodied: "Bloodied", concentrating: "Concentrating", raging: "Raging" };

/** Every condition a rule can check, as { key: label }: D&D5e's conditions plus Bloodied, Concentrating, Raging. */
export function statusChoices() {
  const out = {};
  for ( const [k, v] of Object.entries(globalThis.CONFIG?.DND5E?.conditionTypes ?? {}) ) {
    if ( v?.pseudo ) continue;
    const label = v?.name ?? v?.label ?? k;
    out[k] = globalThis.game?.i18n?.localize?.(label) ?? label;
  }
  for ( const [k, v] of Object.entries(EXTRA_STATUSES) ) out[k] ??= v;
  return out;
}

/* -------------------------------------------- */
/*  Size compared with the item user            */
/* -------------------------------------------- */

/** How the other creature's size compares with the item user's. */
export const SIZE_COMPARE = {
  "": "Any Size",
  larger: "Larger Than the Item User",
  smaller: "Smaller Than the Item User",
  atLeast: "The Item User's Size or Larger",
  atMost: "The Item User's Size or Smaller",
  same: "The Same Size as the Item User",
  minSize: "A Size or Larger (e.g. Large or Larger)",
  maxSize: "A Size or Smaller (e.g. Small or Smaller)"
};
/** Sizes offered for "Large or Larger" style filters. */
export const SIZE_KEYS = { tiny: "Tiny", sm: "Small", med: "Medium", lg: "Large", huge: "Huge", grg: "Gargantuan" };
const SIZE_ORDER = ["tiny", "sm", "med", "lg", "huge", "grg"];

/** A size key as a number (Tiny 0 … Gargantuan 5), or null if unknown. */
export function sizeRank(key) {
  const k = String(key ?? "");
  const n = globalThis.CONFIG?.DND5E?.actorSizes?.[k]?.numerical;
  if ( Number.isFinite(n) ) return n;
  const i = SIZE_ORDER.indexOf(k);
  return i >= 0 ? i : null;
}

/** Does `other`'s size compare with `user`'s as the rule asks? `steps` = how many sizes larger/smaller at least. */
export function sizeMatches(compare, steps, user, other, sizeKey="lg") {
  if ( !compare ) return true;
  const o = sizeRank(other?.system?.traits?.size);
  if ( compare === "minSize" || compare === "maxSize" ) {
    const k = sizeRank(sizeKey) ?? 3;
    if ( o === null ) return false;
    return compare === "minSize" ? o >= k : o <= k;
  }
  const u = sizeRank(user?.system?.traits?.size);
  if ( u === null || o === null ) return false;
  const d = o - u, n = Math.max(1, Number(steps) || 1);
  switch ( compare ) {
    case "larger": return d >= n;
    case "smaller": return -d >= n;
    case "atLeast": return d >= 0;
    case "atMost": return d <= 0;
    case "same": return d === 0;
    default: return true;
  }
}

/** Hit point maximum, remembered from the last finished preparation (it is blank while effects apply). */
const HP_MAX = new Map();
function hpMax(actor) {
  const m = Number(actor?.system?.attributes?.hp?.max);
  const key = actor?.uuid ?? actor?.id;
  if ( m > 0 ) { if ( key ) HP_MAX.set(key, m); return m; }
  return HP_MAX.get(key) ?? 0;
}

/** A creature's effects that could carry a condition (its own, plus its items' passive effects). */
function effectsOf(actor) {
  try { return actor?.allApplicableEffects ? [...actor.allApplicableEffects()] : [...(actor?.effects ?? [])]; }
  catch { return [...(actor?.effects ?? [])]; }
}

/**
 * Does this creature currently have the condition? Reads effects directly (not `actor.statuses`,
 * which is still being filled in while effects are applied), so it is safe to call mid-preparation.
 */
export function actorHasStatus(actor, id) {
  if ( !actor ) return false;
  id = String(id ?? "").toLowerCase();
  if ( !id ) return false;
  if ( id === "bloodied" ) {
    const hp = actor.system?.attributes?.hp;
    const max = hpMax(actor);
    if ( max > 0 ) return Number(hp?.value) > 0 && Number(hp?.value) <= max / 2;
  }
  const effects = effectsOf(actor).filter(e => !e.disabled);
  // Raging: D&D5e's Rage effect is named "Rage"; names such as "Rage Strength Check Bonus" are not it.
  if ( id === "raging" && effects.some(e => /^\s*(?:rage|raging)\s*(?:\([^)]*\))?\s*$/i.test(String(e.name ?? "")) || e.statuses?.has?.("rage")) ) return true;
  if ( effects.some(e => e.statuses?.has?.(id)) ) return true;
  return !!actor.statuses?.has?.(id);
}

/** Does the creature have any of these conditions? An empty list always matches. */
export function actorHasAnyStatus(actor, ids) {
  const list = (ids ?? []).map(x => String(x).toLowerCase()).filter(Boolean);
  if ( !list.length ) return true;
  return list.some(id => actorHasStatus(actor, id));
}
/** Creature sizes, smallest first. */
export function sizeKeys() {
  const sizes = globalThis.CONFIG?.DND5E?.actorSizes ?? {};
  const keys = Object.keys(sizes).filter(k => typeof sizes[k] === "object");
  if ( !keys.length ) return ["tiny", "sm", "med", "lg", "huge", "grg"];
  return keys.sort((a, b) => (sizes[a].numerical ?? keys.indexOf(a)) - (sizes[b].numerical ?? keys.indexOf(b)));
}
/** The size `steps` larger (or smaller, when negative) than `base`, clamped to Tiny..Gargantuan. */
export function sizeAfter(base, steps) {
  const keys = sizeKeys();
  const i = Math.max(0, keys.indexOf(base || "med"));
  return keys[Math.min(keys.length - 1, Math.max(0, i + (Number(steps) || 0)))];
}
export const ROLL_TARGETS = { attack: "Attack Rolls", save: "Saving Throws", check: "Ability Checks", skill: "Skill Checks", initiative: "Initiative", concentration: "Concentration Saves" };
/** Rolls a Roll Bonus / Penalty can change. */
export const MOD_ROLL_TARGETS = { attack: "Attack Rolls", damage: "Damage Rolls", save: "Saving Throws", check: "Ability Checks (including skills)", skill: "Skill Checks", initiative: "Initiative", concentration: "Concentration Saves" };
/** Whose rolls a Roll Bonus / Penalty changes. */
export const MOD_WHO = {
  self: "The item user's own rolls",
  attackers: "Creatures attacking the item user",
  savers: "Creatures making saves against the item user",
  target: "The target (apply from the chat card)"
};
/** The rolls each "whose rolls" choice can change. */
export function modRollTargets(who) {
  if ( who === "attackers" ) return { attack: MOD_ROLL_TARGETS.attack, damage: "Damage Rolls (reduces the damage you take)" };
  if ( who === "savers" ) return { save: MOD_ROLL_TARGETS.save };
  return MOD_ROLL_TARGETS;
}
/** A Roll Bonus / Penalty's roll, made valid for its "whose rolls" choice. */
export function modRollTarget(c) {
  const allowed = modRollTargets(c.rollWho || "self");
  const t = c.rollTarget || "attack";
  return t in allowed ? t : Object.keys(allowed)[0];
}
/**
 * The dice / number of a Roll Bonus / Penalty and whether it subtracts. "-1d4" typed into the
 * formula counts as subtracting, whatever the Add / Subtract choice says.
 * @returns {{dice: string, subtract: boolean}}
 */
export function modParts(c) {
  let dice = String(c.formula ?? "").trim();
  let subtract = c.modSign === "subtract";
  const m = dice.match(/^-\s*(.+)$/);
  if ( m ) { dice = m[1].trim(); subtract = true; }
  dice = dice.replace(/^\+\s*/, "");
  return { dice, subtract };
}
/** "1d4" -> "1d4" or "-1d4"; "1d4 + 1" -> "-(1d4 + 1)". Blank when there is nothing to add. */
export function signedModFormula(c) {
  const { dice, subtract } = modParts(c);
  if ( !dice ) return "";
  if ( !subtract ) return dice;
  return /^[\w@.]+$/.test(dice) ? `-${dice}` : `-(${dice})`;
}
/** How long an effect applied to a target from the chat card lasts. */
export const TARGET_DURATIONS = {
  "": "The activity's duration",
  turnEnd: "Until the end of your turn",
  nextStart: "Until the start of your next turn",
  nextEnd: "Until the end of your next turn"
};
/** How often an effect applied to a target can be used (D&D5e use recovery periods). */
export const USE_LIMITS = {
  "": "No limit (every hit or use)",
  turn: "Once per turn",
  sr: "Once per short or long rest",
  lr: "Once per long rest",
  day: "Once per day"
};
const LIMIT_WORDS = { turn: "once per turn", sr: "once per short rest", lr: "once per long rest", day: "once per day" };
/** "once per turn" for a limited target effect, or "". */
export function useLimitWords(c) { return isTargetEffect(c) ? (LIMIT_WORDS[c?.useLimit] ?? "") : ""; }
/** Is this component an effect applied to a target from the chat card? */
export function isTargetEffect(c) {
  return (["statusEffect", "acModifier"].includes(c?.effect) && c.appliesTo === "target") || (c?.effect === "rollModifier" && c.rollWho === "target");
}
export const STATUS_TARGETS = { self: "The item user, while the item is active", target: "The target (apply from the chat card)" };
export const RULE_PARTICIPANT_LABELS = {
  offensive: { source: "Attacker / Item User", target: "Target" },
  defensive: { source: "Attacker / Threat", target: "Defender / Item User" },
  healing: { source: "Healer / Item User", target: "Creature Being Healed" },
  utility: { source: "Effect User", target: "Affected Creature" }
};

/** Plain-language names for the two creatures a rule compares, per effect. */
export function participantLabels(c) {
  const effect = c.effect;
  if ( ["saveBonus", "saveAdvantage"].includes(effect) ) return { source: "Creature Causing the Save", target: "Item User (Making the Save)" };
  if ( effect === "acBonus" ) return { source: "Attacker", target: "Item User (Defender)" };
  if ( effect === "rollModifier" ) {
    const who = c.rollWho || "self", rt = modRollTarget(c);
    if ( who === "attackers" ) return { source: "Item User (Being Attacked)", target: "Attacker" };
    if ( who === "savers" ) return { source: "Item User (Causing the Save)", target: "Creature Making the Save" };
    if ( who === "target" ) return { source: "Item User", target: "Target" };
    if ( ["attack", "damage"].includes(rt) ) return { source: "Item User (Attacker)", target: "Target" };
    if ( rt === "save" ) return { source: "Item User (Making the Save)", target: "Creature Causing the Save" };
    return { source: "Item User", target: "Other Creature (unused for checks)" };
  }
  if ( ["advantage", "disadvantage"].includes(effect) ) {
    const rt = c.rollTarget || "attack";
    if ( rt === "attack" ) return { source: "Item User (Attacker)", target: "Target" };
    if ( rt === "save" ) return { source: "Item User (Making the Save)", target: "Creature Causing the Save" };
    return { source: "Item User", target: "Other Creature (unused for checks)" };
  }
  return RULE_PARTICIPANT_LABELS[c.ruleCategory] ?? RULE_PARTICIPANT_LABELS.utility;
}

/** Trigger choices that make sense for a defensive effect. */
export function triggerOptions(effect) {
  if ( ["saveBonus", "saveAdvantage"].includes(effect) ) {
    return {
      damage: "Any Saving Throw",
      saveAgainstMagic: "Only Saves Against Spells and Magical Effects",
      saveAgainstSpell: "Only Saves Against Spells",
      saveAgainstCondition: "Only Saves Against a Condition (such as Charmed)"
    };
  }
  if ( effect === "acBonus" ) return { struck: "Any Attack", melee: "Melee Attacks Only", ranged: "Ranged Attacks Only", spell: "Spell Attacks Only" };
  const { saveAgainstSpell, saveAgainstMagic, saveAgainstCondition, ...rest } = DEFENSIVE_TRIGGERS;
  return rest;
}

const ATTACK_ACTIVITY_TYPES = new Set(["attack", "damage", "save", "heal"]);
const debug = () => { try { return game.settings.get(MODULE_ID, "debugRules"); } catch { return false; } };
const log = (...args) => { if ( debug() ) console.log(`${MODULE_ID} |`, ...args); };

/* -------------------------------------------- */
/*  Classification                              */
/* -------------------------------------------- */

/** Does the rule use any creature / activity filter? */
export function hasConditions(c) {
  return !!((c.sourceTypes?.length) || (c.targetTypes?.length) || c.sourceSubtype || c.targetSubtype
    || (c.sourceStatuses?.length) || (c.targetStatuses?.length) || (c.sizeCompare && c.ruleCategory !== "healing")
    || String(c.activityName ?? "").trim());
}

/** The item user's side of a rule ("source" or "target"), or null when neither side is the user. */
export function userSide(c) {
  if ( c.ruleCategory === "healing" ) return null;
  const p = participantLabels(c);
  if ( /item user|effect user/i.test(p.source) ) return "source";
  if ( /item user|effect user/i.test(p.target) ) return "target";
  return null;
}

/**
 * The only filter is a condition on the item user ("+10 ft. speed while raging"). Built-in effects
 * honour that: Item Builder switches them off while the user doesn't have the condition.
 */
export function onlyUserStatuses(c) {
  const side = userSide(c);
  if ( !side ) return false;
  const other = side === "source" ? "target" : "source";
  return !!c[`${side}Statuses`]?.length && !c[`${other}Statuses`]?.length && !c.sourceTypes?.length && !c.targetTypes?.length
    && !c.sourceSubtype && !c.targetSubtype && !c.sizeCompare && !String(c.activityName ?? "").trim();
}

/**
 * How a rule component is applied.
 * @param {object} c          Rule component (or stored rule).
 * @param {string} itemType   Native item type ("weapon", "equipment", …).
 * @returns {{mode:"native"|"runtime"|"reference", note:string, ignoresConditions?:boolean}}
 */
export function ruleHandling(c, itemType="", { ownUse=defaultOwnUse(itemType) }={}) {
  const h = ruleHandlingBase(c, itemType, { ownUse });
  if ( isTargetEffect(c) && c.useLimit && USE_LIMITS[c.useLimit] && h.mode === "native" ) {
    return { ...h, note: `Built in as its own activity on the item ("${c.name || "Apply Effect"}") that can be used ${LIMIT_WORDS[c.useLimit]}: use it after a hit to give the target the effect. D&D5e tracks the use and refuses another until it recovers.` };
  }
  return h;
}

function ruleHandlingBase(c, itemType="", { ownUse=defaultOwnUse(itemType) }={}) {
  const effect = c.effect;
  const conditional = hasConditions(c);
  const trigger = String(c.trigger ?? "damage");
  const d6 = isDnd5e6();
  const scope = ownUse ? "this item's" : "the wearer's";
  const auto = "Applied automatically by Item Builder, because it depends on the other creature or the source of the roll, which dnd5e's own effects cannot see.";
  const noCrit = "Applied automatically by Item Builder: damage built into an item always doubles on a critical hit, so damage that must not crit is added at roll time.";
  switch ( effect ) {
    case "extraDamage":
      if ( !conditional && c.canCrit ) return { mode: "native", note: ownUse
        ? "Built into this item's attack, damage and save activities as an extra damage part."
        : "Built in as a damage bonus on all of the wearer's attacks." };
      return { mode: "runtime", note: conditional ? auto : noCrit };
    case "sameTypeDamage":
      if ( !conditional && c.canCrit && !ownUse && d6 ) return { mode: "native", note: "Built in as a dnd5e damage rule that adds this damage whenever the wearer deals the chosen type." };
      return { mode: "runtime", note: conditional ? auto : "Applied automatically by Item Builder whenever the damage being rolled includes the chosen type." };
    case "attackBonus":
      if ( !conditional ) return { mode: "native", note: ownUse ? "Built into this item's attack activities." : "Built in as a bonus to all of the wearer's attack rolls." };
      return { mode: "runtime", note: auto };
    case "attackAdvantage":
      if ( !conditional && d6 ) return { mode: "native", note: `Built in as a dnd5e advantage rule on ${scope} attack rolls.` };
      return { mode: "runtime", note: conditional ? auto : "Applied automatically by Item Builder (dnd5e 5.3 has no built-in attack advantage)." };
    case "ignoreHalfCover":
    case "ignoreThreeQuartersCover":
    case "ignoreAllCover":
      return { mode: "runtime", note: "Applied automatically by Item Builder: cancels the target's cover AC bonus on the attack roll. Total cover still blocks targeting." };
    case "ignoreResistance":
    case "ignoreImmunity":
    case "ignoreResistanceImmunity":
    case "causeVulnerability":
      return { mode: "runtime", note: "Applied automatically by Item Builder when the damage is applied to the target (dnd5e has no built-in way for an attacker to bypass resistances)." };
    case "reachBonus":
      return itemType === "weapon"
        ? { mode: "native", note: "Built into this weapon's reach.", ignoresConditions: conditional }
        : { mode: "reference", note: "Reach can only be changed on a weapon. Shown in the description." };
    case "resistance":
    case "immunity":
    case "vulnerability":
      if ( !conditional && c.damageType && trigger === "damage" ) {
        return { mode: "native", note: `Built in as a damage ${effect === "resistance" ? "resistance" : effect === "immunity" ? "immunity" : "vulnerability"}${c.damageType === "any" ? " to all damage" : ""}.` };
      }
      return { mode: "runtime", note: auto };
    case "acBonus":
      if ( !conditional && ["", "damage", "struck"].includes(trigger) ) return { mode: "native", note: "Built in as a bonus to the item user's AC." };
      return { mode: "runtime", note: `${auto} It is applied to matching attackers' rolls, which works the same as raising AC.` };
    case "saveBonus":
    case "saveAdvantage":
      if ( !conditional && !SAVE_SOURCE_TRIGGERS.has(trigger) ) return { mode: "native", note: effect === "saveBonus" ? "Built in as a bonus to the item user's saving throws." : "Built in as advantage on the item user's saving throws." };
      return { mode: "runtime", note: auto };
    case "bonusHealing":
      if ( !conditional && (ownUse || d6) ) return { mode: "native", note: ownUse ? "Built into this item's healing activities." : "Built in as a dnd5e healing rule on all of the wearer's healing." };
      return { mode: "runtime", note: conditional ? auto : "Applied automatically by Item Builder (dnd5e 5.3 has no built-in healing bonus)." };
    case "healingReceived":
      return { mode: "runtime", note: "Applied automatically by Item Builder when healing is applied to the item user (dnd5e has no built-in field for healing received)." };
    case "temporaryHp":
      return { mode: "runtime", note: "Applied automatically by Item Builder when the item user's healing is applied (dnd5e has no built-in way to add temporary HP to healing)." };
    case "recoveryBonus":
      return { mode: "runtime", note: "Applied automatically by Item Builder to each Hit Die rolled (dnd5e has no built-in Hit Die bonus)." };
    case "sizeChange":
      return { mode: "native", note: c.sizeMode === "set"
        ? "Built in: the item user's size is set while the item is active. Tokens on the map are resized by Item Builder."
        : "Built in: the item user grows (or shrinks) while the item is active. Tokens on the map are resized by Item Builder.", ignoresConditions: conditional && !onlyUserStatuses(c) };
    case "movementControl":
      return { mode: "native", note: "Built in as a change to the item user's speed (use a negative number to reduce it).", ignoresConditions: conditional && !onlyUserStatuses(c) };
    case "acModifier":
      if ( !String(c.formula ?? "").trim() ) return { mode: "reference", note: "Enter the AC change (such as -2) to automate this." };
      return c.appliesTo === "target"
        ? { mode: "native", note: "Built in as an Apply Effect button on the item's attack, save and damage cards: the target's AC changes.", ignoresConditions: conditional }
        : { mode: "native", note: "Built in as a change to the item user's AC.", ignoresConditions: conditional && !onlyUserStatuses(c) };
    case "statusEffect":
      return c.appliesTo === "target"
        ? { mode: "native", note: "Built in as an Apply Effect button on the item's attack, save and damage cards.", ignoresConditions: conditional }
        : { mode: "native", note: "Built in: the item user has this condition while the item is active.", ignoresConditions: conditional && !onlyUserStatuses(c) };
    case "advantage":
    case "disadvantage": {
      const target = c.rollTarget || "attack";
      if ( target === "attack" ) {
        if ( !conditional && d6 ) return { mode: "native", note: `Built in as a dnd5e ${effect} rule on ${scope} attack rolls.` };
        return { mode: "runtime", note: conditional ? auto : `Applied automatically by Item Builder (dnd5e 5.3 has no built-in attack ${effect}).` };
      }
      if ( ["initiative", "concentration"].includes(target) ) return { mode: "native", note: `Built in on the item user's ${ROLL_TARGETS[target].toLowerCase()} rolls.`, ignoresConditions: conditional && !onlyUserStatuses(c) };
      if ( !conditional ) return { mode: "native", note: `Built in on the item user's ${ROLL_TARGETS[target].toLowerCase()}.` };
      return { mode: "runtime", note: auto };
    }
    case "rollModifier": {
      const who = c.rollWho || "self", rt = modRollTarget(c);
      const { subtract } = modParts(c);
      const verb = subtract ? "penalty" : "bonus";
      if ( !String(c.formula ?? "").trim() ) return { mode: "reference", note: "Enter the dice (such as 1d4) to automate this." };
      if ( who === "target" ) return { mode: "native", note: `Built in as an Apply Effect button on the item's attack, save and damage cards: the target gets the ${verb}${c.oneRoll ? " on its next matching roll, then the effect ends" : " for the effect's duration"}.`, ignoresConditions: conditional };
      if ( who === "attackers" ) return { mode: "runtime", note: rt === "damage"
        ? "Applied automatically by Item Builder when an attacker's damage is applied to the item user (never below 0)."
        : `Applied automatically by Item Builder to the attack rolls of creatures that target the item user.` };
      if ( who === "savers" ) return { mode: "runtime", note: "Applied automatically by Item Builder to saving throws made against the item user's spells and abilities." };
      if ( ["initiative", "concentration"].includes(rt) ) return { mode: "native", note: `Built in as a ${verb} on the item user's ${MOD_ROLL_TARGETS[rt].toLowerCase()} rolls.`, ignoresConditions: conditional && !onlyUserStatuses(c) };
      if ( ownUse && rt === "attack" && !conditional ) return { mode: "native", note: `Built into this item's attack activities as a ${verb}.` };
      if ( ownUse && rt === "damage" ) return { mode: "runtime", note: `Applied automatically by Item Builder to this item's damage rolls.` };
      if ( !conditional || onlyUserStatuses(c) ) return { mode: "native", note: `Built in as a ${verb} on the item user's ${MOD_ROLL_TARGETS[rt].toLowerCase().replace(/ \(.*\)/, "")}.` };
      return { mode: "runtime", note: auto };
    }
    case "activeEffect":
      return c.activeEffectKey
        ? { mode: "native", note: "Built in as an Active Effect.", ignoresConditions: conditional && !onlyUserStatuses(c) }
        : { mode: "reference", note: "Enter an Active Effect key to automate this." };
    default:
      return { mode: "reference", note: "Shown in the description." };
  }
}

/** Without a real item, assume weapons and spells make their own attacks. */
function defaultOwnUse(itemType) {
  return ["weapon", "spell"].includes(itemType);
}

/** Short label used in previews and the item description. */
export function handlingLabel(c, itemType, options={}) {
  const { mode } = ruleHandling(c, itemType, options);
  return mode === "native" ? "Built into item" : mode === "runtime" ? "Automated" : "Reference only";
}

/* -------------------------------------------- */
/*  Stored rules                                */
/* -------------------------------------------- */

/** Convert a rule component into the rule stored in the item's flags. */
export function ruleFromComponent(c, itemType="", options={}) {
  const handling = ruleHandling(c, itemType, options);
  return {
    id: c.id,
    name: c.name,
    enabled: true,
    sourceTypes: [...(c.sourceTypes ?? [])].map(x => String(x).toLowerCase()),
    sourceSubtype: c.sourceSubtype ?? "",
    targetSubtype: c.targetSubtype ?? "",
    sourceStatuses: [...(c.sourceStatuses ?? [])].map(x => String(x).toLowerCase()),
    targetStatuses: [...(c.targetStatuses ?? [])].map(x => String(x).toLowerCase()),
    sizeCompare: c.ruleCategory === "healing" ? "" : (c.sizeCompare || ""),
    sizeSteps: Number(c.sizeSteps) || 1,
    sizeKey: c.sizeKey || "lg",
    userSide: userSide(c) || "source",
    activityName: c.activityName ?? "",
    targetTypes: [...(c.targetTypes ?? [])].map(x => String(x).toLowerCase()),
    damageTypes: (DEFENSIVE_DAMAGE_RULES.has(c.effect) || OFFENSIVE_DAMAGE_RULES.has(c.effect) || c.effect === "sameTypeDamage")
      && c.damageType && c.damageType !== "any" ? [String(c.damageType).toLowerCase()] : [],
    category: c.ruleCategory || undefined,
    effect: c.effect,
    formula: FORMULA_RULES.has(c.effect) ? (c.formula ?? "") : "",
    extraType: c.effect === "extraDamage" ? c.damageType : c.effect === "sameTypeDamage" ? "same" : "",
    canCrit: !!c.canCrit,
    ability: c.ability || "",
    skill: c.skill || "",
    rollTarget: c.effect === "rollModifier" ? modRollTarget(c) : (c.rollTarget || "attack"),
    appliesTo: c.appliesTo || "self",
    targetDuration: isTargetEffect(c) ? (c.targetDuration || "") : "",
    useLimit: isTargetEffect(c) ? (c.useLimit || "") : "",
    rollWho: c.effect === "rollModifier" ? (c.rollWho || "self") : "",
    modSign: c.effect === "rollModifier" ? (modParts(c).subtract ? "subtract" : "add") : "",
    modFormula: c.effect === "rollModifier" ? signedModFormula(c) : "",
    oneRoll: c.effect === "rollModifier" && !!c.oneRoll,
    status: c.status || "",
    activeEffectKey: c.activeEffectKey || "",
    activeEffectMode: c.activeEffectMode || "2",
    activeEffectValue: c.activeEffectValue || "",
    trigger: c.ruleCategory === "defensive" ? (c.trigger || "damage") : "",
    minTier: Number(c.tier) || 1,
    handling: handling.mode,
    // Native rules are carried by Active Effects / item data; the runtime skips them.
    native: handling.mode !== "runtime"
  };
}

/* -------------------------------------------- */
/*  Native effects                              */
/* -------------------------------------------- */

/**
 * Give every term of a damage formula a damage-type flavor, so dnd5e (5.3 and 6.0) applies the
 * bonus as that type even when it is added to a roll of a different type.
 * "1d6 + 2" + "fire" -> "1d6[fire] + 2[fire]". Terms that already have a flavor are left alone.
 */
export function flavorFormula(formula, type) {
  const f = String(formula ?? "").trim();
  if ( !f || !type || type === "any" ) return f;
  return f.split(/(\s*[+-]\s*)/).map(part => {
    if ( !part.trim() || /^\s*[+-]\s*$/.test(part) ) return part;
    return /\[[^\]]*\]\s*$/.test(part) ? part : `${part.trim()}[${type}]`;
  }).join("");
}

const ATTACK_TYPES = ["mwak", "rwak", "msak", "rsak"];

/**
 * Canonical actor-level Active Effect changes for a natively handled rule, or null.
 * Rules built into the item's own activities (own-use items) are handled by activity patches.
 */
export function nativeChanges(c, itemType="", { ownUse=defaultOwnUse(itemType), itemName="", baseSize="med" }={}) {
  if ( ruleHandling(c, itemType, { ownUse }).mode !== "native" ) return null;
  const formula = String(c.formula ?? "").trim();
  const d6 = isDnd5e6();
  const ruleOnThisItem = ownUse && itemName ? js([{ k: "item.name", v: itemName }]) : undefined;
  switch ( c.effect ) {
    case "extraDamage": {
      if ( ownUse || !formula ) return [];
      const value = flavorFormula(formula, c.damageType);
      return d6 ? [{ key: "damage", type: "dnd5e.bonus", value, priority: 20 }]
        : ATTACK_TYPES.map(t => ({ key: `system.bonuses.${t}.damage`, type: "add", value, priority: 20 }));
    }
    case "sameTypeDamage":
      return formula ? [{ key: "damage", type: "dnd5e.bonus", value: flavorFormula(formula, c.damageType), priority: 20,
        conditions: js([{ k: "roll.damageType", v: c.damageType }]) }] : [];
    case "attackBonus":
      if ( ownUse || !formula ) return [];
      return d6 ? [{ key: "system.rolls.attack.bonus", type: "add", value: formula, priority: 20 }]
        : ATTACK_TYPES.map(t => ({ key: `system.bonuses.${t}.attack`, type: "add", value: formula, priority: 20 }));
    case "attackAdvantage":
      return [{ key: "attack", type: "dnd5e.advantage", value: "1", priority: 20, ...(ruleOnThisItem ? { conditions: ruleOnThisItem } : {}) }];
    case "resistance":
    case "immunity":
    case "vulnerability": {
      const trait = { resistance: "dr", immunity: "di", vulnerability: "dv" }[c.effect];
      return [{ key: `system.traits.${trait}.value`, type: "add", value: c.damageType === "any" ? "ALL" : c.damageType, priority: 20 }];
    }
    case "acBonus":
      return formula ? [{ key: "system.attributes.ac.bonus", type: "add", value: formula, priority: 20 }] : [];
    case "acModifier":
      return formula && c.appliesTo !== "target" ? [{ key: "system.attributes.ac.bonus", type: "add", value: formula, priority: 20 }] : [];
    case "saveBonus":
      return formula ? [{ key: saveBonusKey(c.ability), type: "add", value: formula, priority: 20 }] : [];
    case "saveAdvantage":
      return rollModeKeys("save", { ability: c.ability }).map(key => ({ key, type: "add", value: "1", priority: 20 }));
    case "bonusHealing":
      if ( ownUse || !formula ) return [];
      return [{ key: "healing", type: "dnd5e.bonus", value: formula, priority: 20 }];
    case "advantage":
    case "disadvantage": {
      const value = c.effect === "advantage" ? "1" : "-1";
      if ( (c.rollTarget || "attack") === "attack" ) {
        return [{ key: "attack", type: "dnd5e.advantage", value, priority: 20, ...(ruleOnThisItem ? { conditions: ruleOnThisItem } : {}) }];
      }
      return rollModeKeys(c.rollTarget, { ability: c.ability, skill: c.skill }).map(key => ({ key, type: "add", value, priority: 20 }));
    }
    case "sizeChange": {
      if ( c.sizeMode === "set" ) return c.size ? [{ key: "system.traits.size", type: "override", value: c.size, priority: 30 }] : [];
      const steps = Number(c.sizeSteps ?? 1) || 0;
      if ( !steps ) return [];
      // dnd5e 6 steps sizes natively ("add 1" = one size larger); 5.3 needs the resulting size.
      return d6 ? [{ key: "system.traits.size", type: "add", value: String(steps), priority: 30 }]
        : [{ key: "system.traits.size", type: "override", value: sizeAfter(baseSize, steps), priority: 30 }];
    }
    case "movementControl":
      return formula ? [{ key: movementKey(c.ability || "walk"), type: "add", value: formula, priority: 20 }] : [];
    case "rollModifier": {
      if ( (c.rollWho || "self") !== "self" ) return [];
      const value = signedModFormula(c), rt = modRollTarget(c);
      if ( !value || (ownUse && ["attack", "damage"].includes(rt)) ) return [];
      return rollBonusKeys(rt, { ability: c.ability, skill: c.skill }).map(key => ({ key, type: "add", value, priority: 20 }));
    }
    case "activeEffect":
      return c.activeEffectKey ? [{
        key: String(c.activeEffectKey).trim(),
        type: MODE_TO_TYPE[Number(c.activeEffectMode ?? 2)] ?? "add",
        value: String(c.activeEffectValue ?? ""),
        priority: 20
      }] : [];
    default:
      return [];
  }
}

/**
 * Changes built directly into an own-use item's activities for a native rule, or [].
 * @returns {{kind: "damagePart"|"attackBonus"|"healingBonus", formula: string, type?: string}[]}
 */
export function nativeActivityPatches(c, itemType="", { ownUse=defaultOwnUse(itemType) }={}) {
  if ( !ownUse ) return [];
  if ( ruleHandling(c, itemType, { ownUse }).mode !== "native" ) return [];
  const formula = String(c.formula ?? "").trim();
  if ( !formula ) return [];
  switch ( c.effect ) {
    case "extraDamage": return [{ kind: "damagePart", formula, type: c.damageType }];
    case "attackBonus": return [{ kind: "attackBonus", formula }];
    case "rollModifier":
      return (c.rollWho || "self") === "self" && modRollTarget(c) === "attack" && signedModFormula(c)
        ? [{ kind: "attackBonus", formula: signedModFormula(c) }] : [];
    case "bonusHealing": return [{ kind: "healingBonus", formula }];
    default: return [];
  }
}

function statusInfo(id) {
  const s = statusEffectList().find(e => e.id === id);
  return { name: s ? game.i18n.localize(s.name ?? s.label ?? id) : id, img: s?.img ?? s?.icon ?? "icons/svg/aura.svg" };
}

/**
 * Active Effect data for a native rule component, or null.
 * @param {object} c
 * @param {object} context
 * @param {string} context.itemName
 * @param {string} context.itemType
 * @param {number} context.activeTier
 */
export function ruleEffectData(c, { itemName, itemType, activeTier, ownUse=defaultOwnUse(itemType), baseSize="med" }) {
  if ( c.type !== "conditional" ) return null;
  if ( ruleHandling(c, itemType, { ownUse }).mode !== "native" ) return null;
  const minTier = Number(c.tier) || 1;
  const flags = { [MODULE_ID]: { componentId: c.id, minTier, activation: c.activation ?? "equipped", managed: true, ruleEffect: true } };
  // "+10 ft. speed while raging": the built-in effect is switched off while the user lacks the condition.
  if ( onlyUserStatuses(c) ) flags[MODULE_ID].userStatuses = [...c[`${userSide(c)}Statuses`]].map(x => String(x).toLowerCase());

  if ( c.effect === "statusEffect" ) {
    if ( !c.status ) return null;
    const info = statusInfo(c.status);
    if ( c.appliesTo === "target" ) {
      flags[MODULE_ID].statusTarget = true;
      return targetDuration(withEffectChanges({ name: `${c.name || info.name}`, img: info.img, transfer: false, disabled: false, statuses: [c.status], flags }, []), c);
    }
    return withEffectChanges({ name: `${itemName}: ${c.name || info.name}`, img: info.img, transfer: true, disabled: minTier > activeTier, statuses: [c.status], flags }, []);
  }

  // Roll Bonus / Penalty on the target: an effect applied from the chat card (like Bane).
  if ( c.effect === "rollModifier" && c.rollWho === "target" ) {
    const value = signedModFormula(c), rt = modRollTarget(c);
    if ( !value ) return null;
    flags[MODULE_ID].statusTarget = true;
    delete flags[MODULE_ID].userStatuses;
    if ( c.oneRoll ) flags[MODULE_ID].oneRoll = { roll: rt, ability: c.ability || "", skill: c.skill || "" };
    const { subtract } = modParts(c);
    return targetDuration(withEffectChanges({
      name: c.name || `${itemName}: ${subtract ? "Penalty" : "Bonus"} to ${MOD_ROLL_TARGETS[rt].replace(/ \(.*\)/, "")}`,
      img: subtract ? "icons/svg/downgrade.svg" : "icons/svg/upgrade.svg",
      transfer: false, disabled: false, flags
    }, rollBonusKeys(rt, { ability: c.ability, skill: c.skill }).map(key => ({ key, type: "add", value, priority: 20 }))), c);
  }

  // "Reduce the target's AC by 2": an effect applied from the chat card.
  if ( c.effect === "acModifier" && c.appliesTo === "target" ) {
    const value = String(c.formula ?? "").trim();
    if ( !value ) return null;
    flags[MODULE_ID].statusTarget = true;
    delete flags[MODULE_ID].userStatuses;
    const lower = /^-/.test(value);
    return targetDuration(withEffectChanges({
      name: c.name || `${itemName}: AC ${lower ? value : `+${value}`}`,
      img: lower ? "icons/svg/downgrade.svg" : "icons/svg/upgrade.svg",
      transfer: false, disabled: false, flags
    }, [{ key: "system.attributes.ac.bonus", type: "add", value, priority: 20 }]), c);
  }

  const changes = nativeChanges(c, itemType, { ownUse, itemName, baseSize });
  if ( !changes?.length ) return null;
  return withEffectChanges({
    name: `${itemName}: ${c.name || RULE_CATEGORIES[c.ruleCategory]?.effects?.[c.effect] || c.effect}`,
    img: "icons/svg/aura.svg",
    transfer: true,
    disabled: minTier > activeTier,
    flags
  }, changes);
}

/* -------------------------------------------- */
/*  Roll-automation integration (item data)     */
/* -------------------------------------------- */

const js = value => JSON.stringify(value);
// Midi-QOL evaluates conditions inside a sandbox where only the condition data and Math
// are in scope: JavaScript globals such as String, JSON or Array do not exist there.
// Every expression below uses literals, operators and methods on values only.
const lower = expr => `("" + ((${expr}) || "")).toLowerCase()`;
const typeIn = (types, expr) => `${js(types.map(t => String(t).toLowerCase()))}.includes(${lower(expr)})`;
const subtypeHas = (wanted, root) => `${lower(`${root}?.details?.type?.subtype || ${root}?.details?.type?.custom || ${root}?.name`)}.includes(${js(String(wanted).toLowerCase())})`;
// With a workflow, the caster is `raceOrType` / `target`. On clients without the workflow
// (a player answering a roll request) Midi builds the data from the save item's roll data,
// whose top level is the caster's data and whose `item` is the save item's system data.
const CASTER_TYPE = `(workflow ? raceOrType : (item ? details?.type?.value : ""))`;
const CASTER_ROOT = `(workflow ? target : (item ? ({ details: details, name: name }) : undefined))`;
const SPELL_EXPR = `(workflow ? (workflow?.item?.type === "spell" || workflow?.activity?.type === "cast") : !!(item?.school))`;
const ITEM_MAGIC = `!!(item?.properties?.has?.("mgc") || item?.properties?.includes?.("mgc"))`;
const MAGIC_EXPR = `(${SPELL_EXPR} || (workflow ? (!!workflow?.item?.system?.properties?.has?.("mgc") || (workflow?.item?.type === "feat" && ("" + (workflow?.item?.system?.description?.value || "")).toLowerCase().includes("magic"))) : ${ITEM_MAGIC}))`;

/**
 * Midi-QOL expression: does the save's source apply this condition? Checks the activity's first
 * effects' statuses, then the activity / item description (property access only, no functions).
 */
function conditionExpr(id) {
  const has = i => `!!workflow?.activity?.effects?.[${i}]?.effect?.statuses?.has?.(${js(id)})`;
  const text = lower(`(workflow?.activity?.description?.chatFlavor || "") + " " + (workflow?.item?.system?.description?.value || "")`);
  const noWorkflow = lower(`item?.description?.value`);
  return `(workflow ? (${has(0)} || ${has(1)} || ${has(2)} || ${text}.includes(${js(id)})) : ${noWorkflow}.includes(${js(id)}))`;
}

/**
 * Which roll an advantage-type rule affects, and the creature roles for its filters.
 * Returns null for rules that are not advantage / disadvantage.
 */
function advantageRuleShape(c) {
  const kind = ["saveAdvantage", "attackAdvantage", "advantage"].includes(c.effect) ? "advantage"
    : c.effect === "disadvantage" ? "disadvantage" : null;
  if ( !kind ) return null;
  if ( c.effect === "saveAdvantage" ) {
    // Defensive: source = creature causing the save, target = item user.
    return { kind, roll: "save", ability: c.ability || "", other: { types: c.sourceTypes, subtype: c.sourceSubtype, statuses: c.sourceStatuses },
      user: { types: c.targetTypes, subtype: c.targetSubtype, statuses: c.targetStatuses }, trigger: c.trigger };
  }
  if ( c.effect === "attackAdvantage" ) {
    return { kind, roll: "attack", user: { types: c.sourceTypes, subtype: c.sourceSubtype, statuses: c.sourceStatuses },
      other: { types: c.targetTypes, subtype: c.targetSubtype, statuses: c.targetStatuses } };
  }
  const roll = c.rollTarget || "attack";
  // Utility: source = item user, target = the other creature.
  return { kind, roll, ability: c.ability || "", skill: c.skill || "",
    user: { types: c.sourceTypes, subtype: c.sourceSubtype, statuses: c.sourceStatuses },
    other: { types: c.targetTypes, subtype: c.targetSubtype, statuses: c.targetStatuses } };
}

/**
 * Midi-QOL expression: does the creature whose roll data is `root` have any of these conditions?
 * D&D5e puts current conditions in roll data as `statuses`; Bloodied is worked out from hit points.
 * Raging has no roll-data form, so it returns null and the rule stays with Item Builder's own hooks.
 */
function sizeExpr(compare, steps, otherRoot, sizeKey="lg") {
  const table = `({ tiny: 0, sm: 1, med: 2, lg: 3, huge: 4, grg: 5 })`;
  if ( compare === "minSize" || compare === "maxSize" ) {
    const k = { tiny: 0, sm: 1, med: 2, lg: 3, huge: 4, grg: 5 }[sizeKey] ?? 3;
    return `${table}[${otherRoot}?.traits?.size] ${compare === "minSize" ? ">=" : "<="} ${k}`;
  }
  const d = `(${table}[${otherRoot}?.traits?.size] - ${table}[actor?.traits?.size])`;
  const n = Math.max(1, Number(steps) || 1);
  return { larger: `${d} >= ${n}`, smaller: `${d} <= -${n}`, atLeast: `${d} >= 0`, atMost: `${d} <= 0`, same: `${d} === 0` }[compare] ?? "true";
}

function statusExpr(ids, root) {
  const parts = [];
  for ( const raw of ids ?? [] ) {
    const id = String(raw).toLowerCase();
    if ( id === "raging" ) return null;
    if ( id === "bloodied" ) parts.push(`(${root}?.attributes?.hp?.value > 0 && ${root}?.attributes?.hp?.value <= ${root}?.attributes?.hp?.max / 2)`);
    else parts.push(`!!${root}?.statuses?.[${js(id)}]`);
  }
  return parts.length ? `(${parts.join(" || ")})` : "";
}

/**
 * Midi-QOL condition expression equivalent to a rule's filters. Midi evaluates these with
 * `raceOrType` / `target` = the other creature (the caster for saves, the target for attacks),
 * `actor` = the item user and `workflow` = the activity being used. Unknown context fails closed,
 * exactly like Item Builder's own matching.
 */
export function midiCondition(c, { itemName="", ownUse=false }={}) {
  const shape = advantageRuleShape(c);
  if ( !shape ) return null;
  const parts = [];
  const sizeCmp = c.ruleCategory === "healing" ? "" : (c.sizeCompare || "");
  const user = shape.user ?? {}, other = shape.other ?? {};
  if ( user.types?.length ) parts.push(typeIn(user.types, "actor?.details?.type?.value"));
  if ( user.subtype ) parts.push(subtypeHas(user.subtype, "actor"));
  if ( user.statuses?.length ) {
    const e = statusExpr(user.statuses, "actor");
    if ( e === null ) return "false";
    parts.push(e);
  }
  if ( ["check", "skill", "initiative", "concentration"].includes(shape.roll) ) {
    if ( other.types?.length || other.subtype || other.statuses?.length || sizeCmp ) return "false"; // No other creature on a check.
  } else if ( shape.roll === "save" ) {
    if ( other.types?.length ) parts.push(typeIn(other.types, CASTER_TYPE));
    if ( other.subtype ) parts.push(subtypeHas(other.subtype, CASTER_ROOT));
    if ( other.statuses?.length ) {
      const e = statusExpr(other.statuses, `(workflow ? target : (item ? ({ statuses: statuses, attributes: attributes }) : undefined))`);
      if ( e === null ) return "false";
      parts.push(e);
    }
    if ( sizeCmp ) parts.push(sizeExpr(sizeCmp, c.sizeSteps, `(workflow ? target : (item ? ({ traits: traits }) : undefined))`, c.sizeKey));
  } else {
    if ( other.types?.length ) parts.push(typeIn(other.types, "raceOrType"));
    if ( other.subtype ) parts.push(subtypeHas(other.subtype, "target"));
    if ( other.statuses?.length ) {
      const e = statusExpr(other.statuses, "target");
      if ( e === null ) return "false";
      parts.push(e);
    }
    if ( sizeCmp ) parts.push(sizeExpr(sizeCmp, c.sizeSteps, "target", c.sizeKey));
  }
  const activity = String(c.activityName ?? "").trim();
  if ( activity ) parts.push(`${lower("workflow?.activity?.name || workflow?.item?.name")}.includes(${js(activity.toLowerCase())})`);
  if ( shape.roll === "save" ) {
    if ( shape.trigger === "saveAgainstSpell" ) parts.push(SPELL_EXPR);
    else if ( shape.trigger === "saveAgainstMagic" ) parts.push(MAGIC_EXPR);
    else if ( shape.trigger === "saveAgainstCondition" ) {
      if ( !c.status ) return "false";
      parts.push(conditionExpr(String(c.status).toLowerCase()));
    }
  }
  if ( shape.roll === "attack" && ownUse && itemName ) parts.push(`workflow?.item?.name === ${js(itemName)}`);
  return parts.length ? parts.join(" && ") : "true";
}

/** Midi-QOL flag keys for an advantage-type rule. */
function midiFlagKeys(c) {
  const shape = advantageRuleShape(c);
  if ( !shape ) return [];
  const base = `flags.midi-qol.${shape.kind}`;
  switch ( shape.roll ) {
    case "save": return [`${base}.ability.save.${shape.ability || "all"}`];
    case "check": return [`${base}.ability.check.${shape.ability || "all"}`];
    case "skill": return [`${base}.skill.${shape.skill || "all"}`];
    case "attack": return [`${base}.attack.all`];
    default: return []; // Initiative / concentration are native Active Effects already.
  }
}

/** Will this rule also be written into the item as roll-automation conditions? */
export function hasAutomationEffect(c, itemType="", options={}) {
  if ( ruleHandling(c, itemType, options).mode !== "runtime" ) return false;
  const cond = midiCondition(c, {});
  return midiFlagKeys(c).length > 0 && !!cond && cond !== "false";
}

/**
 * An Active Effect that carries a conditional advantage / disadvantage rule in the item's own data
 * for roll-automation modules that decide advantage before any dnd5e roll hook runs (Midi-QOL builds
 * its save and attack dialogs this way). It sets only that module's flags: other systems ignore them,
 * and Item Builder's own runtime still applies the rule everywhere else.
 */
export function automationEffectData(c, { itemName, itemType, activeTier, ownUse=false }) {
  if ( c.type !== "conditional" ) return null;
  if ( ruleHandling(c, itemType, { ownUse }).mode !== "runtime" ) return null;
  const keys = midiFlagKeys(c);
  const condition = midiCondition(c, { itemName, ownUse });
  if ( !keys.length || !condition || condition === "false" ) return null;
  const minTier = Number(c.tier) || 1;
  return withEffectChanges({
    name: `${itemName}: ${c.name || RULE_CATEGORIES[c.ruleCategory]?.effects?.[c.effect] || c.effect} (automation conditions)`,
    img: "icons/svg/dice-target.svg",
    transfer: true,
    disabled: minTier > activeTier,
    flags: { [MODULE_ID]: { componentId: c.id, minTier, managed: true, ruleEffect: true, integration: "midi-qol" } }
  }, keys.map(key => ({ key, type: "override", value: condition, priority: 20 })), { remapKeys: false });
}

/**
 * Rebuild everything an item's rule components produce natively:
 * stored rules, rule Active Effects, Apply Effect links on activities, and weapon reach.
 * Safe to call repeatedly; it is the single source of truth after a save or tier change.
 * @param {Item} item
 */
export async function syncRuleEffects(item) {
  if ( !item?.flags?.[MODULE_ID] ) return;
  const comps = foundry.utils.deepClone(item.getFlag(MODULE_ID, "components") ?? []).filter(c => c.type === "conditional");
  const tier = Number(item.getFlag(MODULE_ID, "currentTier") ?? 1) || 1;

  const ownUse = hasOwnUse(item);

  // Stored rules (runtime reads these).
  await item.update({ [`flags.${MODULE_ID}.rules`]: comps.map(c => ruleFromComponent(c, item.type, { ownUse })) });

  // Replace rule effects.
  const old = item.effects.filter(e => e.getFlag(MODULE_ID, "ruleEffect")).map(e => e.id);
  const oldSet = new Set(old);
  if ( old.length ) await item.deleteEmbeddedDocuments("ActiveEffect", old);
  const data = comps.flatMap(c => [
    ruleEffectData(c, { itemName: item.name, itemType: item.type, activeTier: tier, ownUse,
      baseSize: item.parent?._source?.system?.traits?.size || "med" }),
    automationEffectData(c, { itemName: item.name, itemType: item.type, activeTier: tier, ownUse })
  ]).filter(Boolean);
  const created = data.length ? await item.createEmbeddedDocuments("ActiveEffect", data) : [];

  const updates = {};

  // Link "apply to target" condition effects to the item's attack / save / damage activities.
  const tierOk = e => (Number(e.getFlag(MODULE_ID, "minTier")) || 1) <= tier;
  const targetIds = created
    .filter(e => e.getFlag(MODULE_ID, "statusTarget") && !e.getFlag(MODULE_ID, "useLimit") && tierOk(e))
    .map(e => e.id);
  const limited = created.filter(e => e.getFlag(MODULE_ID, "statusTarget") && e.getFlag(MODULE_ID, "useLimit") && tierOk(e));
  // Activities Item Builder made itself (recharges, limited target effects) keep only their own effects.
  const limitRecord = readJsonFlag(item, "limitActivities");
  const managed = new Set([...Object.values(readJsonFlag(item, "recharges")), ...Object.values(limitRecord)]);
  const existingIds = new Set([...(item.effects ?? [])].map(e => e.id));
  for ( const activity of item.system.activities ?? [] ) {
    if ( !["attack", "save", "damage", "utility"].includes(activity.type) || managed.has(activity.id) ) continue;
    const current = (activity.toObject?.().effects ?? []).filter(e => e?._id);
    const kept = current.filter(e => !oldSet.has(e._id) && existingIds.has(e._id));
    const next = kept.concat(targetIds.map(_id => ({ _id })));
    const same = next.length === current.length && next.every((e, i) => e._id === current[i]._id);
    if ( !same ) updates[`system.activities.${activity.id}.effects`] = next;
  }
  if ( targetIds.length && !(item.system.activities?.size ?? [...(item.system.activities ?? [])].length) ) {
    log(`"${item.name}" has a target condition but no activities to attach it to.`);
  }

  // Rules built directly into this item's own activities (bonus damage, attack bonus, healing bonus).
  const patches = comps.filter(c => (Number(c.tier) || 1) <= tier)
    .flatMap(c => nativeActivityPatches(c, item.type, { ownUse }));
  syncActivityPatches(item, patches, updates);

  // Weapon reach.
  if ( item.type === "weapon" ) {
    const reachComps = comps.filter(c => c.effect === "reachBonus");
    let base = item.getFlag(MODULE_ID, "baseReach");
    if ( reachComps.length || base !== undefined ) {
      const sourceReach = item.system._source?.range?.reach ?? null;
      if ( base === undefined ) {
        base = sourceReach;
        updates[`flags.${MODULE_ID}.baseReach`] = base;
      }
      const bonus = reachComps.filter(c => (Number(c.tier) || 1) <= tier).reduce((sum, c) => sum + (Number(c.formula) || 0), 0);
      const props = item.system.properties;
      const fallback = (props?.has?.("rch") || (Array.isArray(props) && props.includes("rch"))) ? 10 : 5;
      const wanted = bonus ? Math.max(0, (base ?? fallback) + bonus) : base;
      if ( wanted !== sourceReach ) updates["system.range.reach"] = wanted;
    }
  }

  if ( !foundry.utils.isEmpty(updates) ) await item.update(updates);

  await syncLimitActivities(item, limited, limitRecord, comps);
}

const cap = t => String(t).charAt(0).toUpperCase() + String(t).slice(1);

/** A JSON-object flag (stored as a string so Foundry never merges stale keys into it). */
function readJsonFlag(item, key) {
  try {
    const raw = item.getFlag?.(MODULE_ID, key);
    return typeof raw === "string" ? JSON.parse(raw || "{}") : (raw ?? {});
  } catch { return {}; }
}

/**
 * "Once per turn, when you hit, the target's AC drops by 2": each limited target effect gets its own utility
 * activity with one use that D&D5e recovers each turn (or rest / day), so a second use is refused natively.
 * Rebuilt on every sync because the effects are recreated; spent uses carry over.
 */
async function syncLimitActivities(item, limited, record, comps) {
  if ( !item?.system?.activities || (!limited.length && !Object.keys(record).length) ) return;
  const spent = {};
  for ( const [cid, actId] of Object.entries(record) ) {
    const act = item.system.activities.get?.(actId);
    if ( act ) { spent[cid] = act.uses?.spent ?? 0; await item.deleteActivity(actId); }
  }
  const next = {};
  for ( const effect of limited ) {
    const cid = effect.getFlag(MODULE_ID, "componentId");
    const c = comps.find(x => x.id === cid);
    if ( !c ) continue;
    const id = foundry.utils.randomID();
    const period = c.useLimit;
    const when = String(c.useWhen ?? "").trim();
    const data = {
      _id: id,
      name: c.name || "Apply Effect",
      img: effect.img,
      activation: { type: "special", value: null, condition: [cap(LIMIT_WORDS[period]), when].filter(Boolean).join(", "), override: false },
      range: { override: false },
      target: { affects: { type: "creature", count: "1", choice: false }, prompt: false },
      uses: { max: "1", spent: Math.min(1, Number(spent[cid]) || 0), recovery: [{ period, type: "recoverAll" }] },
      consumption: { targets: [{ type: "activityUses", target: "", value: "1" }], spellSlot: false },
      effects: [{ _id: effect.id }]
    };
    try {
      await item.createActivity("utility", data, { renderSheet: false });
      next[cid] = id;
    } catch (err) {
      console.error(`${MODULE_ID} | could not create the limited activity "${data.name}"`, err);
      ui.notifications?.error(`${item.name}: "${data.name}" could not be added.`);
    }
  }
  await item.setFlag(MODULE_ID, "limitActivities", JSON.stringify(next));
}

/** Comparable identity of a damage part Item Builder added. */
const partKey = p => js({ f: String(p?.custom?.formula ?? ""), t: [...(p?.types ?? [])].map(String).sort() });

const joinFormula = (base, extra) => {
  const a = String(base ?? "").trim();
  return a ? `${a} + ${extra}` : String(extra);
};

/**
 * Write native activity patches into `updates`, first undoing the patches recorded on the
 * previous rebuild. Original values are kept in `flags.item-builder-5e.nativePatches`, so the
 * item's own activities return exactly to how they were when a rule is removed or its tier
 * is not reached. Activities the GM edited by hand afterwards are left alone.
 */
export function syncActivityPatches(item, patches, updates) {
  // Stored as a JSON string so each rebuild replaces it whole (object updates would merge stale keys).
  let record = {};
  try {
    const raw = item.getFlag?.(MODULE_ID, "nativePatches");
    record = typeof raw === "string" ? JSON.parse(raw || "{}") : (raw && typeof raw === "object" ? foundry.utils.deepClone(raw) : {});
  } catch { record = {}; }
  const next = {};
  for ( const activity of item.system?.activities ?? [] ) {
    const id = activity.id;
    const src = activity.toObject?.() ?? {};
    const rec = record[id] ?? {};
    const isAttack = activity.type === "attack" && src.attack;
    const hasDamage = ["attack", "damage", "save"].includes(activity.type) && src.damage;
    const isHeal = activity.type === "heal" && src.healing;

    // Undo the previous rebuild.
    // A bonus someone edited by hand since the last rebuild becomes the new original.
    const unchanged = (now, patched) => (patched === undefined) || ((now ?? "") === patched);
    const origAttack = (rec.attackBonus !== undefined) && unchanged(src.attack?.bonus, rec.attackPatched)
      ? rec.attackBonus : (src.attack?.bonus ?? "");
    const origHeal = (rec.healingBonus !== undefined) && unchanged(src.healing?.bonus, rec.healingPatched)
      ? rec.healingBonus : (src.healing?.bonus ?? "");
    let parts = foundry.utils.deepClone(src.damage?.parts ?? []);
    const added = rec.parts ?? [];
    if ( added.length && parts.length >= added.length ) {
      const tail = parts.slice(parts.length - added.length).map(partKey);
      if ( tail.every((k, i) => k === added[i]) ) parts = parts.slice(0, parts.length - added.length);
    }
    const baseParts = foundry.utils.deepClone(parts);

    // Apply the current rules.
    let attackBonus = origAttack, healingBonus = origHeal;
    const newParts = [];
    for ( const p of patches ) {
      if ( p.kind === "attackBonus" && isAttack ) attackBonus = joinFormula(attackBonus, p.formula);
      if ( p.kind === "healingBonus" && isHeal ) healingBonus = joinFormula(healingBonus, p.formula);
      if ( p.kind === "damagePart" && hasDamage ) {
        newParts.push({ number: null, denomination: null, bonus: "", types: p.type ? [p.type] : [],
          custom: { enabled: true, formula: p.formula }, scaling: { mode: "", number: 1, formula: "" } });
      }
    }
    parts = baseParts.concat(newParts);

    const entry = {};
    if ( isAttack ) {
      if ( attackBonus !== (src.attack.bonus ?? "") ) updates[`system.activities.${id}.attack.bonus`] = attackBonus;
      if ( attackBonus !== origAttack ) Object.assign(entry, { attackBonus: origAttack, attackPatched: attackBonus });
    }
    if ( isHeal ) {
      if ( healingBonus !== (src.healing.bonus ?? "") ) updates[`system.activities.${id}.healing.bonus`] = healingBonus;
      if ( healingBonus !== origHeal ) Object.assign(entry, { healingBonus: origHeal, healingPatched: healingBonus });
    }
    if ( hasDamage ) {
      if ( js(parts.map(partKey)) !== js((src.damage.parts ?? []).map(partKey)) ) updates[`system.activities.${id}.damage.parts`] = parts;
      if ( newParts.length ) entry.parts = newParts.map(partKey);
    }
    if ( Object.keys(entry).length ) next[id] = entry;
  }
  if ( js(next) !== js(record) ) updates[`flags.${MODULE_ID}.nativePatches`] = js(next);
  return updates;
}

/* -------------------------------------------- */
/*  Matching                                    */
/* -------------------------------------------- */

function actorType(actor) {
  const t = actor?.system?.details?.type ?? {};
  return {
    value: String(t.value ?? "").trim().toLowerCase(),
    subtype: String(t.subtype ?? "").trim().toLowerCase(),
    custom: String(t.custom ?? "").trim().toLowerCase(),
    name: String(actor?.name ?? "").trim().toLowerCase()
  };
}

function actorMatchesSubtype(actor, wanted) {
  const type = actorType(actor);
  const needle = String(wanted ?? "").trim().toLowerCase();
  if ( !needle ) return true;
  if ( type.subtype ) return type.subtype.includes(needle);
  if ( type.custom ) return type.custom.includes(needle);
  // Many official and imported NPCs leave subtype blank; fall back to the actor name.
  return type.name.includes(needle);
}

/**
 * Does a stored rule match a situation? All populated conditions must match, and
 * creature-type filters fail closed when the actor or its metadata is missing.
 */
export function match(rule, { sourceActor, targetActor, activityName="", activityType="", actionType="", damageTypes=[] }={}) {
  if ( !rule?.enabled ) return false;
  const s = actorType(sourceActor);
  const t = actorType(targetActor);
  const a = String(activityName ?? "").trim().toLowerCase();
  const d = (damageTypes ?? []).map(x => String(x).trim().toLowerCase()).filter(Boolean);
  const sourceTypes = (rule.sourceTypes ?? []).map(x => String(x).trim().toLowerCase()).filter(Boolean);
  const targetTypes = (rule.targetTypes ?? []).map(x => String(x).trim().toLowerCase()).filter(Boolean);
  const relevantDamage = (rule.damageTypes ?? []).map(x => String(x).trim().toLowerCase()).filter(Boolean);
  const activityKind = String(activityType ?? "").trim().toLowerCase();
  const actionKind = String(actionType ?? "").trim().toLowerCase();

  const trigger = String(rule.trigger ?? "").trim().toLowerCase();
  if ( trigger === "struck" && !(activityKind === "attack" || ["mwak", "rwak", "msak", "rsak"].includes(actionKind)) ) return false;
  if ( trigger === "melee" && !["mwak", "msak"].includes(actionKind) ) return false;
  if ( trigger === "ranged" && !["rwak", "rsak"].includes(actionKind) ) return false;
  if ( trigger === "spell" && !["msak", "rsak"].includes(actionKind) ) return false;
  if ( trigger === "save" && !(activityKind === "save" || actionKind === "save") ) return false;
  if ( trigger === "saveagainstspell" || trigger === "saveagainstmagic" ) return false; // Evaluated by the saving-throw hook.

  if ( sourceTypes.length && (!sourceActor || !s.value || !sourceTypes.includes(s.value)) ) return false;
  const sourceSubtype = String(rule.sourceSubtype ?? "").trim().toLowerCase();
  if ( sourceSubtype && (!sourceActor || !actorMatchesSubtype(sourceActor, sourceSubtype)) ) return false;
  const wantedActivity = String(rule.activityName ?? "").trim().toLowerCase();
  if ( wantedActivity && !a.includes(wantedActivity) ) return false;
  if ( targetTypes.length && (!targetActor || !t.value || !targetTypes.includes(t.value)) ) return false;
  const targetSubtype = String(rule.targetSubtype ?? "").trim().toLowerCase();
  if ( targetSubtype && (!targetActor || !actorMatchesSubtype(targetActor, targetSubtype)) ) return false;
  if ( relevantDamage.length && (!d.length || !relevantDamage.some(x => d.includes(x))) ) return false;
  // Conditions: any one of the checked conditions is enough. Unknown creature fails closed.
  if ( rule.sourceStatuses?.length && !(sourceActor && actorHasAnyStatus(sourceActor, rule.sourceStatuses)) ) return false;
  if ( rule.targetStatuses?.length && !(targetActor && actorHasAnyStatus(targetActor, rule.targetStatuses)) ) return false;
  // Size: the other creature compared with the item user. Unknown sizes fail closed.
  if ( rule.sizeCompare ) {
    const userIsTarget = rule.userSide === "target";
    const user = userIsTarget ? targetActor : sourceActor, other = userIsTarget ? sourceActor : targetActor;
    if ( !sizeMatches(rule.sizeCompare, rule.sizeSteps, user, other, rule.sizeKey) ) return false;
  }
  return true;
}

export function ruleDiagnostic(rule, { sourceActor, targetActor, activityName="", damageTypes=[] }={}) {
  const s = actorType(sourceActor), t = actorType(targetActor);
  return {
    matched: match(rule, { sourceActor, targetActor, activityName, damageTypes }),
    handling: rule?.handling ?? (rule?.native ? "native" : "runtime"),
    source: { name: sourceActor?.name ?? "(none)", type: s.value || "(blank)", subtype: s.subtype || s.custom || `name fallback: ${s.name || "(blank)"}` },
    target: { name: targetActor?.name ?? "(none)", type: t.value || "(blank)", subtype: t.subtype || t.custom || `name fallback: ${t.name || "(blank)"}` },
    activity: String(activityName || "(blank)"),
    requestedTargetTypes: rule?.targetTypes ?? [],
    requestedSourceTypes: rule?.sourceTypes ?? [],
    requestedSourceSubtype: rule?.sourceSubtype ?? "",
    requestedTargetSubtype: rule?.targetSubtype ?? ""
  };
}

/* -------------------------------------------- */
/*  Rule sources                                */
/* -------------------------------------------- */

/** Runtime rules on an item at its current tier (native rules excluded). */
export function rulesOnItem(item) {
  const tier = Number(item?.getFlag?.(MODULE_ID, "currentTier") ?? 1);
  return [...foundry.utils.deepClone(item?.getFlag?.(MODULE_ID, "rules") ?? []), ...powerIgnoreRules(item)]
    .filter(r => (Number(r.minTier) || 1) <= tier && !r.native);
}

/** Is an owned item's passive magic active (equipped / attuned as D&D5e requires)? */
function itemActive(item) {
  try { if ( "areEffectsSuppressed" in item ) return !item.areEffectsSuppressed; } catch { /* fall through */ }
  const sys = item.system ?? {};
  if ( sys.equipped === false ) return false;
  return !(sys.attunement === "required" && !sys.attuned);
}

/** An item being used to attack/heal still needs attunement for its magic. */
function rollingItemActive(item) {
  const sys = item?.system ?? {};
  return !(sys.attunement === "required" && !sys.attuned);
}

/** Does this item make its own attacks, saves, damage or healing? */
export function itemHasOwnUse(item) { return hasOwnUse(item); }

function hasOwnUse(item) {
  if ( ["weapon", "spell"].includes(item?.type) ) return true;
  for ( const a of item?.system?.activities ?? [] ) if ( ATTACK_ACTIVITY_TYPES.has(a.type) ) return true;
  return false;
}

/**
 * Rules that affect something an actor does with an item: the item's own rules, plus
 * rules on the actor's active passive items (rings, cloaks, feats without attacks).
 */
function userRules(actor, usedItem) {
  const out = [];
  if ( usedItem && rollingItemActive(usedItem) ) out.push(...rulesOnItem(usedItem));
  for ( const item of actor?.items ?? [] ) {
    if ( usedItem && item.id === usedItem.id ) continue;
    if ( hasOwnUse(item) || !itemActive(item) ) continue;
    out.push(...rulesOnItem(item));
  }
  return out;
}

/** Rules on every active item an actor carries (defensive / passive effects). */
function holderRules(actor) {
  const out = [];
  for ( const item of actor?.items ?? [] ) {
    if ( !itemActive(item) ) continue;
    for ( const rule of rulesOnItem(item) ) out.push(rule);
  }
  return out;
}

/* -------------------------------------------- */
/*  Helpers                                     */
/* -------------------------------------------- */

const userTargets = () => [...(game.user?.targets ?? [])].map(t => t.actor).filter(Boolean);

function actionTypeOf(activity, attackMode) {
  try {
    const t = activity?.getActionType?.(attackMode) ?? activity?.actionType;
    if ( typeof t === "string" && t ) return t.toLowerCase();
  } catch { /* fall through */ }
  const value = activity?.attack?.type?.value;
  const cls = activity?.attack?.type?.classification;
  if ( value ) return `${value === "ranged" ? "r" : "m"}${cls === "spell" ? "s" : "w"}ak`;
  return String(activity?.type ?? "").toLowerCase();
}

/**
 * Give an effect applied to a target its "how long" choice. D&D5e 6 ends "until the start / end of your next
 * turn" effects itself; Item Builder ends "until the end of your turn" ones (and all three on D&D5e 5.3).
 * The effect also gets a one-round duration so D&D5e doesn't replace it with the activity's duration.
 */
function targetDuration(data, c) {
  if ( data && c.useLimit && USE_LIMITS[c.useLimit] ) data.flags[MODULE_ID].useLimit = c.useLimit;
  const mode = c.targetDuration || "";
  if ( !data || !mode ) return data;
  const d6 = isDnd5e6();
  data.flags[MODULE_ID].expireWith = mode;
  if ( d6 && mode === "nextStart" ) data.duration = { expiry: "sourceStart", value: null };
  else if ( d6 && mode === "nextEnd" ) data.duration = { expiry: "sourceEnd", value: null };
  else data.duration = d6 ? { value: 1, units: "rounds" } : { rounds: 1 };
  // Dynamic Active Effects / Times Up understand the same choices.
  data.flags.dae = { ...(data.flags.dae ?? {}), specialDuration: [{ turnEnd: "turnEndSource", nextStart: "turnStartSource", nextEnd: "turnEndSource" }[mode]] };
  return data;
}

/** The actor whose item applied an effect. */
function effectSourceActor(effect) {
  try {
    const src = effect.getSourceActor?.();
    if ( src ) return src;
  } catch {}
  const origin = effect.origin ? resolveUuidSync(effect.origin) : null;
  return origin?.actor ?? (origin?.documentName === "Actor" ? origin : null) ?? origin?.item?.actor ?? null;
}

/**
 * Is this the same creature? A combatant's actor is often a token's synthetic actor while an effect's source
 * is the world actor (or the other way round), so world actors also match by id.
 */
function sameActor(a, b) {
  if ( !a || !b ) return false;
  if ( a === b || a.uuid === b.uuid ) return true;
  return (!a.isToken || !b.isToken) && a.id === b.id;
}

/** Ends target effects whose "how long" choice has run out. Runs on the active GM's client. */
function registerTargetExpiry() {
  Hooks.on("combatTurnChange", (combat, prior, current) => {
    try {
      if ( game.users?.activeGM !== game.user ) return;
      const ended = combat.combatants.get(prior?.combatantId)?.actor ?? null;
      const starting = combat.combatants.get(current?.combatantId)?.actor ?? null;
      const d6 = isDnd5e6();
      const actors = new Set([...combat.combatants].map(cb => cb.actor).filter(Boolean));
      for ( const t of globalThis.canvas?.tokens?.placeables ?? [] ) if ( t.actor ) actors.add(t.actor);
      for ( const actor of actors ) {
        const done = [];
        for ( const effect of actor.effects ?? [] ) {
          const mode = effect.flags?.[MODULE_ID]?.expireWith;
          if ( !mode || (d6 && mode !== "turnEnd") ) continue;
          const source = effectSourceActor(effect);
          if ( !source ) continue;
          const startRound = effect.start?.round ?? effect.duration?.startRound;
          const startTurn = effect.start?.turn ?? effect.duration?.startTurn;
          const appliedThen = (r, t) => startRound === r && startTurn === t;
          if ( mode === "turnEnd" && sameActor(ended, source) ) done.push(effect.id);
          else if ( mode === "nextEnd" && sameActor(ended, source) && !appliedThen(prior.round, prior.turn) ) done.push(effect.id);
          else if ( mode === "nextStart" && sameActor(starting, source) && !appliedThen(current.round, current.turn) ) done.push(effect.id);
        }
        if ( done.length ) actor.deleteEmbeddedDocuments("ActiveEffect", done).catch(err => console.error(`${MODULE_ID} | target effect expiry`, err));
      }
    } catch (err) { console.error(`${MODULE_ID} | target effect expiry`, err); }
  });
}

/** Is this stored rule a Roll Bonus / Penalty on these rolls? */
function isMod(rule, who, roll) {
  return rule?.effect === "rollModifier" && (rule.rollWho || "self") === who && rule.rollTarget === roll && !!String(rule.modFormula ?? "").trim();
}

/**
 * "The target subtracts 1d4 from its next saving throw": once the creature has made a roll the
 * effect changed, the effect ends. Runs on the client that made the roll.
 */
function consumeOneRoll(actor, kind, { ability="", skill="" }={}) {
  if ( !actor?.isOwner ) return;
  const done = [];
  for ( const effect of actor.effects ?? [] ) {
    const once = effect.flags?.[MODULE_ID]?.oneRoll;
    if ( !once || effect.disabled ) continue;
    let hit = false;
    switch ( once.roll ) {
      case "check": hit = ["check", "skill"].includes(kind) && (!once.ability || once.ability === ability); break;
      case "skill": hit = kind === "skill" && (!once.skill || once.skill === skill); break;
      case "save": hit = kind === "save" && (!once.ability || once.ability === ability); break;
      default: hit = once.roll === kind;
    }
    if ( hit ) done.push(effect.id);
  }
  if ( done.length ) actor.deleteEmbeddedDocuments("ActiveEffect", done).catch(err => console.error(`${MODULE_ID} | next-roll effect`, err));
}

function registerOneRollHooks() {
  const actorOf = s => (s?.documentName === "Actor" ? s : s?.item?.actor ?? s?.actor ?? null);
  Hooks.on("dnd5e.rollAttack", (rolls, data) => consumeOneRoll(actorOf(data?.subject), "attack"));
  Hooks.on("dnd5e.rollDamage", (rolls, data) => consumeOneRoll(actorOf(data?.subject), "damage"));
  Hooks.on("dnd5e.rollSavingThrow", (rolls, data) => consumeOneRoll(actorOf(data?.subject), "save", { ability: String(data?.ability ?? "") }));
  Hooks.on("dnd5e.rollConcentration", (rolls, data) => consumeOneRoll(actorOf(data?.subject), "concentration"));
  Hooks.on("dnd5e.rollAbilityCheck", (rolls, data) => { if ( !data?.skill && !data?.tool ) consumeOneRoll(actorOf(data?.subject), "check", { ability: String(data?.ability ?? "") }); });
  Hooks.on("dnd5e.rollSkill", (rolls, data) => consumeOneRoll(actorOf(data?.subject), "skill", { ability: String(data?.ability ?? ""), skill: String(data?.skill ?? "") }));
  Hooks.on("dnd5e.rollToolCheck", (rolls, data) => consumeOneRoll(actorOf(data?.subject), "check", { ability: String(data?.ability ?? "") }));
  Hooks.on("dnd5e.rollInitiative", actor => consumeOneRoll(actor, "initiative"));
}

function firstRoll(config) {
  if ( !Array.isArray(config.rolls) ) config.rolls = [];
  if ( !config.rolls.length ) config.rolls.push({ parts: [], data: {}, options: {} });
  const roll = config.rolls[0];
  roll.parts ??= [];
  roll.options ??= {};
  return roll;
}

/** Roll a formula that may contain dice, synchronously (used where hooks cannot await). */
function rollSync(formula, data={}) {
  let f = String(formula ?? "").trim();
  if ( !f ) return 0;
  try { f = Roll.replaceFormulaData(f, data, { missing: 0 }); } catch { /* keep raw */ }
  try {
    const roll = new Roll(f);
    if ( roll.isDeterministic ) return Number(roll.evaluateSync().total) || 0;
  } catch { /* use manual dice below */ }
  const withDice = f.replace(/(\d*)d(\d+)/gi, (_m, n, d) => {
    let total = 0;
    const count = Math.min(100, Number(n) || 1);
    for ( let i = 0; i < count; i++ ) total += 1 + Math.floor(Math.random() * (Number(d) || 1));
    return String(total);
  });
  try { return Number(Roll.safeEval(withDice)) || 0; } catch { return 0; }
}

/** Damage previews recalculate repeatedly; dice are rolled once per card + target + rule. */
const rollCache = new Map();
function cachedRoll(key, formula, data) {
  if ( !rollCache.has(key) ) {
    rollCache.set(key, rollSync(formula, data));
    if ( rollCache.size > 500 ) rollCache.delete(rollCache.keys().next().value);
  }
  return rollCache.get(key);
}

const isHealingType = type => type in (CONFIG.DND5E?.healingTypes ?? { healing: 1, temphp: 1 });

function isHealingMessage(message) {
  if ( !message ) return false;
  if ( message.system?.isHealing !== undefined ) return !!message.system.isHealing;
  if ( message.flags?.dnd5e?.roll?.type ) return message.flags.dnd5e.roll.type === "healing";
  try { return message.getAssociatedActivity?.()?.type === "heal"; } catch { return false; }
}

/** Attacker context for a damage/healing card (both D&D5e versions pass it as originatingMessage). */
function contextFromMessage(message) {
  try {
    if ( !message?.getAssociatedItem ) return null;
    const item = message.getAssociatedItem();
    if ( !item ) return null;
    const act = message.getAssociatedActivity?.() ?? null;
    const dtypes = [];
    for ( const roll of message.rolls ?? [] ) {
      if ( roll?.options?.type ) dtypes.push(String(roll.options.type).toLowerCase());
      for ( const t of roll?.options?.types ?? [] ) dtypes.push(String(t).toLowerCase());
    }
    return {
      fromMessage: true, time: Date.now(), messageId: message.id,
      sourceActor: item.actor ?? null, sourceItem: item,
      activityName: act?.name ?? item.name, activityType: String(act?.type ?? "").toLowerCase(),
      actionType: actionTypeOf(act), damageTypes: [...new Set(dtypes)]
    };
  } catch (err) {
    console.warn(`${MODULE_ID} | could not read card context`, err);
    return null;
  }
}

/** Actor UUIDs targeted by a chat card (dnd5e 6 system data, dnd5e 5.3 flags, or automation-module flags). */
function cardTargetActorUuids(message) {
  const out = new Set();
  const push = uuid => {
    if ( !uuid || typeof uuid !== "string" ) return;
    if ( uuid.includes(".Token.") ) {
      const actorUuid = resolveUuidSync(uuid)?.actor?.uuid;
      if ( actorUuid ) out.add(actorUuid);
    }
    out.add(uuid);
  };
  for ( const t of message?.system?.targets ?? [] ) { push(t?.actor); push(t?.uuid); push(t?.token); }
  for ( const t of message?.flags?.dnd5e?.targets ?? [] ) { push(t?.uuid); push(t?.actor); }
  const auto = message?.flags?.["midi-qol"] ?? {};
  for ( const key of ["targetUuids", "hitTargetUuids", "hitTargetUuidsEC", "saveUuids", "failedSaveUuids"] ) {
    for ( const uuid of auto[key] ?? [] ) push(uuid);
  }
  return out;
}

/**
 * Context for damage/healing applied without a card (some automation modules apply
 * damage on another client and pass no card). Finds the newest card with a damage or
 * healing roll that targeted this creature. Chat is shared by every client, so this
 * works no matter which client applies the damage. No side effects: safe for previews.
 */
function contextFromRecentCards(target, { maxAge=120000, scan=30 }={}) {
  const messages = game.messages?.contents ?? [];
  const now = Date.now();
  const DamageRoll = CONFIG.Dice?.DamageRoll;
  for ( let i = messages.length - 1, n = 0; (i >= 0) && (n < scan); i--, n++ ) {
    const m = messages[i];
    if ( now - (m.timestamp ?? 0) > maxAge ) break;
    const hasDamage = (m.rolls ?? []).some(r => (DamageRoll && (r instanceof DamageRoll)) || /DamageRoll/.test(r?.constructor?.name ?? ""));
    if ( !hasDamage ) continue;
    const targets = cardTargetActorUuids(m);
    if ( targets.size && target?.uuid && !targets.has(target.uuid) ) continue;
    if ( !targets.size && (now - (m.timestamp ?? 0) > 20000) ) continue;
    const ctx = contextFromMessage(m);
    if ( ctx?.sourceActor ) return ctx;
  }
  return null;
}

function addDamageIgnore(options, category, types=[]) {
  if ( options.ignore === true ) return;
  if ( !options.ignore || typeof options.ignore !== "object" ) options.ignore = {};
  if ( !types.length ) { options.ignore[category] = true; return; }
  if ( options.ignore[category] === true ) return;
  const current = options.ignore[category] instanceof Set ? options.ignore[category] : new Set(options.ignore[category] ?? []);
  for ( const type of types ) current.add(type);
  options.ignore[category] = current;
}

function saveRollContext(config={}, message={}) {
  const subject = config.subject ?? config.actor ?? message.subject;
  const actor = subject?.documentName === "Actor" ? subject : subject?.actor ?? config.actor ?? null;
  let activity = config.activity ?? subject?.activity ?? message.activity ?? null;
  let origin = config.origin ?? message.origin ?? config.data?.origin ?? null;
  if ( typeof origin === "string" ) origin = resolveUuidSync(origin);
  activity ??= origin?.item ? origin : null;
  let item = activity?.item ?? (origin?.documentName === "Item" ? origin : origin?.item) ?? config.item ?? null;
  // Roll-request data attached by automation modules (recognised by shape, not module):
  // a workflow object, or uuids for the save item / activity / originating card.
  const requestSources = [config, config.midiOptions, config.options, config.workflowOptions].filter(o => o && typeof o === "object");
  let magicHint = false;
  for ( const src of requestSources ) {
    if ( src.isMagicSave === true ) magicHint = true;
    const wf = src.workflow;
    if ( !item && wf && typeof wf === "object" ) {
      activity ??= wf.activity ?? null;
      item = wf.item ?? activity?.item ?? null;
    }
    if ( !item && typeof src.saveActivityUuid === "string" ) {
      const act = resolveUuidSync(src.saveActivityUuid);
      if ( act?.item ) { activity ??= act; item = act.item; }
    }
    if ( !item && typeof src.saveItemUuid === "string" ) item = resolveUuidSync(src.saveItemUuid);
    if ( !item && typeof src.itemCardUuid === "string" ) {
      try {
        const card = resolveUuidSync(src.itemCardUuid);
        item = card?.getAssociatedItem?.() ?? null;
        activity ??= card?.getAssociatedActivity?.() ?? null;
      } catch { /* not a card */ }
    }
    if ( item ) break;
  }

  // Saves rolled from a chat card do not carry their origin on 5.3, and 6.0 stores
  // only the card id. Resolve the source from the card that was clicked.
  if ( !item ) {
    const messageId = config.event?.target?.closest?.("[data-message-id]")?.dataset?.messageId
      ?? foundry.utils.getProperty(message, "data.system.origin")
      ?? foundry.utils.getProperty(message, "data.flags.dnd5e.originatingMessage");
    const card = messageId ? game.messages?.get(messageId) : null;
    try {
      item = card?.getAssociatedItem?.() ?? null;
      activity ??= card?.getAssociatedActivity?.() ?? null;
    } catch { /* card without an associated item */ }
  }
  return {
    actor, item, sourceActor: item?.actor ?? activity?.actor ?? null,
    activityName: activity?.name ?? item?.name ?? "",
    ability: String(config.abilityId ?? config.ability ?? config.data?.ability ?? "").toLowerCase(),
    isSpell: isSpellSource(item, activity),
    isMagical: magicHint || isMagicalSource(item, activity),
    conditions: conditionsOfSource(item, activity)
  };
}

/**
 * Conditions a save's source would apply: the statuses on the activity's (or item's) effects,
 * otherwise conditions named in its description ("…or have the Charmed condition").
 */
export function conditionsOfSource(item, activity) {
  const out = new Set();
  const addStatuses = e => { for ( const s of e?.statuses ?? [] ) out.add(String(s).toLowerCase()); };
  try {
    for ( const ref of activity?.effects ?? [] ) addStatuses(ref?.effect ?? item?.effects?.get?.(ref?._id));
    if ( !out.size ) for ( const e of item?.effects ?? [] ) if ( !e.transfer ) addStatuses(e);
    if ( !out.size ) {
      const text = `${activity?.description?.chatFlavor ?? ""} ${item?.system?.description?.value ?? ""}`.toLowerCase();
      for ( const [id, cond] of Object.entries(globalThis.CONFIG?.DND5E?.conditionTypes ?? {}) ) {
        const label = String(globalThis.game?.i18n?.localize?.(cond?.name ?? cond?.label ?? id) ?? id).toLowerCase();
        if ( new RegExp(`\\b(?:${id}|${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\b`).test(text) ) out.add(id);
      }
    }
  } catch { /* unknown source */ }
  return out;
}

const COVER_CAPS = { half: 2, threeQuarters: 5, all: 5 };

/** Is the save caused by a spell (including a spell cast from an item)? */
export function isSpellSource(item, activity) {
  if ( item?.type === "spell" ) return true;
  if ( activity?.type === "cast" ) return true;
  return activity?.item?.type === "spell";
}

/** Has a set-like or array-like property collection got this key? */
const hasProp = (props, key) => !!(props?.has?.(key) || (Array.isArray(props) && props.includes(key)) || props?.[key] === true);

/**
 * Is the save caused by magic? Spells, items or features marked Magical,
 * and effects D&D5e marks as magical all count.
 */
export function isMagicalSource(item, activity) {
  if ( isSpellSource(item, activity) ) return true;
  if ( hasProp(item?.system?.properties, "mgc") ) return true;
  if ( hasProp(activity?.item?.system?.properties, "mgc") ) return true;
  // A creature's feature whose text calls it magic ("shoots three magical eye rays"): monster
  // features rarely carry the Magical property, but the rules treat them as magical effects.
  const text = String(item?.system?.description?.value ?? "").replace(/<[^>]+>/g, " ");
  if ( item?.actor && item.type === "feat" && /\bmagic(?:al)?\b|\bspell-like\b|\binnate(?:ly)?\b/i.test(text) ) return true;
  return false;
}

/* -------------------------------------------- */
/*  Advantage / disadvantage                    */
/* -------------------------------------------- */

const newGrants = () => ({ advantage: [], disadvantage: [] });

/**
 * Apply Item Builder advantage/disadvantage to a D20 roll configuration so it survives
 * whatever else is installed. Nothing here depends on a specific module:
 *
 *  1. dnd5e's own flags (`config.advantage`, `rolls[].options.advantage`): all vanilla dnd5e needs.
 *  2. The resolved `advantageMode` and dialog `defaultButton`: standard dnd5e fields that
 *     roll-automation modules read when they have already settled a mode before our hook runs.
 *  3. Any per-choice advantage map attached to the roll (`advantageByChoice`), recognised
 *     purely by its shape. Entries exposing an `advantage` / `disadvantage` tracker with
 *     `add()` are credited to Item Builder; plain entries get `hasAdvantage` / `hasDisadvantage`.
 *
 * Advantage and disadvantage from every source still cancel exactly as the rules require.
 */
export function applyRollModes(config, grants, dialog=null) {
  const wantAdv = grants.advantage.length > 0;
  const wantDis = grants.disadvantage.length > 0;
  if ( !config || (!wantAdv && !wantDis) ) return;
  const ADV = CONFIG.Dice?.D20Roll?.ADV_MODE ?? { NORMAL: 0, ADVANTAGE: 1, DISADVANTAGE: -1 };
  if ( !Array.isArray(config.rolls) ) config.rolls = [];
  if ( !config.rolls.length ) config.rolls.push({ parts: [], data: {}, options: {} });
  const r0 = config.rolls[0].options ?? {};
  const prior = typeof config.advantageMode === "number" ? config.advantageMode
    : typeof r0.advantageMode === "number" ? r0.advantageMode : null;
  const priorAdv = !!(config.advantage || r0.advantage) || prior === ADV.ADVANTAGE;
  const priorDis = !!(config.disadvantage || r0.disadvantage) || prior === ADV.DISADVANTAGE;
  const adv = priorAdv || wantAdv;
  const dis = priorDis || wantDis;
  const mode = (adv && !dis) ? ADV.ADVANTAGE : (dis && !adv) ? ADV.DISADVANTAGE : ADV.NORMAL;

  if ( wantAdv ) config.advantage = true;
  if ( wantDis ) config.disadvantage = true;
  for ( const roll of config.rolls ) {
    roll.options ??= {};
    if ( wantAdv ) roll.options.advantage = true;
    if ( wantDis ) roll.options.disadvantage = true;
    roll.options.advantageMode = mode;
  }
  config.advantageMode = mode;
  const buttonFor = m => m === ADV.ADVANTAGE ? "advantage" : m === ADV.DISADVANTAGE ? "disadvantage" : "normal";
  if ( "defaultButton" in config ) config.defaultButton = buttonFor(mode);

  // Roll windows prepared before this hook (some automation modules pre-fill the
  // window's advantage choice, mode and default button from their own calculation).
  const dlg = dialog?.options;
  if ( dlg && typeof dlg === "object" ) {
    if ( "advantageMode" in dlg ) dlg.advantageMode = mode;
    if ( "defaultButton" in dlg ) dlg.defaultButton = buttonFor(mode);
  }

  // Per-choice advantage maps prepared by roll-automation modules (shape-detected).
  const keys = [config.skill, config.tool, config.ability, r0.ability, r0.skill, r0.tool]
    .filter(k => typeof k === "string" && k);
  const maps = [config.midiOptions?.advantageByChoice, config.options?.advantageByChoice, dlg?.advantageByChoice]
    .filter(m => m && typeof m === "object");
  for ( const map of maps ) {
    for ( const key of (keys.length ? [...new Set(keys)] : Object.keys(map)) ) {
      const entry = map[key];
      if ( !entry || typeof entry !== "object" ) continue;
      for ( const kind of ["advantage", "disadvantage"] ) {
        const names = grants[kind];
        if ( !names.length ) continue;
        const tracker = entry.tracker?.[kind];
        if ( typeof tracker?.add === "function" ) {
          for ( const name of names ) {
            try { tracker.add(MODULE_ID, name); } catch { /* foreign tracker API changed; flags below still apply */ }
          }
        }
        entry[kind === "advantage" ? "hasAdvantage" : "hasDisadvantage"] = true;
      }
      if ( "defaultButton" in entry || "hasAdvantage" in entry ) {
        const a = !!entry.hasAdvantage, d = !!entry.hasDisadvantage;
        entry.defaultButton = (a && !d) ? "advantage" : (d && !a) ? "disadvantage" : "normal";
      }
    }
  }
  log("roll mode applied", { advantage: grants.advantage, disadvantage: grants.disadvantage, mode });
}

/* -------------------------------------------- */
/*  Runtime hooks                               */
/* -------------------------------------------- */

let registered = false;
const recent = new Map();

/** Find a getter on a class's prototype chain. */
function getterOf(proto, name) {
  for ( let p = proto; p; p = Object.getPrototypeOf(p) ) {
    const d = Object.getOwnPropertyDescriptor(p, name);
    if ( d?.get ) return d.get;
  }
  return null;
}

const HP_RECHECK = new Set();
function recheckWhenHpKnown(actor) {
  const key = actor?.uuid ?? actor?.id;
  if ( !key || HP_MAX.has(key) || HP_RECHECK.has(key) ) return;
  HP_RECHECK.add(key);
  setTimeout(() => {
    if ( !(hpMax(actor) > 0) ) return;
    actor.reset?.();
    for ( const app of Object.values(actor.apps ?? {}) ) app?.render?.(false);
    if ( actor.sheet?.rendered ) actor.sheet.render(false);
  }, 0);
}

/** Does this actor own a status-gated effect? */
function hasGatedEffects(actor) {
  return effectsOf(actor).some(e => e.flags?.[MODULE_ID]?.userStatuses?.length)
    || (actor?.items ?? []).some(i => (i.effects ?? []).some(e => e.flags?.[MODULE_ID]?.userStatuses?.length));
}

/**
 * Built-in effects that apply only while the item user has a condition ("while raging",
 * "while bloodied"). They are suppressed, not disabled, so nothing is written to the database and
 * the item's tier and Active While settings keep working as before.
 */
/** Should Item Builder hold back this effect because the item user lacks a required condition? */
function gateSuppressed(effect) {
  const need = effect.flags?.[MODULE_ID]?.userStatuses;
  if ( !need?.length ) return false;
  const actor = effect.parent?.documentName === "Item" ? effect.parent.actor : effect.parent?.documentName === "Actor" ? effect.parent : null;
  if ( !actor ) return false;
  // Bloodied needs the hit point maximum, which isn't worked out yet the first time a creature
  // is prepared: check again once it is.
  if ( need.includes("bloodied") ) recheckWhenHpKnown(actor);
  return !actorHasAnyStatus(actor, need);
}

/**
 * Extend ActiveEffect#isSuppressed so "only while raging" effects switch themselves on and off.
 * Uses libWrapper when it is active, so other modules that also wrap isSuppressed keep working; otherwise
 * replaces the getter directly. If neither is possible (another module locked the property), conditional
 * effects stay always on and everything else in Item Builder still works.
 */
function patchIsSuppressed() {
  const cls = globalThis.CONFIG?.ActiveEffect?.documentClass;
  if ( !cls ) return false;
  if ( globalThis.libWrapper?.register ) {
    try {
      globalThis.libWrapper.register(MODULE_ID, "CONFIG.ActiveEffect.documentClass.prototype.isSuppressed", function(wrapped, ...args) {
        return wrapped(...args) || gateSuppressed(this);
      }, "WRAPPER");
      return true;
    } catch (err) { console.warn(`${MODULE_ID} | libWrapper could not wrap ActiveEffect#isSuppressed`, err); }
  }
  for ( const proto of [cls.prototype, Object.getPrototypeOf(cls.prototype)] ) {
    if ( !proto ) continue;
    const own = Object.getOwnPropertyDescriptor(proto, "isSuppressed");
    if ( own && !own.configurable ) continue;
    const base = getterOf(proto, "isSuppressed");
    try {
      Object.defineProperty(proto, "isSuppressed", {
        configurable: true,
        get() { return !!base?.call(this) || gateSuppressed(this); }
      });
      return true;
    } catch (err) { console.warn(`${MODULE_ID} | could not extend ActiveEffect#isSuppressed`, err); }
  }
  console.warn(`${MODULE_ID} | Another module has locked ActiveEffect#isSuppressed. Effects limited to the item user's conditions (such as "while raging") will stay on all the time.`);
  return false;
}

function registerStatusGates() {
  patchIsSuppressed();
  // Hit points changing can start or end Bloodied: remember the new maximum and re-prepare.
  Hooks.on("updateActor", (actor, change) => {
    if ( !foundry.utils.hasProperty(change, "system.attributes.hp") ) return;
    hpMax(actor);
    if ( !hasGatedEffects(actor) ) return;
    actor.reset?.();
    for ( const app of Object.values(actor.apps ?? {}) ) app?.render?.(false);
    if ( actor.sheet?.rendered ) actor.sheet.render(false);
  });
  Hooks.once("ready", () => {
    for ( const actor of game.actors ?? [] ) {
      hpMax(actor);
      if ( hasGatedEffects(actor) ) actor.reset?.();
    }
    for ( const token of globalThis.canvas?.tokens?.placeables ?? [] ) {
      if ( token.actor && !token.document.actorLink ) { hpMax(token.actor); if ( hasGatedEffects(token.actor) ) token.actor.reset?.(); }
    }
  });
}

export function registerRuleHooks() {
  if ( registered ) return;
  registered = true;
  // Each group is independent: one failing (for example because of another module) must not stop the rest.
  for ( const [name, fn] of [["status gates", registerStatusGates], ["next-roll effects", registerOneRollHooks], ["target effect expiry", registerTargetExpiry]] ) {
    try { fn(); } catch (err) { console.error(`${MODULE_ID} | could not register ${name}`, err); }
  }

  // Only the base hook names are used: D&D5e fires both `preRollX` and `preRollXV2`
  // for every roll, and listening to both would apply bonuses twice.

  /* ---------- Attack rolls ---------- */
  Hooks.on("dnd5e.preRollAttack", (config, dialog) => {
    try {
      const act = config?.subject, item = act?.item, attacker = item?.actor;
      if ( !item || !attacker ) return;
      const roll = firstRoll(config);
      const targets = userTargets();
      const ctx = { activityName: act.name ?? item.name, activityType: "attack", actionType: actionTypeOf(act, config.attackMode) };
      const everyTarget = fn => (targets.length ? targets.every(fn) : fn(null));
      let coverCap = 0;
      const grants = newGrants();

      for ( const rule of userRules(attacker, item) ) {
        const relevant = ["attackBonus", "attackAdvantage"].includes(rule.effect) || COVER_RULES[rule.effect]
          || (rule.category === "utility" && ["advantage", "disadvantage"].includes(rule.effect) && rule.rollTarget === "attack")
          || isMod(rule, "self", "attack");
        if ( !relevant ) continue;
        if ( !everyTarget(t => match(rule, { ...ctx, sourceActor: attacker, targetActor: t })) ) continue;
        if ( rule.effect === "attackBonus" && String(rule.formula).trim() ) roll.parts.push(`(${rule.formula})`);
        else if ( rule.effect === "rollModifier" ) roll.parts.push(`(${rule.modFormula})`);
        else if ( rule.effect === "attackAdvantage" || rule.effect === "advantage" ) grants.advantage.push(rule.name || "Item Builder");
        else if ( rule.effect === "disadvantage" ) grants.disadvantage.push(rule.name || "Item Builder");
        else if ( COVER_RULES[rule.effect] ) coverCap = Math.max(coverCap, COVER_CAPS[COVER_RULES[rule.effect]]);
        log("attack rule applied", rule.name, rule.effect);
      }

      applyRollModes(config, grants, dialog);

      // Ignore cover: cancel the cover bonus the targets currently have.
      if ( coverCap && targets.length ) {
        const comp = Math.min(...targets.map(t => {
          const cover = Number(t.system?.attributes?.ac?.cover) || 0;
          return cover <= coverCap ? cover : 0;
        }));
        if ( comp > 0 ) roll.parts.push(String(comp));
      }

      // Conditional AC bonuses on the defenders: a penalty to this attack is equivalent.
      if ( targets.length ) {
        const penalties = targets.map(target => holderRules(target)
          .filter(r => r.category === "defensive" && r.effect === "acBonus" && !["save", "saveagainstspell", "saveagainstmagic"].includes(String(r.trigger).toLowerCase()))
          .filter(r => match(r, { ...ctx, sourceActor: attacker, targetActor: target }))
          .reduce((sum, r) => sum + rollSync(r.formula, target.getRollData?.() ?? {}), 0));
        const penalty = Math.min(...penalties);
        if ( penalty ) roll.parts.push(String(-penalty));

        // "Creatures that attack you subtract 1d4": dice on the attacker's roll, when every target has it.
        const perTarget = targets.map(target => holderRules(target)
          .filter(r => isMod(r, "attackers", "attack") && match({ ...r, trigger: "" }, { ...ctx, sourceActor: target, targetActor: attacker }))
          .map(r => r.modFormula));
        for ( const f of new Set(perTarget[0]) ) {
          if ( perTarget.every(list => list.includes(f)) ) { roll.parts.push(`(${f})`); log("attacker roll modifier", f); }
        }
      }
    } catch (err) { console.error(`${MODULE_ID} | preRollAttack`, err); }
  });

  /* ---------- Damage & healing rolls ---------- */
  Hooks.on("dnd5e.preRollDamage", (config) => {
    try {
      const act = config?.subject, item = act?.item, source = item?.actor;
      if ( !item || !source || !Array.isArray(config.rolls) ) return;
      const targets = userTargets();
      const damageTypes = [...new Set(config.rolls.flatMap(r => [r?.options?.type, ...(r?.options?.types ?? [])])
        .map(t => String(t ?? "").trim().toLowerCase()).filter(Boolean))];
      const healing = act.type === "heal" || (damageTypes.length && damageTypes.every(isHealingType));
      const ctx = { activityName: act.name ?? item.name, activityType: String(act.type ?? "").toLowerCase(), actionType: actionTypeOf(act), damageTypes };
      const everyTarget = fn => (targets.length ? targets.every(fn) : fn(null));
      const data = source.getRollData?.() ?? {};

      for ( const rule of userRules(source, item) ) {
        if ( !healing && isMod(rule, "self", "damage") ) {
          if ( !config.rolls.length || !everyTarget(t => match(rule, { ...ctx, sourceActor: source, targetActor: t })) ) continue;
          const first = config.rolls[0];
          first.parts ??= [];
          first.parts.push(`(${rule.modFormula})`);
          log("damage roll modifier", rule.name, rule.modFormula);
        } else if ( !healing && ["extraDamage", "sameTypeDamage"].includes(rule.effect) ) {
          const matched = everyTarget(t => match(rule, { ...ctx, sourceActor: source, targetActor: t }));
          log("extra-damage", { rule: rule.name, matched, targets: targets.map(t => t.name), damageTypes });
          if ( !matched ) continue;
          const type = rule.effect === "sameTypeDamage" ? (rule.damageTypes?.find(t => damageTypes.includes(t)) ?? "") : (rule.extraType || "");
          if ( !type ) continue;
          config.rolls.push({
            parts: [rule.formula || "1d6"], data,
            options: { type, types: [type], critical: { allow: !!rule.canCrit },
              [MODULE_ID]: { extraDamage: true, canCrit: !!rule.canCrit, ruleId: rule.id, ruleName: rule.name, formula: rule.formula || "1d6" } }
          });
        } else if ( healing && rule.effect === "bonusHealing" && String(rule.formula).trim() ) {
          if ( !everyTarget(t => match(rule, { ...ctx, damageTypes: [], sourceActor: source, targetActor: t })) ) continue;
          const type = damageTypes.find(isHealingType) ?? "healing";
          config.rolls.push({
            parts: [rule.formula], data,
            options: { type, types: [type], critical: { allow: false },
              [MODULE_ID]: { extraDamage: true, canCrit: false, ruleId: rule.id, ruleName: rule.name, formula: rule.formula } }
          });
          log("bonus healing", rule.name);
        }
      }
    } catch (err) { console.error(`${MODULE_ID} | preRollDamage`, err); }
  });

  // Return non-crit extra damage to normal (D&D5e 6.0 applies crit scaling once at construction).
  Hooks.on("dnd5e.postDamageRollConfiguration", rolls => {
    try {
      if ( !Array.isArray(rolls) ) return;
      rolls.forEach((roll, index) => {
        const meta = roll?.options?.[MODULE_ID];
        if ( !meta?.extraDamage || meta.canCrit || !roll.isCritical ) return;
        const options = foundry.utils.deepClone(roll.options ?? {});
        options.isCritical = false;
        delete options.configured;
        delete options.preprocessed;
        rolls[index] = new roll.constructor(meta.formula || roll.formula, roll.data ?? {}, options);
      });
    } catch (err) { console.error(`${MODULE_ID} | postDamageRollConfiguration`, err); }
  });

  // Fallback context for damage applied without a card.
  Hooks.on("dnd5e.rollDamage", (rolls, data) => {
    try {
      const act = data?.subject, item = act?.item, source = item?.actor;
      if ( !item || !source ) return;
      const dtypes = [];
      for ( const roll of rolls ?? [] ) if ( roll?.options?.type ) dtypes.push(String(roll.options.type).toLowerCase());
      for ( const target of userTargets() ) {
        recent.set(target.uuid, { time: Date.now(), sourceActor: source, sourceItem: item, activityName: act?.name ?? item.name,
          activityType: String(act?.type ?? "").toLowerCase(), actionType: actionTypeOf(act), damageTypes: [...new Set(dtypes)] });
      }
    } catch (err) { console.error(`${MODULE_ID} | rollDamage`, err); }
  });

  /* ---------- Damage / healing application ---------- */
  // Runs for previews in the damage tray as well as the real application, so it must
  // have no side effects and give the same answer every time.
  Hooks.on("dnd5e.preCalculateDamage", (target, damages, options={}) => {
    try {
      let ctx = contextFromMessage(options?.originatingMessage);
      if ( !ctx ) {
        const r = recent.get(target?.uuid);
        if ( r && Date.now() - r.time <= 30000 ) ctx = r;
      }
      ctx ??= contextFromRecentCards(target);
      const incoming = (damages ?? []).map(d => String(d?.type ?? "").toLowerCase()).filter(Boolean);
      const healing = incoming.length > 0 && incoming.every(isHealingType);
      const matchContext = {
        sourceActor: ctx?.sourceActor ?? null, targetActor: target,
        activityName: ctx?.activityName ?? "", activityType: ctx?.activityType ?? "", actionType: ctx?.actionType ?? "",
        damageTypes: incoming.length ? incoming : (ctx?.damageTypes ?? [])
      };

      if ( healing ) {
        const key = ctx?.messageId ?? "nocard";
        for ( const rule of holderRules(target) ) {
          if ( rule.effect !== "healingReceived" || !String(rule.formula).trim() ) continue;
          if ( !match(rule, { ...matchContext, damageTypes: [] }) ) continue;
          const amount = cachedRoll(`${key}|${target.uuid}|${rule.id}`, rule.formula, target.getRollData?.() ?? {});
          const entry = damages.find(d => d.type === "healing") ?? damages[0];
          if ( entry && Number.isFinite(Number(entry.value)) ) entry.value = Math.max(0, Number(entry.value) + amount);
        }
        return;
      }

      // Offensive overrides use D&D5e's DamageApplicationOptions ignore API. Forced
      // vulnerability is applied once here while native vulnerability is ignored.
      if ( ctx?.sourceActor ) {
        const forceVulnerable = new Set(); let forceAll = false;
        for ( const rule of userRules(ctx.sourceActor, ctx.sourceItem) ) {
          if ( !OFFENSIVE_DAMAGE_RULES.has(rule.effect) || !match(rule, matchContext) ) continue;
          const types = (rule.damageTypes ?? []).map(x => String(x).toLowerCase());
          if ( ["ignoreResistance", "ignoreResistanceImmunity"].includes(rule.effect) ) addDamageIgnore(options, "resistance", types);
          if ( ["ignoreImmunity", "ignoreResistanceImmunity"].includes(rule.effect) ) addDamageIgnore(options, "immunity", types);
          if ( rule.effect === "causeVulnerability" ) {
            addDamageIgnore(options, "vulnerability", types);
            if ( types.length ) types.forEach(t => forceVulnerable.add(t)); else forceAll = true;
          }
        }
        if ( forceAll || forceVulnerable.size ) {
          for ( const d of damages ?? [] ) {
            const type = String(d?.type ?? "").toLowerCase();
            if ( Number.isFinite(Number(d?.value)) && !isHealingType(type) && (forceAll || forceVulnerable.has(type)) ) d.value = Number(d.value) * 2;
          }
        }
      }

      // Conditional resistance / immunity / vulnerability on the creature taking damage.
      for ( const rule of holderRules(target) ) {
        if ( !DEFENSIVE_DAMAGE_RULES.has(rule.effect) || !match(rule, matchContext) ) continue;
        const only = new Set((rule.damageTypes ?? []).map(x => String(x).toLowerCase()));
        for ( const d of damages ?? [] ) {
          const type = String(d?.type ?? "").toLowerCase();
          if ( !Number.isFinite(Number(d?.value)) || isHealingType(type) ) continue;
          if ( only.size && !only.has(type) ) continue;
          const n = Number(d.value);
          d.value = rule.effect === "resistance" ? Math.floor(n / 2) : rule.effect === "immunity" ? 0 : n * 2;
        }
        log(`${rule.effect} applied`, rule.name, target.name);
      }

      // "Damage you take from attackers is reduced by 1d4" (or increased): rolled once per card.
      if ( ctx?.sourceActor ) {
        const key = ctx.messageId ?? "nocard";
        for ( const rule of holderRules(target) ) {
          if ( !isMod(rule, "attackers", "damage") || !match({ ...rule, trigger: "" }, { ...matchContext, sourceActor: target, targetActor: ctx.sourceActor }) ) continue;
          let delta = cachedRoll(`${key}|${target.uuid}|${rule.id}|mod`, rule.modFormula, target.getRollData?.() ?? {});
          const hurt = (damages ?? []).filter(d => Number.isFinite(Number(d?.value)) && !isHealingType(String(d?.type ?? "").toLowerCase()) && Number(d.value) > 0);
          if ( !hurt.length || !delta ) continue;
          if ( delta > 0 ) hurt[0].value = Number(hurt[0].value) + delta;
          else for ( const d of hurt ) {
            const cut = Math.min(Number(d.value), -delta);
            d.value = Number(d.value) - cut;
            delta += cut;
            if ( delta >= 0 ) break;
          }
          log("damage taken modifier", rule.name, target.name);
        }
      }

      // A penalty on a damage roll can leave it below 0: damage never heals.
      for ( const d of damages ?? [] ) {
        if ( Number(d?.value) < 0 && !isHealingType(String(d?.type ?? "").toLowerCase()) ) d.value = 0;
      }
    } catch (err) { console.error(`${MODULE_ID} | preCalculateDamage`, err); }
  });

  // Temporary HP granted by the healer: only on real application, never previews.
  Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options={}) => {
    try {
      const message = options?.originatingMessage;
      const ctx = contextFromMessage(message) ?? (amount < 0 ? contextFromRecentCards(actor) : null);
      if ( !ctx?.sourceActor || !(amount < 0 || isHealingMessage(message)) ) return;
      const key = "system.attributes.hp.temp";
      for ( const rule of userRules(ctx.sourceActor, ctx.sourceItem) ) {
        if ( rule.effect !== "temporaryHp" || !String(rule.formula).trim() ) continue;
        if ( !match(rule, { sourceActor: ctx.sourceActor, targetActor: actor, activityName: ctx.activityName, activityType: ctx.activityType, actionType: ctx.actionType }) ) continue;
        const temp = cachedRoll(`${ctx.messageId}|${actor.uuid}|${rule.id}|temp`, rule.formula, ctx.sourceActor.getRollData?.() ?? {});
        const current = Number(updates[key] ?? actor.system?.attributes?.hp?.temp ?? 0) || 0;
        if ( temp > current ) updates[key] = temp;
        log("temporary HP", rule.name, actor.name, temp);
      }
    } catch (err) { console.error(`${MODULE_ID} | preApplyDamage`, err); }
  });

  /* ---------- Saving throws ---------- */
  Hooks.on("dnd5e.preRollSavingThrow", (config={}, dialog={}, message={}) => {
    try {
      const ctx = saveRollContext(config, message);
      if ( !ctx.actor ) return;
      const roll = firstRoll(config);
      const grants = newGrants();
      const decisions = [];
      for ( const rule of holderRules(ctx.actor) ) {
        if ( rule.ability && String(rule.ability).toLowerCase() !== ctx.ability ) continue;
        if ( rule.category === "defensive" && ["saveBonus", "saveAdvantage"].includes(rule.effect) ) {
          const trig = String(rule.trigger ?? "").toLowerCase();
          if ( trig === "saveagainstspell" && !ctx.isSpell ) { decisions.push(`${rule.name}: skipped (not a spell)`); continue; }
          if ( trig === "saveagainstmagic" && !ctx.isMagical ) { decisions.push(`${rule.name}: skipped (not magical)`); continue; }
          if ( trig === "saveagainstcondition" && !(rule.status && ctx.conditions.has(String(rule.status).toLowerCase())) ) { decisions.push(`${rule.name}: skipped (save is not against ${rule.status || "the chosen condition"})`); continue; }
          if ( !match({ ...rule, trigger: "" }, { sourceActor: ctx.sourceActor, targetActor: ctx.actor, activityName: ctx.activityName, activityType: "save", actionType: "save" }) ) {
            decisions.push(`${rule.name}: skipped (creature/activity filters did not match)`); continue;
          }
          decisions.push(`${rule.name}: APPLIED ${rule.effect}`);
          if ( rule.effect === "saveAdvantage" ) grants.advantage.push(rule.name || "Item Builder");
          else if ( String(rule.formula).trim() ) roll.parts.push(`(${rule.formula})`);
          log("save rule applied", rule.name);
        } else if ( isMod(rule, "self", "save") ) {
          if ( !match({ ...rule, trigger: "" }, { sourceActor: ctx.actor, targetActor: ctx.sourceActor, activityName: ctx.activityName, activityType: "save", actionType: "save" }) ) continue;
          roll.parts.push(`(${rule.modFormula})`);
          decisions.push(`${rule.name}: APPLIED ${rule.modFormula}`);
        } else if ( rule.category === "utility" && ["advantage", "disadvantage"].includes(rule.effect) && rule.rollTarget === "save" ) {
          if ( !match({ ...rule, trigger: "" }, { sourceActor: ctx.actor, targetActor: ctx.sourceActor, activityName: ctx.activityName, activityType: "save", actionType: "save" }) ) continue;
          grants[rule.effect === "advantage" ? "advantage" : "disadvantage"].push(rule.name || "Item Builder");
        }
      }
      // "Creatures making saves against you subtract 1d4": rules on the creature causing the save.
      if ( ctx.sourceActor && ctx.sourceActor !== ctx.actor ) {
        const casterRules = ctx.item?.actor === ctx.sourceActor ? userRules(ctx.sourceActor, ctx.item) : holderRules(ctx.sourceActor);
        for ( const rule of casterRules ) {
          if ( !isMod(rule, "savers", "save") ) continue;
          if ( rule.ability && String(rule.ability).toLowerCase() !== ctx.ability ) continue;
          if ( !match({ ...rule, trigger: "" }, { sourceActor: ctx.sourceActor, targetActor: ctx.actor, activityName: ctx.activityName, activityType: "save", actionType: "save" }) ) continue;
          roll.parts.push(`(${rule.modFormula})`);
          decisions.push(`${rule.name} (on ${ctx.sourceActor.name}): APPLIED ${rule.modFormula}`);
        }
      }
      applyRollModes(config, grants, dialog);
      if ( debug() ) {
        const src = ctx.sourceActor;
        console.log(`${MODULE_ID} | save diagnostic | ${ctx.actor.name} ${ctx.ability || "?"} save | caster: ${src ? `${src.name} (${src.system?.details?.type?.value || "no type"})` : "UNKNOWN"} | source: ${ctx.item?.name ?? "UNKNOWN"} | spell: ${ctx.isSpell} | magical: ${ctx.isMagical} | user: ${game.user?.name} | ${decisions.join("; ") || "no Item Builder save rules on this creature"} | final mode: ${config.advantageMode ?? config.rolls?.[0]?.options?.advantageMode ?? "unset"}`);
      }
    } catch (err) { console.error(`${MODULE_ID} | preRollSavingThrow`, err); }
  });

  /* ---------- Ability & skill checks ---------- */
  Hooks.on("dnd5e.preRollAbilityCheck", (config={}, dialog={}) => {
    try {
      const actor = config.subject?.documentName === "Actor" ? config.subject : config.subject?.actor;
      if ( !actor ) return;
      const roll = firstRoll(config);
      const grants = newGrants();
      const skill = config.skill ?? "", tool = config.tool ?? "", ability = String(config.ability ?? "").toLowerCase();
      for ( const rule of holderRules(actor) ) {
        if ( isMod(rule, "self", "check") || isMod(rule, "self", "skill") ) {
          const applies = rule.rollTarget === "check" ? (!rule.ability || rule.ability === ability)
            : (skill && (!rule.skill || rule.skill === skill));
          if ( applies && match({ ...rule, trigger: "" }, { sourceActor: actor, targetActor: null }) ) roll.parts.push(`(${rule.modFormula})`);
          continue;
        }
        if ( rule.category !== "utility" || !["advantage", "disadvantage"].includes(rule.effect) ) continue;
        const applies = (rule.rollTarget === "check" && !skill && !tool && (!rule.ability || rule.ability === ability))
          || (rule.rollTarget === "skill" && skill && (!rule.skill || rule.skill === skill));
        if ( !applies || !match({ ...rule, trigger: "" }, { sourceActor: actor, targetActor: null }) ) continue;
        grants[rule.effect === "advantage" ? "advantage" : "disadvantage"].push(rule.name || "Item Builder");
      }
      applyRollModes(config, grants, dialog);
    } catch (err) { console.error(`${MODULE_ID} | preRollAbilityCheck`, err); }
  });

  /* ---------- Hit dice ---------- */
  Hooks.on("dnd5e.preRollHitDie", (config={}) => {
    try {
      const actor = config.subject;
      if ( actor?.documentName !== "Actor" ) return;
      const roll = firstRoll(config);
      for ( const rule of holderRules(actor) ) {
        if ( rule.effect !== "recoveryBonus" || !String(rule.formula).trim() ) continue;
        if ( !match({ ...rule, trigger: "" }, { sourceActor: actor, targetActor: actor }) ) continue;
        roll.parts.push(`(${rule.formula})`);
      }
    } catch (err) { console.error(`${MODULE_ID} | preRollHitDie`, err); }
  });
}
