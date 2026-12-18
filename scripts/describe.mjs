/**
 * Player-facing text for an item's Item Builder properties.
 *
 * The item's description shows what the item does at its current tier ("+1 bonus to attack and
 * damage rolls", "You can cast Misty Step…"), below the GM's own text. Locked tiers are never
 * listed, so tiering an item up adds its new properties to the description automatically.
 * The list is hidden in chat cards (see styles), which keep only the GM's text.
 */
import { MODULE_ID, usesLabel } from "./compat.mjs";
import { backgroundLines } from "./background.mjs";
import { RULE_CATEGORIES, ROLL_TARGETS, isTargetEffect, useLimitWords, modParts, modRollTarget, participantLabels, statusChoices, triggerOptions } from "./rules.mjs";
import { reactionSummary } from "./reactions.mjs";
import { rechargeSummary } from "./recharge.mjs";
import { requirementLine } from "./requirements.mjs";
import { lightLine } from "./light.mjs";
import { powerLine } from "./powers.mjs";

const cfg = (path, fallback={}) => foundry.utils.getProperty(globalThis.CONFIG?.DND5E ?? {}, path) ?? fallback;
const loc = (raw, fallback="") => game.i18n.localize(raw?.label ?? raw ?? fallback) || fallback;
const esc = v => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const MOVE_WORDS = { walk: "walking", fly: "flying", swim: "swimming", climb: "climbing", burrow: "burrowing" };
export function moveWord(key) { return MOVE_WORDS[key] ?? String(key ?? "").toLowerCase(); }

/** "attack rolls", "Athletics checks", "Dexterity saving throws", "initiative rolls"… */
function rollWords(c) {
  const t = c.rollTarget || "attack";
  const ab = c.ability ? loc(cfg("abilities", {})[c.ability], c.ability) : "";
  if ( t === "skill" ) return c.skill ? `${loc(cfg("skills", {})[c.skill], c.skill)} checks` : "skill checks";
  if ( t === "save" ) return ab ? `${ab} saving throws` : "saving throws";
  if ( t === "check" ) return ab ? `${ab} checks` : "ability checks";
  if ( t === "initiative" ) return "initiative rolls";
  return String(ROLL_TARGETS[t] ?? "rolls").toLowerCase();
}

/** "+1d4 to attack rolls" / "subtract 1d4 from attack rolls"; "+2" / "-2" for plain numbers. */
function signedPhrase(formula, words) {
  let f = String(formula ?? "").trim() || "?";
  let neg = false;
  const m = f.match(/^-\s*(.+)$/);
  if ( m ) { f = m[1].trim(); neg = true; }
  f = f.replace(/^\+\s*/, "");
  if ( /^\d+$/.test(f) ) return `${neg ? "-" : "+"}${f} to ${words}`;
  return neg ? `Subtract ${f} from ${words}` : `+${f} to ${words}`;
}

/** " until the end of your turn" for an effect applied to a target, or "". */
function durationWords(c) {
  if ( !isTargetEffect(c) ) return "";
  return { turnEnd: " until the end of your turn", nextStart: " until the start of your next turn", nextEnd: " until the end of your next turn" }[c.targetDuration] ?? "";
}

/**
 * Lead-in for an effect applied to a target: "Its attacks and effects can …", or for a limited one
 * "Once per turn, when you hit with an attack, you can …".
 */
function targetLead(c, change) {
  const limit = useLimitWords(c);
  if ( !limit ) return `Its attacks and effects can ${change}`;
  const when = String(c.useWhen ?? "").trim().replace(/[.,;]+$/, "");
  return `${limit.charAt(0).toUpperCase()}${limit.slice(1)}${when ? `, ${when}` : ""}, you can ${change}`;
}

/** Sentence for an AC Bonus / Penalty. */
function acModWords(c, player) {
  const raw = String(c.formula ?? "").trim() || "?";
  const lower = /^-/.test(raw), n = raw.replace(/^[-+]\s*/, "");
  if ( c.appliesTo === "target" ) {
    const change = `${lower ? "lower" : "raise"} the target's AC by ${n}${durationWords(c)}`;
    return player ? targetLead(c, change) : `${lower ? "Lower" : "Raise"} the target's AC by ${n}${durationWords(c)}${useLimitWords(c) ? `, ${useLimitWords(c)}` : ""}`;
  }
  return lower ? `-${n} AC` : `+${n} AC`;
}

