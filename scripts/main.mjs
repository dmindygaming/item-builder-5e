import {
  MODULE_ID, effectChangesUpdate, halfAsiChange, isDnd5e6, movementKey, normalizeAttunement,
  USES_MODES, magicalPropertyUpdate, readEffectChanges, readRarity, stripBuilderDescription, usesFormula, usesLabel, usesSetting, remapChangeKey, resolveUuid, resolveUuidSync, senseKey, statusEffectList,
  rarityForTier, withEffectChanges, writeRarity, initiativeBonusKey, initiativeFormula
} from "./compat.mjs";
import { ItemExportApp, ItemImportApp, exportItemsToFile } from "./portability.mjs";
import { advancementObject as advancementMap, applyNativeAsi, halfAsiHandled, halfAsiIsNative, upgradeHalfAsi } from "./asi.mjs";
import { enhanceSearchableSelects } from "./combo.mjs";
import { refreshItemDescription, ruleSentence, selfSide, withoutProperties } from "./describe.mjs";
import { ItemBuilderHelp, registerHelpMenu } from "./help.mjs";
import { registerTokenSizeHooks } from "./tokensize.mjs";
import { DEFAULT_LIGHT, LIGHT_ACTIVATIONS, lightLine, registerLightHooks, syncLights } from "./light.mjs";
import { DEFAULT_POWER, POWER_ACTIVATIONS, POWER_AREAS, POWER_IGNORES, POWER_RECOVERY, powerLine, readPowers, syncPowers } from "./powers.mjs";
import { applyFightingStyleAdvancement, registerFightingStyleHooks, syncFightingStyles } from "./fstyle.mjs";
import { CLASS_CHOICES, REQUIREMENT_KINDS, REQUIREMENT_PENALTIES, registerRequirementHooks, requirementLine, syncRequirementEffects } from "./requirements.mjs";
import { REACTION_EFFECTS, REACTION_TRIGGERS, reactionSummary, syncReactions } from "./reactions.mjs";
import { ACTIVE_TRIGGERS, CLASS_ABILITY_SUGGESTIONS, RECHARGE_TARGETS, RECHARGE_TRIGGERS, rechargeSummary, registerRechargeHooks, syncRecharges } from "./recharge.mjs";
import { parseDescription, powerFindings } from "./parse.mjs";
import { applyEdits, findStartItem, parseEdits, readActivityEdits, readFormsText, ruleCandidates, splitClauses, normalize as normalizeText } from "./edit.mjs";
import { planForms, registerFormHooks, syncForms } from "./forms.mjs";
import { DEFAULT_BACKGROUND, applyBackgroundAdvancement, backgroundSettings, toolChoices } from "./background.mjs";
import { FEAT_POOLS, FEAT_PACK_LABEL, applyFeatAdvancement, featGrantIsNative, packCollection, publishFeat, publishesToPack, registerFeatHooks, sourceOfCopy, syncFeatGrants } from "./feats.mjs";
import { CASTER_PROGRESSIONS, SCALE_TYPES, SENSE_KEYS, SIZE_KEYS as ORIGIN_SIZES, SPEED_KEYS, applyOriginAdvancement, applySpeciesSystem, applySubclassSystem, featureSettings, featureUuid, originLines, parseScaleText, parseSpecies, parseSubclass, readOrigin, rid as originRid, scaleText, slug, speciesSettings, subclassSettings } from "./origins.mjs";
import {
  DAMAGE_RULES, DEFENSIVE_TRIGGERS, FORMULA_RULES, OFFENSIVE_DAMAGE_RULES, ROLL_TARGETS, RULE_CATEGORIES,
  STATUS_TARGETS, TARGET_DURATIONS, USE_LIMITS, isTargetEffect, MOD_WHO, modRollTargets, modRollTarget, SIZE_COMPARE, SIZE_KEYS, statusChoices, handlingLabel, hasAutomationEffect, participantLabels, triggerOptions, match, registerRuleHooks, ruleDiagnostic,
  itemHasOwnUse, ruleFromComponent, sizeAfter, ruleHandling, syncRuleEffects
} from "./rules.mjs";

const MODULE_VERSION = "1.7.0";
/** Returns every Fighting Style feat (cached), set up at init. */
let fightingStyles = async () => [];
/** Every feat (cached), set up at init. */
let featCatalog = { feats: async () => [], refresh: () => {} };
const { ApplicationV2, DialogV2 } = foundry.applications.api;

const esc = v => foundry.utils.escapeHTML(String(v ?? ""));
const rid = () => foundry.utils.randomID();
/** Item types Describe It can start from ("Make the Rod of Lordly Might, but …"). */
const COPYABLE_TYPES = new Set(["weapon", "equipment", "consumable", "tool", "loot", "container"]);
const cfg = (path, fallback={}) => foundry.utils.getProperty(CONFIG.DND5E ?? {}, path) ?? fallback;
const loc = (raw, fallback="") => game.i18n.localize(raw?.label ?? raw ?? fallback) || fallback;

function selectOptions(obj, selected="", blank=true) {
  const out = blank ? ['<option value="">—</option>'] : [];
  for (const [key, raw] of Object.entries(obj ?? {})) {
    out.push(`<option value="${esc(key)}" ${selected===key?"selected":""}>${esc(loc(raw,key))}</option>`);
  }
  return out.join("");
}

function movementOptions(selected="walk") {
  return selectOptions(cfg("movementTypes", {
    walk:"Walk", fly:"Fly", swim:"Swim", climb:"Climb", burrow:"Burrow"
  }), selected, false);
}

function abilityOptions(selected="str", blank=false) {
  return selectOptions(cfg("abilities", {
    str:{label:"Strength"}, dex:{label:"Dexterity"}, con:{label:"Constitution"},
    int:{label:"Intelligence"}, wis:{label:"Wisdom"}, cha:{label:"Charisma"}
  }), selected, blank);
}

function standardDamageOptions(selected="radiant") {
  const allowed = ["acid","bludgeoning","cold","fire","force","lightning","necrotic","piercing","poison","psychic","radiant","slashing","thunder"];
  const source = cfg("damageTypes",{});
  const filtered = {};
  for (const k of allowed) if (source[k]) filtered[k] = source[k];
  return selectOptions(filtered, selected, false);
}

function conditionOptions(selected="") {
  const choices={};
  for(const condition of statusEffectList()) {
    const id=String(condition.id??condition._id??"").trim();
    if(!id)continue;
    choices[id]=game.i18n.localize(condition.name??condition.label??id)||id;
  }
  if(!Object.keys(choices).length) {
    for(const [id,value] of Object.entries(cfg("conditionTypes",{}))) choices[id]=loc(value,id);
  }
  return `<option value="">Choose a condition…</option>${selectOptions(choices,selected,false)}`;
}

function creatureSubtypeOptions(selected="") {
  const values=new Set(["angel","demon","devil","dinosaur","gith","goblinoid","gnoll","kobold","orc","shapechanger","titan","vampire","yugoloth"]);
  for(const actor of game.actors??[]){const raw=String(actor.system?.details?.type?.subtype??"").trim().toLowerCase();if(raw)values.add(raw);}
  if(selected)values.add(String(selected).trim().toLowerCase());
  const choices=Object.fromEntries([...values].sort((a,b)=>a.localeCompare(b)).map(value=>[value,value.replace(/\b\w/g,c=>c.toUpperCase())]));
  return `<option value="">Any Subtype</option>${selectOptions(choices,String(selected).toLowerCase(),false)}`;
}


/** Uses selection shared by Spell and Reaction components. */
function usesFields(c,i,{recovery}={}){
  const u=usesSetting(c);
  const abilities=Object.fromEntries(Object.entries(cfg("abilities",{})).map(([k,v])=>[k,loc(v,k)]));
  return `<label>Uses<select name="c.${i}.usesMode">${selectOptions(USES_MODES,u.mode,false)}</select></label>
    ${u.mode==="fixed"?`<label>Number of Uses<input type="number" min="1" name="c.${i}.usesCount" value="${esc(u.count)}"></label>`:""}
    ${["ability","profAbility"].includes(u.mode)?`<label>Ability<select name="c.${i}.usesAbility">${selectOptions(abilities,u.ability,false)}</select></label>`:""}
    ${u.mode!=="unlimited"&&recovery?`<label>Recovery<select name="c.${i}.recovery">${selectOptions(recovery,c.recovery&&c.recovery in recovery?c.recovery:"lr",false)}</select></label>`:""}`;
}

/** Mark item source data as Magical. D&D5e clears attunement on items without this property. */
function addMagicalProperty(system){
  if(Array.isArray(system.properties)){ if(!system.properties.includes("mgc"))system.properties.push("mgc"); }
  else if(system.properties instanceof Set) system.properties.add("mgc");
  else if(system.properties&&typeof system.properties==="object") system.properties.mgc=true;
  else system.properties=["mgc"];
}

function creatureMulti(selected=[]) {
  return Object.entries(cfg("creatureTypes",{})).map(([k,v]) =>
    `<option value="${esc(k)}" ${selected.includes(k)?"selected":""}>${esc(loc(v,k))}</option>`
  ).join("");
}

/** Checkboxes for conditions a creature must have (D&D5e conditions plus Bloodied, Concentrating, Raging). */
function statusChecklist(namePrefix, selected=[]) {
  const chosen = new Set((selected ?? []).map(x => String(x).toLowerCase()));
  return `<div class="ib311-check-grid ib97-status-grid">${
    Object.entries(statusChoices()).sort((a,b)=>a[1].localeCompare(b[1])).map(([k,label]) =>
      `<label class="ib311-check-option">
        <input type="checkbox" name="${esc(namePrefix)}.${esc(k)}" ${chosen.has(String(k).toLowerCase()) ? "checked" : ""}>
        <span>${esc(label)}</span>
      </label>`
    ).join("")
  }</div>`;
}

function creatureChecklist(namePrefix, selected=[]) {
  const chosen = new Set((selected ?? []).map(x => String(x).toLowerCase()));
  return `<div class="ib311-check-grid">${
    Object.entries(cfg("creatureTypes",{})).map(([k,v]) =>
      `<label class="ib311-check-option">
        <input type="checkbox" name="${esc(namePrefix)}.${esc(k)}" ${chosen.has(String(k).toLowerCase()) ? "checked" : ""}>
        <span>${esc(loc(v,k))}</span>
      </label>`
    ).join("")
  }</div>`;
}

function skillOptions(selected="acr") {
  return selectOptions(cfg("skills",{}), selected, false);
}

function tierOptions(tiers, selected=1) {
  return tiers.map((t,i)=>`<option value="${i+1}" ${Number(selected)===i+1?"selected":""}>${esc(t.name || `Tier ${i+1}`)}</option>`).join("");
}

/** Read weapon damage (5.3 and 6.0 share the same DamageField shape). */
function weaponDamageFromSystem(system,source=""){
  const base=system?.damage?.base??{};
  const vers=system?.damage?.versatile??{};
  const types=base.types instanceof Set?[...base.types]:Array.isArray(base.types)?base.types:[];
  const props=system?.properties;
  const versatile=props instanceof Set?props.has("ver"):Array.isArray(props)?props.includes("ver"):!!props?.ver;
  return {
    number:base.number?String(base.number):"1",
    denomination:base.denomination?String(base.denomination):"8",
    type:types[0]??"slashing",
    versatile,
    versatileNumber:vers.number?String(vers.number):"",
    versatileDenomination:vers.denomination?String(vers.denomination):"",
    source
  };
}

/** Write builder weapon damage into item source data, keeping any base bonus/scaling. */
function applyWeaponDamage(system,wd){
  if(!wd)return;
  const number=Math.max(1,Math.min(20,Math.floor(Number(wd.number)||1)));
  const denomination=Number(wd.denomination)||8;
  system.damage??={};
  system.damage.base={...(system.damage.base??{}),number,denomination,types:wd.type?[wd.type]:[]};
  system.damage.base.custom={...(system.damage.base.custom??{}),enabled:false};
  if(wd.versatile){
    system.damage.versatile={...(system.damage.versatile??{}),
      number:wd.versatileNumber?Math.max(1,Math.min(20,Math.floor(Number(wd.versatileNumber)))):null,
      denomination:wd.versatileDenomination?Number(wd.versatileDenomination):null};
  }
}

class ItemBuilder5e extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id:"item-builder-5e",
    tag:"form",
    window:{title:"Item Builder 5e",icon:"fa-solid fa-hammer",resizable:true},
    position:{width:1120,height:840},
    classes:["item-builder-5e"]
  };

  constructor(options={}) {
    super(options);
    this.activeTab = "basics";
    this.catalog = { spells:[], weapons:[], armor:[], shields:[], focuses:[], equipment:[], existing:[], fightingStyles:[], feats:[], tools:[], features:[], classes:[] };
    this.catalogLoaded = false;
    // A feat's compendium copy is refreshed from its Items-sidebar original, so edit that instead.
    const source = sourceOfCopy(options.editItem);
    if ( source ) ui.notifications?.info(`Editing "${source.name}" in the Items sidebar; the ${FEAT_PACK_LABEL} copy updates when you save.`);
    this.editItem = source ?? options.editItem ?? null;
    this.describe = { text:"", result:null, open:!this.editItem };
    this.builderData = {
      name:"New Item",
      category:"weapon",
      nativeType:"weapon",
      rarity:"",
      attunement:"",
      value:"0",
      currency:"gp",
      levelRequirement:"",
      featType:"general",
      requirementAbility:"",
      requirementScore:"",
      baseUuid:"",
      enhancementBonus:"0",
      weaponType:"simpleM",
      weaponDamage:{number:"1",denomination:"8",type:"slashing",versatile:false,versatileNumber:"",versatileDenomination:"",source:""},
      armorType:"light",
      focusType:"wizard",
      description:"",
      editingUuid:this.editItem?.uuid ?? "",
      currentTier:1,
      tiers:[
        {id:rid(),name:"Tier 1"},
        {id:rid(),name:"Tier 2"},
        {id:rid(),name:"Tier 3"}
      ],
      progressionNotes:"",
      background:foundry.utils.deepClone(DEFAULT_BACKGROUND),
      species:speciesSettings(),
      subclass:subclassSettings(),
      features:[],
      components:[]
    };

    if (this.editItem) this._hydrateFromItem(this.editItem);
  }

  _hydrateFromItem(item) {
    const ib = foundry.utils.deepClone(item.flags?.[MODULE_ID] ?? {});

    this.builderData.name = item.name ?? this.builderData.name;
    this.builderData.nativeType = item.type ?? this.builderData.nativeType;
    this.builderData.description = ib.description ?? (item.system?.description?.value
      ? withoutProperties(String(item.system.description.value)).replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
      : "");
    // Remember the text as loaded: if it isn't edited, saving keeps the item's own formatted description.
    this._loadedDescription = { text: this.builderData.description, html: withoutProperties(String(item.system?.description?.value ?? "")) };
    this.builderData.rarity = ib.baseRarity ?? readRarity(item.system);
    // Read the stored value: D&D5e blanks the prepared one on items not marked Magical.
    this.builderData.attunement = normalizeAttunement(item._source?.system?.attunement ?? item.system?.attunement, item._source?.system?.attuned ?? item.system?.attuned).attunement;
    this.builderData.value = String(item.system?.price?.value ?? item.system?.price ?? 0);
    this.builderData.currency = String(item.system?.price?.denomination ?? "gp");
    this.builderData.levelRequirement = String(item.system?.prerequisites?.level ?? "");
    const nativeFeatSubtype=String(item.system?.type?.subtype??item.system?.type?.value??"");
    this.builderData.featType=ib.featType??(["origin","general","fightingStyle","epicBoon"].includes(nativeFeatSubtype)?nativeFeatSubtype:"general");
    this.builderData.requirementAbility = String(ib.requirementAbility ?? "");
    this.builderData.requirementScore = String(ib.requirementScore ?? "");
    this.builderData.editingUuid = item.uuid;
    this.builderData.progressionNotes = String(ib.progressionNotes ?? "");

    if (ib.background || item.type === "background") this.builderData.background = backgroundSettings(ib.background ?? { wealth: String(item.system?.wealth ?? "") });
    if (item.type === "race" || item.type === "subclass") {
      const kind = item.type === "race" ? "species" : "subclass";
      if (ib.features) {
        if (kind === "species") this.builderData.species = speciesSettings(ib.species);
        else this.builderData.subclass = subclassSettings(ib.subclass);
        this.builderData.features = featureSettings(ib.features, { kind });
      } else {
        // Made elsewhere (D&D5e's own, or by hand): read its advancement, and replace it on save.
        const read = readOrigin(item.toObject?.() ?? item);
        if (read.species) this.builderData.species = read.species;
        if (read.subclass) this.builderData.subclass = read.subclass;
        this.builderData.features = read.features;
        this.builderData.replaceAdvancement = read.importedIds;
      }
    }
    const cat = ib.category ?? ({ background: "background", race: "species", subclass: "subclass" })[item.type];
    if (cat==="shield") {this.builderData.category="armor";this.builderData.armorType="shield";}
    else if (cat) this.builderData.category = cat;
    else if (item.type === "weapon") this.builderData.category = "weapon";
    else if (item.type === "equipment") {
      const armorType = String(item.system?.armor?.type ?? "").toLowerCase();
      const name = String(item.name ?? "").toLowerCase();
      if (armorType === "shield" || name === "shield" || name.endsWith(" shield")) {this.builderData.category="armor";this.builderData.armorType="shield";}
      else if (armorType) this.builderData.category = "armor";
      else if (
        name.includes("arcane focus") ||
        name.includes("druidic focus") ||
        name.includes("holy symbol") ||
        name.includes("component pouch") ||
        name.includes("spellcasting focus")
      ) this.builderData.category = "focus";
      else this.builderData.category = "equipment";
    } else this.builderData.category = item.type ?? "equipment";

    this.builderData.baseUuid = ib.baseUuid ?? "";
    this.builderData.weaponType = ib.weaponType ?? this.builderData.weaponType;
    this.builderData.armorType = cat==="shield"?"shield":(ib.armorType ?? this.builderData.armorType);
    const oldFocus={arcane:"wizard",druidic:"druid",holy:"cleric",component:"wizard"};
    this.builderData.focusType = oldFocus[ib.focusType] ?? ib.focusType ?? this.builderData.focusType;
    if (item.type === "weapon") {
      this.builderData.weaponDamage = weaponDamageFromSystem(item.system, ib.baseUuid ?? "");
    }
    this.builderData.enhancementBonus = String(
      ib.enhancementBonus ??
      (item.type === "weapon" ? item.system?.magicalBonus : item.system?.armor?.magicalBonus) ??
      0
    );

    if (Array.isArray(ib.tiers) && ib.tiers.length) {
      this.builderData.tiers = foundry.utils.deepClone(ib.tiers);
    }
    this.builderData.currentTier = Number(ib.currentTier ?? 1) || 1;

    if (Array.isArray(ib.components)) {
      this.builderData.components = foundry.utils.deepClone(ib.components);
    }
  }

  async _loadCatalog() {
    if (this.catalogLoaded) return;

    const buckets = {
      spells: new Map(),
      weapons: new Map(),
      armor: new Map(),
      shields: new Map(),
      focuses: new Map(),
      equipment: new Map(),
      existing: new Map(),
      features: new Map(),
      classes: new Map()
    };

    const normalizeName = name => String(name ?? "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[’‘]/g, "'")
      .replace(/[,.;:]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

    const looksMagicalByName = name => {
      const n = normalizeName(name);
      return (
        /(?:^|\s)\+\s*[1-9]\d*(?:\s|$)/.test(n) ||
        /(?:^|\s)[+-][1-9]\d*(?:\s|$)/.test(n) ||
        /\bof\s+[a-z]/.test(n) ||
        /\b(?:flame tongue|frost brand|vicious|warning|dragon slayer|giant slayer|vorpal|dancing|defender|holy avenger|sun blade)\b/.test(n)
      );
    };

    const isMundaneBase = e => {
      const rarity = String(readRarity(e.system) ?? "").trim().toLowerCase();
      const magicalBonus = Number(foundry.utils.getProperty(e, "system.magicalBonus") ?? 0) || 0;
      const attunement = normalizeAttunement(foundry.utils.getProperty(e, "system.attunement")).attunement;

      if (rarity && !["none", "mundane"].includes(rarity)) return false;
      if (magicalBonus !== 0) return false;
      if (attunement === "required") return false;

      // Some module/legacy packs do not expose rarity/magicalBonus in their index.
      // Keep obvious enchanted variants out of Base Item selectors anyway.
      if (looksMagicalByName(e.name)) return false;

      return true;
    };

    const packRank = pack => {
      const collection = String(pack.collection ?? "").toLowerCase();
      const packageName = String(pack.metadata?.packageName ?? pack.metadata?.package ?? "").toLowerCase();
      const label = String(pack.metadata?.label ?? pack.title ?? "").toLowerCase();

      let score = 0;
      if (packageName === "dnd5e" || collection.startsWith("dnd5e.")) score += 1000;
      if (
        collection.includes("24") ||
        label.includes("2024") ||
        label.includes("phb 2024") ||
        label.includes("player's handbook 2024")
      ) score += 500;
      if (collection.includes("spells24")) score += 300;
      if (collection.includes("items24")) score += 300;
      if (collection.includes("equipment24")) score += 300;
      if (collection.includes("srd") || label.includes("srd")) score -= 100;
      if (collection === "world") score -= 2000;
      if (label.includes("2014") || collection.includes("2014")) score -= 150;
      return score;
    };

    const canonicalKey = (bucket, entry, raw) => {
      if (bucket === "spells") return `${entry.type}|${normalizeName(entry.name)}`;

      const baseItem = String(foundry.utils.getProperty(raw, "system.baseItem") ?? "").trim().toLowerCase();
      if (baseItem) return `${entry.type}|base:${baseItem}`;

      // After filtering magical variants, punctuation-normalized names are a safe fallback.
      return `${entry.type}|name:${normalizeName(entry.name)}`;
    };

    const addPreferred = (bucket, entry, pack, raw) => {
      const key = canonicalKey(bucket, entry, raw);
      const candidate = {
        ...entry,
        _rank: packRank(pack),
        _pack: pack.collection,
        _packLabel: pack.metadata?.label ?? pack.title ?? pack.collection
      };
      const existing = buckets[bucket].get(key);
      if (!existing || candidate._rank > existing._rank) buckets[bucket].set(key, candidate);
    };

    for (const pack of game.packs.filter(p => p.documentName === "Item")) {
      let index;
      try {
        index = await pack.getIndex({
          fields: [
            "name",
            "type",
            "img",
            "system.type.value",
            "system.type",
            "system.weaponType",
            "system.armor.type",
            "system.baseItem",
            "system.rarity",
            "system.rarities",
            "system.magicalBonus",
            "system.attunement",
            "system.properties",
            "system.identifier"
          ]
        });
      } catch (_) {
        try { index = await pack.getIndex(); }
        catch (_) { continue; }
      }

      for (const e of index) {
        const uuid = `Compendium.${pack.collection}.Item.${e._id}`;
        const entry = { uuid, name:e.name, type:e.type, img:e.img };
        const lower = normalizeName(e.name);

        if (e.type === "spell") {
          addPreferred("spells", entry, pack, e);
          continue;
        }

        // Species traits and class features, for species and subclasses to grant; classes, for subclasses to belong to.
        if (e.type === "feat" && ["race","class"].includes(foundry.utils.getProperty(e, "system.type.value"))) {
          buckets.features.set(uuid, { ...entry, kind: foundry.utils.getProperty(e, "system.type.value"), source: pack.metadata?.label ?? pack.collection, _rank: 0 });
          continue;
        }
        if (e.type === "class") {
          const id = String(foundry.utils.getProperty(e, "system.identifier") || slug(e.name));
          const prev = buckets.classes.get(id), rank = packRank(pack);
          if (!prev || rank > prev._rank) buckets.classes.set(id, { identifier: id, name: e.name, uuid, _rank: rank });
          continue;
        }

        // Base item selectors should contain physical/mundane bases, not +1/+2/+3
        // or named magic-item variants. Those go to Describe It's "start from an existing item" list.
        if (!isMundaneBase(e)) {
          if (COPYABLE_TYPES.has(e.type)) {
            const key = `existing|${normalizeName(e.name)}`;
            const cand = { ...entry, _rank: packRank(pack), _pack: pack.collection, _packLabel: pack.metadata?.label ?? pack.collection };
            const prev = buckets.existing.get(key);
            if (!prev || cand._rank > prev._rank) buckets.existing.set(key, cand);
          }
          continue;
        }

        if (e.type === "weapon") {
          // Monster attacks (Ram, Thunderbolt, Chain…) and natural weapons are not bases for a magic weapon.
          const wType=String(foundry.utils.getProperty(e,"system.type.value")??"").toLowerCase();
          if (["natural","siege"].includes(wType) || /monster/i.test(pack.collection ?? "") || /^unarmed strike$/i.test(e.name ?? "")) continue;
          const props=foundry.utils.getProperty(e,"system.properties");
          const reach=Array.from(props instanceof Set?props:(Array.isArray(props)?props:Object.keys(props??{}).filter(k=>props[k]))).includes("rch");
          addPreferred("weapons", {...entry,reach}, pack, e);
          continue;
        }

        if (e.type === "equipment") {
          const armorType = String(
            foundry.utils.getProperty(e, "system.armor.type") ??
            foundry.utils.getProperty(e, "system.type.value") ??
            "").toLowerCase();
          const isShield=armorType==="shield"||lower==="shield"||lower.endsWith(" shield");
          const isArmor=["light","medium","heavy"].includes(armorType);
          const isFocus=
            lower.includes("arcane focus") ||
            lower.includes("druidic focus") ||
            lower.includes("holy symbol") ||
            lower.includes("component pouch") ||
            lower.includes("spellcasting focus") ||
            lower.includes("focus");

          if(isShield)addPreferred("shields",{...entry,armorType:"shield"},pack,e);
          else if(isArmor)addPreferred("armor",{...entry,armorType},pack,e);
          else if(isFocus)addPreferred("focuses",{...entry,focusClasses:this._focusClasses(lower,armorType)},pack,e);
          else addPreferred("equipment",entry,pack,e);
          continue;
        }

        if (e.type === "tool") {
          const toolType=String(foundry.utils.getProperty(e,"system.type.value")??"").toLowerCase();
          if (
            lower.includes("focus") ||
            lower.includes("holy symbol") ||
            lower.includes("component pouch") ||
            lower.includes("instrument") ||
            lower.includes("lute") || lower.includes("lyre") || lower.includes("flute") ||
            lower.includes("artisan") || lower.includes("thieves") || ["music","art"].includes(toolType)
          ) {
            addPreferred("focuses",{...entry,focusClasses:this._focusClasses(lower,toolType)},pack,e);
          } else {
            addPreferred("equipment",entry,pack,e);
          }
        }
      }
    }

    // World spells (for example, spells created by an Item Builder import) fill gaps
    // when no compendium copy of the same spell exists.
    for (const spell of game.items?.filter(i => i.type === "spell") ?? []) {
      addPreferred("spells", { uuid: spell.uuid, name: spell.name, type: spell.type, img: spell.img },
        { collection: "world", metadata: { label: "World" }, title: "World" }, spell);
    }

    // Items in the world (magic items made by hand or by Item Builder) can be started from too.
    for (const item of game.items?.filter(i => COPYABLE_TYPES.has(i.type)) ?? []) {
      const key = `existing|${normalizeName(item.name)}`;
      if (!buckets.existing.has(key)) buckets.existing.set(key, { uuid: item.uuid, name: item.name, type: item.type, img: item.img, _rank: -2000 });
    }

    for (const item of game.items?.filter(i => i.type === "feat" && ["race","class"].includes(i.system?.type?.value)) ?? [])
      buckets.features.set(item.uuid, { uuid: item.uuid, name: item.name, type: item.type, img: item.img, kind: item.system.type.value, source: "World", _rank: 0 });
    for (const item of game.items?.filter(i => i.type === "class") ?? []) {
      const id = String(item.system?.identifier || slug(item.name));
      if (!buckets.classes.has(id)) buckets.classes.set(id, { identifier: id, name: item.name, uuid: item.uuid, _rank: -2000 });
    }

    const finish = map => [...map.values()]
      .map(({_rank, _pack, _packLabel, ...entry}) => entry)
      .sort((a,b) => a.name.localeCompare(b.name, undefined, {sensitivity:"base"}));

    this.catalog.spells = finish(buckets.spells);
    this.catalog.weapons = finish(buckets.weapons);
    this.catalog.armor = finish(buckets.armor);
    this.catalog.shields = finish(buckets.shields);
    this.catalog.focuses = finish(buckets.focuses);
    this.catalog.equipment = finish(buckets.equipment);
    this.catalog.existing = finish(buckets.existing);
    this.catalog.features = finish(buckets.features);
    // The 2024 rules' classes, then any other class in the world's compendiums.
    const classes = new Map(Object.entries(CLASS_CHOICES).map(([identifier, name]) => [identifier, { identifier, name }]));
    for (const c of buckets.classes.values()) if (!classes.has(c.identifier)) classes.set(c.identifier, { identifier: c.identifier, name: c.name });
    this.catalog.classes = [...classes.values()].sort((a, b) => a.name.localeCompare(b.name));
    try { this.catalog.fightingStyles = await fightingStyles(); } catch { this.catalog.fightingStyles = []; }
    try { this.catalog.feats = await featCatalog.feats(); } catch { this.catalog.feats = []; }
    try { this.catalog.tools = await toolChoices(); } catch { this.catalog.tools = []; }

    this.catalogLoaded = true;
  }

  /** Pre-fill weapon damage from the chosen base weapon whenever the base changes. */
  async _syncWeaponDamageFromBase(){
    const b=this.builderData;
    if(b.category!=="weapon"||!b.baseUuid||b.weaponDamage?.source===b.baseUuid)return;
    const base=await resolveUuid(b.baseUuid);
    if(base?.type!=="weapon")return;
    b.weaponDamage=weaponDamageFromSystem(base.system,b.baseUuid);
  }

  _focusClasses(name,type=""){
    const out=new Set(),text=`${name} ${type}`.toLowerCase();
    if(text.includes("component pouch"))for(const c of ["artificer","bard","cleric","druid","paladin","ranger","sorcerer","warlock","wizard"])out.add(c);
    if(text.includes("arcane"))for(const c of ["sorcerer","warlock","wizard"])out.add(c);
    if(text.includes("druid"))for(const c of ["druid","ranger"])out.add(c);
    if(text.includes("holy symbol"))for(const c of ["cleric","paladin"])out.add(c);
    if(/instrument|lute|lyre|flute|music/.test(text))out.add("bard");
    if(/artisan|thieves|art\b/.test(text))out.add("artificer");
    if(!out.size)out.add("other");
    return [...out];
  }

  _catalogOptions(entries, selected="", placeholder="Choose a base item…") {
    const out = [`<option value="">${esc(placeholder)}</option>`];
    // De-duplication may hide the exact copy an existing item references (another
    // pack, a world copy, or a spell re-linked by import). Keep it selectable so a
    // save never silently clears the reference.
    if (selected && !entries.some(e => e.uuid === selected)) {
      const doc = resolveUuidSync(selected);
      out.push(`<option value="${esc(selected)}" selected>${esc(doc?.name ?? "Current selection (unavailable)")}</option>`);
    }
    let last = "";
    for (const e of entries) {
      const first = e.name?.[0]?.toUpperCase() ?? "#";
      if (first !== last) last = first;
      out.push(`<option value="${esc(e.uuid)}" ${selected===e.uuid?"selected":""}>${esc(e.name)}</option>`);
    }
    return out.join("");
  }

  async _renderHTML() {
    await this._loadCatalog();
    await this._syncWeaponDamageFromBase();
    const root=document.createElement("div");
    root.className="ib33-root";
    root.innerHTML=this._html();
    return root;
  }

  _replaceHTML(result, content) { content.replaceChildren(result); }

  _onRender(context, options) {
    super._onRender(context, options);
    const el=this.element;

    el.querySelector("[data-open-help]")?.addEventListener("click",e=>{e.preventDefault();ItemBuilderHelp.open(this._helpSection());});
    el.querySelectorAll("[data-tab]").forEach(btn=>btn.addEventListener("click",e=>{
      e.preventDefault(); this._capture(); this.activeTab=e.currentTarget.dataset.tab; this.render({force:true});
    }));

    // Long lists (base items, spells) open as dropdowns with a search field inside.
    enhanceSearchableSelects(el);

    el.querySelectorAll("input:not(.ib92-combo input),select,textarea").forEach(n=>{
      n.addEventListener("input",()=>{this._capture();this._refreshPreview();this._refreshHandling();});
      n.addEventListener("change",()=>{this._capture();this._refreshPreview();this._refreshHandling();});
    });

    el.querySelector("[name='category']")?.addEventListener("change",()=>{
      this._capture();
      const cat=this.builderData.category;
      this.builderData.nativeType = cat==="weapon" ? "weapon" : ["armor","focus","equipment"].includes(cat) ? "equipment" : cat==="species" ? "race" : cat;
      this.builderData.baseUuid="";
      this.render({force:true});
    });

    el.querySelector("[name='baseUuid']")?.addEventListener("change",()=>{
      this._capture();
      if(this.builderData.category==="weapon")this.render({force:true});
    });

    for(const name of ["armorType","focusType"]){
      el.querySelector(`[name='${name}']`)?.addEventListener("change",()=>{this._capture();this.builderData.baseUuid="";this.render({force:true});});
    }
    el.querySelector("[name='requirementAbility']")?.addEventListener("change",()=>{this._capture();this.render({force:true});});
    el.querySelectorAll('input[name^="bg.ability."]').forEach(n=>n.addEventListener("change",()=>{this._capture();this.render({force:true});}));

    el.querySelectorAll('select[name$=".effect"]').forEach(sel=>sel.addEventListener("change",()=>{
      this._capture();
      this.render({force:true});
    }));
    el.querySelectorAll('select[name$=".rollTarget"],select[name$=".appliesTo"],select[name$=".rollWho"],select[name$=".modSign"],select[name$=".useLimit"]').forEach(sel=>sel.addEventListener("change",()=>{this._capture();this.render({force:true});}));
    el.querySelectorAll('select[name$=".reactionEffect"],select[name$=".trigger"],select[name$=".usesMode"],select[name$=".sizeMode"],select[name$=".requireKind"],select[name$=".penalty"],select[name$=".mode"],select[name$=".poolType"],select[name$=".bonusMode"],select[name$=".target"],select[name$=".sizeCompare"]').forEach(sel=>sel.addEventListener("change",()=>{this._capture();this.render({force:true});}));
    el.querySelectorAll('select[name$=".selectionMode"]').forEach(sel=>sel.addEventListener("change",()=>{this._capture();this.render({force:true});}));
    el.querySelectorAll('select[name^="c."][name$=".area"],select[name^="c."][name$=".saveAbility"]').forEach(sel=>sel.addEventListener("change",()=>{this._capture();this.render({force:true});}));

    el.querySelector(".ib94-describe")?.addEventListener("toggle",e=>{this.describe.open=e.currentTarget.open;});
    el.querySelector("[data-describe-read]")?.addEventListener("click",e=>{
      e.preventDefault(); this._capture();
      if(!this.describe.text.trim())return ui.notifications.warn("Write or paste a description first.");
      try{this.describe.result=["species","subclass"].includes(this.builderData.category)?this._readOrigin(this.describe.text):(this._readEditRequest(this.describe.text)??this._readButtonRequest(this.describe.text)??parseDescription(this.describe.text,this._describeContext()));}
      catch(err){console.error(`${MODULE_ID} | Describe It failed`,err);return ui.notifications.error("Item Builder couldn't read that description. See the console (F12) for details.");}
      if(!this.describe.result.findings.length)ui.notifications.info("Item Builder didn't recognize any rules in that description. Try wording like “resistance to fire damage” or “cast Misty Step once per long rest”.");
      this.render({force:true});
    });
    el.querySelector("[data-describe-apply]")?.addEventListener("click",async e=>{e.preventDefault();this._capture();await this._applyDescribe();this.render({force:true});});
    el.querySelector("[data-describe-clear]")?.addEventListener("click",e=>{e.preventDefault();this._capture();this.describe.result=null;this.render({force:true});});

    // Species and subclass: traits / features, choices, scale values, always-prepared spells.
    const redo=fn=>e=>{e.preventDefault();this._capture();fn(e.currentTarget);this.render({force:true});};
    const kindOf=()=>this.builderData.category==="subclass"?"subclass":"species";
    el.querySelectorAll("[data-feature-add]").forEach(btn=>btn.addEventListener("click",redo(t=>{
      const b=this.builderData, rows=b.features=featureSettings(b.features,{kind:kindOf()});
      const level=kindOf()==="subclass"?(rows.at(-1)?.level??3):0;
      rows.push(t.dataset.featureAdd==="choice"?{kind:"choice",id:originRid(),level,name:"",count:1,options:[{id:originRid(),name:"",text:"",uuid:""},{id:originRid(),name:"",text:"",uuid:""}]}:{kind:"feature",id:originRid(),level,name:"",text:"",uuid:""});
    })));
    el.querySelectorAll("[data-option-add]").forEach(btn=>btn.addEventListener("click",redo(t=>{
      const f=this.builderData.features[Number(t.dataset.optionAdd)]; if(f?.kind==="choice")f.options.push({id:originRid(),name:"",text:"",uuid:""});
    })));
    el.querySelectorAll("[data-feature-remove]").forEach(btn=>btn.addEventListener("click",redo(t=>{
      const [i,j]=t.dataset.featureRemove.split(".").map(Number); const rows=this.builderData.features;
      if(Number.isInteger(j))rows[i]?.options?.splice(j,1); else rows.splice(i,1);
    })));
    el.querySelectorAll("[data-feature-pick]").forEach(sel=>sel.addEventListener("change",redo(()=>{})));
    el.querySelector("[data-scale-add]")?.addEventListener("click",redo(()=>{const sc=this.builderData.subclass=subclassSettings(this.builderData.subclass);sc.scales.push({id:originRid(),title:"",identifier:"",type:"number",values:{}});}));
    el.querySelectorAll("[data-scale-remove]").forEach(btn=>btn.addEventListener("click",redo(t=>{this.builderData.subclass.scales.splice(Number(t.dataset.scaleRemove),1);})));
    el.querySelector("[data-spells-add]")?.addEventListener("click",redo(()=>{const sc=this.builderData.subclass=subclassSettings(this.builderData.subclass);sc.spells.push({id:originRid(),level:sc.spells.length?Math.min(20,sc.spells.at(-1).level+2):3,uuids:[]});}));
    el.querySelectorAll("[data-spells-remove]").forEach(btn=>btn.addEventListener("click",redo(t=>{this.builderData.subclass.spells.splice(Number(t.dataset.spellsRemove),1);})));
    el.querySelectorAll("[data-spell-remove]").forEach(btn=>btn.addEventListener("click",redo(t=>{const [i,u]=t.dataset.spellRemove.split("|");const x=this.builderData.subclass.spells[Number(i)];if(x)x.uuids=x.uuids.filter(y=>y!==u);})));
    el.querySelectorAll('select[name^="sc.spells."][name$=".add"]').forEach(sel=>sel.addEventListener("change",redo(t=>{const x=this.builderData.subclass.spells[Number(t.name.split(".")[2])];if(x&&t.value&&!x.uuids.includes(t.value))x.uuids.push(t.value);})));
    el.querySelector('[name="sc.progression"]')?.addEventListener("change",redo(()=>{}));
    el.querySelectorAll('select[name^="sc.scale."][name$=".type"]').forEach(sel=>sel.addEventListener("change",redo(()=>{})));

    el.querySelectorAll('select[name$=".poolAdd"]').forEach(sel=>sel.addEventListener("change",e=>{
      this._capture();
      const i=Number(e.currentTarget.name.split(".")[1]); const c=this.builderData.components[i]; const u=e.currentTarget.value;
      if(c&&u&&!(c.poolUuids??=[]).includes(u))c.poolUuids.push(u);
      this.render({force:true});
    }));
    el.querySelectorAll("[data-pool-remove]").forEach(btn=>btn.addEventListener("click",e=>{
      e.preventDefault(); this._capture();
      const [i,u]=e.currentTarget.dataset.poolRemove.split("|"); const c=this.builderData.components[Number(i)];
      if(c)c.poolUuids=(c.poolUuids??[]).filter(x=>x!==u);
      this.render({force:true});
    }));

    el.querySelectorAll("[data-add-component]").forEach(btn=>btn.addEventListener("click",e=>{
      e.preventDefault(); this._capture(); this._addComponent(e.currentTarget.dataset.addComponent); this.render({force:true});
    }));

    el.querySelectorAll("[data-remove-component]").forEach(btn=>btn.addEventListener("click",e=>{
      e.preventDefault(); this._capture(); this.builderData.components.splice(Number(e.currentTarget.dataset.removeComponent),1); this.render({force:true});
    }));

    el.querySelector("[data-add-tier]")?.addEventListener("click",e=>{
      e.preventDefault(); this._capture();
      this.builderData.tiers.push({id:rid(),name:`Tier ${this.builderData.tiers.length+1}`});
      this.render({force:true});
    });

    el.querySelectorAll("[data-remove-tier]").forEach(btn=>btn.addEventListener("click",e=>{
      e.preventDefault(); this._capture();
      if (this.builderData.tiers.length<=1) return ui.notifications.warn("An item must have at least one tier.");
      this.builderData.tiers.splice(Number(e.currentTarget.dataset.removeTier),1);
      this.builderData.currentTier=Math.min(this.builderData.currentTier,this.builderData.tiers.length);
      this.builderData.components.forEach(c=>c.tier=Math.min(Number(c.tier)||1,this.builderData.tiers.length));
      this.render({force:true});
    }));

    el.querySelector("[data-open-export]")?.addEventListener("click",e=>{e.preventDefault();new ItemExportApp().render({force:true});});
    el.querySelector("[data-open-import]")?.addEventListener("click",e=>{e.preventDefault();new ItemImportApp().render({force:true});});
    el.querySelector("[data-export-current]")?.addEventListener("click",async e=>{
      e.preventDefault();
      if(this.editItem)await exportItemsToFile([this.editItem]);
    });

    el.querySelector("[data-create]")?.addEventListener("click",async e=>{
      e.preventDefault(); this._capture(); await this._createItem();
    });

    this._refreshPreview();
  }

  _capture() {
    const el=this.element;
    if(!el)return;
    const v=n=>el.querySelector(`[name="${CSS.escape(n)}"]`)?.value;
    const checked=n=>el.querySelector(`[name="${CSS.escape(n)}"]`)?.checked;
    const multi=n=>[...(el.querySelector(`[name="${CSS.escape(n)}"]`)?.selectedOptions??[])].map(o=>o.value);

    const b=this.builderData;
    b.name=v("name")??b.name; b.category=v("category")??b.category;
    b.rarity=v("rarity")??b.rarity; b.attunement=v("attunement")??b.attunement;
    b.value=v("value")??b.value; b.currency=v("currency")??b.currency;
    b.levelRequirement=v("levelRequirement")??b.levelRequirement;
    b.featType=v("featType")??b.featType;
    b.requirementAbility=v("requirementAbility")??b.requirementAbility;b.requirementScore=v("requirementScore")??b.requirementScore;
    b.baseUuid=v("baseUuid")??b.baseUuid; b.enhancementBonus=v("enhancementBonus")??b.enhancementBonus; b.weaponType=v("weaponType")??b.weaponType;
    b.armorType=v("armorType")??b.armorType; b.focusType=v("focusType")??b.focusType;
    if(b.weaponDamage){
      const wd=b.weaponDamage;
      wd.number=v("weaponDamage.number")??wd.number; wd.denomination=v("weaponDamage.denomination")??wd.denomination;
      wd.type=v("weaponDamage.type")??wd.type;
      wd.versatileNumber=v("weaponDamage.versatileNumber")??wd.versatileNumber;
      wd.versatileDenomination=v("weaponDamage.versatileDenomination")??wd.versatileDenomination;
    }
    b.description=v("description")??b.description;
    if(el.querySelector('[name="bg.wealth"]')){
      const bg=b.background=backgroundSettings(b.background);
      const keys=Object.keys(cfg("abilities",{}));
      bg.abilities=keys.filter(k=>checked(`bg.ability.${k}`));
      bg.skills=[v("bg.skill.0")??"",v("bg.skill.1")??""];
      bg.tool=v("bg.tool")??bg.tool; bg.featUuid=v("bg.featUuid")??bg.featUuid; bg.wealth=v("bg.wealth")??bg.wealth;
      bg.languages=!!checked("bg.languages");
    }
    if(el.querySelector('[name="sp.type"]')){
      const sp=b.species=speciesSettings(b.species);
      sp.creatureType=v("sp.type")??sp.creatureType; sp.subtype=v("sp.subtype")??sp.subtype; sp.sizeHint=v("sp.sizeHint")??sp.sizeHint;
      const sizes=ORIGIN_SIZES.filter(k=>checked(`sp.size.${k}`)); sp.sizes=sizes.length?sizes:sp.sizes;
      for(const k of SPEED_KEYS)sp.speeds[k]=v(`sp.speed.${k}`)??sp.speeds[k];
      for(const k of SENSE_KEYS)sp.senses[k]=v(`sp.sense.${k}`)??sp.senses[k];
      sp.hover=!!checked("sp.hover");
    }
    if(el.querySelector('[name="sc.class"]')){
      const sc=b.subclass=subclassSettings(b.subclass);
      sc.classIdentifier=v("sc.class")??sc.classIdentifier;
      sc.spellcasting.progression=v("sc.progression")??sc.spellcasting.progression;
      sc.spellcasting.ability=v("sc.ability")??sc.spellcasting.ability;
      sc.scales.forEach((x,i)=>{x.title=v(`sc.scale.${i}.title`)??x.title;x.identifier=v(`sc.scale.${i}.identifier`)??x.identifier;x.type=v(`sc.scale.${i}.type`)??x.type;
        const t=v(`sc.scale.${i}.values`);if(t!==undefined)x.values=parseScaleText(t);});
      sc.spells.forEach((x,i)=>{x.level=Number(v(`sc.spells.${i}.level`)??x.level)||x.level;});
    }
    if(el.querySelector("[data-features]")){
      const kind=b.category==="subclass"?"subclass":"species";
      b.features=featureSettings(b.features,{kind});
      const one=(f,p)=>{f.name=v(`${p}.name`)??f.name;f.text=v(`${p}.text`)??f.text;f.uuid=v(`${p}.uuid`)??f.uuid;};
      b.features.forEach((f,i)=>{
        if(kind==="subclass")f.level=Math.max(1,Math.min(20,Number(v(`f.${i}.level`)??f.level)||3));
        if(f.kind==="choice"){f.name=v(`f.${i}.name`)??f.name;f.count=Math.max(1,Number(v(`f.${i}.count`)??f.count)||1);f.options.forEach((o,j)=>one(o,`f.${i}.o.${j}`));}
        else one(f,`f.${i}`);
      });
    }
    this.describe.text=v("describeText")??this.describe.text;
    b.currentTier=Number(v("currentTier")??b.currentTier)||1;

    b.tiers.forEach((t,i)=>{t.name=v(`tier.${i}.name`)??t.name;t.gmNote=v(`tier.${i}.gmNote`)??t.gmNote??"";if(i>0)t.rarity=v(`tier.${i}.rarity`)??t.rarity??"";});
    b.progressionNotes=v("progressionNotes")??b.progressionNotes??"";

    b.components.forEach((c,i)=>{
      c.name=v(`c.${i}.name`)??c.name;
      c.tier=Number(v(`c.${i}.tier`)??c.tier)||1;
      c.activation=v(`c.${i}.activation`)??c.activation;
      if(c.type==="movement"){c.movementType=v(`c.${i}.movementType`)??c.movementType;c.mode=v(`c.${i}.mode`)??c.mode;c.value=v(`c.${i}.value`)??c.value}
      if(c.type==="sense"){c.sense=v(`c.${i}.sense`)??c.sense;c.mode=v(`c.${i}.mode`)??c.mode;c.value=v(`c.${i}.value`)??c.value}
      if(c.type==="ability"){c.ability=v(`c.${i}.ability`)??c.ability;c.mode=v(`c.${i}.mode`)??c.mode;c.value=v(`c.${i}.value`)??c.value}
      if(c.type==="halfAsi"){
        c.selectionMode=v(`c.${i}.selectionMode`)??c.selectionMode;
        c.ability=v(`c.${i}.ability`)??c.ability;
        const abilityKeys=Object.keys(cfg("abilities",{}));
        if(abilityKeys.some(k=>checked(`c.${i}.allowedAbility.${k}`)!==undefined))c.allowedAbilities=abilityKeys.filter(k=>checked(`c.${i}.allowedAbility.${k}`));
      }
      if(c.type==="reference")c.text=v(`c.${i}.text`)??c.text;
      if(c.type==="power"){
        for(const k of Object.keys(DEFAULT_POWER))if(k!=="name"&&k!=="text")c[k]=v(`c.${i}.${k}`)??c[k];
      }
      if(c.type==="light"){
        for(const k of ["bright","dim","color","animation","activation"])c[k]=v(`c.${i}.${k}`)??c[k];
        const so=checked(`c.${i}.startOn`); if(so!==undefined)c.startOn=so;
      }
      if(c.type==="fightingStyle"){
        c.mode=v(`c.${i}.mode`)??c.mode; c.styleUuid=v(`c.${i}.styleUuid`)??c.styleUuid;
        const all=this.catalog.fightingStyles??[];
        if(all.some(st=>checked(`c.${i}.pool.${st.uuid}`)!==undefined))c.poolUuids=all.filter(st=>checked(`c.${i}.pool.${st.uuid}`)).map(st=>st.uuid);
      }
      if(c.type==="grantFeat"){
        c.mode=v(`c.${i}.mode`)??c.mode; c.featUuid=v(`c.${i}.featUuid`)??c.featUuid; c.poolType=v(`c.${i}.poolType`)??c.poolType;
      }
      if(c.type==="initiative"){
        for(const k of ["bonusMode","value","ability"])c[k]=v(`c.${i}.${k}`)??c[k];
        const adv=checked(`c.${i}.advantage`); if(adv!==undefined)c.advantage=adv;
      }
      if(c.type==="requirement"){
        for(const k of ["requireKind","ability","minimum","penalty","penaltyAbility","formula","damageType","text"])c[k]=v(`c.${i}.${k}`)??c[k];
        const b2=checked(`c.${i}.blocks`); if(b2!==undefined)c.blocks=b2;
        const ck=Object.keys(CLASS_CHOICES); if(ck.some(k=>checked(`c.${i}.class.${k}`)!==undefined))c.classes=ck.filter(k=>checked(`c.${i}.class.${k}`));
      }
      if(c.type==="reaction"){
        for(const k of ["trigger","triggerText","reactionEffect","formula","damageType","saveAbility","saveDC","onSave","usesMode","usesCount","usesAbility","recovery","text"])c[k]=v(`c.${i}.${k}`)??c[k];
      }
      if(c.type==="recharge"){
        for(const k of ["target","featureName","slotLevel","amount","trigger","usesMode","usesCount","usesAbility","recovery","activation"])c[k]=v(`c.${i}.${k}`)??c[k];
        for(const k of ["all","onlyIfEmpty","thisItemOnly"]){const x=checked(`c.${i}.${k}`); if(x!==undefined)c[k]=x;}
      }
      if(c.type==="spell"){
        c.spellUuid=v(`c.${i}.spellUuid`)??c.spellUuid;
        const displayInSpellbook=checked(`c.${i}.displayInSpellbook`);
        if(displayInSpellbook!==undefined)c.displayInSpellbook=displayInSpellbook;
        c.castingAbility=v(`c.${i}.castingAbility`)??c.castingAbility;
        c.level=v(`c.${i}.level`)??c.level;
        for(const k of ["usesMode","usesCount","usesAbility"])c[k]=v(`c.${i}.${k}`)??c[k];
        c.recovery=v(`c.${i}.recovery`)??c.recovery;
      }
      if(c.type==="conditional"){
        const creatureKeys=Object.keys(cfg("creatureTypes",{}));
        if(creatureKeys.some(k=>checked(`c.${i}.sourceType.${k}`)!==undefined))c.sourceTypes=creatureKeys.filter(k=>checked(`c.${i}.sourceType.${k}`));
        if(creatureKeys.some(k=>checked(`c.${i}.targetType.${k}`)!==undefined))c.targetTypes=creatureKeys.filter(k=>checked(`c.${i}.targetType.${k}`));
        const statusKeys=Object.keys(statusChoices());
        if(statusKeys.some(k=>checked(`c.${i}.sourceStatus.${k}`)!==undefined))c.sourceStatuses=statusKeys.filter(k=>checked(`c.${i}.sourceStatus.${k}`));
        if(statusKeys.some(k=>checked(`c.${i}.targetStatus.${k}`)!==undefined))c.targetStatuses=statusKeys.filter(k=>checked(`c.${i}.targetStatus.${k}`));
        c.sizeCompare=v(`c.${i}.sizeCompare`)??c.sizeCompare??""; c.sizeSteps=v(`c.${i}.sizeSteps`)??c.sizeSteps??"1"; c.sizeKey=v(`c.${i}.sizeKey`)??c.sizeKey??"lg";
        c.sourceSubtype=v(`c.${i}.sourceSubtype`)??c.sourceSubtype;
        c.targetSubtype=v(`c.${i}.targetSubtype`)??c.targetSubtype;
        c.activityName=v(`c.${i}.activityName`)??c.activityName;
        c.effect=v(`c.${i}.effect`)??c.effect;
        c.formula=v(`c.${i}.formula`)??c.formula;
        c.damageType=v(`c.${i}.damageType`)??c.damageType;
        const canCrit=checked(`c.${i}.canCrit`);
        if(canCrit!==undefined)c.canCrit=canCrit;
        c.ruleCategory=v(`c.${i}.ruleCategory`)??c.ruleCategory;
        c.ability=v(`c.${i}.ability`)??c.ability;
        c.status=v(`c.${i}.status`)??c.status;
        c.sizeMode=v(`c.${i}.sizeMode`)??c.sizeMode;
        c.size=v(`c.${i}.size`)??c.size;
        {const steps=v(`c.${i}.sizeSteps`);if(steps!==undefined)c.sizeSteps=String((c.sizeMode==="shrink"?-1:1)*Math.abs(Number(steps)||1));
         else if(c.sizeSteps!==undefined)c.sizeSteps=String((c.sizeMode==="shrink"?-1:1)*Math.abs(Number(c.sizeSteps)||1));}
        c.activeEffectKey=v(`c.${i}.activeEffectKey`)??c.activeEffectKey;
        c.activeEffectMode=v(`c.${i}.activeEffectMode`)??c.activeEffectMode;
        c.activeEffectValue=v(`c.${i}.activeEffectValue`)??c.activeEffectValue;
        c.trigger=v(`c.${i}.trigger`)??c.trigger;
        c.rollTarget=v(`c.${i}.rollTarget`)??c.rollTarget;
        c.skill=v(`c.${i}.skill`)??c.skill;
        c.appliesTo=v(`c.${i}.appliesTo`)??c.appliesTo;
        c.rollWho=v(`c.${i}.rollWho`)??c.rollWho;
        c.targetDuration=v(`c.${i}.targetDuration`)??c.targetDuration;
        c.useLimit=v(`c.${i}.useLimit`)??c.useLimit;
        c.useWhen=v(`c.${i}.useWhen`)??c.useWhen;
        c.modSign=v(`c.${i}.modSign`)??c.modSign;
        if(c.effect==="rollModifier"){const once=checked(`c.${i}.oneRoll`);if(once!==undefined)c.oneRoll=once;c.rollTarget=modRollTarget(c);}
      }
      if(c.type==="tool"){
        c.tool=v(`c.${i}.tool`)??c.tool;
        c.toolLabel=this._toolList().find(t=>t.id===c.tool)?.label??c.toolLabel;
        c.proficiency=v(`c.${i}.proficiency`)??c.proficiency;
        c.ability=v(`c.${i}.ability`)??c.ability;
      }
      if(c.type==="skill"){
        c.skill=v(`c.${i}.skill`)??c.skill;
        c.proficiency=v(`c.${i}.proficiency`)??c.proficiency;
        c.ability=v(`c.${i}.ability`)??c.ability;
      }
    });
  }

  /** Guide section matching the tab being viewed. */
  _helpSection(){return {basics:"basics",components:"components",progression:"progression",description:"description"}[this.activeTab]??null;}

  _tip(text){return `<span class="tip" title="${esc(text)}"><i class="fa-solid fa-circle-info"></i></span>`}

  _html() {
    const origin=["species","subclass"].includes(this.builderData.category);
    const tabs=origin
      ?[["basics","Basics","fa-tag"],["features",this.builderData.category==="species"?"Traits":"Features","fa-list-check"],["components","Components","fa-puzzle-piece"],["description","Description","fa-align-left"]]
      :[["basics","Basics","fa-tag"],["components","Components","fa-puzzle-piece"],["progression","Progression","fa-arrow-trend-up"],["description","Description","fa-align-left"]];
    if(!tabs.some(t=>t[0]===this.activeTab))this.activeTab="basics";
    return `
      <header class="top"><div><h1><i class="fa-solid fa-hammer"></i> Item Builder 5e <small>v${MODULE_VERSION}</small></h1><p>${this.editItem ? `Editing: <strong>${esc(this.editItem.name)}</strong>` : "Choose normal D&D5e items and spells; the builder handles the Foundry data."}</p></div>
        <div class="ib50-top-actions">
          ${this.editItem ? `<button type="button" data-export-current title="Download this item as a portable file another world can import"><i class="fa-solid fa-file-export"></i> Export This Item</button>` : ""}
          <button type="button" data-open-export title="Export several items to a portable file"><i class="fa-solid fa-file-export"></i> Export Items</button>
          <button type="button" data-open-import title="Import items exported from another world"><i class="fa-solid fa-file-import"></i> Import Items</button>
          <button type="button" data-open-help title="Guide: where every feature is and how it works"><i class="fa-solid fa-book-open"></i> Guide</button>
        </div></header>
      <nav class="tabs">${tabs.map(([id,l,i])=>`<button type="button" data-tab="${id}" class="${this.activeTab===id?"active":""}"><i class="fa-solid ${i}"></i>${l}</button>`).join("")}</nav>
      <main class="body"><section>${this._tab()}</section><aside><h2>Preview</h2><div data-preview class="preview"></div>
      <div class="help" ${["species","subclass"].includes(this.builderData.category)?"hidden":""}><strong>Progressing a growing item</strong><p>After creation, open the item's sheet. At the top you will see an <b>Item Builder Tier</b> button showing its current tier. Click it, choose the new tier, and click <b>Apply</b>. The module enables the components unlocked at that tier.</p></div></aside></main>
      <footer><button type="button" data-create class="primary"><i class="fa-solid fa-hammer"></i> ${this.editItem ? "Save Changes" : "Create Item"}</button></footer>`;
  }

  _tab(){
    if(this.activeTab==="basics")return this._basics();
    if(this.activeTab==="components")return this._components();
    if(this.activeTab==="features")return this._featuresTab();
    if(this.activeTab==="progression")return this._progression();
    return `<h2>Description</h2><label>Item Description<textarea name="description" rows="18">${esc(this.builderData.description)}</textarea></label>
      <div class="callout"><i class="fa-solid fa-list-check"></i><div><strong>Item Properties are added automatically.</strong> Below your text, the item's description lists what it does at its current tier, such as "+1 bonus to attack and damage rolls" or "You can cast Misty Step". Locked tiers are not listed; when you tier the item up, the new properties appear. The list is not shown in chat cards.</div></div>`;
  }

  _baseList() {
    const c=this.builderData.category;
    if(c==="weapon")return this.catalog.weapons;
    if(c==="armor")return this.builderData.armorType==="shield"?this.catalog.shields:this.catalog.armor.filter(e=>!this.builderData.armorType||e.armorType===this.builderData.armorType);
    if(c==="focus")return this.catalog.focuses.filter(e=>!this.builderData.focusType||e.focusClasses?.includes(this.builderData.focusType)||e.focusClasses?.includes("other"));
    if(c==="equipment")return this.catalog.equipment;
    return [];
  }

  _basics(){
    const b=this.builderData;
    const weaponTypes=cfg("weaponTypes",{simpleM:"Simple Melee",simpleR:"Simple Ranged",martialM:"Martial Melee",martialR:"Martial Ranged"});
    const armorTypes=cfg("armorTypes",{light:"Light",medium:"Medium",heavy:"Heavy",shield:"Shield"});
    const baseList=[...this._baseList()];
    if(b.startFrom?.uuid&&b.startFrom.uuid===b.baseUuid&&!baseList.some(e=>e.uuid===b.baseUuid))baseList.unshift({uuid:b.startFrom.uuid,name:`${b.startFrom.name} (started from)`});

    return `
      <h2>Item Basics</h2>
      <div class="grid2 basics-grid">
        <label>Name<input name="name" value="${esc(b.name)}"></label>
        <label>Item Category ${this._tip("Choose what you are building. Weapon, Armor, Shield, and Spellcasting Focus use native D&D5e base items when one is selected.")}
          <select name="category">
            <option value="weapon" ${b.category==="weapon"?"selected":""}>Weapon</option>
            <option value="armor" ${b.category==="armor"?"selected":""}>Armor</option>
            <option value="focus" ${b.category==="focus"?"selected":""}>Spellcasting Focus</option>
            <option value="equipment" ${b.category==="equipment"?"selected":""}>Other Equipment</option>
            <option value="consumable" ${b.category==="consumable"?"selected":""}>Consumable</option>
            <option value="feat" ${b.category==="feat"?"selected":""}>Feat / Feature</option>
            <option value="background" ${b.category==="background"?"selected":""}>Background</option>
            <option value="species" ${b.category==="species"?"selected":""}>Species</option>
            <option value="subclass" ${b.category==="subclass"?"selected":""}>Subclass</option>
          </select>
        </label>

        ${b.category==="weapon"?`<label>Weapon Type ${this._tip("The D&D5e weapon family. This is no longer left blank.")}
          <select name="weaponType">${selectOptions(weaponTypes,b.weaponType,false)}</select></label>`:""}

        ${b.category==="feat"?`<label>2024 Feat Type ${this._tip("Classifies the feat as an Origin Feat, General Feat, Fighting Style Feat, or Epic Boon Feat.")}<select name="featType"><option value="origin" ${b.featType==="origin"?"selected":""}>Origin</option><option value="general" ${b.featType==="general"?"selected":""}>General</option><option value="fightingStyle" ${b.featType==="fightingStyle"?"selected":""}>Fighting Style</option><option value="epicBoon" ${b.featType==="epicBoon"?"selected":""}>Epic Boon</option></select></label>`:""}

        ${b.category==="armor"?`<label>Armor Type ${this._tip("The D&D5e armor family used to narrow what kind of base item you are creating.")}
          <select name="armorType">${selectOptions(armorTypes,b.armorType,false)}</select></label>`:""}


        ${b.category==="focus"?`<label>Spellcasting Class ${this._tip("Choose the class that will use this focus. The Base Item list then shows compatible foci, tools, instruments, holy symbols, and component pouches.")}
          <select name="focusType">
            <option value="artificer" ${b.focusType==="artificer"?"selected":""}>Artificer</option>
            <option value="bard" ${b.focusType==="bard"?"selected":""}>Bard</option>
            <option value="cleric" ${b.focusType==="cleric"?"selected":""}>Cleric</option>
            <option value="druid" ${b.focusType==="druid"?"selected":""}>Druid</option>
            <option value="paladin" ${b.focusType==="paladin"?"selected":""}>Paladin</option>
            <option value="ranger" ${b.focusType==="ranger"?"selected":""}>Ranger</option>
            <option value="sorcerer" ${b.focusType==="sorcerer"?"selected":""}>Sorcerer</option>
            <option value="warlock" ${b.focusType==="warlock"?"selected":""}>Warlock</option>
            <option value="wizard" ${b.focusType==="wizard"?"selected":""}>Wizard</option>
            <option value="other" ${b.focusType==="other"?"selected":""}>Other Focus</option>
          </select></label>`:""}

        ${baseList.length?`<label>Base Item ${this._tip("Starts from an actual D&D5e compendium item, preserving its native weapon/armor/equipment data. Your custom name and components are layered on top.")}
          <select name="baseUuid" data-searchable="Search ${({weapon:"weapons",armor:"armor and shields",focus:"foci",equipment:"equipment"})[b.category]??"items"}…">${this._catalogOptions(baseList,b.baseUuid,"Choose a native base item…")}</select></label>`:
          (["weapon","armor","focus","equipment"].includes(b.category)?`<label>Base Item<select disabled><option>No matching compendium items found</option></select></label>`:"")}

        ${["weapon","armor"].includes(b.category)?`<label>Enhancement Bonus ${this._tip("Creates the native magical +1, +2, or +3 version of the selected mundane base item. Weapons receive the bonus to attack and damage; armor and shields receive the bonus to AC.")}
          <select name="enhancementBonus">
            <option value="0" ${String(b.enhancementBonus)==="0"?"selected":""}>None</option>
            <option value="1" ${String(b.enhancementBonus)==="1"?"selected":""}>+1</option>
            <option value="2" ${String(b.enhancementBonus)==="2"?"selected":""}>+2</option>
            <option value="3" ${String(b.enhancementBonus)==="3"?"selected":""}>+3</option>
          </select></label>`:""}

        ${b.category==="weapon"?this._weaponDamageFields():""}

        ${b.category==="background"?this._backgroundFields():b.category==="species"?this._speciesFields():b.category==="subclass"?this._subclassFields():b.category==="feat"
          ? `<label>Required Level ${this._tip("The minimum character level required to select this feat. Leave blank for no level requirement.")}<input type="number" min="1" max="20" name="levelRequirement" value="${esc(b.levelRequirement)}" placeholder="No level requirement"></label>
             <label>Required Ability ${this._tip("Optional ability-score prerequisite, such as Strength 13 for Great Weapon Master.")}<select name="requirementAbility"><option value="">No ability requirement</option>${abilityOptions(b.requirementAbility)}</select></label>
             <label>Minimum Ability Score<input type="number" min="1" max="30" name="requirementScore" value="${esc(b.requirementScore)}" placeholder="13" ${b.requirementAbility?"":"disabled"}></label>`
          : `<label>Rarity<select name="rarity">${selectOptions(cfg("itemRarity",cfg("rarities",{})),b.rarity,true)}</select></label>
             <label>Attunement<select name="attunement"><option value="" ${!b.attunement?"selected":""}>Not Required</option><option value="required" ${b.attunement==="required"?"selected":""}>Required</option><option value="optional" ${b.attunement==="optional"?"selected":""}>Optional</option></select></label>
             <label>Value ${this._tip("The item's sale or market value, stored in D&D5e's native price field.")}<span class="ib315-money"><input type="number" min="0" step="0.01" name="value" value="${esc(b.value)}"><select name="currency">${selectOptions(cfg("currencies",{pp:"Platinum Pieces",gp:"Gold Pieces",ep:"Electrum Pieces",sp:"Silver Pieces",cp:"Copper Pieces"}),b.currency,false)}</select></span></label>`}
      </div>
      ${b.category==="background"?`<div class="callout"><i class="fa-solid fa-circle-info"></i><div><strong>Built like D&amp;D5e's 2024 backgrounds.</strong> When the background is dropped on a character, D&amp;D5e asks for the ability increases and languages, and adds the proficiencies and the Origin feat. Starting equipment can be added on the background's own sheet. The background is also copied to the ${esc(FEAT_PACK_LABEL)} compendium so players can find it.</div></div>`:""}
      ${b.startFrom?.uuid&&b.startFrom.uuid===b.baseUuid?`<div class="callout"><i class="fa-solid fa-copy"></i><div><strong>Started from ${esc(b.startFrom.name)}.</strong> A copy is made when you save; the original is not changed.${b.startFrom.log?.length?`<ul>${b.startFrom.log.map(l=>`<li>${esc(l)}</li>`).join("")}</ul>`:" No changes."}${b.startFrom.problems?.length?`<p><strong>Check:</strong></p><ul>${b.startFrom.problems.map(l=>`<li>${esc(l)}</li>`).join("")}</ul>`:""}</div></div>`:""}
      ${b.category==="species"?`<div class="callout"><i class="fa-solid fa-circle-info"></i><div><strong>Built like D&amp;D5e's 2024 species.</strong> Its creature type, speeds and senses are the species' own; its traits are separate features, granted (and chosen, for “choose one” traits such as a lineage) when the species is dropped on a character. Write its traits on the <b>Traits</b> tab, or paste the whole species into Describe It there. It is also copied to the ${esc(FEAT_PACK_LABEL)} compendium with its traits, so players can pick it.</div></div>`:""}
      ${b.category==="subclass"?`<div class="callout"><i class="fa-solid fa-circle-info"></i><div><strong>Built like D&amp;D5e's 2024 subclasses.</strong> D&amp;D5e offers it when its class reaches the subclass level, then adds each feature (and asks for any choices) as the character levels up. Write its features on the <b>Features</b> tab, or paste the whole subclass into Describe It there. Numbers that grow with level go in <b>Scale Values</b> below; use them in a feature's formulas as <code>@scale.${esc(slug(b.name)||"subclass")}.name</code>. It is also copied to the ${esc(FEAT_PACK_LABEL)} compendium with its features.</div></div>`:""}
      ${["feat","background","species","subclass"].includes(b.category)?"":`<div class="callout"><i class="fa-solid fa-circle-info"></i><div><strong>Base Item matters.</strong> Choosing Longsword, Plate, Shield, Arcane Focus, etc. copies the actual native D&D5e item first. Item Builder then adds your custom effects, spells, rules, and progression.</div></div>`}`;
  }

  _speciesFields(){
    const sp=speciesSettings(this.builderData.species);
    const types=Object.fromEntries(Object.entries(cfg("creatureTypes",{})).map(([k,v])=>[k,loc(v,k)]));
    const sizes=cfg("actorSizes",{});
    const cap=k=>k[0].toUpperCase()+k.slice(1);
    return `<label>Creature Type<select name="sp.type">${selectOptions(types,sp.creatureType,false)}</select></label>
      <label>Subtype ${this._tip("Optional, such as “elf” or “goblinoid”.")}<input name="sp.subtype" value="${esc(sp.subtype)}"></label>
      <fieldset class="ib324-abilities"><legend>Size ${this._tip("Tick more than one to let the player choose (Medium or Small, as for Humans).")}</legend>${ORIGIN_SIZES.filter(k=>sizes[k]||["sm","med"].includes(k)).map(k=>`<label><input type="checkbox" name="sp.size.${k}" ${sp.sizes.includes(k)?"checked":""}> ${esc(loc(sizes[k],k))}</label>`).join("")}</fieldset>
      <label>Size Description ${this._tip("Shown when the player picks the size, such as “Medium (about 4–7 feet tall) or Small (about 2–4 feet tall)”.")}<input name="sp.sizeHint" value="${esc(sp.sizeHint)}" placeholder="Medium (about 4–7 feet tall)"></label>
      <fieldset class="ib160-nums"><legend>Speed (feet)</legend>${SPEED_KEYS.map(k=>`<label>${cap(k)}<input type="number" min="0" step="5" name="sp.speed.${k}" value="${esc(sp.speeds[k])}" placeholder="—"></label>`).join("")}<label class="check"><input type="checkbox" name="sp.hover" ${sp.hover?"checked":""}> Hover</label></fieldset>
      <fieldset class="ib160-nums"><legend>Senses (feet)</legend>${SENSE_KEYS.map(k=>`<label>${cap(k)}<input type="number" min="0" step="5" name="sp.sense.${k}" value="${esc(sp.senses[k])}" placeholder="—"></label>`).join("")}</fieldset>`;
  }

  _subclassFields(){
    const sc=subclassSettings(this.builderData.subclass);
    const classes=Object.fromEntries((this.catalog.classes??[]).map(c=>[c.identifier,c.name]));
    if(sc.classIdentifier&&!classes[sc.classIdentifier])classes[sc.classIdentifier]=sc.classIdentifier;
    const spells=this.catalog.spells??[];
    const nameOf=u=>spells.find(x=>x.uuid===u)?.name??resolveUuidSync(u)?.name??"Unknown spell";
    return `<label>Class ${this._tip("The class this subclass belongs to. D&D5e offers it when that class reaches its subclass level.")}<select name="sc.class" data-searchable="Search classes…"><option value="">Choose a class…</option>${selectOptions(classes,sc.classIdentifier,false)}</select></label>
      <label>Spellcasting ${this._tip("Only for subclasses that add spellcasting to a class without it, such as the Eldritch Knight (one-third caster).")}<select name="sc.progression">${selectOptions(CASTER_PROGRESSIONS,sc.spellcasting.progression,false)}</select></label>
      ${sc.spellcasting.progression!=="none"?`<label>Spellcasting Ability<select name="sc.ability"><option value="">—</option>${abilityOptions(sc.spellcasting.ability)}</select></label>`:""}
      <div class="ib160-block wide"><div class="ib311-label">Scale Values ${this._tip("Numbers or dice that grow with the character's level, such as a Superiority Die (3: d8, 10: d10, 18: d12). Features use them in formulas as @scale.<subclass>.<identifier>.")}</div>
        ${sc.scales.map((x,i)=>`<div class="ib160-scale"><input name="sc.scale.${i}.title" value="${esc(x.title)}" placeholder="Superiority Die"><select name="sc.scale.${i}.type">${selectOptions(SCALE_TYPES,x.type,false)}</select><input name="sc.scale.${i}.values" value="${esc(scaleText(x.values))}" placeholder="${x.type==="dice"?"3: d8, 10: d10, 18: d12":x.type==="distance"?"3: 30, 10: 60":"3: 4, 7: 5, 15: 6"}"><input name="sc.scale.${i}.identifier" value="${esc(x.identifier)}" placeholder="${esc(slug(x.title)||"identifier")}" title="Identifier used in formulas"><button type="button" data-scale-remove="${i}" title="Remove"><i class="fa-solid fa-trash"></i></button></div>`).join("")}
        <button type="button" data-scale-add><i class="fa-solid fa-plus"></i> Add a Scale Value</button></div>
      <div class="ib160-block wide"><div class="ib311-label">Always-Prepared Spells ${this._tip("Spells the subclass always has prepared from a class level on, such as Domain or Oath spells. They don't count against the number of spells prepared.")}</div>
        ${sc.spells.map((x,i)=>`<div class="ib160-spells"><label>From level<input type="number" min="1" max="20" name="sc.spells.${i}.level" value="${esc(x.level)}"></label>
          <div class="ib95-pool">${x.uuids.length?`<ul>${x.uuids.map(u=>`<li>${esc(nameOf(u))} <button type="button" data-spell-remove="${i}|${esc(u)}" title="Remove"><i class="fa-solid fa-xmark"></i></button></li>`).join("")}</ul>`:""}
          <select name="sc.spells.${i}.add" data-searchable="Add a spell…"><option value="">Add a spell…</option>${spells.filter(sp=>!x.uuids.includes(sp.uuid)).map(sp=>`<option value="${esc(sp.uuid)}">${esc(sp.name)}</option>`).join("")}</select></div>
          <button type="button" data-spells-remove="${i}" title="Remove this level"><i class="fa-solid fa-trash"></i></button></div>`).join("")}
        <button type="button" data-spells-add><i class="fa-solid fa-plus"></i> Add Spells at a Level</button></div>`;
  }

  /** The Traits (species) or Features (subclass) tab: Describe It, then one card per feature or choice. */
  _featuresTab(){
    const b=this.builderData, kind=b.category==="subclass"?"subclass":"species";
    const rows=featureSettings(b.features,{kind});
    const noun=kind==="species"?"trait":"feature";
    const list=(this.catalog.features??[]);
    const opts=sel=>{
      const own=kind==="species"?"race":"class";
      const group=(label,arr)=>arr.length?`<optgroup label="${esc(label)}">${arr.map(f=>`<option value="${esc(f.uuid)}" ${f.uuid===sel?"selected":""}>${esc(f.name)} — ${esc(f.source??"")}</option>`).join("")}</optgroup>`:"";
      const extra=sel&&!list.some(f=>f.uuid===sel)?`<option value="${esc(sel)}" selected>${esc(resolveUuidSync(sel)?.name??"Current selection")}</option>`:"";
      return `<option value="">Write it here</option>${extra}${group(kind==="species"?"Species traits":"Class features",list.filter(f=>f.kind===own))}${group(kind==="species"?"Class features":"Species traits",list.filter(f=>f.kind!==own))}${group("Feats",(this.catalog.feats??[]))}`;
    };
    const levelSel=(name,lvl)=>kind==="subclass"?`<label class="ib160-level">Level<input type="number" min="1" max="20" name="${name}" value="${esc(lvl)}"></label>`:"";
    const body=(f,p)=>{
      const made=f.madeUuid&&!f.uuid?`<p class="hint"><i class="fa-solid fa-circle-check"></i> Built as its own ${noun} item${resolveUuidSync(f.madeUuid)?"":" (it was deleted; it will be made again)"}. Changing the name or text here rebuilds it when you save.</p>`:"";
      return `<label>Use an Existing ${kind==="species"?"Trait":"Feature"} ${this._tip("Leave on “Write it here” to write the rules text below: Item Builder builds it as its own feature item, reading the text with Describe It so its rules work. Or pick a trait, class feature or feat that already exists.")}<select name="${p}.uuid" data-searchable="Search features…" data-feature-pick>${opts(f.uuid)}</select></label>
        ${f.uuid?"":`<label>Rules Text<textarea name="${p}.text" rows="3" placeholder="${kind==="species"?"You have Resistance to Poison damage. You also have Advantage on saving throws you make to avoid or end the Poisoned condition.":"Your attack rolls with weapons can score a Critical Hit on a roll of 19 or 20 on the d20."}">${esc(f.text)}</textarea></label>${made}`}`;
    };
    const cards=rows.map((f,i)=>f.kind==="choice"
      ?`<div class="ib160-card choice"><div class="ib160-head"><span class="ib160-tag">Choice</span>${levelSel(`f.${i}.level`,f.level)}<input name="f.${i}.name" value="${esc(f.name)}" placeholder="${kind==="species"?"Elven Lineage":"Hunter's Prey"}"><label class="ib160-count">Choose<input type="number" min="1" max="10" name="f.${i}.count" value="${esc(f.count)}"></label><button type="button" data-feature-remove="${i}" title="Remove"><i class="fa-solid fa-trash"></i></button></div>
          <p class="hint">The player chooses ${f.count} of these options when they get this ${kind==="species"?"species":"level"}.</p>
          ${f.options.map((o,j)=>`<div class="ib160-option"><div class="ib160-head"><span class="ib160-tag">Option ${j+1}</span><input name="f.${i}.o.${j}.name" value="${esc(o.name)}" placeholder="Option name"><button type="button" data-feature-remove="${i}.${j}" title="Remove option"><i class="fa-solid fa-xmark"></i></button></div>${body(o,`f.${i}.o.${j}`)}</div>`).join("")}
          <button type="button" data-option-add="${i}"><i class="fa-solid fa-plus"></i> Add an Option</button></div>`
      :`<div class="ib160-card"><div class="ib160-head"><span class="ib160-tag">${kind==="species"?"Trait":"Feature"}</span>${levelSel(`f.${i}.level`,f.level)}<input name="f.${i}.name" value="${esc(f.name)}" placeholder="${kind==="species"?"Dwarven Resilience":"Improved Critical"}"><button type="button" data-feature-remove="${i}" title="Remove"><i class="fa-solid fa-trash"></i></button></div>${body(f,`f.${i}`)}</div>`).join("");
    return `<div class="section-head"><div><h2>${kind==="species"?"Traits":"Features"}</h2><p>${kind==="species"?"What every member of the species gets, and any “choose one” trait such as a lineage.":"What the subclass gives at each level, and any “choose one” feature."}</p></div></div>
      ${this._describePanel()}
      <div class="ib160-features" data-features>${cards||`<p class="hint">No ${noun}s yet. Add one below, or paste the whole ${kind} into Describe It above.</p>`}</div>
      <div class="ib94-actions"><button type="button" data-feature-add="feature"><i class="fa-solid fa-plus"></i> Add a ${kind==="species"?"Trait":"Feature"}</button><button type="button" data-feature-add="choice"><i class="fa-solid fa-list-ul"></i> Add a Choice</button></div>`;
  }

  _backgroundFields(){
    const bg=backgroundSettings(this.builderData.background);
    const abilities=Object.entries(cfg("abilities",{}));
    const skills=Object.fromEntries(Object.entries(cfg("skills",{})).map(([k,v])=>[k,loc(v,k)]));
    const tools=this.catalog.tools??[];
    const feats=this.catalog.feats??[];
    const origin=feats.filter(f=>f.subtype==="origin"), other=feats.filter(f=>f.subtype!=="origin");
    const featOpts=`<option value="">No feat</option>${origin.length?`<optgroup label="Origin feats">${origin.map(f=>`<option value="${esc(f.uuid)}" ${bg.featUuid===f.uuid?"selected":""}>${esc(f.name)}</option>`).join("")}</optgroup>`:""}${other.length?`<optgroup label="Other feats">${other.map(f=>`<option value="${esc(f.uuid)}" ${bg.featUuid===f.uuid?"selected":""}>${esc(f.name)}</option>`).join("")}</optgroup>`:""}`;
    return `<fieldset class="ib324-abilities ib96-bg-abilities"><legend>Ability Scores (choose 3) ${this._tip("The player increases one of these by 2 and another by 1, or all three by 1, when the background is added (maximum 20).")}</legend>${abilities.map(([k,v])=>`<label><input type="checkbox" name="bg.ability.${k}" ${bg.abilities.includes(k)?"checked":""} ${!bg.abilities.includes(k)&&bg.abilities.length>=3?"disabled":""}> ${esc(loc(v,k))}</label>`).join("")}</fieldset>
      <label>Skill Proficiency<select name="bg.skill.0"><option value="">—</option>${selectOptions(skills,bg.skills[0],false)}</select></label>
      <label>Skill Proficiency<select name="bg.skill.1"><option value="">—</option>${selectOptions(skills,bg.skills[1],false)}</select></label>
      <label>Tool Proficiency ${this._tip("A specific tool, or “Any …” to let the player choose one from that group.")}<select name="bg.tool" data-searchable="Search tools…"><option value="">None</option>${tools.map(t=>`<option value="${esc(t.key)}" ${bg.tool===t.key?"selected":""}>${"— ".repeat(t.depth)}${esc(t.label)}</option>`).join("")}</select></label>
      <label>Origin Feat ${this._tip("Granted when the background is added. Feats made with Item Builder are listed too.")}<select name="bg.featUuid" data-searchable="Search feats…">${featOpts}</select></label>
      <label>Starting Gold (GP)<input type="number" min="0" step="1" name="bg.wealth" value="${esc(bg.wealth)}"></label>
      <label class="check"><input type="checkbox" name="bg.languages" ${bg.languages?"checked":""}> Common + two Standard languages of the player's choice</label>`;
  }

  _handlingBanner(c,i){
    const h=ruleHandling(c,this._nativeItemType(),{ownUse:this._ownUse()});
    const icon={native:"fa-layer-group",runtime:"fa-bolt",reference:"fa-book-open"}[h.mode];
    const title={native:"Active Effect on the item",runtime:"Automated by Item Builder",reference:"Reference only"}[h.mode];
    const needs={native:"Built into the item: works even with Item Builder disabled.",runtime:"Needs Item Builder enabled.",reference:""}[h.mode];
    const automation=hasAutomationEffect(c,this._nativeItemType(),{ownUse:this._ownUse()})?" This rule is also written into the item as roll-automation conditions, so Midi-QOL's own roll dialogs include it, even before Item Builder's code runs.":"";
    return `<div class="ib60-handling ${h.mode}" data-handling="${i}"><i class="fa-solid ${icon}"></i><div><strong>${title}</strong> — ${esc(h.note)}${h.ignoresConditions?" <em>Creature and activity filters don't apply to this effect.</em>":""}${needs?`<br><small>${esc(needs)}${esc(automation)}</small>`:""}</div></div>`;
  }

  _refreshHandling(){
    const el=this.element;if(!el)return;
    this.builderData.components.forEach((c,i)=>{
      if(c.type!=="conditional")return;
      const sum=el.querySelector(`[data-summary="${i}"]`);
      if(sum)sum.innerHTML=`<i class="fa-solid fa-quote-left"></i> ${esc(ruleSentence(c))}`;
      const node=el.querySelector(`[data-handling="${i}"]`);
      if(!node)return;
      const tmp=document.createElement("div");tmp.innerHTML=this._handlingBanner(c,i);
      node.replaceWith(tmp.firstElementChild);
    });
  }

  _weaponDamageFields(){
    const wd=this.builderData.weaponDamage??{};
    const dice=d=>[4,6,8,10,12,20].map(n=>`<option value="${n}" ${String(d)===String(n)?"selected":""}>d${n}</option>`).join("");
    const out=[`<label>Damage Dice ${this._tip("The weapon's base damage dice, for example 1d8 for a longsword. Your ability modifier and enhancement bonus are added automatically when rolling.")}
      <span class="ib315-money ib51-dice"><input type="number" min="1" max="20" step="1" name="weaponDamage.number" value="${esc(wd.number)}" placeholder="1"><select name="weaponDamage.denomination">${dice(wd.denomination||8)}</select></span></label>`,
      `<label>Damage Type ${this._tip("The damage type of the weapon's attack. Versatile two-handed damage uses the same type.")}
      <select name="weaponDamage.type">${standardDamageOptions(wd.type||"slashing")}</select></label>`];
    if(wd.versatile)out.push(`<label>Versatile Dice ${this._tip("Damage when wielded with two hands. Leave the count blank to step the base die up one size automatically.")}
      <span class="ib315-money ib51-dice"><input type="number" min="1" max="20" step="1" name="weaponDamage.versatileNumber" value="${esc(wd.versatileNumber)}" placeholder="Auto"><select name="weaponDamage.versatileDenomination"><option value="" ${!wd.versatileDenomination?"selected":""}>Auto</option>${dice(wd.versatileDenomination)}</select></span></label>`);
    return out.join("");
  }

  _addComponent(type){
    const c={id:rid(),type,name:"",tier:1,activation:"equipped"};
    if(type==="movement")Object.assign(c,{name:"Movement",movementType:"walk",mode:"add",value:"10"});
    if(type==="sense")Object.assign(c,{name:"Senses",sense:"darkvision",mode:"upgrade",value:"60"});
    if(type==="ability")Object.assign(c,{name:"Ability Score",ability:"str",mode:"add",value:"2"});
    if(type==="halfAsi")Object.assign(c,{name:"2024 Half-ASI",selectionMode:"choice",ability:"str",allowedAbilities:Object.keys(cfg("abilities",{})),selectedAbility:""});
    if(type==="reference")Object.assign(c,{name:"Special Rule",text:""});
    if(type==="light")Object.assign(c,{name:"Light",...DEFAULT_LIGHT});
    if(type==="power")Object.assign(c,{...foundry.utils.deepClone(DEFAULT_POWER)});
    if(type==="fightingStyle")Object.assign(c,{name:"Fighting Style",mode:"player",styleUuid:"",poolUuids:[]});
    if(type==="grantFeat")Object.assign(c,{name:"Feat",mode:"gm",featUuid:"",poolType:"origin",poolUuids:[],activation:this.builderData.attunement==="required"?"attuned":"equipped"});
    if(type==="initiative")Object.assign(c,{name:"Initiative",bonusMode:"fixed",value:"2",ability:"dex",advantage:false});
    if(type==="requirement")Object.assign(c,{name:"Requirement",requireKind:"class",classes:[],ability:"str",minimum:"15",penalty:"blockAttune",penaltyAbility:"",formula:"",damageType:"psychic",blocks:false,text:""});
    if(type==="reaction")Object.assign(c,{name:"Reaction",trigger:"hit",triggerText:"",reactionEffect:"acBonus",formula:"2",damageType:"any",saveAbility:"dex",saveDC:"13",onSave:"half",usesMode:"unlimited",usesCount:"1",usesAbility:"cha",recovery:"lr",text:""});
    if(type==="recharge")Object.assign(c,{name:"Recharge",target:"feature",featureName:"Channel Divinity",slotLevel:"3",amount:"1",all:false,onlyIfEmpty:false,thisItemOnly:false,trigger:"bonus",usesMode:"fixed",usesCount:"1",usesAbility:"cha",recovery:"lr",activation:"attuned"});
    if(type==="spell")Object.assign(c,{name:"Granted Spell",spellUuid:"",displayInSpellbook:true,castingAbility:"",level:"",usesMode:"unlimited",usesCount:"1",usesAbility:"cha",recovery:"lr"});
    if(type==="skill")Object.assign(c,{name:"Skill Training",skill:"acr",proficiency:"1",ability:""});
    if(type==="tool"){const t=this._toolList().find(x=>x.id==="thief")??this._toolList()[0];Object.assign(c,{name:"Tool Training",tool:t?.id??"thief",toolLabel:t?.label??"Thieves' Tools",proficiency:"1",ability:""});}
    if(RULE_CATEGORIES[type])Object.assign(c,{type:"conditional",ruleCategory:type,name:RULE_CATEGORIES[type].label,sourceTypes:[],sourceSubtype:"",targetSubtype:"",sourceStatuses:[],targetStatuses:[],sizeCompare:"",sizeSteps:"1",activityName:"",targetTypes:[],effect:Object.keys(RULE_CATEGORIES[type].effects)[0],formula:type==="offensive"?"1d6":"",damageType:type==="offensive"?"radiant":"any",canCrit:false,ability:"",status:"",activeEffectKey:"",activeEffectMode:"2",activeEffectValue:"",trigger:type==="defensive"?"damage":"",rollTarget:"attack",skill:"",appliesTo:"self"});
    this.builderData.components.push(c);
  }

  /** Everything the description reader needs to know about this world. */
  /** Describe It for a species or subclass: its own fields, and each trait / feature with what its rules will do. */
  _readOrigin(text){
    const ctx=this._describeContext();
    const summarize=t=>{
      try{
        const r=parseDescription(t,{...ctx,category:"feat"});
        const labels=r.findings.filter(f=>f.component&&!["reference"].includes(f.component.type)).map(f=>f.label);
        const out=labels.slice(0,3).join("; ")+(labels.length>3?` and ${labels.length-3} more`:"");
        return out.length>140?`${out.slice(0,137)}…`:out;
      }catch{return "";}
    };
    if(this.builderData.category==="species")return parseSpecies(text,{creatureTypes:cfg("creatureTypes",{}),summarize});
    return parseSubclass(text,{classes:this.catalog.classes??[],spells:this.catalog.spells??[],summarize});
  }

  /** Single tools (no "Any …" groups), keyed by D&D5e's tool id: { id: "thief", label: "Thieves' Tools" }. */
  _toolList(){
    return (this.catalog.tools??[]).filter(t=>!String(t.key).endsWith(":*")).map(t=>({id:String(t.key).split(":").pop(),label:t.label}))
      .filter((t,i,a)=>a.findIndex(x=>x.id===t.id)===i).sort((a,b)=>a.label.localeCompare(b.label));
  }

  _describeContext(){
    // D&D5e config entries are a string, or an object with a label (or a name, for conditions).
    const label=(v,k)=>{const raw=typeof v==="string"?v:(v?.label??v?.name);return typeof raw==="string"?(game.i18n.localize(raw)||k):k;};
    const labels=o=>Object.fromEntries(Object.entries(o??{}).filter(([,v])=>!v?.pseudo).map(([k,v])=>[k,label(v,k)]));
    const b=this.builderData;
    return {
      category:b.category, baseUuid:b.baseUuid, tiers:b.tiers.map(t=>t.name),
      spells:this.catalog.spells, weapons:this.catalog.weapons, armor:this.catalog.armor, shields:this.catalog.shields,
      fightingStyles:this.catalog.fightingStyles??[], feats:this.catalog.feats??[], tools:this.catalog.tools??[],
      abilities:labels(cfg("abilities",{})), skills:labels(cfg("skills",{})), damageTypes:labels(cfg("damageTypes",{})),
      creatureTypes:labels(cfg("creatureTypes",{})), conditions:labels(cfg("conditionTypes",{})), classes:CLASS_CHOICES
    };
  }

  /**
   * "Make the Rod of Lordly Might, but change the battleaxe head to a greataxe": start from an existing item.
   * @returns {object|null}  A Describe It result, or null when the text isn't such a request.
   */
  _readEditRequest(text){
    const clean=list=>(list??[]).map(w=>normalizeText(w.name)).filter(n=>n&&!/[,+(]/.test(n));
    const weapons=clean(this.catalog.weapons), armor=[...clean(this.catalog.armor),...clean(this.catalog.shields)];
    const ctx=this._describeContext();
    // Charged powers are read as a group first, so their sentences aren't read as edits ("at least 5 charges").
    const pw=readPowers(text,{damageTypes:ctx.damageTypes,abilities:ctx.abilities});
    if(pw.powers.length){for(const s of pw.used)text=text.replace(s," ");text=text.replace(/\s+/g," ").trim();}
    const start=findStartItem(text,{itemIndex:this.catalog.existing??[],bases:[...weapons,...armor]});
    if(!start)return null;
    const damageTypes=Object.keys(cfg("damageTypes",{}));
    const {edits,other}=parseEdits(start.rest,start.restRaw,{weapons,armor,damageTypes});
    // "Armor of Fire Resistance as chain mail": the words of the request pick the item's version.
    for(const e of edits)if(e.kind==="base")e.hint=[start.version,text].filter(Boolean).join(" ");
    const findings=[{start:{uuid:start.base.uuid,name:start.base.name,type:start.base.type},label:`Start from: ${start.base.name}`,sentence:text,tier:1}];
    for(const e of edits)findings.push({edit:e,label:e.label,sentence:e.clause,tier:1});
    const leftovers=[];
    const category=start.base.type==="weapon"?"weapon":start.base.type==="consumable"?"consumable":"equipment";
    for(const clause of other){
      let got=null;
      for(const cand of ruleCandidates(clause)){
        let r;
        try{r=parseDescription(cand,{...ctx,category});}catch{continue;}
        const rules=r.findings.filter(f=>f.component&&f.component.type!=="reference");
        if(rules.length){got=rules;break;}
      }
      if(got)for(const f of got)findings.push({...f,sentence:clause});
      else leftovers.push({text:clause,notUnderstood:true});
    }
    if(pw.powers.length)findings.push(...powerFindings({...pw,usedPool:[]}));
    return {findings,leftovers,start:findings[0].start};
  }

  /**
   * "Label the buttons by what they do" / "rename Button 2 to Cleaver" for the item being built or edited
   * (no item named). The rest of the text is read as usual.
   */
  _readButtonRequest(text){
    const edits=[],rest=[],formFindings=[];
    const sentences=String(text).split(/(?<=[.!?])\s+|\n+/).filter(s=>s.trim());
    const plain=[];
    for(const sentence of sentences){
      const found=splitClauses(normalizeText(sentence)).flatMap(c=>readActivityEdits(c,c));
      if(found.length)edits.push(...found.map(e=>({...e,clause:sentence.trim()})));
      else plain.push(sentence);
    }
    // "One side is a greataxe and the other side is a maul": weapon forms.
    const weaponList=(this.catalog.weapons??[]).filter(w=>w.name&&!/[,+(]/.test(w.name));
    const editing=this.editItem?.type==="weapon";
    const forms=(this.editItem&&!editing)?null:readFormsText(plain,weaponList.map(w=>normalizeText(w.name)),{current:editing?String(this.editItem.system?.type?.baseItem??""):null});
    if(forms){
      const entry=n=>weaponList.find(w=>normalizeText(w.name)===n);
      const sentenceOf=n=>plain[forms.used.find(i=>normalizeText(plain[i]).includes(n))??forms.used[0]]?.trim()??"";
      let list=forms.weapons;
      if(!editing){
        const first=entry(list[0]);
        formFindings.push({basics:{category:"weapon",baseUuid:first.uuid},label:`Base item: ${first.name} (the first form)`,sentence:sentenceOf(list[0]),tier:1});
        list=list.slice(1);
      }else{
        const sq=x=>normalizeText(x).replace(/[^a-z0-9]+/g,"");
        list=list.filter(n=>sq(n)!==sq(this.editItem.system?.type?.baseItem??""));
      }
      for(const n of list){
        const w=entry(n);
        formFindings.push({edit:{kind:"form",weapon:w.name,label:`Weapon form: ${w.name}`},current:true,label:`Weapon form: ${w.name} (its own attack button; the item becomes a ${w.name} while using it)`,sentence:sentenceOf(n),tier:1});
      }
    }
    const skip=new Set(forms?[...forms.used,...forms.intro]:[]);
    plain.forEach((s,i)=>{if(!skip.has(i))rest.push(s);});
    if(!edits.length&&!formFindings.length)return null;
    const r=rest.length?parseDescription(rest.join(" "),this._describeContext()):{findings:[],leftovers:[]};
    // A base item set by the forms wins over one the other sentences happen to name.
    if(formFindings.length&&!editing){
      const kindKeys=["category","baseUuid","armorType","weaponType"];
      r.findings=r.findings.map(f=>{
        if(!f.basics||!kindKeys.some(k=>k in f.basics))return f;
        const basics=Object.fromEntries(Object.entries(f.basics).filter(([k])=>!kindKeys.includes(k)));
        return Object.keys(basics).length?{...f,basics}:null;
      }).filter(Boolean);
    }
    const b=this.builderData, current=!!(this.editItem||b.baseUuid||formFindings.length);
    if(!current)return {findings:r.findings,leftovers:[...r.leftovers,...edits.map(e=>({text:`${e.clause} (there is no item with buttons yet: pick a base item, or start from one: “Make a copy of the Rod of Lordly Might and label the buttons”)`,notUnderstood:true}))]};
    return {findings:[...formFindings,...edits.map(e=>({edit:e,current:true,label:e.label,sentence:e.clause,tier:1})),...r.findings],leftovers:r.leftovers};
  }

  /** Base weapon names and data, for weapon forms. */
  _formHelpers(){
    return {names:(this.catalog.weapons??[]).map(w=>w.name),weapon:n=>this._weaponData(n)};
  }

  /** Give an item one switchable enchantment per weapon form (the Rod of Lordly Might's buttons, …). */
  async _syncForms(item){
    try{
      if(item.type!=="weapon"&&!item.getFlag(MODULE_ID,"forms"))return;
      const lines=await syncForms(item,this._formHelpers());
      if(lines.length)ui.notifications.info(`Item Builder: "${item.name}" has ${lines.length} weapon form${lines.length===1?"":"s"}; its properties change with the form in use.`);
    }catch(err){console.error(`${MODULE_ID} | weapon forms failed`,err);ui.notifications.warn("Item Builder couldn't set up this item's weapon forms. See the console (F12).");}
  }

  /** What applying Describe It changes needs: base weapons, armor and shields by name. */
  _editHelpers(){
    const names=[...(this.catalog.weapons??[]),...(this.catalog.armor??[]),...(this.catalog.shields??[])].map(w=>w.name).filter(n=>n&&!/[,+(]/.test(n));
    return {weapon:n=>this._weaponData(n),base:n=>this._baseData(n),names};
  }

  /** A base weapon, armor or shield's data by name ("plate armor", "plate", "chain mail"). */
  async _baseData(name){
    const sq=s=>normalizeText(s).replace(/\s+armou?r$/,"").replace(/[^a-z0-9]+/g,"");
    const n=sq(name);
    const entry=[...(this.catalog.weapons??[]),...(this.catalog.armor??[]),...(this.catalog.shields??[])].find(w=>sq(w.name)===n);
    if(!entry)return null;
    const doc=await resolveUuid(entry.uuid);
    const data=doc?.toObject?.()??null;
    // Where it came from, so links in a description can point at the new base (not saved on the item).
    if(data)Object.defineProperty(data,"_uuid",{value:doc.uuid,enumerable:false});
    return data;
  }

  /** A base weapon's data by name ("greataxe"), for weapon swaps. */
  async _weaponData(name){
    const n=normalizeText(name).replace(/[ -]/g,"");
    const entry=(this.catalog.weapons??[]).find(w=>normalizeText(w.name).replace(/[ -]/g,"")===n);
    if(!entry)return null;
    const doc=await resolveUuid(entry.uuid);
    const data=doc?.toObject?.()??null;
    // Where it came from, so links in a description can point at the new base (not saved on the item).
    if(data)Object.defineProperty(data,"_uuid",{value:doc.uuid,enumerable:false});
    return data;
  }

  _describePanel(){
    const d=this.describe, r=d.result, b=this.builderData;
    const tierName=t=>b.tiers[t-1]?.name??`Tier ${t}`;
    const results=r?`<div class="ib94-results">
      ${r.findings.length?`<h4>Found ${r.findings.length} thing${r.findings.length>1?"s":""} — untick anything you don't want</h4>
      <ul>${r.findings.map((f,i)=>`<li><label title="${esc(f.sentence)}"><input type="checkbox" name="describe.pick.${i}" checked>
        <span class="ib94-kind">${f.start?"Start From":f.edit?"Change":f.component?"Component":f.origin?.feature?(b.category==="species"?"Trait":"Feature"):f.origin?.spells?"Spells":"Basics"}</span>${f.tier>1?`<span class="ib94-tier">${esc(tierName(f.tier))}</span>`:""} ${esc(f.label)}</label></li>`).join("")}</ul>`:""}
      ${r.leftovers.length&&r.start?`<h4>Not understood (left out)</h4><ul class="ib94-left">${r.leftovers.map(l=>`<li>${esc(l.text)}</li>`).join("")}</ul>
        <p class="hint">Item Builder couldn't work out what these should change. Try wording like “change the battleaxe to a greataxe”, “remove the ram”, “deals cold damage instead of fire”, “the save DC is 19”, or “add resistance to fire damage”.</p>`:""}
      ${r.leftovers.length&&!r.start?`<h4>Not turned into rules</h4><ul class="ib94-left">${r.leftovers.map(l=>`<li>${esc(l.text)}</li>`).join("")}</ul>
        <label class="check"><input type="checkbox" name="describe.keepText" checked> Add these sentences to the item's Description</label>
        <p class="hint">Anything here that is a rule can be added by hand (Rules Text, or the matching component).</p>`:""}
      <div class="ib94-actions"><button type="button" data-describe-apply class="primary"><i class="fa-solid fa-plus"></i> Add Selected</button><button type="button" data-describe-clear><i class="fa-solid fa-xmark"></i> Discard</button></div>
    </div>`:"";
    const origin=b.category==="species"?"species":b.category==="subclass"?"subclass":"";
    const hint=origin==="species"?"Paste the species the way the rules print it: Creature Type, Size and Speed lines, then each trait on its own line as “Trait Name. What it does.” Each trait becomes its own feature, and its rules are read the same way as an item's. Nothing is added until you click <b>Add Selected</b>."
      :origin==="subclass"?"Paste the subclass the way the rules print it: “Fighter Subclass: Champion”, then each feature as “Level 3: Feature Name” followed by what it does. A table of spells by level (“3 | Aid, Bless”) becomes always-prepared spells. Each feature becomes its own feature item, and its rules are read the same way as an item's. Nothing is added until you click <b>Add Selected</b>."
      :`Describe it the way a rulebook would, one rule per sentence. Start a line with a tier name (“${esc(tierName(2))}:”) to put what follows at that tier. Nothing is added until you review the suggestions and click <b>Add Selected</b>.`;
    const placeholder=origin==="species"?"Creature Type: Humanoid&#10;Size: Medium (about 4–5 feet tall)&#10;Speed: 30 feet&#10;As a Dwarf, you have these special traits.&#10;Darkvision. You have Darkvision with a range of 120 feet.&#10;Dwarven Resilience. You have Resistance to Poison damage. You also have Advantage on saving throws you make to avoid or end the Poisoned condition."
      :origin==="subclass"?"Fighter Subclass: Champion&#10;Level 3: Improved Critical&#10;Your attack rolls with weapons and Unarmed Strikes can score a Critical Hit on a roll of 19 or 20 on the d20.&#10;Level 3: Remarkable Athlete&#10;You have Advantage on Initiative rolls and Strength (Athletics) checks."
      :`Weapon (longsword), rare (requires attunement)&#10;You gain a +1 bonus to attack and damage rolls made with this magic weapon. It sheds bright light in a 20-foot radius and dim light for an additional 20 feet.&#10;${esc(tierName(2))}: You can cast Misty Step once per long rest. You have resistance to fire damage.`;
    return `<details class="ib94-describe" ${d.open||r||origin?"open":""}><summary><i class="fa-solid fa-feather-pointed"></i> Describe It <span class="muted">— ${origin?`paste the ${origin} and Item Builder fills in the ${origin==="species"?"traits":"features"}`:"write the item in plain English and Item Builder suggests the components"}</span></summary>
      <p class="hint">${hint}</p>
      <textarea name="describeText" rows="${origin?8:5}" placeholder="${placeholder}">${esc(d.text)}</textarea>
      <div class="ib94-actions"><button type="button" data-describe-read><i class="fa-solid fa-wand-magic-sparkles"></i> Read Description</button></div>
      ${results}
    </details>`;
  }

  /** Add the suggestions the GM kept. */
  async _applyDescribe(){
    const r=this.describe.result; if(!r)return;
    const el=this.element, b=this.builderData;
    const picked=r.findings.filter((_,i)=>el?.querySelector(`[name="describe.pick.${i}"]`)?.checked??true);
    let added=0, basics=0, untypedNoWeapon=false;
    // The text stays in the box until the item is saved, so it can be fixed and read again. Reading it again
    // replaces what the last reading added (components, button labels, description text) instead of doubling it.
    const last=b.describeRun, replaced=!!last;
    if(last){
      const gone=new Set(last.components??[]);
      b.components=b.components.filter(c=>!gone.has(c.id));
      if(last.activityEdits?.length)b.activityEdits=(b.activityEdits??[]).filter(e=>!last.activityEdits.includes(e._describeId));
      if(last.descText&&b.description?.includes(last.descText))b.description=b.description.replace(last.descText,"").replace(/\n{3,}/g,"\n\n").trim();
    }
    if(last?.features?.length)b.features=(b.features??[]).filter(f=>!last.features.includes(f.id));
    if(last?.spells?.length&&b.subclass)b.subclass.spells=(b.subclass.spells??[]).filter(x=>!last.spells.includes(x.id));
    const run=b.describeRun={components:[],activityEdits:[],descText:"",features:[],spells:[]};
    // A species or subclass: its own fields, and each trait / feature as a row on the Traits / Features tab.
    for(const f of picked.filter(f=>f.origin)){
      const o=f.origin; basics++;
      if(o.name)b.name=o.name;
      if(o.species){
        const sp=b.species=speciesSettings(b.species);
        for(const k of ["creatureType","subtype","sizeHint"])if(o.species[k]!==undefined)sp[k]=o.species[k];
        if(o.species.sizes)sp.sizes=o.species.sizes;
        Object.assign(sp.speeds,o.species.speeds??{});Object.assign(sp.senses,o.species.senses??{});
      }
      if(o.subclass){const sc=b.subclass=subclassSettings(b.subclass);if(o.subclass.classIdentifier)sc.classIdentifier=o.subclass.classIdentifier;}
      if(o.description){b.description=[b.description?.trim(),o.description].filter(Boolean).join("\n\n");run.descText=o.description;}
      if(o.feature){
        const kind=b.category==="subclass"?"subclass":"species";
        const row=featureSettings([{kind:"feature",level:o.feature.level??0,name:o.feature.name,text:o.feature.text}],{kind})[0];
        b.features=[...featureSettings(b.features,{kind}),row];run.features.push(row.id);
      }
      if(o.spells){
        const sc=b.subclass=subclassSettings(b.subclass);
        const row={id:originRid(),level:o.spells.level,uuids:[...o.spells.uuids]};
        sc.spells.push(row);run.spells.push(row.id);
      }
    }
    // "Make the Rod of Lordly Might, but …": load that item, apply the ticked changes to a copy, and start from it.
    const startPick=picked.find(f=>f.start);
    if(startPick){
      const base=await resolveUuid(startPick.start.uuid);
      if(!base)return ui.notifications.error(`Item Builder couldn't load "${startPick.start.name}".`);
      const edits=picked.filter(f=>f.edit).map(f=>foundry.utils.deepClone(f.edit));
      let result;
      try{result=await applyEdits(base.toObject(),edits,this._editHelpers());}
      catch(err){console.error(`${MODULE_ID} | applying changes failed`,err);return ui.notifications.error("Item Builder couldn't apply those changes. See the console (F12) for details.");}
      const preview=new CONFIG.Item.documentClass(result.data);
      b.components=[];
      this._hydrateFromItem(preview);
      if(!["weapon","armor","focus","equipment","consumable"].includes(b.category))b.category="equipment";
      b.editingUuid="";
      b.baseUuid=startPick.start.uuid;
      if(b.weaponDamage)b.weaponDamage.source=b.baseUuid;
      try{const plan=await planForms(result.data,this._formHelpers());result.log.push(...plan.lines);result.problems.push(...plan.notes);}
      catch(err){console.warn(`${MODULE_ID} | weapon forms preview failed`,err);}
      b.startFrom={uuid:b.baseUuid,name:base.name,edits,descText:b.description,log:result.log,problems:result.problems};
      basics++;
      for(const p of result.problems)ui.notifications.warn(`Item Builder: ${p}`);
    }
    // Button labels for the item being built or edited: made when it's saved.
    const buttonEdits=picked.filter(f=>f.edit&&f.current).map(f=>({...foundry.utils.deepClone(f.edit),_describeId:rid()}));
    run.activityEdits=buttonEdits.map(e=>e._describeId);
    if(buttonEdits.length){
      b.activityEdits=[...(b.activityEdits??[]),...buttonEdits];basics+=buttonEdits.length;
      const hasForms=buttonEdits.some(e=>e.kind==="form"), hasLabels=buttonEdits.some(e=>e.kind!=="form");
      ui.notifications.info(`Item Builder will ${[hasForms&&"add the weapon forms",hasLabels&&"label the item's buttons"].filter(Boolean).join(" and ")} when you save it.`);
    }
    for(const f of picked.filter(f=>f.basics)){
      const x=f.basics; basics++;
      if(x.name)b.name=x.name;
      if(x.featType)b.featType=x.featType;
      if(x.bgAbilities||x.bgSkills||x.bgTool||x.bgFeat||x.bgWealth||x.bgLanguages){
        const bg=b.background=backgroundSettings(b.background);
        if(x.bgAbilities)bg.abilities=x.bgAbilities.slice(0,3);
        if(x.bgSkills)bg.skills=[...x.bgSkills,"",""].slice(0,2);
        if(x.bgTool)bg.tool=x.bgTool;
        if(x.bgFeat)bg.featUuid=x.bgFeat;
        if(x.bgWealth)bg.wealth=String(x.bgWealth);
        if(x.bgLanguages)bg.languages=true;
      }
      if(x.levelRequirement)b.levelRequirement=String(x.levelRequirement);
      if(x.requirementAbility){b.requirementAbility=x.requirementAbility;b.requirementScore=String(x.requirementScore??"");}
      if(x.category&&b.category!=="feat"){if(x.category!==b.category)b.baseUuid="";b.category=x.category;}
      if(x.armorType!==undefined)b.armorType=x.armorType;
      if(x.baseUuid)b.baseUuid=x.baseUuid;
      if(x.enhancementBonus)b.enhancementBonus=String(x.enhancementBonus);
      if(x.attunement)b.attunement=x.attunement;
      if(x.rarity)b.rarity=x.rarity;
      if(x.tierRarity){while(b.tiers.length<x.tierRarity.tier)b.tiers.push({id:rid(),name:`Tier ${b.tiers.length+1}`});b.tiers[x.tierRarity.tier-1].rarity=x.tierRarity.rarity;}
    }
    // A base weapon set just now: load its damage first, so untyped extra damage can use its type.
    try{ await this._syncWeaponDamageFromBase(); }catch{ /* keep current damage */ }
    const activation=["feat","background","species","subclass"].includes(b.category)?"always":b.attunement==="required"?"attuned":"equipped";
    for(const f of picked.filter(f=>f.component)){
      const {type,...fields}=foundry.utils.deepClone(f.component);
      while(b.tiers.length<f.tier)b.tiers.push({id:rid(),name:`Tier ${b.tiers.length+1}`});
      this._addComponent(type);
      const c=b.components.at(-1);
      if(!["light","power"].includes(type))c.activation=activation;
      const {sameAsWeapon,userStatuses,otherStatuses,sizeCompare,sizeSteps,sizeKey,...rest}=fields;
      if(c.type==="conditional"&&sizeCompare&&c.ruleCategory!=="healing"){c.sizeCompare=sizeCompare;c.sizeSteps=String(sizeSteps||1);if(sizeKey)c.sizeKey=sizeKey;}
      Object.assign(c,rest);
      // "While you are raging" belongs on the item user's side of the rule, "against a prone target" on the other.
      if(c.type==="conditional"&&(userStatuses||otherStatuses)){
        const us=c.ruleCategory==="healing"?"source":(selfSide(c)||"source"), os=us==="source"?"target":"source";
        if(userStatuses?.length)c[`${us}Statuses`]=userStatuses;
        if(otherStatuses?.length)c[`${os}Statuses`]=otherStatuses;
      }
      // Untyped extra damage uses the weapon's own damage type.
      if(sameAsWeapon){
        const wt=b.category==="weapon"?b.weaponDamage?.type:"";
        if(wt)c.damageType=wt;
        else{c.damageType="force";untypedNoWeapon=true;}
      }
      c.tier=f.tier;
      run.components.push(c.id);
      added++;
    }
    const keep=el?.querySelector('[name="describe.keepText"]')?.checked;
    if(keep&&r.leftovers.length){
      const text=r.leftovers.map(l=>l.text).join(" ");
      b.description=[b.description?.trim(),text].filter(Boolean).join("\n\n");
      run.descText=text;
    }
    this.describe.result=null;
    if(replaced&&(added||basics))ui.notifications.info("Item Builder replaced what the previous reading added with this one.");
    if(untypedNoWeapon)ui.notifications.warn("The description didn't name a damage type for the extra damage, and there is no base weapon to take one from, so it is set to Force. Change it on the Offensive Effect card if needed.");
    if(startPick)ui.notifications.info(`Item Builder started from ${b.startFrom.name}${b.startFrom.edits.length?` with ${b.startFrom.edits.length} change${b.startFrom.edits.length===1?"":"s"}`:""}${added?` and added ${added} component${added===1?"":"s"}`:""}. Review it before saving; the original isn't changed.`);
    else ui.notifications.info(`Item Builder added ${added} component${added===1?"":"s"}${basics?` and filled in ${basics} basic setting${basics===1?"":"s"}`:""}. Review them below before saving.`);
  }

  _components(){
    const btn=(type,icon,label)=>`<button type="button" data-add-component="${type}"><i class="fa-solid ${icon}"></i><span>${label}</span></button>`;
    const origin=["species","subclass"].includes(this.builderData.category);
    return `<div class="section-head"><div><h2>Components</h2><p>Add mechanics without touching UUIDs, data paths, or Active Effect keys.</p></div></div>
      ${origin?`<div class="callout"><i class="fa-solid fa-circle-info"></i><div>Components here go on the ${esc(this.builderData.category)} item itself. Most rules belong in its ${this.builderData.category==="species"?"traits":"features"} instead (the <b>${this.builderData.category==="species"?"Traits":"Features"}</b> tab), where players see them on their character sheet.</div></div>`:this._describePanel()}
      <div class="ib90-add">
        <div class="ib90-group"><h4>Character Traits</h4><div class="ib90-buttons">
          ${btn("movement","fa-person-running","Movement")}${btn("sense","fa-eye","Senses")}${btn("ability","fa-dumbbell","Ability Score")}${btn("skill","fa-graduation-cap","Skill")}${btn("tool","fa-screwdriver-wrench","Tool")}${btn("fightingStyle","fa-hand-fist","Fighting Style")}${btn("grantFeat","fa-medal","Feat")}${btn("initiative","fa-stopwatch","Initiative")}${this.builderData.category==="feat"?btn("halfAsi","fa-arrow-up-1-9","2024 Half-ASI"):""}
        </div></div>
        <div class="ib90-group"><h4>Actions</h4><div class="ib90-buttons">
          ${btn("spell","fa-wand-sparkles","Spell")}${btn("reaction","fa-bolt-lightning","Reaction")}${btn("recharge","fa-rotate","Recharge")}${btn("power","fa-burst","Charged Power")}${btn("light","fa-lightbulb","Light")}${btn("reference","fa-align-left","Rules Text")}
        </div></div>
        <div class="ib90-group"><h4>Restrictions</h4><div class="ib90-buttons">
          ${btn("requirement","fa-user-lock","Use Requirement")}
        </div></div>
        <div class="ib90-group"><h4>Rule Effects</h4><div class="ib90-buttons">
          ${btn("offensive","fa-burst","Offensive")}${btn("defensive","fa-shield-halved","Defensive")}${btn("healing","fa-heart-pulse","Healing / Recovery")}${btn("utility","fa-wand-magic-sparkles","Utility / Control")}
        </div></div>
      </div>
    ${this.builderData.components.length?this.builderData.components.map((c,i)=>this._component(c,i)).join(""):`<div class="empty"><i class="fa-solid fa-puzzle-piece"></i><p>No components yet.</p></div>`}`;
  }

  _activation(c,i){return `<label>Active While ${this._tip("When this passive component should apply. Equipped is typical for weapons/armor; Attuned is typical for magic items.")}
    <select name="c.${i}.activation"><option value="always" ${c.activation==="always"?"selected":""}>Owned / Always</option><option value="equipped" ${c.activation==="equipped"?"selected":""}>Equipped</option><option value="attuned" ${c.activation==="attuned"?"selected":""}>Attuned</option></select></label>`}

  _component(c,i){
    let body="";
    if(c.type==="movement")body=`<div class="grid2"><label>Movement Type<select name="c.${i}.movementType">${movementOptions(c.movementType)}</select></label><label>Operation<select name="c.${i}.mode"><option value="add" ${c.mode==="add"?"selected":""}>Increase by</option><option value="override" ${c.mode==="override"?"selected":""}>Grant / Set to</option><option value="atLeast" ${c.mode==="atLeast"?"selected":""}>At Least (unless already higher)</option><option value="equal" ${c.mode==="equal"?"selected":""}>Equal to Walking Speed</option></select></label>${c.mode==="equal"?"":`<label>Feet<input type="number" name="c.${i}.value" value="${esc(c.value)}"></label>`}${this._activation(c,i)}</div>`;
    if(c.type==="sense")body=`<div class="grid2"><label>Sense<select name="c.${i}.sense">${selectOptions({darkvision:"Darkvision",blindsight:"Blindsight",tremorsense:"Tremorsense",truesight:"Truesight",devilsSight:"Devil's Sight"},c.sense,false)}</select></label><label>Operation<select name="c.${i}.mode"><option value="upgrade" ${c.mode==="upgrade"?"selected":""}>Grant / Minimum Range</option><option value="add" ${c.mode==="add"?"selected":""}>Increase Existing Range by</option><option value="override" ${c.mode==="override"?"selected":""}>Set Range to</option></select></label><label>Range (feet)<input type="number" min="0" name="c.${i}.value" value="${esc(c.value)}"></label>${this._activation(c,i)}</div>`;
    if(c.type==="ability")body=`<div class="grid2"><label>Ability<select name="c.${i}.ability">${abilityOptions(c.ability)}</select></label><label>Operation<select name="c.${i}.mode"><option value="add" ${c.mode==="add"?"selected":""}>Increase by</option><option value="override" ${c.mode==="override"?"selected":""}>Set Score to</option></select></label><label>Value<input type="number" name="c.${i}.value" value="${esc(c.value)}"></label>${this._activation(c,i)}</div>`;
    if(c.type==="halfAsi"){
      const allowed=new Set(c.allowedAbilities??Object.keys(cfg("abilities",{})));
      body=`<div class="grid2"><label>Who Chooses?<select name="c.${i}.selectionMode"><option value="choice" ${c.selectionMode==="choice"?"selected":""}>Player Chooses</option><option value="fixed" ${c.selectionMode==="fixed"?"selected":""}>GM Sets Ability</option></select></label>${c.selectionMode==="fixed"?`<label>Ability<select name="c.${i}.ability">${abilityOptions(c.ability)}</select></label>`:`<fieldset class="ib324-abilities"><legend>Allowed Player Choices</legend>${Object.entries(cfg("abilities",{})).map(([key,value])=>`<label><input type="checkbox" name="c.${i}.allowedAbility.${key}" ${allowed.has(key)?"checked":""}> ${esc(loc(value,key))}</label>`).join("")}</fieldset>`}<label>Increase<input value="+1 (maximum 20)" disabled></label></div>${halfAsiIsNative(c,this._nativeItemType())?`<div class="ib60-handling native"><i class="fa-solid fa-layer-group"></i><div><strong>Built into the feat</strong> — written as D&D5e Ability Score Improvement advancement, so D&D5e asks for (or applies) the +1 when the feat is dropped on a character. Works even with Item Builder disabled.</div></div>`:`<div class="ib60-handling runtime"><i class="fa-solid fa-bolt"></i><div><strong>Applied by Item Builder</strong> — D&D5e advancement cannot wait for a later tier, so this +1 is an Active Effect; the player is prompted when the tier unlocks or the feat is added.</div></div>`}`;
    }
    if(c.type==="power"){
      const dmgTypes=Object.fromEntries(Object.entries(cfg("damageTypes",{})).map(([k,x])=>[k,loc(x,k)]));
      const recov=POWER_RECOVERY;
      body=`<div class="grid2">
        <label>Use Takes<select name="c.${i}.activationType">${selectOptions(POWER_ACTIVATIONS,c.activationType||"action",false)}</select></label>
        <label>When ${this._tip("For a special use, when it happens, such as “When you hit with this weapon”.")}<input name="c.${i}.activationCondition" value="${esc(c.activationCondition)}" placeholder="When you hit with this weapon"></label>
        <label>Charges Spent ${this._tip("Charges the cheapest use spends.")}<input type="number" min="1" name="c.${i}.cost" value="${esc(c.cost)}"></label>
        <label>Most Charges at Once ${this._tip("Let the player spend more charges for a bigger effect, up to this many. Leave blank (or the same as Charges Spent) for a fixed cost.")}<input type="number" min="1" name="c.${i}.maxCharges" value="${esc(c.maxCharges)}" placeholder="—"></label>
        <label>Damage<input name="c.${i}.damageFormula" value="${esc(c.damageFormula)}" placeholder="1d6"></label>
        <label>Damage Type<select name="c.${i}.damageType">${selectOptions(dmgTypes,c.damageType||"force",false)}</select></label>
        <label>Each Extra Charge Adds ${this._tip("Damage added for each charge spent past the first use, such as 1d6.")}<input name="c.${i}.extraDamage" value="${esc(c.extraDamage)}" placeholder="1d6"></label>
        <label>Area<select name="c.${i}.area">${selectOptions(POWER_AREAS,c.area??"",false)}</select></label>
        ${c.area?`<label>Area Size (ft.)<input type="number" min="0" step="5" name="c.${i}.areaSize" value="${esc(c.areaSize)}"></label>
        <label>Each Extra Charge Grows It By (ft.)<input type="number" min="0" step="5" name="c.${i}.extraArea" value="${esc(c.extraArea)}" placeholder="—"></label>
        <label>Centered On<select name="c.${i}.areaOn">${selectOptions({target:"The target",self:"You",point:"A point"},c.areaOn||"self",false)}</select></label>`:""}
        <label>Saving Throw<select name="c.${i}.saveAbility"><option value="">None (always hits)</option>${abilityOptions(c.saveAbility)}</select></label>
        ${c.saveAbility?`<label>Save DC ${this._tip("Leave blank to use the owner's spellcasting DC.")}<input name="c.${i}.saveDC" value="${esc(c.saveDC)}" placeholder="spellcasting"></label>
        <label>On a Successful Save<select name="c.${i}.onSave">${selectOptions({half:"Half damage",none:"No damage"},c.onSave||"half",false)}</select></label>`:""}
        <label>Damage Ignores<select name="c.${i}.ignore">${selectOptions(POWER_IGNORES,c.ignore??"",false)}</select></label>
        <label>Item Charges ${this._tip("How many charges the item has. Used only if the item doesn't have charges set already.")}<input type="number" min="0" name="c.${i}.poolMax" value="${esc(c.poolMax)}" placeholder="—"></label>
        <label>Charges Come Back<select name="c.${i}.poolRecovery">${selectOptions(recov,c.poolRecovery??"",false)}</select></label>
        <label>Charges Regained ${this._tip("Leave blank to regain all of them, or a formula such as 1d6+1.")}<input name="c.${i}.poolFormula" value="${esc(c.poolFormula)}" placeholder="all"></label>
      </div>
      <div class="ib60-handling native"><i class="fa-solid fa-check"></i><div><strong>Built into D&amp;D5e</strong> — adds a “${esc(c.name||"Charged Power")}” ${c.saveAbility?"Save":"Damage"} activity that spends the item's charges. ${Number(c.maxCharges)>Number(c.cost)?"When used, D&amp;D5e asks how many charges to spend; each extra one adds the extra damage"+(c.area&&c.extraArea?" and grows the area":"")+".":""}${c.ignore?" Ignoring resistance or immunity is applied by Item Builder when the damage is applied.":""}</div></div>
      <p class="ib80-summary"><i class="fa-solid fa-quote-left"></i> ${esc(powerLine(c))}</p>`;
    }
    if(c.type==="light"){
      const anims={"":"None",...Object.fromEntries(Object.entries(CONFIG.Canvas?.lightAnimations??{}).map(([k,a])=>[k,loc(a?.label,k)]))};
      body=`<div class="grid2">
        <label>Bright Light (ft. radius)<input type="number" min="0" step="5" name="c.${i}.bright" value="${esc(c.bright)}"></label>
        <label>Dim Light Out To (ft. radius) ${this._tip("Total radius of the light, including the bright part. A torch is 20 bright, 40 dim.")}<input type="number" min="0" step="5" name="c.${i}.dim" value="${esc(c.dim)}"></label>
        <label>Color<input type="color" name="c.${i}.color" value="${esc(c.color||"#ffb347")}"></label>
        <label>Animation<select name="c.${i}.animation">${selectOptions(anims,c.animation??"",false)}</select></label>
        <label>Turning It On or Off Takes<select name="c.${i}.activation">${selectOptions(LIGHT_ACTIVATIONS,c.activation||"action",false)}</select></label>
        <label class="check"><input type="checkbox" name="c.${i}.startOn" ${c.startOn?"checked":""}> Starts lit</label>
      </div>
      <div class="ib60-handling runtime"><i class="fa-solid fa-bolt"></i><div><strong>Applied by Item Builder</strong> — adds a “${esc(c.name||"Light")}” activity to the item. Using it turns the light on or off; while lit (and equipped, if the item can be), the owner's tokens shed this light, and their own light comes back when it goes out.</div></div>
      <p class="ib80-summary"><i class="fa-solid fa-quote-left"></i> ${esc(lightLine(c))}.</p>`;
    }
    if(c.type==="fightingStyle"){
      const all=this.catalog.fightingStyles??[];
      const mode=c.mode||"player";
      const native=this._nativeItemType()==="feat"&&(Number(c.tier)||1)<=1;
      const choices=Object.fromEntries(all.map(st=>[st.uuid,st.name]));
      body=`<div class="grid2">
        <label>Who Chooses<select name="c.${i}.mode">${selectOptions({gm:"GM picks the style",player:"Player chooses",},mode,false)}</select></label>
        ${mode==="gm"
          ?`<label>Fighting Style<select name="c.${i}.styleUuid" data-searchable="Search fighting styles…"><option value="">Choose a style…</option>${selectOptions(choices,c.styleUuid,false)}</select></label>`
          :`<fieldset class="ib324-abilities"><legend>Styles they can pick (leave all unticked for every style)</legend>${all.length?all.map(st=>`<label><input type="checkbox" name="c.${i}.pool.${esc(st.uuid)}" ${(c.poolUuids??[]).includes(st.uuid)?"checked":""}> ${esc(st.name)}</label>`).join(""):"<p>No Fighting Style feats were found in your compendiums.</p>"}</fieldset>`}
      </div>
      <div class="ib60-handling ${native?"native":"runtime"}"><i class="fa-solid ${native?"fa-layer-group":"fa-bolt"}"></i><div><strong>${native?"Built into the feat":"Applied by Item Builder"}</strong> — ${native
        ?(mode==="gm"?"written as D&D5e advancement: the style is added when the feat is dropped on a character.":"written as D&D5e advancement: D&D5e asks the player to pick a style when the feat is dropped on a character.")
        :(mode==="gm"?"the style is added to the character when they get the item (or reach this tier), and removed with it.":"the player is asked to choose when they get the item (or reach this tier); the style is removed with the item.")}</div></div>`;
    }
    if(c.type==="grantFeat"){
      const all=this.catalog.feats??[];
      const mode=c.mode||"gm", pool=c.poolType||"origin";
      const sub={origin:"Origin",general:"General",fightingStyle:"Fighting Style",epicBoon:"Epic Boon"};
      const labelOf=f=>`${f.name}${sub[f.subtype]?` (${sub[f.subtype]})`:""}`;
      const choices=Object.fromEntries(all.map(f=>[f.uuid,labelOf(f)]));
      const native=featGrantIsNative(c,this._nativeItemType());
      const listed=(c.poolUuids??[]).map(u=>all.find(f=>f.uuid===u)??{uuid:u,name:resolveUuidSync(u)?.name??"Unknown feat"});
      body=`<div class="grid2">
        <label>Who Chooses<select name="c.${i}.mode">${selectOptions({gm:"GM picks the feat",player:"Player chooses"},mode,false)}</select></label>
        ${mode==="gm"
          ?`<label>Feat<select name="c.${i}.featUuid" data-searchable="Search feats…"><option value="">Choose a feat…</option>${selectOptions(choices,c.featUuid,false)}</select></label>`
          :`<label>Choose From<select name="c.${i}.poolType">${selectOptions(FEAT_POOLS,pool,false)}</select></label>`}
        ${mode!=="gm"&&pool==="list"?`<div class="ib95-pool"><div class="ib311-label">Feats they can pick</div>
          ${listed.length?`<ul>${listed.map(f=>`<li>${esc(f.name)} <button type="button" data-pool-remove="${i}|${esc(f.uuid)}" title="Remove"><i class="fa-solid fa-xmark"></i></button></li>`).join("")}</ul>`:`<p class="hint">No feats listed yet.</p>`}
          <select name="c.${i}.poolAdd" data-searchable="Add a feat…"><option value="">Add a feat…</option>${selectOptions(Object.fromEntries(all.filter(f=>!(c.poolUuids??[]).includes(f.uuid)).map(f=>[f.uuid,labelOf(f)])),"",false)}</select></div>`:""}
        ${this._nativeItemType()==="feat"?"":this._activation(c,i)}
      </div>
      ${all.length?"":`<p class="hint">No feats were found in your compendiums or Items directory.</p>`}
      <div class="ib60-handling ${native?"native":"runtime"}"><i class="fa-solid ${native?"fa-layer-group":"fa-bolt"}"></i><div><strong>${native?"Built into the feat":"Applied by Item Builder"}</strong> — ${native
        ?(mode==="gm"?"written as D&D5e advancement: the feat is added when this feat is dropped on a character.":"written as D&D5e advancement: D&D5e asks the player to pick a feat when this feat is dropped on a character.")
        :(mode==="gm"?"the feat is added to the character while the item is active (see Active While) and removed when it isn't.":"the player picks a feat the first time the item is active; that choice is remembered and the feat is removed while the item isn't active.")} The feat's own advancement (for example an ability increase it offers) is not run.</div></div>`;
    }
    if(c.type==="initiative"){
      const abilities=Object.fromEntries(Object.entries(cfg("abilities",{})).map(([k,v])=>[k,loc(v,k)]));
      const mode=c.bonusMode||"fixed";
      body=`<div class="grid2">
        <label>Bonus<select name="c.${i}.bonusMode">${selectOptions({fixed:"A fixed number",prof:"Proficiency bonus",ability:"Ability modifier",profAbility:"Proficiency bonus + ability modifier",none:"No bonus (advantage only)"},mode,false)}</select></label>
        ${mode==="fixed"?`<label>Amount<input type="number" step="1" name="c.${i}.value" value="${esc(c.value)}" placeholder="2"></label>`:""}
        ${["ability","profAbility"].includes(mode)?`<label>Ability<select name="c.${i}.ability">${selectOptions(abilities,c.ability||"dex",false)}</select></label>`:""}
        <label class="check"><input type="checkbox" name="c.${i}.advantage" ${c.advantage?"checked":""}> Advantage on Initiative</label>
        ${this._activation(c,i)}
      </div>
      <div class="ib60-handling native"><i class="fa-solid fa-layer-group"></i><div><strong>Built into the item</strong> — an Active Effect on the character's Initiative. Works even with Item Builder disabled.</div></div>`;
    }
    if(c.type==="requirement"){
      const kind=c.requireKind||"class", pen=c.penalty||"blockAttune";
      const who=kind==="class"
        ?`<fieldset class="ib324-abilities"><legend>Classes (any of)</legend>${Object.entries(CLASS_CHOICES).map(([k,l])=>`<label><input type="checkbox" name="c.${i}.class.${k}" ${(c.classes??[]).includes(k)?"checked":""}> ${esc(l)}</label>`).join("")}</fieldset>`
        :kind==="ability"?`<label>Ability<select name="c.${i}.ability">${abilityOptions(c.ability||"str")}</select></label><label>Minimum Score<input type="number" min="1" max="30" name="c.${i}.minimum" value="${esc(c.minimum)}"></label>`
        :`<label>Minimum Level<input type="number" min="1" max="20" name="c.${i}.minimum" value="${esc(c.minimum)}"></label>`;
      const penFields=pen==="damage"?`<label>Damage<input name="c.${i}.formula" value="${esc(c.formula)}" placeholder="4d6"></label><label>Damage Type<select name="c.${i}.damageType">${standardDamageOptions(c.damageType||"psychic")}</select></label><label class="check"><input type="checkbox" name="c.${i}.blocks" ${c.blocks?"checked":""}> They also fail to attune or equip it</label>`
        :pen==="speed"?`<label>Speed Reduced By (feet)<input type="number" min="5" step="5" name="c.${i}.formula" value="${esc(c.formula||"10")}"></label>`
        :pen==="disChecks"?`<label>Which Ability<select name="c.${i}.penaltyAbility"><option value="">All checks and saves</option>${abilityOptions(c.penaltyAbility,true).replace('<option value="">—</option>','')}</select></label>`
        :pen==="note"?`<label>What Happens<input name="c.${i}.text" value="${esc(c.text)}" placeholder="The sword's voice whispers, and they must succeed on a DC 15 Wisdom save"></label>`:"";
      body=`<div class="grid2">
        <label>Who Can Use It<select name="c.${i}.requireKind">${selectOptions(REQUIREMENT_KINDS,kind,false)}</select></label>
        ${who}
        <label>If Someone Else Uses It<select name="c.${i}.penalty">${selectOptions(REQUIREMENT_PENALTIES,pen,false)}</select></label>
        ${penFields}
      </div>
      <div class="ib60-handling runtime"><i class="fa-solid fa-bolt"></i><div><strong>Applied by Item Builder</strong> — checked against the character when they attune, equip or use the item, and again when their class, level or ability scores change. Always listed in the item's description.</div></div>
      <p class="ib80-summary"><i class="fa-solid fa-quote-left"></i> ${esc(requirementLine(c))}.</p>`;
    }
    if(c.type==="reaction"){
      const e=c.reactionEffect;
      const fLabel={acBonus:["AC Bonus","2"],reduceDamage:["Reduce Damage By","5, @prof, or 1d10 + @prof"],damageAttacker:["Damage","2d6"],saveAttacker:["Damage on a Failed Save","2d6"],healSelf:["Hit Points Regained","1d8 + @prof"],tempHp:["Temporary Hit Points","1d6 + @prof"],saveBonus:["Saving Throw Bonus","2"]}[e];
      const dmgType=["resistance","reduceDamage"].includes(e)
        ?`<label>Damage Type<select name="c.${i}.damageType"><option value="any" ${c.damageType==="any"?"selected":""}>Any Damage</option>${standardDamageOptions(c.damageType==="any"?"":c.damageType)}</select></label>`
        :["damageAttacker","saveAttacker"].includes(e)?`<label>Damage Type<select name="c.${i}.damageType">${standardDamageOptions(c.damageType==="any"?"force":c.damageType)}</select></label>`:"";
      const saveFields=e==="saveAttacker"?`<label>Save Ability<select name="c.${i}.saveAbility">${abilityOptions(c.saveAbility)}</select></label><label>Save DC<input name="c.${i}.saveDC" value="${esc(c.saveDC)}" placeholder="13 or 8 + @prof + @abilities.con.mod"></label><label>On a Successful Save<select name="c.${i}.onSave"><option value="half" ${c.onSave!=="none"?"selected":""}>Half damage</option><option value="none" ${c.onSave==="none"?"selected":""}>No damage</option></select></label>`:"";
      const note=e==="reduceDamage"?"A fixed amount (such as 5 or @prof) is applied automatically when the player uses the reaction before damage is applied. A rolled amount is rolled on the card for the player to subtract.":["acBonus","resistance","saveBonus"].includes(e)?"Using the reaction applies the effect to the user until the start of their next turn.":"";
      body=`<div class="grid2">
        <label>Trigger ${this._tip("Shown on the character sheet and chat card as the reaction's trigger.")}<select name="c.${i}.trigger">${selectOptions(REACTION_TRIGGERS,c.trigger||"hit",false)}</select></label>
        ${c.trigger==="custom"?`<label>Custom Trigger<input name="c.${i}.triggerText" value="${esc(c.triggerText)}" placeholder="When a creature within 5 feet of you casts a spell"></label>`:""}
        <label>What Happens<select name="c.${i}.reactionEffect">${selectOptions(REACTION_EFFECTS,e,false)}</select></label>
        ${fLabel?`<label>${fLabel[0]}<input name="c.${i}.formula" value="${esc(c.formula)}" placeholder="${esc(fLabel[1])}"></label>`:""}
        ${dmgType}${saveFields}
        ${usesFields(c,i,{recovery:{lr:"Long Rest",sr:"Short Rest",dawn:"Dawn",day:"Day",none:"Never"}})}
      </div>
      <label>Rules Text (optional) ${this._tip("Shown on the chat card when the reaction is used.")}<textarea name="c.${i}.text" rows="2">${esc(c.text)}</textarea></label>
      <div class="ib60-handling native"><i class="fa-solid fa-layer-group"></i><div><strong>Built into the item</strong> — added as a D&D5e activity with Reaction activation${note?`. ${esc(note)}`:"."} Works even with Item Builder disabled.</div></div>
      <p class="ib80-summary"><i class="fa-solid fa-quote-left"></i> ${esc(reactionSummary(c,k=>loc(cfg("abilities",{})[k],k)))}</p>`;
    }
    if(c.type==="recharge"){
      const active=ACTIVE_TRIGGERS.has(c.trigger);
      const slot=c.target==="spellSlot";
      body=`<div class="grid2">
        <label>Recharges<select name="c.${i}.target">${selectOptions(RECHARGE_TARGETS,c.target||"feature",false)}</select></label>
        ${c.target==="feature"?`<label>Ability Name ${this._tip("The class ability whose uses are restored, as it is named on the character sheet. Partial names work: Focus finds Monk's Focus.")}<input name="c.${i}.featureName" list="ib-recharge-abilities" value="${esc(c.featureName)}" placeholder="Channel Divinity"><datalist id="ib-recharge-abilities">${CLASS_ABILITY_SUGGESTIONS.map(n=>`<option value="${esc(n)}">`).join("")}</datalist></label>`:""}
        ${slot?`<label>Highest Slot Level<select name="c.${i}.slotLevel">${selectOptions(Object.fromEntries([1,2,3,4,5,6,7,8,9].map(n=>[String(n),`${n}${["","st","nd","rd"][n]??"th"} level`])),String(c.slotLevel||"3"),false)}</select></label>`:""}
        <label>${slot?"Slots Regained":"Uses Regained"} ${this._tip("A number or a formula, such as 1, 2, 1d4 or @prof.")}<input name="c.${i}.amount" value="${esc(c.amount)}" placeholder="1" ${c.all&&!slot?"disabled":""}></label>
        ${slot?"":`<label class="check"><input type="checkbox" name="c.${i}.all" ${c.all?"checked":""}> Regain all expended uses</label>`}
        <label>How It Happens<select name="c.${i}.trigger">${selectOptions(RECHARGE_TRIGGERS,c.trigger||"bonus",false)}</select></label>
        ${slot?"":`<label class="check"><input type="checkbox" name="c.${i}.onlyIfEmpty" ${c.onlyIfEmpty?"checked":""}> Only when no uses are left</label>`}
        ${c.trigger==="critical"?`<label class="check"><input type="checkbox" name="c.${i}.thisItemOnly" ${c.thisItemOnly?"checked":""}> Only with this item</label>`:""}
        ${usesFields(c,i,{recovery:{lr:"Long Rest",sr:"Short Rest",dawn:"Dawn",day:"Day",none:"Never"}})}
        ${this._activation(c,i)}
      </div>
      <div class="ib60-handling ${active?"native":"runtime"}"><i class="fa-solid ${active?"fa-layer-group":"fa-bolt"}"></i><div>${active
        ?`<strong>Built into the item</strong> — added as a D&D5e activity the player uses, with its own uses on the character sheet. Item Builder restores the uses when it's used (and asks which ability or slot when there's a choice).`
        :`<strong>Automated by Item Builder</strong> — happens on its own ${esc(rechargeSummary({...c,usesMode:"unlimited"}).split(",")[0].toLowerCase())}, and posts a chat message saying what was regained. Its limit is tracked as a D&D5e activity on the item, which the player can also use by hand.`}</div></div>
      <p class="ib80-summary"><i class="fa-solid fa-quote-left"></i> ${esc(rechargeSummary(c,k=>loc(cfg("abilities",{})[k],k)))}</p>`;
    }
    if(c.type==="reference")body=`<label>Rules Text ${this._tip("Reference text for mechanics that Item Builder does not automate, such as allowing a two-handed weapon to be wielded in one hand.")}<textarea name="c.${i}.text" rows="5" placeholder="You can wield this two-handed weapon with one hand.">${esc(c.text)}</textarea></label><p class="hint">This is displayed in the item's description and preview but does not apply automation.</p>`;
    if(c.type==="spell")body=`<div class="grid2">
      <label>Spell ${this._tip("Choose a spell by name from your available D&D5e spell compendiums. No UUID entry is required.")}
        <select name="c.${i}.spellUuid" data-searchable="Search spells…">${this._catalogOptions(this.catalog.spells,c.spellUuid,"Choose a spell…")}</select></label>
      <label>Casting Ability<select name="c.${i}.castingAbility"><option value="">Actor / spell default</option>${abilityOptions(c.castingAbility)}</select></label>
      <label>Casting Level<input type="number" min="0" max="9" name="c.${i}.level" value="${esc(c.level)}" placeholder="Spell default"></label>
      <label class="check"><input type="checkbox" name="c.${i}.displayInSpellbook" ${c.displayInSpellbook?"checked":""}> Show in Item Spells</label>
      ${usesFields(c,i,{recovery:{lr:"Long Rest",sr:"Short Rest",dawn:"Dawn",day:"Day",none:"Never"}})}
    </div>`;
    if(c.type==="tool"){const list=this._toolList();const opts=list.some(t=>t.id===c.tool)?"":`<option value="${esc(c.tool)}" selected>${esc(c.toolLabel||c.tool)}</option>`;body=`<div class="grid2">
      <label>Tool ${this._tip("The tool this item makes its owner proficient with. Rolls with it use D&D5e's own tool checks.")}
        <select name="c.${i}.tool" data-searchable="Search tools…">${opts}${list.map(t=>`<option value="${esc(t.id)}" ${t.id===c.tool?"selected":""}>${esc(t.label)}</option>`).join("")}</select></label>
      <label>Training ${this._tip("Proficient grants normal proficiency. Expertise doubles the proficiency bonus with this tool. A better training the character already has is kept.")}
        <select name="c.${i}.proficiency">
          <option value="1" ${String(c.proficiency)==="1"?"selected":""}>Proficient</option>
          <option value="2" ${String(c.proficiency)==="2"?"selected":""}>Expertise</option>
        </select></label>
      <label>Use Ability ${this._tip("Leave Default to use the tool's normal ability (Dexterity for Thieves' Tools, and so on).")}
        <select name="c.${i}.ability"><option value="">Default ability</option>${abilityOptions(c.ability)}</select></label>
      ${this._activation(c,i)}
    </div>`;}
    if(c.type==="skill")body=`<div class="grid2">
      <label>Skill ${this._tip("Choose the skill this item grants or modifies.")}
        <select name="c.${i}.skill">${skillOptions(c.skill)}</select></label>
      <label>Training ${this._tip("Proficient grants normal proficiency. Expertise doubles the proficiency bonus for this skill.")}
        <select name="c.${i}.proficiency">
          <option value="1" ${String(c.proficiency)==="1"?"selected":""}>Proficient</option>
          <option value="2" ${String(c.proficiency)==="2"?"selected":""}>Expertise</option>
        </select></label>
      <label>Use Ability ${this._tip("Leave Default to use the skill's normal ability. Choose another ability to make this skill use that ability while the item effect is active.")}
        <select name="c.${i}.ability"><option value="">Default ability</option>${abilityOptions(c.ability)}</select></label>
      ${this._activation(c,i)}
    </div>`;

    if(c.type==="conditional"){
      // v0.3.11 items did not store a category. Infer it so they remain fully editable.
      if(!RULE_CATEGORIES[c.ruleCategory]) c.ruleCategory=["resistance","immunity","vulnerability"].includes(c.effect)?"defensive":"offensive";
      const category=RULE_CATEGORIES[c.ruleCategory];
      const participants=participantLabels(c);
      const defensive=["resistance","immunity","vulnerability"].includes(c.effect);
      const formula=FORMULA_RULES.has(c.effect);
      const damage=DAMAGE_RULES.has(c.effect);
      const effectOptions=Object.entries(category.effects).map(([key,text])=>`<option value="${key}" ${c.effect===key?"selected":""}>${text}</option>`).join("");
      let relevantFields="";
      const formulaLabels={extraDamage:["Extra Damage Formula","2d10"],sameTypeDamage:["Extra Damage Formula","2d10"],attackBonus:["Attack Bonus","1"],reachBonus:["Additional Reach (feet)","5"],acBonus:["AC Bonus","1"],saveBonus:["Saving Throw Bonus","1"],bonusHealing:["Bonus Healing Formula","1d4"],healingReceived:["Healing Modifier (can be negative)","2"],temporaryHp:["Temporary HP Granted","1d4 + @prof"],recoveryBonus:["Bonus per Hit Die","2"],movementControl:["Speed Change (feet)","10 or -10"],rollModifier:["Dice (or number)","1d4"],acModifier:["AC Change (number)","-2"]};
      if(formula){const [label,ph]=formulaLabels[c.effect]??["Formula / Modifier","2 or 1d6"];relevantFields+=`<label>${label}<input name="c.${i}.formula" value="${esc(c.formula)}" placeholder="${esc(ph)}"></label>`;}
      if(c.effect==="extraDamage") relevantFields+=`<label>Extra Damage Type<select name="c.${i}.damageType">${standardDamageOptions(c.damageType)}</select></label>`;
      if(c.effect==="sameTypeDamage") relevantFields+=`<label>Triggering Damage Type ${this._tip("The extra damage is rolled only when the activity deals this type, and the additional damage uses this same type.")}<select name="c.${i}.damageType">${standardDamageOptions(c.damageType)}</select></label>`;
      if(["extraDamage","sameTypeDamage"].includes(c.effect)) relevantFields+=`<label class="check"><input type="checkbox" name="c.${i}.canCrit" ${c.canCrit?"checked":""}> Can This Damage Crit? ${this._tip("When enabled, this extra damage inherits a critical hit from the triggering attack and uses D&D5e's configured critical-damage rules.")}</label>`;
      if(defensive) relevantFields+=`<label>Affected Damage Type ${this._tip("Choose Any Resulting Damage to affect the whole matching attack, or restrict the rule to one normal D&D damage type.")}<select name="c.${i}.damageType"><option value="any" ${c.damageType==="any"?"selected":""}>Any Resulting Damage</option>${standardDamageOptions(c.damageType==="any"?"radiant":c.damageType)}</select></label>`;
      if(OFFENSIVE_DAMAGE_RULES.has(c.effect)) relevantFields+=`<label>Affected Damage Type ${this._tip("Choose Any Resulting Damage or restrict this offensive bypass/vulnerability to one normal D&D damage type.")}<select name="c.${i}.damageType"><option value="any" ${c.damageType==="any"?"selected":""}>Any Resulting Damage</option>${standardDamageOptions(c.damageType==="any"?"radiant":c.damageType)}</select></label>`;
      if(c.ruleCategory==="defensive") relevantFields+=`<label>Applies When ${this._tip("Which incoming event this defensive effect applies to.")}<select name="c.${i}.trigger">${selectOptions(triggerOptions(c.effect),c.trigger||"damage",false)}</select></label>`;
      if(c.ruleCategory==="defensive"&&c.trigger==="saveAgainstCondition") relevantFields+=`<label>Condition ${this._tip("Applies to saves against something that would give this condition, such as a vampire's charm. Item Builder reads the condition from the spell or ability's effects (or its description).")}<select name="c.${i}.status">${conditionOptions(c.status)}</select></label>`;
      if(["saveBonus","saveAdvantage"].includes(c.effect)) relevantFields+=`<label>Saving Throw Ability<select name="c.${i}.ability"><option value="">Any Save</option>${abilityOptions(c.ability,true).replace('<option value="">—</option>','')}</select></label>`;
      if(["advantage","disadvantage"].includes(c.effect)){
        const rt=c.rollTarget||"attack";
        relevantFields+=`<label>Applies To Roll ${this._tip("Which rolls get advantage or disadvantage. Attack rolls follow this item's attacks; the others apply to the item user.")}<select name="c.${i}.rollTarget">${selectOptions(ROLL_TARGETS,rt,false)}</select></label>`;
        if(["save","check"].includes(rt))relevantFields+=`<label>Ability<select name="c.${i}.ability"><option value="">Any Ability</option>${abilityOptions(c.ability,true).replace('<option value="">—</option>','')}</select></label>`;
        if(rt==="skill")relevantFields+=`<label>Skill<select name="c.${i}.skill"><option value="">Any Skill</option>${selectOptions(cfg("skills",{}),c.skill,false)}</select></label>`;
      }
      if(c.effect==="acModifier")relevantFields+=`<label>Who Gets It ${this._tip("The item user: their AC changes while the item is active. The target: the item's attack, save and damage cards get an Apply Effect button that changes the target's AC (use a negative number to lower it).")}<select name="c.${i}.appliesTo">${selectOptions(STATUS_TARGETS,c.appliesTo||"self",false)}</select></label>`;
      if(c.effect==="rollModifier"){
        const who=c.rollWho||"self",rt=modRollTarget(c);
        relevantFields+=`<label>Add or Subtract ${this._tip("Add puts the dice on the roll (like Bless); Subtract takes them off (like Bane). Typing -1d4 in the dice box also subtracts.")}<select name="c.${i}.modSign">${selectOptions({add:"Add to the roll",subtract:"Subtract from the roll"},c.modSign||"add",false)}</select></label>`;
        relevantFields+=`<label>Whose Rolls ${this._tip("The item user's own rolls; the attack (or damage) rolls of creatures attacking the item user; saving throws other creatures make against the item user's spells and abilities; or a target, which gets an Apply Effect button on the item's attack, save and damage cards.")}<select name="c.${i}.rollWho">${selectOptions(MOD_WHO,who,false)}</select></label>`;
        relevantFields+=`<label>Applies To Roll<select name="c.${i}.rollTarget">${selectOptions(modRollTargets(who),rt,false)}</select></label>`;
        if(["save","check"].includes(rt))relevantFields+=`<label>Ability<select name="c.${i}.ability"><option value="">Any Ability</option>${abilityOptions(c.ability,true).replace('<option value="">—</option>','')}</select></label>`;
        if(rt==="skill")relevantFields+=`<label>Skill<select name="c.${i}.skill"><option value="">Any Skill</option>${selectOptions(cfg("skills",{}),c.skill,false)}</select></label>`;
        if(who==="target")relevantFields+=`<label class="check"><input type="checkbox" name="c.${i}.oneRoll" ${c.oneRoll?"checked":""}> Only Its Next Roll ${this._tip("The effect ends after the target makes one matching roll (Cutting Words style). Otherwise it lasts for the activity's duration, like Bane.")}</label>`;
      }
      if(isTargetEffect(c))relevantFields+=`<label>How Long ${this._tip("How long the effect stays on the target. The activity's duration uses the Duration set on the item's attack or save. The turn-based choices are counted on the item user's turns in combat.")}<select name="c.${i}.targetDuration">${selectOptions(TARGET_DURATIONS,c.targetDuration||"",false)}</select></label>`;
      if(isTargetEffect(c)){
        relevantFields+=`<label>How Often ${this._tip("No limit: every attack, save or damage card gets an Apply Effect button. A limit (such as once per turn) gives the item its own activity with one use instead; use it after a hit to apply the effect, and D&D5e refuses another use until it recovers.")}<select name="c.${i}.useLimit">${selectOptions(USE_LIMITS,c.useLimit||"",false)}</select></label>`;
        if(c.useLimit)relevantFields+=`<label>Use When ${this._tip("Shown on the activity, such as: when you hit with an attack.")}<input type="text" name="c.${i}.useWhen" value="${esc(c.useWhen||"")}" placeholder="when you hit with an attack"></label>`;
      }
      if(c.effect==="sizeChange"){
        const sizes=Object.fromEntries(Object.entries(cfg("actorSizes",{})).filter(([,v])=>typeof v==="object").map(([k,v])=>[k,loc(v,k)]));
        const mode=c.sizeMode||"grow";
        relevantFields+=`<label>How ${this._tip("Grow/shrink is relative to the creature's normal size (Enlarge makes a Medium creature Large and a Small creature Medium). Set makes the creature exactly that size.")}<select name="c.${i}.sizeMode">${selectOptions({grow:"Grow by size categories",shrink:"Shrink by size categories",set:"Become a set size"},mode,false)}</select></label>`;
        relevantFields+=mode==="set"
          ?`<label>Size<select name="c.${i}.size">${selectOptions(sizes,c.size||"lg",false)}</select></label>`
          :`<label>Amount<select name="c.${i}.sizeSteps">${selectOptions(Object.fromEntries([1,2,3].map(n=>{
              const name=k=>loc(cfg("actorSizes",{})[k],k);
              const dir=mode==="shrink"?-1:1;
              const ex=["sm","med","lg"].map(k=>`${name(k)} → ${name(sizeAfter(k,dir*n))}`).filter(t=>!/(\S+) → \1$/.test(t)).slice(0,2).join(", ");
              return [String(n),`${["One","Two","Three"][n-1]} size${n>1?"s":""} ${mode==="shrink"?"smaller":"larger"} (${ex})`];
            })),String(Math.abs(Number(c.sizeSteps)||1)),false)}</select></label>`;
      }
      if(c.effect==="movementControl") relevantFields+=`<label>Movement Type<select name="c.${i}.ability">${movementOptions(c.ability||"walk")}</select></label>`;
      if(c.effect==="statusEffect") relevantFields+=`<label>Status / Condition<select name="c.${i}.status">${conditionOptions(c.status)}</select></label><label>Who Gets It ${this._tip("The item user: they have this condition while the item is active. The target: the item's attack, save and damage cards get an Apply Effect button for it.")}<select name="c.${i}.appliesTo">${selectOptions(STATUS_TARGETS,c.appliesTo||"self",false)}</select></label>`;
      if(c.effect==="activeEffect") relevantFields+=`<label>Active Effect Key<input name="c.${i}.activeEffectKey" value="${esc(c.activeEffectKey)}" placeholder="system.attributes.ac.bonus"></label><label>Mode<select name="c.${i}.activeEffectMode"><option value="2" ${c.activeEffectMode==="2"?"selected":""}>Add</option><option value="5" ${c.activeEffectMode==="5"?"selected":""}>Override</option><option value="0" ${c.activeEffectMode==="0"?"selected":""}>Custom</option></select></label><label>Value<input name="c.${i}.activeEffectValue" value="${esc(c.activeEffectValue)}"></label>`;
      const self=selfSide(c);
      const showSource=self!=="source"||c.sourceTypes?.length||c.sourceSubtype;
      const showTarget=self!=="target"||c.targetTypes?.length||c.targetSubtype;
      const whoNote=self?` The ${self==="source"?participants.source:participants.target} is always the item's user, so only the other creature's type can be filtered; conditions can be checked on both.`:"";
      const nameTip=c.ruleCategory==="defensive"
        ?"Only applies when the attacker's attack or ability has this text in its name: “Bite” matches Bite and Poisonous Bite. Leave blank to apply to every attack and ability."
        :"Only applies when the attack or ability being used has this text in its name: “Bite” matches Bite and Poisonous Bite. Leave blank to apply to every attack and ability.";
      body=`<div class="rule-category ${esc(c.ruleCategory)}"><h3><i class="fa-solid ${category.icon}"></i> ${category.label}</h3><input type="hidden" name="c.${i}.ruleCategory" value="${esc(c.ruleCategory)}">${this._handlingBanner(c,i)}
        <div class="grid2">
          <label>Effect<select name="c.${i}.effect">${effectOptions}</select></label>
          ${relevantFields}
        </div>
        <fieldset class="ib80-conditions"><legend>Only when… <span class="muted">(optional)</span></legend>
          <p class="hint">Leave everything here blank and the effect always applies. Each box you fill in narrows it, and all of them must match.${esc(whoNote)}</p>
          <div class="grid2">
            ${showSource?`<div class="ib311-field-block">
              <div class="ib311-label">${esc(participants.source)} Is ${this._tip(`Leave all unchecked for any creature type.`)}</div>
              ${creatureChecklist(`c.${i}.sourceType`,c.sourceTypes)}
            </div>`:""}
            ${showTarget?`<div class="ib311-field-block">
              <div class="ib311-label">${esc(participants.target)} Is ${this._tip(`Leave all unchecked for any creature type.`)}</div>
              ${creatureChecklist(`c.${i}.targetType`,c.targetTypes)}
            </div>`:""}
            ${showSource?`<label>${esc(participants.source)} Subtype ${this._tip(`Uses subtype metadata first, then custom creature type or actor name when metadata is blank.`)}
              <select name="c.${i}.sourceSubtype">${creatureSubtypeOptions(c.sourceSubtype)}</select></label>`:""}
            ${showTarget?`<label>${esc(participants.target)} Subtype ${this._tip(`Uses subtype metadata first, then custom creature type or actor name when metadata is blank.`)}
              <select name="c.${i}.targetSubtype">${creatureSubtypeOptions(c.targetSubtype)}</select></label>`:""}
            ${(()=>{const side=(k)=>{const user=self===k;const label=`${k==="source"?participants.source:participants.target} Has a Condition`;
              const tip=user?"Only while the item's user has at least one of the checked conditions, such as Raging or Bloodied. Leave all unchecked to ignore conditions.":"Only when the other creature has at least one of the checked conditions, such as Prone or Frightened. Leave all unchecked to ignore conditions.";
              const list=c[`${k}Statuses`]??[];
              return `<details class="ib311-field-block ib97-status-block" ${list.length?"open":""}><summary class="ib311-label">${esc(label)}${list.length?` <span class="muted">(${list.length})</span>`:""} ${this._tip(tip)}</summary>${statusChecklist(`c.${i}.${k}Status`,list)}</details>`;};
              const noOther=c.ruleCategory==="healing"?false:["check","skill","initiative","concentration"].includes(c.rollTarget)&&(["advantage","disadvantage"].includes(c.effect)||(c.effect==="rollModifier"&&(c.rollWho||"self")==="self"));
              const userFirst=self==="target"?["target","source"]:["source","target"];
              return userFirst.filter(k=>!(noOther&&k!==self)).map(side).join("");})()}
            ${(()=>{const noOther=c.ruleCategory==="healing"||(["check","skill","initiative","concentration"].includes(c.rollTarget)&&(["advantage","disadvantage"].includes(c.effect)||(c.effect==="rollModifier"&&(c.rollWho||"self")==="self"))&&c.ruleCategory==="utility");
              if(noOther)return "";
              const otherName=self==="target"?participants.source:participants.target;
              const steps=["larger","smaller"].includes(c.sizeCompare)?`<label>By at Least<select name="c.${i}.sizeSteps">${selectOptions({"1":"1 size","2":"2 sizes","3":"3 sizes","4":"4 sizes"},String(c.sizeSteps||"1"),false)}</select></label>`
                :["minSize","maxSize"].includes(c.sizeCompare)?`<label>Size<select name="c.${i}.sizeKey">${selectOptions(SIZE_KEYS,c.sizeKey||"lg",false)}</select></label>`:"";
              return `<label>${esc(otherName)}'s Size ${this._tip("Compares the other creature's size with the item user's current size (including any size change), e.g. Larger Than the Item User for “if the target is larger than you”.")}<select name="c.${i}.sizeCompare">${selectOptions(SIZE_COMPARE,c.sizeCompare||"",false)}</select></label>${steps}`;})()}
            <label>${c.ruleCategory==="defensive"?"Attacker's Attack or Ability Named":"Attack or Ability Named"} ${this._tip(nameTip)}
              <input name="c.${i}.activityName" value="${esc(c.activityName)}" placeholder="Any attack or ability"></label>
          </div>
        </fieldset>
        <p class="ib80-summary" data-summary="${i}"><i class="fa-solid fa-quote-left"></i> ${esc(ruleSentence(c))}</p></div>`;
    }

    const badge=c.type==="conditional"?(RULE_CATEGORIES[c.ruleCategory]?.label??"Rule Effect"):c.type;
    return `<article class="component ${c.type==="conditional"?`rule-card ${esc(c.ruleCategory)}`:""}"><header><div><span class="badge">${esc(badge)}</span><input name="c.${i}.name" value="${esc(c.name)}"></div><button type="button" data-remove-component="${i}" title="Remove"><i class="fa-solid fa-trash"></i></button></header>
      <div class="meta"><label>Begins at <select name="c.${i}.tier">${tierOptions(this.builderData.tiers,c.tier)}</select></label></div><div class="component-body">${body}</div></article>`;
  }

  _progression(){
    const b=this.builderData;
    return `<div class="section-head"><div><h2>Progression</h2><p>Create Dormant/Awakened/Exalted items or any other tier structure.</p></div><button type="button" data-add-tier><i class="fa-solid fa-plus"></i> Add Tier</button></div>
      <div class="callout progression"><i class="fa-solid fa-hand-pointer"></i><div><strong>How to progress the item manually:</strong><br>1. Create the item.<br>2. Open that item's sheet.<br>3. Click the <b>Item Builder Tier</b> button at the top of the sheet.<br>4. Choose the new tier.<br>5. Click <b>Apply</b>.<br><br>Any components whose <b>Begins at</b> tier has now been reached will activate.</div></div>
      <div class="tier-list">${b.tiers.map((t,i)=>`<div class="ib91-tier"><div class="tier-row"><span>${i+1}</span><input name="tier.${i}.name" value="${esc(t.name)}"><button type="button" data-remove-tier="${i}" title="Remove tier"><i class="fa-solid fa-trash"></i></button></div>
        ${["feat","background","species","subclass"].includes(b.category)?"":`<label class="ib93-rarity">${i===0?`Rarity <span class="muted">${esc(loc(cfg("itemRarity",cfg("rarities",{}))[b.rarity],b.rarity)||"none")} (set on Basics)</span>`:`Rarity at this tier ${this._tip("Raises the item's rarity when it reaches this tier. No change keeps the rarity from the tier before.")}<select name="tier.${i}.rarity"><option value="">No change</option>${selectOptions(cfg("itemRarity",cfg("rarities",{})),t.rarity??"",false)}</select>`}</label>`}
        <label class="ib91-note"><i class="fa-solid fa-eye-slash"></i> ${i===0?"Starting state":"How it reaches this tier"} <span class="muted">(GM only)</span><textarea name="tier.${i}.gmNote" rows="2" placeholder="${i===0?"e.g. Found dormant in the lich's vault; the wielder doesn't know its true name.":"e.g. Awakens when the wielder lands the killing blow on a dragon."}">${esc(t.gmNote??"")}</textarea></label></div>`).join("")}</div>
      <label class="ib91-note"><i class="fa-solid fa-eye-slash"></i> Progression Notes <span class="muted">(GM only)</span> ${this._tip("Your own reminders about how this item grows. Shown only to GMs: here and in the tier window on the item sheet. Players never see it.")}
        <textarea name="progressionNotes" rows="4" placeholder="e.g. Ties to Kaelen's backstory. Reveal the second tier's name only after the temple session.">${esc(b.progressionNotes??"")}</textarea></label>
      <label>Starting Tier<select name="currentTier">${tierOptions(b.tiers,b.currentTier)}</select></label>
      <h3>Unlock Summary</h3>
      ${b.tiers.map((t,i)=>{const list=b.components.filter(c=>Number(c.tier)===i+1);return `<div class="tier-summary"><strong>${esc(t.name)}</strong>${i>0&&t.rarity?` <span class="muted">→ ${esc(loc(cfg("itemRarity",cfg("rarities",{}))[t.rarity],t.rarity))}</span>`:""}${t.gmNote?`<p class="ib91-summary-note"><i class="fa-solid fa-eye-slash"></i> ${esc(t.gmNote)}</p>`:""}${list.length?`<ul>${list.map(c=>`<li>${esc(c.name)}</li>`).join("")}</ul>`:"<p>No new components.</p>"}</div>`}).join("")}`;
  }

  _previewText(c){
    const tier=this.builderData.tiers[(Number(c.tier)||1)-1]?.name??`Tier ${c.tier}`;
    if(c.type==="movement"&&c.mode==="equal")return `${tier}: ${esc(loc(cfg("movementTypes",{})[c.movementType],c.movementType))} equal to walking speed.`;
    if(c.type==="movement")return `${tier}: ${c.mode==="add"?"+":c.mode==="atLeast"?"At least":"Set"} ${esc(c.value)} ft. ${esc(loc(cfg("movementTypes",{})[c.movementType],c.movementType))}.`;
    if(c.type==="sense")return `${tier}: ${c.mode==="add"?"+":""}${esc(c.value)} ft. ${esc({darkvision:"Darkvision",blindsight:"Blindsight",tremorsense:"Tremorsense",truesight:"Truesight",devilsSight:"Devil's Sight"}[c.sense]??c.sense)}.`;
    if(c.type==="ability")return `${tier}: ${c.mode==="add"?"+":"Set"} ${esc(c.value)} ${esc(loc(cfg("abilities",{})[c.ability],c.ability))}.`;
    if(c.type==="spell"){const s=this.catalog.spells.find(x=>x.uuid===c.spellUuid)??resolveUuidSync(c.spellUuid);return `${tier}: grants ${esc(s?.name??"no spell selected")}.`}
    if(c.type==="reaction")return `${tier}: ${esc(reactionSummary(c,k=>loc(cfg("abilities",{})[k],k)))}`;
    if(c.type==="recharge")return `${tier}: ${esc(rechargeSummary(c,k=>loc(cfg("abilities",{})[k],k)))}`;
    if(c.type==="requirement")return `${tier}: ${esc(requirementLine(c))}.`;
    if(c.type==="light")return `${tier}: ${esc(lightLine(c))}.`;
    if(c.type==="power")return `${tier}: ${esc(powerLine(c))}`;
    if(c.type==="fightingStyle"){const all=this.catalog.fightingStyles??[];const nm=u=>all.find(x=>x.uuid===u)?.name??"a Fighting Style";return `${tier}: ${c.mode==="gm"?`gains ${esc(nm(c.styleUuid))}`:`player chooses a Fighting Style${c.poolUuids?.length?` (${esc(c.poolUuids.map(nm).join(", "))})`:""}`}.`;}
    if(c.type==="tool"){const training=String(c.proficiency)==="2"?"Expertise":"Proficiency";const abil=c.ability?` using ${loc(cfg("abilities",{})[c.ability],c.ability)}`:"";return `${tier}: ${training} with ${esc(c.toolLabel||c.tool)}${esc(abil)}.`}
    if(c.type==="skill"){const sk=cfg("skills",{})[c.skill];const training=String(c.proficiency)==="2"?"Expertise":"Proficiency";const abil=c.ability?` using ${loc(cfg("abilities",{})[c.ability],c.ability)}`:"";return `${tier}: ${training} in ${esc(loc(sk,c.skill))}${esc(abil)}.`}
    if(c.type==="halfAsi")return `${tier}: +1 ${c.selectionMode==="fixed"?esc(loc(cfg("abilities",{})[c.ability],c.ability)):c.selectedAbility?esc(loc(cfg("abilities",{})[c.selectedAbility],c.selectedAbility)):"ability score chosen by the player"} (maximum 20).`;
    if(c.type==="reference")return `${tier}: ${esc(c.name)} — ${esc(c.text||"No rules text entered")}`;
    if(c.type==="conditional"){
      // The rule as players will read it ("Advantage on saving throws against spells and magical effects, only from aberrations…").
      let said="";try{said=ruleSentence(c,{player:true});}catch{}
      if(said)return `${tier}: ${esc(said.replace(/\.$/,""))}. <span class="ib60-tag">${esc(handlingLabel(c,this._nativeItemType(),{ownUse:this._ownUse()}))}</span>`;
    }
    if(c.type==="conditional")return `${tier}: ${esc(RULE_CATEGORIES[c.ruleCategory]?.label??"Rule Effect")} — ${esc(RULE_CATEGORIES[c.ruleCategory]?.effects?.[c.effect]??c.effect)}${FORMULA_RULES.has(c.effect)&&c.formula?` ${esc(c.formula)}`:""}${DAMAGE_RULES.has(c.effect)&&c.damageType&&c.damageType!=="any"?` (${esc(c.damageType)})`:""}. <span class="ib60-tag">${esc(handlingLabel(c,this._nativeItemType(),{ownUse:this._ownUse()}))}</span>`;
    return `${tier}: ${esc(c.name)}`;
  }

  _refreshPreview(){
    const p=this.element?.querySelector("[data-preview]");if(!p)return;
    const b=this.builderData,base=this._baseList().find(x=>x.uuid===b.baseUuid)??(b.startFrom?.uuid&&b.startFrom.uuid===b.baseUuid?{name:b.startFrom.name}:null);
    const enh=Number(b.enhancementBonus)||0;const baseLabel=base?`${base.name}${enh?` +${enh}`:""}`:"";
    const wd=b.weaponDamage;const dmg=b.category==="weapon"&&wd?.number&&wd?.denomination?`<p><strong>Damage:</strong> ${esc(wd.number)}d${esc(wd.denomination)}${enh?` + ${enh}`:""} ${esc(loc(cfg("damageTypes",{})[wd.type],wd.type))}${wd.versatile?` (versatile ${esc(wd.versatileNumber||wd.number)}d${esc(wd.versatileDenomination||"↑")})`:""}</p>`:"";
    const bgInfo=b.category==="background"?this._backgroundPreview():["species","subclass"].includes(b.category)?this._originPreview():"";
    const origin=["species","subclass"].includes(b.category);
    p.innerHTML=`<h3>${esc(b.name)}</h3>${bgInfo}<p class="muted">${esc(b.category)}${baseLabel?` • base: ${esc(baseLabel)}`:""}${origin?"":` • ${esc(b.tiers[b.currentTier-1]?.name??"Tier 1")}`}</p>${dmg}${b.components.length?b.components.map(c=>`<p>${this._previewText(c)}</p>`).join(""):origin?"":"<p>No components yet.</p>"}`;
  }

  _originPreview(){
    const b=this.builderData, kind=b.category==="subclass"?"subclass":"species";
    const sizes=cfg("actorSizes",{}), types=cfg("creatureTypes",{});
    const spells=this.catalog.spells??[];
    const name=f=>f.name||resolveUuidSync(featureUuid(f))?.name||(this.catalog.features??[]).find(x=>x.uuid===featureUuid(f))?.name||"";
    const rows=featureSettings(b.features,{kind}).map(f=>f.kind==="choice"?{...f,options:f.options.map(o=>({...o,name:name(o)}))}:{...f,name:name(f)});
    const lines=originLines(kind,{species:b.species,subclass:b.subclass,features:rows,label:{
      size:k=>loc(sizes[k],k), type:k=>loc(types[k],k), ability:k=>loc(cfg("abilities",{})[k],k),
      cls:k=>(this.catalog.classes??[]).find(c=>c.identifier===k)?.name??k, spell:u=>spells.find(x=>x.uuid===u)?.name??"?"}});
    return lines.map(l=>`<p>${esc(l).replace(/^([^:]+):/,"<strong>$1:</strong>").replace("{subclass}",esc(slug(b.name)||"subclass"))}</p>`).join("");
  }

  _backgroundPreview(){
    const bg=backgroundSettings(this.builderData.background);
    const ab=bg.abilities.map(k=>loc(cfg("abilities",{})[k],k)).join(", ");
    const sk=bg.skills.filter(Boolean).map(k=>loc(cfg("skills",{})[k],k)).join(", ");
    const tool=(this.catalog.tools??[]).find(t=>t.key===bg.tool)?.label??"";
    const feat=(this.catalog.feats??[]).find(f=>f.uuid===bg.featUuid)?.name??"";
    const row=(l,v)=>v?`<p><strong>${l}:</strong> ${esc(v)}</p>`:"";
    return row("Ability Scores",ab+(bg.abilities.length&&bg.abilities.length<3?` (${3-bg.abilities.length} more)`:""))+row("Skills",sk)+row("Tool",tool)+row("Feat",feat)+row("Languages",bg.languages?"Common + 2 of choice":"")+row("Gold",Number(bg.wealth)?`${Number(bg.wealth)} GP`:"");
  }

  _savedComponentText(c){
    const tier=this.builderData.tiers[(Number(c.tier)||1)-1]?.name??`Tier ${c.tier||1}`;
    if(c.type==="conditional"){
      const effect=RULE_CATEGORIES[c.ruleCategory]?.effects?.[c.effect]??c.effect??"Effect";
      const details=[];
      if(c.formula&&FORMULA_RULES.has(c.effect))details.push(c.formula);
      if(c.damageType&&c.damageType!=="any"&&DAMAGE_RULES.has(c.effect))details.push(`${c.damageType} damage`);
      if(["extraDamage","sameTypeDamage"].includes(c.effect))details.push(c.canCrit?"can benefit from critical hits":"does not multiply on critical hits");
      if(c.sourceTypes?.length)details.push(`attacker/item user: ${c.sourceTypes.join(", ")}`);
      if(c.sourceSubtype)details.push(`attacker/item user subtype: ${c.sourceSubtype}`);
      if(c.targetTypes?.length)details.push(`target: ${c.targetTypes.join(", ")}`);
      if(c.targetSubtype)details.push(`target subtype: ${c.targetSubtype}`);
      if(c.sourceStatuses?.length)details.push(`${participantLabels(c).source.toLowerCase()} has: ${c.sourceStatuses.join(" or ")}`);
      if(c.targetStatuses?.length)details.push(`${participantLabels(c).target.toLowerCase()} has: ${c.targetStatuses.join(" or ")}`);
      if(c.sizeCompare&&c.ruleCategory!=="healing")details.push(`other creature: ${["minSize","maxSize"].includes(c.sizeCompare)?`${SIZE_KEYS[c.sizeKey||"lg"]} or ${c.sizeCompare==="minSize"?"larger":"smaller"}`:SIZE_COMPARE[c.sizeCompare]?.toLowerCase()}${["larger","smaller"].includes(c.sizeCompare)&&Number(c.sizeSteps)>1?` by ${c.sizeSteps}+ sizes`:""}`);
      if(c.activityName)details.push(`activity contains “${c.activityName}”`);
      if(c.trigger)details.push(triggerOptions(c.effect)[c.trigger]??DEFENSIVE_TRIGGERS[c.trigger]??c.trigger);
      if(c.ability)details.push(`ability: ${loc(cfg("abilities",{})[c.ability],c.ability)}`);
      if(c.status)details.push(`condition: ${c.status}`);
      if(c.effect==="activeEffect"&&c.activeEffectKey)details.push(`${c.activeEffectKey} = ${c.activeEffectValue}`);
      if(["advantage","disadvantage"].includes(c.effect))details.push(`on ${(ROLL_TARGETS[c.rollTarget||"attack"]??"rolls").toLowerCase()}${c.skill&&c.rollTarget==="skill"?` (${loc(cfg("skills",{})[c.skill],c.skill)})`:""}`);
      if(c.effect==="statusEffect")details.push(c.appliesTo==="target"?"applied to the target from the chat card":"on the item user");
      if(c.effect==="acModifier")details.push(c.appliesTo==="target"?"applied to the target from the chat card":"on the item user");
      if(isTargetEffect(c)&&c.targetDuration)details.push(TARGET_DURATIONS[c.targetDuration].toLowerCase());
      if(isTargetEffect(c)&&c.useLimit)details.push(USE_LIMITS[c.useLimit].toLowerCase());
      if(c.effect==="rollModifier")details.push(`${MOD_WHO[c.rollWho||"self"]?.toLowerCase()}, ${(modRollTargets(c.rollWho||"self")[modRollTarget(c)]??"rolls").toLowerCase()}${c.skill&&modRollTarget(c)==="skill"?` (${loc(cfg("skills",{})[c.skill],c.skill)})`:""}${c.oneRoll&&c.rollWho==="target"?", next roll only":""}`);
      return `${tier} — ${c.name||effect}: ${effect}${details.length?` (${details.join("; ")})`:""} [${handlingLabel(c,this._nativeItemType(),{ownUse:this._ownUse()})}]`;
    }
    if(c.type==="reference")return `${tier} — ${c.name||"Special Rule"}: ${c.text||"No rules text entered"}`;
    if(c.type==="movement"&&c.mode==="equal")return `${tier} — ${c.name}: ${c.movementType} movement equal to walking speed`;
    if(c.type==="movement")return `${tier} — ${c.name}: ${c.mode==="override"?"set":"increase"} ${c.movementType} movement ${c.mode==="override"?"to":"by"} ${c.value} feet`;
    if(c.type==="sense")return `${tier} — ${c.name}: ${c.mode==="add"?"increase":"grant/set"} ${c.sense} ${c.value} feet`;
    if(c.type==="ability")return `${tier} — ${c.name}: ${c.mode==="override"?"set":"increase"} ${loc(cfg("abilities",{})[c.ability],c.ability)} ${c.mode==="override"?"to":"by"} ${c.value}`;
    if(c.type==="halfAsi")return `${tier} — ${c.name}: +1 ability score (maximum 20; ${c.selectionMode==="fixed"?loc(cfg("abilities",{})[c.ability],c.ability):"player choice"})`;
    if(c.type==="tool")return `${tier} — ${c.name}: ${String(c.proficiency)==="2"?"expertise":"proficiency"} with ${c.toolLabel||c.tool}${c.ability?` using ${loc(cfg("abilities",{})[c.ability],c.ability)}`:""}`;
    if(c.type==="skill")return `${tier} — ${c.name}: ${String(c.proficiency)==="2"?"expertise":"proficiency"} in ${loc(cfg("skills",{})[c.skill],c.skill)}${c.ability?` using ${loc(cfg("abilities",{})[c.ability],c.ability)}`:""}`;
    if(c.type==="spell"){const spell=this.catalog.spells.find(s=>s.uuid===c.spellUuid)??resolveUuidSync(c.spellUuid);return `${tier} — ${c.name}: grants ${spell?.name??"selected spell"}`;}
    if(c.type==="reaction")return `${tier} — ${c.name}: ${reactionSummary(c,k=>loc(cfg("abilities",{})[k],k))}`;
    if(c.type==="recharge")return `${tier} — ${c.name}: ${rechargeSummary(c,k=>loc(cfg("abilities",{})[k],k))}`;
    if(c.type==="requirement")return `${tier} — ${c.name}: ${requirementLine(c)}`;
    if(c.type==="power")return `${tier} — ${powerLine(c)}`;
    if(c.type==="grantFeat"){const nm=u=>(this.catalog.feats??[]).find(f=>f.uuid===u)?.name??"a feat";return `${tier} — ${c.name}: ${c.mode==="gm"?`grants ${esc(nm(c.featUuid))}`:`player chooses ${esc((FEAT_POOLS[c.poolType]??"a feat").toLowerCase())}${c.poolType==="list"&&c.poolUuids?.length?` (${esc(c.poolUuids.map(nm).join(", "))})`:""}`}`;}
    if(c.type==="initiative"){const f=initiativeFormula(c);return `${tier} — ${c.name}: ${f?`+${f} to Initiative`:""}${f&&c.advantage?", ":""}${c.advantage?"advantage on Initiative":""}`;}
    return `${tier} — ${c.name||c.type}`;
  }

  _effect(c,itemName,activeTier){
    if(!["movement","sense","ability","skill","tool","halfAsi","initiative"].includes(c.type))return null;
    const active=Number(c.tier)<=Number(activeTier);
    const changes=[];

    if(c.type==="movement"){
      if(c.mode==="equal")changes.push({key:movementKey(c.movementType),type:"upgrade",value:"@attributes.movement.walk",priority:20});
      else changes.push({key:movementKey(c.movementType),type:c.mode==="override"?"override":c.mode==="atLeast"?"upgrade":"add",value:String(c.value),priority:20});
    } else if(c.type==="sense"){
      if(c.sense==="devilsSight"){
        // D&D5e has no Devil's Sight sense: it is darkvision that also works in magical darkness, noted under Special senses.
        changes.push({key:senseKey("darkvision"),type:c.mode==="override"?"override":c.mode==="add"?"add":"upgrade",value:String(c.value),priority:20});
        changes.push({key:"system.attributes.senses.special",type:"add",value:`Devil's Sight ${Number(c.value)||120} ft.`,priority:20});
      } else changes.push({key:senseKey(c.sense),type:c.mode==="override"?"override":c.mode==="add"?"add":"upgrade",value:String(c.value),priority:20});
    } else if(c.type==="ability"){
      changes.push({key:`system.abilities.${c.ability}.value`,type:c.mode==="override"?"override":"add",value:String(c.value),priority:20});
    } else if(c.type==="halfAsi"){
      // Tier-1 feats use D&D5e's own advancement; only owned copies the advancement never ran on keep an effect.
      if(halfAsiIsNative(c,this._nativeItemType())&&(!this.editItem?.parent||halfAsiHandled(this.editItem,c)))return null;
      const ability=c.selectionMode==="fixed"?c.ability:c.selectedAbility;
      if(!ability)return null;
      changes.push(halfAsiChange(ability));
    } else if(c.type==="initiative"){
      const f=initiativeFormula(c);
      if(f)changes.push({key:initiativeBonusKey(),type:"add",value:f,priority:20});
      if(c.advantage)changes.push({key:"system.attributes.init.roll.mode",type:"add",value:"1",priority:20});
      if(!changes.length)return null;
    } else if(c.type==="skill"){
      changes.push({key:`system.skills.${c.skill}.value`,type:"override",value:String(String(c.proficiency)==="2"?2:1),priority:20});
      if(c.ability)changes.push({key:`system.skills.${c.skill}.ability`,type:"override",value:String(c.ability),priority:21});
    } else if(c.type==="tool"){
      if(!c.tool)return null;
      // "upgrade" keeps a better training the character already has; the ability is set so the
      // tool uses its own (Thieves' Tools: Dexterity) rather than D&D5e's default for a new entry.
      changes.push({key:`system.tools.${c.tool}.value`,type:"upgrade",value:String(String(c.proficiency)==="2"?2:1),priority:20});
      const ability=c.ability||globalThis.CONFIG?.DND5E?.tools?.[c.tool]?.ability||"";
      if(ability)changes.push({key:`system.tools.${c.tool}.ability`,type:"override",value:String(ability),priority:c.ability?21:1});
    }

    return withEffectChanges({name:`${itemName}: ${c.name}`,img:"icons/svg/aura.svg",transfer:true,disabled:!active,flags:{[MODULE_ID]:{componentId:c.id,minTier:Number(c.tier)||1,activation:c.activation,managed:true}}},changes);
  }

  _rule(c){
    return ruleFromComponent(c,this._nativeItemType(),{ownUse:this._ownUse()});
  }

  /** Does the item make its own attack, damage, or healing rolls (so rules can be built into its activities)? */
  _ownUse(){
    if(this.editItem)return itemHasOwnUse(this.editItem);
    return ["weapon","spell"].includes(this._nativeItemType());
  }

  /** Native D&D5e item type this build produces. */
  _nativeItemType(){
    const b=this.builderData;
    if(this.editItem)return this.editItem.type;
    return b.category==="weapon"?"weapon":["armor","focus","equipment"].includes(b.category)?"equipment":b.category==="species"?"race":b.category;
  }

  async _createSpellActivity(item,c){
    return createSpellActivity(item,c);
  }

  /** Feats go into the player-visible feat compendium so the level-up feat browser lists them. */
  async _publish(item){
    if(!publishesToPack(item))return;
    const copy=await publishFeat(item);
    featCatalog.refresh();
    if(copy&&!this.headless)ui.notifications.info(`Item Builder: "${item.name}" is in the ${FEAT_PACK_LABEL} compendium, where players can pick it.`);
  }

  /** Where this D&D5e keeps a species' speeds and senses (6.x: movement.speeds / senses.ranges). */
  _speciesPaths(){
    const schema=CONFIG.Item?.dataModels?.race?.schema;
    const has=p=>{try{return !!schema?.getField?.(p);}catch{return false;}};
    return schema?{speeds:has("movement.speeds"),ranges:has("senses.ranges")}:{speeds:isDnd5e6(),ranges:isDnd5e6()};
  }

  /**
   * The uuid a species or subclass grants: a feature Item Builder copied to the Character Options compendium is
   * granted from there, so players (who can't see the GM's Items directory) get it too.
   */
  _grantUuid(uuid){
    const m=String(uuid).match(/^Item\.([A-Za-z0-9]{16})$/);
    if(!m)return uuid;
    const item=game.items?.get(m[1]);
    const pack=game.packs?.get(packCollection());
    if(item&&publishesToPack(item)&&pack?.index?.has?.(item.id))return `Compendium.${pack.collection}.Item.${item.id}`;
    return uuid;
  }

  /** The Items-directory folder a species' traits or a subclass's features are kept in. */
  async _featureFolder(owner){
    const name=`${owner} ${this.builderData.category==="species"?"Traits":"Features"}`;
    const Folder=CONFIG.Folder?.documentClass;
    const existing=game.folders?.find(f=>f.type==="Item"&&f.name===name);
    if(existing||!Folder)return existing??null;
    try{return await Folder.create({name,type:"Item",color:"#4b2e5a"});}catch(err){console.warn(`${MODULE_ID} | could not create folder ${name}`,err);return null;}
  }

  /**
   * Build each trait or feature written on the Traits / Features tab as its own feature item, reading its text with
   * Describe It (every suggestion taken) so its rules work. Unchanged ones are left alone. Returns false on failure.
   */
  async _buildFeatures(kind){
    const b=this.builderData, owner=b.name.trim();
    b.features=featureSettings(b.features,{kind});
    const todo=[];
    for(const f of b.features){
      if(f.kind==="choice")for(const o of f.options)todo.push([o,f.level]);
      else todo.push([f,f.level]);
    }
    let folder;
    for(const [f,level] of todo){
      if(f.uuid)continue;
      if(!f.name.trim()&&!f.text.trim())continue;
      if(!f.name.trim()){ui.notifications.error(`Item Builder: a ${kind==="species"?"trait":"feature"} with rules text has no name.`);return false;}
      const made=f.madeUuid?await resolveUuid(f.madeUuid):null;
      if(made&&f.madeText===f.text&&f.madeName===f.name&&(kind==="species"||Number(made.system?.prerequisites?.level)===Number(level)))continue;
      folder??=await this._featureFolder(owner);
      const sub=new this.constructor(made?{editItem:made}:{});
      sub.headless=true; sub.catalog=this.catalog; sub.catalogLoaded=true;
      const sb=sub.builderData;
      sb.category="feat"; sb.name=f.name.trim();
      sb.featureOf={type:kind==="species"?"race":"class",requirements:owner,level:kind==="subclass"?level:null};
      if(folder&&!made)sb.folder=folder.id;
      // Changed text: its rules are read again from scratch.
      sb.components=[]; sb.activityEdits=[];
      if(f.text.trim()){
        try{sub.describe.text=f.text;sub.describe.result=parseDescription(f.text,sub._describeContext());await sub._applyDescribe();}
        catch(err){console.warn(`${MODULE_ID} | reading ${f.name} failed`,err);}
      }
      sb.description=f.text.trim();
      const item=await sub._createItem();
      if(!item)return false;
      f.madeUuid=item.uuid; f.madeText=f.text; f.madeName=f.name;
    }
    return true;
  }

  async _createItem(){
    const b=this.builderData;
    if(!b.name.trim())return ui.notifications.error("Item name is required.");
    if(!this.editItem && ["weapon","armor","focus"].includes(b.category) && !b.baseUuid)
      return ui.notifications.error(`Choose a base ${b.category==="focus"?"spellcasting focus":b.category} first.`);

    let data;

    // Editing an existing item starts from that exact item's native data so
    // Item Builder does not wipe its activities, properties, damage, armor,
    // uses, or other D&D5e configuration.
    if(this.editItem){
      data=this.editItem.toObject();
      delete data._id;
      data.name=b.name.trim();
    } else if(b.baseUuid){
      const base=await resolveUuid(b.baseUuid);
      if(!base)return ui.notifications.error("The selected base item could not be loaded.");
      data=base.toObject();
      // Started from an existing item in Describe It: make the same changes to a fresh copy.
      if(b.startFrom?.uuid===b.baseUuid&&b.startFrom.edits?.length){
        try{data=(await applyEdits(data,b.startFrom.edits,this._editHelpers())).data;}
        catch(err){console.error(`${MODULE_ID} | applying changes failed`,err);return ui.notifications.error("Item Builder couldn't apply the changes to the starting item. See the console (F12).");}
      }
      delete data._id;
      data.name=b.name.trim();
    }else{
      const nativeType=b.category==="weapon"?"weapon":["armor","focus","equipment"].includes(b.category)?"equipment":b.category==="species"?"race":b.category;
      const img={background:"icons/sundries/books/book-worn-brown.webp",feat:"icons/svg/upgrade.svg",race:"icons/environment/people/group.webp",subclass:"icons/sundries/books/book-embossed-gold-red.webp"}[nativeType]??"icons/svg/item-bag.svg";
      data={name:b.name.trim(),type:nativeType,img,system:{description:{value:"",chat:""}}};
      if(b.folder)data.folder=b.folder;
    }

    // "Label the buttons" / "rename Button 2 to …" asked for in Describe It.
    if(b.activityEdits?.length&&data.system&&(data.system.activities||b.activityEdits.some(e=>e.kind==="form"))){
      try{
        const r=await applyEdits(data,b.activityEdits,this._editHelpers());
        data=r.data;
        for(const p of r.problems)ui.notifications.warn(`Item Builder: ${p}`);
        b.activityEdits=[];
      }catch(err){console.error(`${MODULE_ID} | labelling buttons failed`,err);}
    }
    data.system ??= {};
    data.system.description ??= {value:"",chat:""};
    // The description is only what the GM wrote: no generated feature list in the item or its chat card.
    const startedHtml=b.startFrom?.uuid===b.baseUuid?String(data.system.description.value??""):null;
    data.system.description.value=b.description.trim()?`<p>${esc(b.description).replace(/\n/g,"<br>")}</p>`:"";
    // A started-from item keeps its own formatted description unless its text was edited here.
    if(startedHtml!==null&&b.description.trim()===String(b.startFrom.descText??"").trim())data.system.description.value=startedHtml;
    // Editing: an unchanged description keeps its paragraphs, headings and links (and its weapon forms' headings).
    else if(this.editItem&&this._loadedDescription&&b.description.trim()===String(this._loadedDescription.text??"").trim()&&this._loadedDescription.html)data.system.description.value=this._loadedDescription.html;
    if(b.category==="feat"&&!b.featureOf){
      // Prerequisites go in D&D5e's own Requirements field.
      const req=[];
      if(b.levelRequirement)req.push(`Level ${Number(b.levelRequirement)}`);
      if(b.requirementAbility&&b.requirementScore)req.push(`${loc(cfg("abilities",{})[b.requirementAbility],b.requirementAbility)} ${Number(b.requirementScore)}`);
      if(req.length)data.system.requirements=req.join(", ");
    }
    if(b.category==="feat"&&b.featureOf){
      // A species trait or subclass feature Item Builder builds for a species or subclass.
      if(!data.system.type||typeof data.system.type!=="object")data.system.type={};
      data.system.type.value=b.featureOf.type;
      data.system.type.subtype="";
      data.system.requirements=b.featureOf.requirements||"";
      data.system.identifier=data.system.identifier||slug(b.name);
      data.system.prerequisites??={};
      data.system.prerequisites.level=b.featureOf.level||null;
    }else if(b.category==="feat"){
      if(!data.system.type||typeof data.system.type!=="object")data.system.type={};
      data.system.type.value="feat";
      data.system.type.subtype=b.featType||"general";
      data.system.prerequisites??={};
      data.system.prerequisites.level=b.levelRequirement===""?null:Math.max(1,Math.min(20,Number(b.levelRequirement)||1));
    }else if(!["background","species","subclass"].includes(b.category)){
      writeRarity(data.system,rarityForTier(b.rarity||"",b.tiers,b.currentTier));
      const att=normalizeAttunement(b.attunement,data.system.attuned);
      data.system.attunement=att.attunement;
      if(!att.attunement)data.system.attuned=false;
      // D&D5e ignores attunement (and rarity-based magic) on items that are not marked Magical.
      if(att.attunement||b.rarity)addMagicalProperty(data.system);
      data.system.price={value:Math.max(0,Number(b.value)||0),denomination:b.currency||"gp"};
    }

    if (b.category === "weapon" && data.type === "weapon") applyWeaponDamage(data.system, b.weaponDamage);

    const enhancement = Number(b.enhancementBonus) || 0;
    if (["weapon","armor"].includes(b.category)) {
      if (enhancement > 0) addMagicalProperty(data.system);

      if (b.category === "weapon") {
        data.system.magicalBonus = enhancement;
      } else {
        data.system.armor ??= {};
        data.system.armor.magicalBonus = enhancement;
      }
    }

    data.flags ??= {};
    let nativeAsi={ids:{},removed:[]};
    if(data.type==="feat")nativeAsi=applyNativeAsi(data,b.components,Object.keys(cfg("abilities",{})),()=>foundry.utils.randomID());
    let nativeStyles={ids:{},removed:[]};
    if(data.type==="feat")nativeStyles=applyFightingStyleAdvancement(data,b.components,this.catalog.fightingStyles??[],()=>foundry.utils.randomID());
    let nativeFeats={ids:{},removed:[]};
    if(data.type==="feat")nativeFeats=applyFeatAdvancement(data,b.components,this.catalog.feats??[],()=>foundry.utils.randomID());
    const featChoices=data.flags?.[MODULE_ID]?.featChoices;
    let nativeBg={ids:{},removed:[]};
    if(data.type==="background")nativeBg=applyBackgroundAdvancement(data,b.background,Object.keys(cfg("abilities",{})),()=>foundry.utils.randomID());
    let nativeOrigin={ids:{},removed:[]};
    if(["race","subclass"].includes(data.type)&&["species","subclass"].includes(b.category)){
      const kind=b.category;
      // Traits and features written here become their own feature items first, so the species or subclass can grant them.
      if(!(await this._buildFeatures(kind)))return;
      if(kind==="species")applySpeciesSystem(data.system,b.name.trim(),b.species,this._speciesPaths());
      else applySubclassSystem(data.system,b.name.trim(),b.subclass);
      // Advancement this species or subclass had before Item Builder read it is replaced by the builder's.
      const imported=(b.replaceAdvancement??[]).filter(id=>data.system.advancement&&(id in advancementMap(data.system.advancement)));
      if(imported.length){data.system.advancement=advancementMap(data.system.advancement);for(const id of imported)delete data.system.advancement[id];}
      nativeOrigin=applyOriginAdvancement(data,kind,{name:b.name.trim(),species:b.species,subclass:b.subclass,features:b.features,grant:u=>this._grantUuid(u)},()=>foundry.utils.randomID());
      nativeOrigin.removed.push(...imported);
    }
    data.flags[MODULE_ID]={
      ...(data.flags?.[MODULE_ID]?.formWeapons?{formWeapons:data.flags[MODULE_ID].formWeapons}:{}),
      schemaVersion:13,spellGrants:data.flags?.[MODULE_ID]?.spellGrants??"",nativeAsiIds:nativeAsi.ids,nativeStyleIds:nativeStyles.ids,nativeFeatIds:nativeFeats.ids,nativeBackgroundIds:nativeBg.ids,...(b.category==="background"?{background:backgroundSettings(b.background)}:{}),
      ...(["species","subclass"].includes(b.category)?{nativeOriginIds:nativeOrigin.ids,features:featureSettings(b.features,{kind:b.category}),...(b.category==="species"?{species:speciesSettings(b.species)}:{subclass:subclassSettings(b.subclass)})}:{}),...(featChoices?{featChoices}:{}),nativePatches:data.flags?.[MODULE_ID]?.nativePatches??"",reactions:data.flags?.[MODULE_ID]?.reactions??"",recharges:data.flags?.[MODULE_ID]?.recharges??"",progressionNotes:b.progressionNotes||"",baseRarity:b.rarity||"",currentTier:b.currentTier,tiers:foundry.utils.deepClone(b.tiers),
      components:foundry.utils.deepClone(b.components),
      rules:b.components.filter(c=>c.type==="conditional").map(c=>this._rule(c)),
      category:b.category,baseUuid:b.baseUuid,enhancementBonus:Number(b.enhancementBonus)||0,
      weaponType:b.weaponType,weaponDamage:b.category==="weapon"?foundry.utils.deepClone(b.weaponDamage):null,armorType:b.armorType,focusType:b.focusType,
      description:b.description,
      value:Math.max(0,Number(b.value)||0),currency:b.currency||"gp"
      ,levelRequirement:b.levelRequirement===""?null:Number(b.levelRequirement),featType:b.featType||"general",requirementAbility:b.requirementAbility||"",requirementScore:b.requirementScore===""?null:Number(b.requirementScore)
    };

    const effects=b.components.map(c=>this._effect(c,b.name,b.currentTier)).filter(Boolean);
    data.effects=[...(data.effects??[]),...effects];

    try{
      let item;
      if(this.editItem){
        // Preserve the existing document identity and native D&D5e data.
        const update=foundry.utils.deepClone(data);
        delete update._id;

        // Embedded Active Effects are managed separately below.
        delete update.effects;

        // Foundry merges object updates, so advancement Item Builder no longer wants is deleted explicitly.
        for(const id of [...nativeAsi.removed,...nativeStyles.removed,...nativeFeats.removed,...nativeBg.removed,...nativeOrigin.removed])delete update.system?.advancement?.[id];
        await this.editItem.update(update);
        item=this.editItem;
        for(const id of [...nativeAsi.removed,...nativeStyles.removed,...nativeFeats.removed,...nativeBg.removed,...nativeOrigin.removed]){
          try{ await item.deleteAdvancement?.(id); }
          catch(err){ console.warn(`${MODULE_ID} | could not remove old Half-ASI advancement`,err); }
        }

        // Remove old builder-managed Active Effects so the current component
        // definition is authoritative.
        const managed=[...(item.effects??[])].filter(e=>e.getFlag(MODULE_ID,"managed")&&!e.getFlag(MODULE_ID,"ruleEffect")).map(e=>e.id);
        if(managed.length)await item.deleteEmbeddedDocuments("ActiveEffect",managed);

        const freshEffects=b.components.map(c=>this._effect(c,b.name,b.currentTier)).filter(Boolean);
        if(freshEffects.length)await item.createEmbeddedDocuments("ActiveEffect",freshEffects);

        await syncSpellGrants(item);

        await syncRuleEffects(item);
        await syncReactions(item);
        await syncRecharges(item);
        await syncRequirementEffects(item);
        await syncLights(item);
        await syncPowers(item);
        await syncFightingStyles(item,this.catalog.fightingStyles??[]);
        await syncFeatGrants(item,this.catalog.feats??[]);
        await this._syncForms(item);
        await refreshItemDescription(item);
        await this._publish(item);
        if(!this.headless)ui.notifications.info(`Item Builder: Updated "${item.name}".`);
      }else{
        // D&D5e switches every enchantment on when an item is created (and changes the data passed in), so note
        // each effect's state first and put it back after (Flame Tongue's Ablaze stays off until Engulf in Flames).
        const wanted=new Map((data.effects??[]).filter(e=>e._id).map(e=>[e._id,!!e.disabled]));
        item=await Item.create(data,{renderSheet:false});
        const fix=item.effects.filter(e=>wanted.has(e.id)&&e.disabled!==wanted.get(e.id)).map(e=>({_id:e.id,disabled:wanted.get(e.id)}));
        if(fix.length)await item.updateEmbeddedDocuments("ActiveEffect",fix);
        await syncSpellGrants(item);
        await syncRuleEffects(item);
        await syncReactions(item);
        await syncRecharges(item);
        await syncRequirementEffects(item);
        await syncLights(item);
        await syncPowers(item);
        await syncFightingStyles(item,this.catalog.fightingStyles??[]);
        await syncFeatGrants(item,this.catalog.feats??[]);
        await this._syncForms(item);
        await refreshItemDescription(item);
        await this._publish(item);
        if(!this.headless)ui.notifications.info(`Item Builder: Created "${item.name}".`);
      }
      b.replaceAdvancement=[];
      if(this.headless)return item;
      item.sheet?.render({force:true});
      // Saved: the description has done its job.
      this.describe.text="";this.describe.result=null;b.describeRun=null;
      if(this.rendered)this.render();
      return item;
    }catch(err){console.error(`${MODULE_ID} | save failed`,err);ui.notifications.error(`Item Builder could not save "${b.name}": ${err.message}`)}
  }
}

// ---- granted spells (shared by the builder and tier progression) ----
function castActivityData(spell,c={}){
  const data={name:spell.name,spell:{uuid:spell.uuid,spellbook:c.displayInSpellbook!==false}};
  if(c.castingAbility)data.spell.ability=c.castingAbility;
  if(c.level!==""&&c.level!==undefined&&c.level!==null&&Number.isFinite(Number(c.level)))data.spell.level=Number(c.level);
  const uses=usesFormula(c);
  if(uses){
    data.uses={max:uses,spent:0,recovery:["sr","lr","dawn","day"].includes(c.recovery)?[{period:c.recovery,type:"recoverAll"}]:[]};
    data.consumption={targets:[{type:"activityUses",value:"1"}],spellSlot:false};
  }
  return data;
}

function hasCastActivity(item,uuid){
  return [...(item.system?.activities??[])].some(a=>a.type==="cast"&&(a.spell?.uuid===uuid||a.system?.spell?.uuid===uuid));
}

function castActivities(item,uuid){
  return [...(item.system?.activities??[])].filter(a=>a.type==="cast"&&(a.spell?.uuid===uuid||a.system?.spell?.uuid===uuid));
}

/**
 * Make the item's granted-spell Cast activities match its Spell components at the current tier:
 * add the ones that are unlocked, and remove ones whose tier is no longer reached or whose
 * component was deleted. Only activities Item Builder created (or that match a Spell
 * component's spell) are ever removed.
 */
async function syncSpellGrants(item){
  if(!item?.system?.activities)return;
  const tier=Number(item.getFlag(MODULE_ID,"currentTier")??1)||1;
  const comps=(item.getFlag(MODULE_ID,"components")??[]).filter(c=>c.type==="spell"&&c.spellUuid);
  let record={};
  try{record=JSON.parse(item.getFlag(MODULE_ID,"spellGrants")||"{}");}catch{record={};}
  const next={};
  const remove=new Set();
  // Grants whose component is gone.
  for(const [cid,aid] of Object.entries(record)) if(!comps.some(c=>c.id===cid)&&item.system.activities.get?.(aid)) remove.add(aid);
  for(const c of comps){
    const unlocked=(Number(c.tier)||1)<=tier;
    const recorded=record[c.id]&&item.system.activities.get?.(record[c.id])?record[c.id]:null;
    const existing=recorded?[item.system.activities.get(recorded)]:castActivities(item,c.spellUuid);
    if(!unlocked){ existing.forEach(a=>remove.add(a.id)); continue; }
    if(existing.length){ next[c.id]=existing[0].id; continue; }
    const before=new Set([...item.system.activities].map(a=>a.id));
    try{await createSpellActivity(item,c);}catch(err){console.warn(`${MODULE_ID} | spell grant failed`,err);}
    const made=castActivities(item,c.spellUuid).find(a=>!before.has(a.id));
    if(made)next[c.id]=made.id;
  }
  for(const id of remove){ try{await item.deleteActivity(id);}catch(err){console.warn(`${MODULE_ID} | could not remove spell grant`,err);} }
  await item.setFlag(MODULE_ID,"spellGrants",JSON.stringify(next));
}

async function createSpellActivity(item,c){
  if(!c?.spellUuid)return;
  const spell=await resolveUuid(c.spellUuid);
  if(!spell||spell.type!=="spell")return ui.notifications.warn(`${c.name||item.name}: selected spell could not be loaded.`);
  try{await item.createActivity("cast",castActivityData(spell,c),{renderSheet:false})}
  catch(err){
    console.warn(`${MODULE_ID} | Cast activity full payload rejected; retrying minimal`,err);
    try{await item.createActivity("cast",{name:spell.name,spell:{uuid:spell.uuid}},{renderSheet:false})}
    catch(err2){console.error(`${MODULE_ID} | Cast activity failed`,err2);ui.notifications.error(`${c.name}: spell could not be added as a Cast activity.`)}
  }
}

async function setTier(item,newTier){
  const tiers=item.getFlag(MODULE_ID,"tiers")??[];
  newTier=Math.max(1,Math.min(Number(newTier)||1,tiers.length||1));
  await item.setFlag(MODULE_ID,"currentTier",newTier);

  const updates=[];
  for(const effect of item.effects??[]){const min=Number(effect.getFlag(MODULE_ID,"minTier")??1);if(effect.getFlag(MODULE_ID,"managed"))updates.push({_id:effect.id,disabled:min>newTier})}
  if(updates.length)await item.updateEmbeddedDocuments("ActiveEffect",updates);

  await syncSpellGrants(item);
  // Rarity follows the tier when the GM set one for it.
  const base=item.getFlag(MODULE_ID,"baseRarity");
  if(base!==undefined&&item.type!=="feat"){
    const rarity=rarityForTier(base,tiers,newTier);
    if(rarity!==readRarity(item._source?.system)){const sys={};writeRarity(sys,rarity);await item.update({system:sys});}
  }
  await syncRuleEffects(item);
  await syncReactions(item);
  await syncRecharges(item);
  await syncRequirementEffects(item);
  await syncLights(item);
  await syncPowers(item);
  await syncFightingStyles(item,await fightingStyles());
  await syncFeatGrants(item,await featCatalog.feats());
  await refreshItemDescription(item);
  if(publishesToPack(item))await publishFeat(item);
  ui.notifications.info(`${item.name}: now ${tiers[newTier-1]?.name??`Tier ${newTier}`}.`);
  item.sheet?.render({force:true});
}

function openBuilder(){
  try{
    if(!game.user.isGM)return ui.notifications.warn("Item Builder 5e is GM-only.");
    return new ItemBuilder5e().render({force:true});
  }catch(err){
    console.error(`${MODULE_ID} | failed to open`,err);
    ui.notifications.error(`Item Builder failed to open: ${err.message}`);
  }
}

Hooks.once("init",()=>{
  // Settings first, and each part on its own: an error in one (for example a clash with another module)
  // must not stop the rest of Item Builder from loading.
  // Retained as a hidden legacy setting so existing worlds do not lose stored configuration.
  // Extra damage now travels through D&D5e's native damage card and application controls.
  game.settings.register(MODULE_ID,"autoExtra",{name:"Legacy automatic conditional extra damage",scope:"world",config:false,type:Boolean,default:true,restricted:true});
  game.settings.register(MODULE_ID,"effectMigration",{scope:"world",config:false,type:String,default:"",restricted:true});
  game.settings.register(MODULE_ID,"debugRules",{name:"Item Builder rule diagnostics",hint:"Logs the actual source/target creature metadata and rule match result to the browser console.",scope:"world",config:true,type:Boolean,default:false,restricted:true});
  const parts=[
    ["rules",()=>registerRuleHooks()],
    ["recharges",()=>registerRechargeHooks()],
    ["token size",()=>registerTokenSizeHooks()],
    ["requirements",()=>registerRequirementHooks()],
    ["light",()=>registerLightHooks()],
    ["weapon forms",()=>registerFormHooks()],
    ["fighting styles",()=>{fightingStyles=registerFightingStyleHooks();}],
    ["feats",()=>{featCatalog=registerFeatHooks();}],
    ["guide",()=>registerHelpMenu()]
  ];
  for(const [name,fn] of parts){
    try{fn();}catch(err){console.error(`${MODULE_ID} | could not start ${name}`,err);}
  }
});
Hooks.once("ready",()=>{
  game.modules.get(MODULE_ID).api={
    open:openBuilder,
    guide:section=>ItemBuilderHelp.open(section),
    edit:item=>new ItemBuilder5e({editItem:item}).render({force:true}),
    setTier,
    match,
    ruleDiagnostic,
    syncRuleEffects,
    exportItems:exportItemsToFile,
    openExport:()=>new ItemExportApp().render({force:true}),
    openImport:()=>new ItemImportApp().render({force:true})
  };
  void migrateManagedEffects();
});

/**
 * One-time GM migration: rewrite movement/sense keys on Item Builder-managed
 * effects so they target the paths used by the running D&D5e version
 * (movement.speeds.* on 6.0, senses.ranges.* on 5.3 and 6.0). D&D5e shims the
 * old keys, but those shims are scheduled for removal.
 */
async function migrateManagedEffects(){
  try{
    if(!game.user.isGM||game.users.activeGM?.id!==game.user.id)return;
    const stamp=`${MODULE_VERSION}|${game.system.version}|${game.release?.generation??""}`;
    if(game.settings.get(MODULE_ID,"effectMigration")===stamp)return;
    const items=[...game.items];
    for(const actor of game.actors)items.push(...actor.items);
    let count=0,rebuilt=0;
    for(const item of items){
      if(!item.flags?.[MODULE_ID])continue;
      // Items saved before 0.7.0 are missing rule effects (0.6.0) or automation conditions (0.7.0).
      // Rebuild their native Active Effects and stored rules from the components.
      // Items saved before 0.8.0 get their rules rebuilt "native first" (built into activities and
      // D&D5e rule changes), and unowned feats get their Half-ASI as D&D5e advancement.
      if((Number(item.getFlag(MODULE_ID,"schemaVersion"))||0)<10){
        try{
          const components=item.getFlag(MODULE_ID,"components")??[];
          if(components.some(c=>c.type==="conditional")){await syncRuleEffects(item);rebuilt++;}
          if(await upgradeHalfAsi(item))rebuilt++;
          await item.setFlag(MODULE_ID,"schemaVersion",10);
        }catch(err){console.warn(`${MODULE_ID} | could not rebuild rules on ${item.name}`,err)}
      }
      // 0.8.1: descriptions hold only the GM's text (the generated feature list showed in chat cards).
      if((Number(item.getFlag(MODULE_ID,"schemaVersion"))||0)<11){
        try{
          const html=item.system?.description?.value??"";
          const clean=stripBuilderDescription(html);
          const update={[`flags.${MODULE_ID}.schemaVersion`]:11};
          if(clean!==html)update["system.description.value"]=clean;
          // The prerequisite line moves to D&D5e's own Requirements field.
          if(item.type==="feat"&&!item.system?.requirements){
            const f=item.flags[MODULE_ID],req=[];
            if(f.levelRequirement)req.push(`Level ${Number(f.levelRequirement)}`);
            if(f.requirementAbility&&f.requirementScore)req.push(`${loc(cfg("abilities",{})[f.requirementAbility],f.requirementAbility)} ${Number(f.requirementScore)}`);
            if(req.length)update["system.requirements"]=req.join(", ");
          }
          await item.update(update);
        }catch(err){console.warn(`${MODULE_ID} | could not rebuild rules on ${item.name}`,err)}
      }
      // 0.10.1: items that require attunement must be Magical, or D&D5e drops the attunement.
      if((Number(item.getFlag(MODULE_ID,"schemaVersion"))||0)<12){
        try{
          const update={[`flags.${MODULE_ID}.schemaVersion`]:12,...(magicalPropertyUpdate(item)??{})};
          await item.update(update);
          if(update["system.properties"])rebuilt++;
        }catch(err){console.warn(`${MODULE_ID} | could not mark ${item.name} magical`,err)}
      }
      // 1.0.4: descriptions list what the item does at its current tier.
      if((Number(item.getFlag(MODULE_ID,"schemaVersion"))||0)<13){
        try{ await refreshItemDescription(item); await item.setFlag(MODULE_ID,"schemaVersion",13); }
        catch(err){console.warn(`${MODULE_ID} | could not list properties on ${item.name}`,err)}
      }
      for(const effect of item.effects){
        if(!effect.getFlag(MODULE_ID,"managed"))continue;
        const changes=readEffectChanges(effect);
        const remapped=changes.map(c=>({...c,key:remapChangeKey(c.key)}));
        if(remapped.every((c,i)=>c.key===changes[i].key))continue;
        await effect.update(effectChangesUpdate(remapped));
        count++;
      }
    }
    await game.settings.set(MODULE_ID,"effectMigration",stamp);
    if(count)console.log(`${MODULE_ID} | migrated ${count} managed effect(s) to D&D5e ${game.system.version} paths`);
    if(rebuilt){
      console.log(`${MODULE_ID} | rebuilt rule effects on ${rebuilt} item(s)`);
      ui.notifications.info(`Item Builder: updated rule effects on ${rebuilt} existing item${rebuilt===1?"":"s"}.`);
    }
  }catch(err){console.error(`${MODULE_ID} | effect migration failed`,err)}
}

Hooks.on("renderItemDirectory",(_app,html)=>{
  if(!game.user.isGM)return;
  const root=html instanceof HTMLElement?html:html?.[0];
  if(!root||root.querySelector(".ib33-directory-button"))return;
  let header=root.querySelector(".directory-header .header-actions")??root.querySelector(".header-actions");
  if(!header){
    const host=root.querySelector(".directory-header")??root.querySelector(":scope > header");
    if(!host)return;
    header=document.createElement("div");header.className="header-actions action-buttons flexrow";host.prepend(header);
  }
  const wrap=document.createElement("div");wrap.className="ib50-directory-row";
  const make=(cls,icon,label,title,fn)=>{const b=document.createElement("button");b.type="button";b.className=cls;b.innerHTML=`<i class="fa-solid ${icon}" inert></i>${label?` ${label}`:""}`;b.title=title;b.setAttribute("aria-label",title);b.addEventListener("click",e=>{e.preventDefault();fn();});return b;};
  wrap.append(
    make("ib33-directory-button","fa-hammer","Item Builder","Open Item Builder",openBuilder),
    make("ib50-directory-icon","fa-file-import","","Import Item Builder items",()=>new ItemImportApp().render({force:true})),
    make("ib50-directory-icon","fa-file-export","","Export items for another world",()=>new ItemExportApp().render({force:true})),
    make("ib50-directory-icon","fa-book-open","","Item Builder guide",()=>ItemBuilderHelp.open())
  );
  header.after(wrap);
});

/** Half-ASI components on an owned feat that still need Item Builder's fallback (native advancement never ran). */
function pendingHalfAsi(item){
  if(!item?.parent||item.parent.documentName!=="Actor")return [];
  const owned=new Set([...(item.effects??[])].map(e=>e.getFlag?.(MODULE_ID,"componentId")).filter(Boolean));
  return (item.getFlag?.(MODULE_ID,"components")??[]).filter(c=>c.type==="halfAsi"&&!halfAsiHandled(item,c)&&!owned.has(c.id)&&(c.selectionMode==="fixed"?!!c.ability:!c.selectedAbility));
}

async function writeHalfAsiEffect(item,component,ability){
  const old=[...(item.effects??[])].filter(e=>e.getFlag(MODULE_ID,"componentId")===component.id).map(e=>e.id);
  if(old.length)await item.deleteEmbeddedDocuments("ActiveEffect",old);
  const currentTier=Number(item.getFlag(MODULE_ID,"currentTier")??1);
  await item.createEmbeddedDocuments("ActiveEffect",[withEffectChanges({name:`${item.name}: ${component.name}`,img:"icons/svg/upgrade.svg",transfer:true,disabled:(Number(component.tier)||1)>currentTier,flags:{[MODULE_ID]:{componentId:component.id,minTier:Number(component.tier)||1,activation:"always",managed:true,halfAsi:true}}},[halfAsiChange(ability)])]);
}

/** Fixed Half-ASIs on an owned feat whose advancement never ran get their effect without a prompt. */
async function applyFixedHalfAsi(item){
  if(!item?.isOwner)return;
  for(const c of pendingHalfAsi(item).filter(c=>c.selectionMode==="fixed"))await writeHalfAsiEffect(item,c,c.ability);
}

async function chooseHalfAsi(item,componentId=null){
  if(!item?.parent||item.parent.documentName!=="Actor"||!item.isOwner)return false;
  const components=foundry.utils.deepClone(item.getFlag(MODULE_ID,"components")??[]);
  const pending=new Set(pendingHalfAsi(item).filter(c=>c.selectionMode==="choice").map(c=>c.id));
  const component=components.find(c=>pending.has(c.id)&&(!componentId||c.id===componentId));
  if(!component)return false;
  const actor=item.parent;
  const allowed=(component.allowedAbilities?.length?component.allowedAbilities:Object.keys(cfg("abilities",{}))).filter(key=>Number(actor.system?.abilities?.[key]?.value??0)<20);
  if(!allowed.length){ui.notifications.warn(`${item.name}: every allowed ability is already 20.`);return false;}
  const choices=Object.fromEntries(allowed.map(key=>[key,`${loc(cfg("abilities",{})[key],key)} (${Number(actor.system?.abilities?.[key]?.value??0)} → ${Math.min(20,Number(actor.system?.abilities?.[key]?.value??0)+1)})`]));
  const content=`<form><div class="form-group"><label>Increase an Ability by 1 (Maximum 20)</label><select name="ability">${selectOptions(choices,allowed[0],false)}</select></div></form>`;
  const selected=await DialogV2.prompt({window:{title:`${item.name}: Choose Ability Score`},content,ok:{label:"Choose",callback:(_e,button)=>button.form.elements.ability.value}});
  if(!selected)return false;
  component.selectedAbility=selected;
  await item.setFlag(MODULE_ID,"components",components);
  await writeHalfAsiEffect(item,component,selected);
  ui.notifications.info(`${item.name}: ${loc(cfg("abilities",{})[selected],selected)} increases by 1, to a maximum of 20.`);
  return true;
}

// Feats normally go through D&D5e's advancement flow when dropped on a character. Only when that
// flow did not run (created by script, another module, or a higher-tier Half-ASI) does Item Builder step in.
Hooks.on("createItem",(item,_options,userId)=>{
  if(userId!==game.user.id||item?.parent?.documentName!=="Actor")return;
  setTimeout(async()=>{
    try{
      await applyFixedHalfAsi(item);
      if(!game.user.isGM)await chooseHalfAsi(item);
    }catch(err){console.warn(`${MODULE_ID} | Half-ASI fallback failed`,err)}
  },250);
});

function injectItemBuilderSheetControls(app, element){
  try{
    const root=element instanceof HTMLElement ? element : element?.[0] ?? app.element;
    const item=app?.document ?? app?.item;
    if(!(item instanceof Item)||!root)return;
    const header=root.querySelector(".window-header") ?? root.querySelector(".sheet-header") ?? root;
    if(!header)return;

    const pending=pendingHalfAsi(item).find(c=>c.selectionMode==="choice");
    if(pending&&item.parent?.documentName==="Actor"&&item.isOwner&&!root.querySelector(".ib324-choice-button")){
      const choose=document.createElement("button");choose.type="button";choose.className="ib310-sheet-button ib324-choice-button";choose.innerHTML='<i class="fa-solid fa-arrow-up-1-9"></i>';choose.title="Choose Half-ASI Ability";choose.setAttribute("aria-label","Choose Half-ASI Ability");choose.addEventListener("click",async e=>{e.preventDefault();e.stopPropagation();if(await chooseHalfAsi(item,pending.id))app.render?.({force:true});});
      const close=header.querySelector('[data-action="close"], .close');if(close)close.before(choose);else header.append(choose);
    }

    // Never show Item Builder sheet controls to players.
    if(!game.user.isGM){
      root?.querySelectorAll?.(".ib310-edit-button,.ib310-tier-button,.ib39-edit-button,.ib33-tier-button,.ib50-export-button").forEach(el=>el.remove());
      return;
    }

    if(!root.querySelector(".ib310-edit-button")){
      const edit=document.createElement("button");
      edit.type="button";
      edit.className="ib310-sheet-button ib310-edit-button";
      edit.innerHTML='<i class="fa-solid fa-pen-to-square"></i>';
      edit.setAttribute("aria-label","Edit in Item Builder");
      edit.title="Edit in Item Builder";
      edit.addEventListener("click",e=>{
        e.preventDefault();
        e.stopPropagation();
        new ItemBuilder5e({editItem:item}).render({force:true});
      });

      const close=header.querySelector('[data-action="close"], .close');
      if(close)close.before(edit);
      else header.append(edit);
    }

    if(!root.querySelector(".ib50-export-button")){
      const exp=document.createElement("button");
      exp.type="button";
      exp.className="ib310-sheet-button ib50-export-button";
      exp.innerHTML='<i class="fa-solid fa-file-export"></i>';
      exp.title="Export for another world (Item Builder)";
      exp.setAttribute("aria-label",exp.title);
      exp.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();void exportItemsToFile([item]);});
      const editButton=header.querySelector(".ib310-edit-button");
      if(editButton)editButton.after(exp);else header.append(exp);
    }

    const tiers=item.getFlag?.(MODULE_ID,"tiers")??[];
    if(game.user.isGM && tiers.length>1 && !root.querySelector(".ib310-tier-button")){
      const current=Number(item.getFlag(MODULE_ID,"currentTier")??1);
      const tierButton=document.createElement("button");
      tierButton.type="button";
      tierButton.className="ib310-sheet-button ib310-tier-button";
      tierButton.innerHTML=`<i class="fa-solid fa-arrow-trend-up"></i><span class="ib310-tier-badge">${current}</span>`;
      tierButton.setAttribute("aria-label",`Item Builder Tier: ${tiers[current-1]?.name??`Tier ${current}`}`);
      tierButton.title=`Item Builder Tier: ${tiers[current-1]?.name??`Tier ${current}`}`;
      tierButton.addEventListener("click",async e=>{
        e.preventDefault();
        e.stopPropagation();
        const notes=String(item.getFlag(MODULE_ID,"progressionNotes")??"").trim();
        const tierNotes=tiers.map((t,i)=>`<li class="${i+1===current?"current":""}"><strong>${esc(t.name??`Tier ${i+1}`)}</strong>${i+1===current?" <em>(current)</em>":""}${t.gmNote?`<br>${esc(t.gmNote).replace(/\n/g,"<br>")}`:""}</li>`).join("");
        const hasNotes=notes||tiers.some(t=>t.gmNote);
        const content=`<form class="ib91-tier-dialog"><div class="form-group"><label>Current Tier</label><select name="tier">${tierOptions(tiers,current)}</select></div>${hasNotes?`<div class="ib91-gm-notes"><p><i class="fa-solid fa-eye-slash"></i> <strong>GM notes</strong></p><ol>${tierNotes}</ol>${notes?`<p>${esc(notes).replace(/\n/g,"<br>")}</p>`:""}</div>`:""}</form>`;
        const result=await DialogV2.prompt({
          window:{title:`${item.name}: Progression Tier`},
          content,
          ok:{label:"Apply",callback:(_e,button)=>Number(button.form.elements.tier.value)}
        });
        if(result)await setTier(item,result);
      });

      const editButton=header.querySelector(".ib310-edit-button");
      if(editButton)editButton.before(tierButton);
      else header.append(tierButton);
    }
  }catch(err){
    console.error(`${MODULE_ID} | failed to inject item-sheet controls`,err);
  }
}

// Foundry v13 / D&D5e ApplicationV2 sheets.
Hooks.on("renderApplicationV2",(app,element)=>injectItemBuilderSheetControls(app,element));

// More-specific V2 hook where available.
Hooks.on("renderItemSheetV2",(app,element)=>injectItemBuilderSheetControls(app,element));

// Legacy fallback for alternate/older sheet implementations.
Hooks.on("renderItemSheet",(app,html)=>injectItemBuilderSheetControls(app,html));