/** Sentence for a Roll Bonus / Penalty. */
function rollModWords(c, player) {
  const { dice, subtract } = modParts(c);
  const f = dice || "?";
  const rt = modRollTarget(c);
  const words = rt === "damage" ? "damage rolls" : rt === "concentration" ? "Constitution saving throws to maintain concentration" : rollWords({ ...c, rollTarget: rt });
  const verb = subtract ? "subtract" : "add";
  const prep = subtract ? "from" : "to";
  switch ( c.rollWho || "self" ) {
    case "attackers":
      if ( rt === "damage" ) return subtract ? `Damage you take from attacks is reduced by ${f}` : `Damage you take from attacks is increased by ${f}`;
      return `Creatures that attack you ${verb} ${f} ${prep} their attack rolls`;
    case "savers":
      return `Creatures making ${rollWords({ ...c, rollTarget: "save" })} against your spells and abilities ${verb} ${f} ${prep} the roll`;
    case "target":
      {
        const rest = `${verb} ${f} ${prep} ${c.oneRoll ? `its next ${words.replace(/\b(roll|throw|check)s\b/, "$1")}` : `its ${words}`}${durationWords(c)}`;
        return player ? targetLead(c, `make the target ${rest}`) : `The target can be made to ${rest}${useLimitWords(c) ? `, ${useLimitWords(c)}` : ""}`;
      }
    default:
      return player ? `You ${verb} ${f} ${prep} your ${words}` : `${subtract ? "Subtract" : "Add"} ${f} ${prep} ${words}`;
  }
}

/** Which side of a rule is always the item's own user (its creature filters would only ever test the user). */
export function selfSide(c){
  if(c.ruleCategory==="healing")return null;
  const p=participantLabels(c);
  if(/item user|effect user/i.test(p.source))return "source";
  if(/item user|effect user/i.test(p.target))return "target";
  return null;
}

export function listText(items,joiner="or"){
  if(items.length<2)return items.join("");
  return `${items.slice(0,-1).join(", ")} ${joiner} ${items.at(-1)}`;
}

/**
 * One plain-English sentence describing a rule card. `player: true` gives the wording used in
 * the item's description (no builder notes).
 */
export function ruleSentence(c, { player=false }={}){
  const f=String(c.formula??"").trim()||"?";
  const dt=c.damageType&&c.damageType!=="any"?loc(cfg("damageTypes",{})[c.damageType],c.damageType).toLowerCase():"";
  const ab=c.ability?loc(cfg("abilities",{})[c.ability],c.ability):"";
  const effect={
    extraDamage:`Deals an extra ${f}${dt?` ${dt}`:""} damage`,
    sameTypeDamage:`Deals an extra ${f} damage when the attack deals ${dt||"the chosen"} damage`,
    attackBonus:signedPhrase(f,"attack rolls"),
    attackAdvantage:"Advantage on attack rolls",
    reachBonus:/^-/.test(f)?`${f} ft. reach`:`+${f} ft. reach`,
    resistance:`Resistance to ${dt||"all"} damage`,
    immunity:`Immunity to ${dt||"all"} damage`,
    vulnerability:`Vulnerability to ${dt||"all"} damage`,
    acBonus:/^-/.test(f)?`${f} AC`:`+${f} AC`,
    saveBonus:signedPhrase(f,`${ab?`${ab} `:""}saving throws`),
    saveAdvantage:`Advantage on ${ab?`${ab} `:""}saving throws`,
    bonusHealing:`Healing you do restores ${f} more hit points`,
    healingReceived:/^-/.test(f)?`${f} to healing you receive`:`+${f} to healing you receive`,
    temporaryHp:`Grants ${f} temporary hit points`,
    recoveryBonus:/^-/.test(f)?`${f} per Hit Die spent`:`+${f} per Hit Die spent`,
    sizeChange:(()=>{const n=Math.abs(Number(c.sizeSteps)||1);const word=["one","two","three"][n-1]??n;
      if(c.sizeMode==="set")return `${player?"You become":"Becomes"} ${loc(cfg("actorSizes",{})[c.size||"lg"],c.size||"lg")} size${player?"":", with tokens resized to match"}`;
      const shrink=Number(c.sizeSteps)<0||c.sizeMode==="shrink";
      return player?`You ${shrink?"shrink":"grow"} ${word} size${n>1?"s":""} ${shrink?"smaller":"larger"}`:`${shrink?"Shrinks":"Grows"} ${n} size${n===1?"":"s"}, with tokens resized to match`;})(),
    movementControl:`${/^-/.test(f)?f:`+${f}`} ft. ${moveWord(c.ability||"walk")} speed`,
    advantage:`Advantage on ${rollWords(c)}`,
    disadvantage:`Disadvantage on ${rollWords(c)}`,
    rollModifier:rollModWords(c,player),
    acModifier:acModWords(c,player)
  }[c.effect]??(RULE_CATEGORIES[c.ruleCategory]?.effects?.[c.effect]??"This effect");
  const parts=[effect];
  if(c.ruleCategory==="defensive"){
    const trig=c.trigger||"damage";
    let t;
    if(["saveBonus","saveAdvantage"].includes(c.effect))t={saveAgainstMagic:"against spells and magical effects",saveAgainstSpell:"against spells",saveAgainstCondition:c.status?`against being ${(()=>{const ct=cfg("conditionTypes",{})[c.status];return loc(ct?.name??ct?.label,c.status);})().toLowerCase()}`:"against conditions"}[trig]??"";
    else if(c.effect==="acBonus")t={melee:"against melee attacks",ranged:"against ranged attacks",spell:"against spell attacks"}[trig]??(player?"":"against attacks");
    else t=(player&&trig==="damage")?"":String(triggerOptions(c.effect)[trig]??"").toLowerCase();
    if(t)parts.push(t);
  }
  const types=k=>(c[k]??[]).map(t=>loc(cfg("creatureTypes",{})[t],t).toLowerCase());
  const p=participantLabels(c);
  const who=(label,list,sub)=>{
    const bits=[];if(list.length)bits.push(listText(list));if(sub)bits.push(`${sub} subtype`);
    return bits.length?`the ${label.split(/\s*[/(]/)[0].trim().toLowerCase()} is ${bits.join(", ")}`:"";
  };
  let filters;
  if(player){
    // Players read "only against fiends", "only for attacks named “Bite”".
    const self=selfSide(c);
    const other=self==="source"?"target":"source";
    const list=(c[`${other}Types`]??[]).map(t=>plural(loc(cfg("creatureTypes",{})[t],t).toLowerCase()));
    const sub=c[`${other}Subtype`];
    const kinds=[...list,...(sub?[`${sub} creatures`]:[])];
    filters=[];
    const modOther=c.effect==="rollModifier"&&["attackers","savers"].includes(c.rollWho)?(c.rollWho==="attackers"?"attacker":"creature making the save"):"";
    if(kinds.length)filters.push(`${modOther?"for":c.ruleCategory==="defensive"?"from":"against"} ${listText(kinds)}`);
    const stSelf=c.ruleCategory==="healing"?"source":self, stOther=stSelf==="source"?"target":"source";
    const otherSt=statusWords(c[`${stOther}Statuses`]);
    if(otherSt.length)filters.push(modOther?`when the ${modOther} is ${listText(otherSt)}`:c.ruleCategory==="defensive"
      ?`when the ${["saveBonus","saveAdvantage"].includes(c.effect)?"creature causing the save":"attacker"} is ${listText(otherSt)}`
      :c.ruleCategory==="healing"?`when the creature being healed is ${listText(otherSt)}`:`against a target that is ${listText(otherSt)}`);
    const sz=c.ruleCategory==="healing"?"":sizeWords(c);
    if(sz)filters.push(modOther?`when the ${modOther} is ${sz}`:c.ruleCategory==="defensive"
      ?`when the ${["saveBonus","saveAdvantage"].includes(c.effect)?"creature causing the save":"attacker"} is ${sz}`
      :c.ruleCategory==="utility"&&c.rollTarget==="save"&&!(c.effect==="rollModifier"&&c.rollWho==="target")?`when the creature causing the save is ${sz}`
      :`against a target that is ${sz}`);
    const selfSt=stSelf?statusWords(c[`${stSelf}Statuses`]):[];
    if(selfSt.length)filters.push(`while you are ${listText(selfSt)}`);
    if(String(c.activityName??"").trim())filters.push(`for ${c.ruleCategory==="defensive"?"attacks":"attacks and abilities"} named “${String(c.activityName).trim()}”`);
    let out=parts.join(" ");
    return out+(filters.length?`, only ${filters.join(" and ")}.`:".");
  }
  filters=[who(p.source,types("sourceTypes"),c.sourceSubtype),who(p.target,types("targetTypes"),c.targetSubtype)].filter(Boolean);
  if(c.sizeCompare&&c.ruleCategory!=="healing"){
    const otherSide=(selfSide(c)??"source")==="source"?"target":"source";
    filters.push(`the ${p[otherSide].split(/\s*[/(]/)[0].trim().toLowerCase()} is ${sizeWords(c).replace(/\byou\b/g,"the item user").replace("your size","the item user's size")}`);
  }
  for(const k of ["source","target"]){
    const st=statusWords(c[`${k}Statuses`]);
    if(st.length)filters.push(`the ${p[k].split(/\s*[/(]/)[0].trim().toLowerCase()} is ${listText(st)}`);
  }
  if(String(c.activityName??"").trim())filters.push(`the attack or ability is named “${String(c.activityName).trim()}”`);
  let out=parts.join(" ");
  out+=filters.length?`, only when ${listText(filters,"and")}.`:(player?".":", always.");
  return out;
}



/** "larger than you", "at least two sizes smaller than you", "your size or larger". */
const SIZE_NAMES = { tiny: "Tiny", sm: "Small", med: "Medium", lg: "Large", huge: "Huge", grg: "Gargantuan" };
function sizeWords(c) {
  if ( c.sizeCompare === "minSize" || c.sizeCompare === "maxSize" ) return `${SIZE_NAMES[c.sizeKey || "lg"]} or ${c.sizeCompare === "minSize" ? "larger" : "smaller"}`;
  const n = Math.max(1, Number(c.sizeSteps) || 1);
  const by = n > 1 ? `at least ${["", "one", "two", "three", "four"][n] ?? n} sizes ` : "";
  return { larger: `${by}larger than you`, smaller: `${by}smaller than you`, atLeast: "your size or larger",
    atMost: "your size or smaller", same: "your size" }[c.sizeCompare] ?? "";
}

/** "prone", "raging", "exhausted": condition words that read after "is" / "are". */
const STATUS_WORD = { exhaustion: "exhausted", concentrating: "concentrating", invisible: "invisible" };
function statusWords(ids) {
  let choices = {};
  try { choices = statusChoices(); } catch { /* outside Foundry */ }
  return (ids ?? []).map(id => STATUS_WORD[id] ?? String(choices[id] ?? id).toLowerCase());
}

const PLURAL = { undead: "undead", fey: "fey", monstrosity: "monstrosities", swarm: "swarms" };
function plural(word) { return PLURAL[word] ?? (word.endsWith("s") ? word : `${word}s`); }

const ORD = n => ["", "1st", "2nd", "3rd"][n] ?? `${n}th`;
const abilityName = k => loc(cfg("abilities", {})[k], k);
const per = { sr: "short rest", lr: "long rest", day: "day", dawn: "dawn" };

function usesText(c) {
  const u = usesLabel(c, abilityName);
  if ( !u ) return "";
  const count = /^\d+$/.test(u) ? `${u} time${u === "1" ? "" : "s"}` : `a number of times equal to your ${u}`;
  const p = per[c.recovery];
  return ` ${count}${p ? ` per ${p}` : ""}`;
}

/** One description line for a component, or "" if it adds nothing for the player. */
const abilityWord = k => loc(globalThis.CONFIG?.DND5E?.abilities?.[k], k || "Dexterity");

export function componentLine(c, { spellName, names={} }={}) {
  const ft = v => `${Number(v) || 0} ft.`;
  switch ( c.type ) {
    case "movement": {
      const m = moveWord(c.movementType);
      if ( c.mode === "atLeast" ) return `Your ${m} speed is at least ${ft(c.value)}`;
      if ( c.mode === "equal" ) return `You have a ${m} speed equal to your walking speed`;
      return c.mode === "override" ? `You have a ${m} speed of ${ft(c.value)}` : `Your ${m} speed increases by ${ft(c.value)}`;
    }
    case "sense": {
      if ( c.sense === "devilsSight" ) return `You can see normally in darkness, both magical and nonmagical, out to ${ft(c.value || 120)} (Devil's Sight)`;
      const s = { darkvision: "Darkvision", blindsight: "Blindsight", tremorsense: "Tremorsense", truesight: "Truesight" }[c.sense] ?? c.sense;
      if ( c.mode === "add" ) return `Your ${s.toLowerCase()} range increases by ${ft(c.value)}`;
      if ( c.mode === "override" ) return `Your ${s.toLowerCase()} range becomes ${ft(c.value)}`;
      return `You have ${s.toLowerCase()} out to ${ft(c.value)}`;
    }
    case "ability":
      return c.mode === "override" ? `Your ${abilityName(c.ability)} score becomes ${c.value}` : `+${c.value} to your ${abilityName(c.ability)} score`;
    case "skill": {
      const sk = loc(cfg("skills", {})[c.skill], c.skill);
      return `${String(c.proficiency) === "2" ? "Expertise" : "Proficiency"} in ${sk}${c.ability ? ` (using ${abilityName(c.ability)})` : ""}`;
    }
    case "tool":
      return `${String(c.proficiency) === "2" ? "Expertise" : "Proficiency"} with ${c.toolLabel || c.tool}${c.ability ? ` (using ${abilityName(c.ability)})` : ""}`;
    case "halfAsi": {
      if ( c.selectionMode === "fixed" ) return `+1 to your ${abilityName(c.ability)} score (maximum 20)`;
      const allowed = (c.allowedAbilities?.length ? c.allowedAbilities : Object.keys(cfg("abilities", {}))).map(abilityName);
      return `+1 to one ability score of your choice${allowed.length < 6 ? ` (${listText(allowed)})` : ""}, to a maximum of 20`;
    }
    case "spell": {
      if ( !spellName ) return "";
      const lvl = Number(c.level);
      return `You can cast ${spellName}${Number.isFinite(lvl) && c.level !== "" && lvl > 0 ? ` at ${ORD(lvl)} level` : ""}${usesText(c) || " at will"}`;
    }
    case "recharge":
      return rechargeSummary(c, abilityName).replace(/\.$/, "");
    case "reaction":
      return reactionSummary(c, abilityName).replace(/\.$/, "").replace(/^Reaction —/, `${c.name || "Reaction"} (Reaction) —`);
    case "reference":
      return String(c.text ?? "").trim();
    case "requirement":
      return requirementLine(c);
    case "light":
      return lightLine(c);
    case "power":
      return powerLine(c);
    case "fightingStyle": {
      if ( c.mode === "gm" ) return names[c.styleUuid] ? `You gain the ${names[c.styleUuid]} Fighting Style` : "";
      const pool = (c.poolUuids ?? []).map(u => names[u]).filter(Boolean);
      return `You gain a Fighting Style of your choice${pool.length ? ` (${listText(pool)})` : ""}`;
    }
    case "grantFeat": {
      const when = { equipped: " while you wear or wield it", attuned: " while you are attuned to it" }[c.activation] ?? "";
      if ( c.mode === "gm" ) return names[c.featUuid] ? `You gain the ${names[c.featUuid]} feat${when}` : "";
      const kind = { origin: "an Origin feat", general: "a General feat", fightingStyle: "a Fighting Style feat", epicBoon: "an Epic Boon feat" }[c.poolType] ?? "a feat";
      const pool = c.poolType === "list" ? (c.poolUuids ?? []).map(u => names[u]).filter(Boolean) : [];
      return `You gain ${kind} of your choice${pool.length ? ` (${listText(pool)})` : ""}${when}`;
    }
    case "initiative": {
      const f = { prof: "your proficiency bonus", ability: `your ${abilityWord(c.ability)} modifier`, profAbility: `your proficiency bonus plus your ${abilityWord(c.ability)} modifier` }[c.bonusMode];
      const n = Number(c.value) || 0;
      const bonus = c.bonusMode === "none" ? "" : f ? `You add ${f} to your Initiative rolls` : n ? `${n > 0 ? "+" : ""}${n} bonus to Initiative` : "";
      const adv = c.advantage ? "advantage on Initiative rolls" : "";
      if ( bonus && adv ) return `${bonus}, and you have ${adv}`;
      return bonus || (adv ? `You have ${adv}` : "");
    }
    case "conditional": {
      if ( c.effect === "statusEffect" ) {
        if ( !c.status ) return "";
        const st = (globalThis.CONFIG?.statusEffects ?? []).find(e => e.id === c.status);
        const name = st ? loc(st.name ?? st.label, c.status) : c.status;
        return c.appliesTo === "target"
          ? targetLead(c, `make the target ${name.toLowerCase()}${durationWords(c)}`)
          : `You are ${name.toLowerCase()} while you have it`;
      }
      if ( c.effect === "activeEffect" ) {
        // Condition immunity is the one raw Active Effect players need spelled out.
        if ( c.activeEffectKey === "system.traits.ci.value" && c.activeEffectValue ) {
          const ct = globalThis.CONFIG?.DND5E?.conditionTypes?.[c.activeEffectValue];
          const name = ct ? loc(ct.name ?? ct.label, c.activeEffectValue) : c.activeEffectValue;
          return `You can't be ${String(name).toLowerCase()}`;
        }
        return "";
      }
      return ruleSentence(c, { player: true }).replace(/\.$/, "");
    }
    default:
      return "";
  }
}

/** The description lines for an item at a tier. */
export function propertyLines(flags, tier, { spellNames={} }={}) {
  const lines = [];
  if ( flags?.category === "background" ) {
    const cfgOf = k => globalThis.CONFIG?.DND5E?.[k] ?? {};
    const toolLabel = key => { try { return globalThis.dnd5e?.documents?.Trait?.keyLabel?.(key) || key.split(":").pop(); } catch { return key.split(":").pop(); } };
    lines.push(...backgroundLines(flags.background, {
      ability: k => loc(cfgOf("abilities")[k], k), skill: k => loc(cfgOf("skills")[k], k), tool: toolLabel, names: spellNames
    }));
  }
  const bonus = Number(flags?.enhancementBonus) || 0;
  if ( bonus > 0 ) {
    if ( flags.category === "weapon" ) lines.push(`+${bonus} bonus to attack and damage rolls made with this weapon`);
    else if ( flags.category === "armor" ) lines.push(`+${bonus} bonus to AC while you wear it`);
  }
  for ( const c of flags?.components ?? [] ) {
    if ( (Number(c.tier) || 1) > tier ) continue;
    const line = componentLine(c, { spellName: spellNames[c.spellUuid], names: spellNames });
    if ( line ) lines.push(line);
  }
  return lines;
}

const SECTION = /<div[^>]*class="[^"]*ib-properties[^"]*"[^>]*>[\s\S]*?<\/ul>\s*<\/div>/gi;
const FALLBACK = /<h3[^>]*>\s*Item Properties\s*<\/h3>\s*<ul[^>]*>[\s\S]*?<\/ul>/gi;

/** The description without Item Builder's properties list. */
export function withoutProperties(html) {
  return String(html ?? "").replace(SECTION, "").replace(FALLBACK, "").replace(/(\s*<p>\s*<\/p>\s*)+$/i, "").trim();
}

/** HTML for the properties list (empty when there is nothing to list). */
export function propertiesHtml(lines, tierName="") {
  if ( !lines.length ) return "";
  return `<div class="ib-properties"><h3>Item Properties${tierName ? ` <span class="ib-tier">(${esc(tierName)})</span>` : ""}</h3><ul>${
    lines.map(l => `<li>${esc(l.charAt(0).toUpperCase() + l.slice(1))}${/[.!?]$/.test(l) ? "" : "."}</li>`).join("")}</ul></div>`;
}

/**
 * Rebuild the item's description: the GM's text, then what the item does at its current tier.
 * Text the GM edited directly on the item sheet is kept.
 */
export async function refreshItemDescription(item) {
  const flags = item?.flags?.[MODULE_ID];
  if ( !flags ) return;
  const tier = Number(flags.currentTier ?? 1) || 1;
  const spellNames = {};
  for ( const c of flags.components ?? [] ) {
    const uuids = c.type === "spell" ? [c.spellUuid] : c.type === "fightingStyle" ? [c.styleUuid, ...(c.poolUuids ?? [])]
      : c.type === "grantFeat" ? [c.featUuid, ...(c.poolType === "list" ? (c.poolUuids ?? []) : [])] : [];
    for ( const u of uuids.filter(Boolean) ) {
      try { spellNames[u] = (await fromUuid(u))?.name ?? ""; } catch { /* missing document */ }
    }
  }
  if ( flags.background?.featUuid ) {
    try { spellNames[flags.background.featUuid] = (await fromUuid(flags.background.featUuid))?.name ?? ""; } catch { /* missing */ }
  }
  const tiers = flags.tiers ?? [];
  const tiered = tiers.length > 1 && (flags.components ?? []).some(c => (Number(c.tier) || 1) > 1);
  const tierName = tiered ? (tiers[tier - 1]?.name ?? "") : "";
  const current = item._source?.system?.description?.value ?? "";
  const gm = withoutProperties(current);
  const list = propertiesHtml(propertyLines(flags, tier, { spellNames }), tierName);
  const next = [gm, list].filter(Boolean).join("\n");
  if ( next !== current ) await item.update({ "system.description.value": next });
}
