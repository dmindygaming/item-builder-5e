/**
 * Describe It: "start from an existing item and change it".
 *
 *   "Make the Rod of Lordly Might, but change the battleaxe head to a greataxe."
 *   "Copy the Flame Tongue except it deals cold damage instead of fire and call it Frost Tongue."
 *   "Rod of Lordly Might without the ram button, and add resistance to fire damage."
 *
 * parseEditRequest() finds the item to start from and splits the rest into changes. It only understands
 * fixed phrasings (with many synonyms); anything else goes to the normal Describe It reader, and what that
 * can't read either is reported back as "not understood". applyEdits() then changes a copy of the item's
 * data: the original is never touched.
 */

/* -------------------------------------------- */
/*  Vocabulary                                  */
/* -------------------------------------------- */

// "Make / build / copy / start from / based on … the X"
const LEAD = new RegExp("^(?:(?:ok(?:ay)?|so|hey|now|please|pls),?\\s+)*"
  + "(?:(?:can|could|would|will) you\\s+(?:please\\s+)?|i(?:'d| would)? (?:want|need|like|love)(?: you)?(?: to)?\\s+|let'?s\\s+|let me (?:have|get)\\s+|i'?m looking for\\s+|i'?d like\\s+|we need\\s+|time to\\s+)?"
  + "(?:make|create|build|craft|forge|design|generate|produce|give me|get me|hand me|i want|i need|i'?d like|i would like|i'?d love|copy|clone|duplicate|replicate|mirror|"
  + "use|take|grab|start (?:from|with|off with)|begin (?:from|with)|work (?:from|off)|go (?:from|off)|"
  + "modify|edit|alter|adapt|tweak|adjust|change|update|revise|remake|redo|rework|rebuild|reskin|refit|retool|remodel|customi[sz]e|personali[sz]e|"
  + "homebrew|spin on|riff on|twist on|"
  + "base (?:it|this|one|the item|mine)? ?(?:on|off(?: of)?)|based (?:on|off(?: of)?)|"
  + "(?:something|one|an? item|a weapon|an? armou?r)? ?(?:like|similar to|same as|just like|modeled (?:on|after)|patterned (?:on|after)|inspired by)|"
  + "(?:an?|my|our) (?:version|variant|variation|copy|clone|take|spin|edit|remix|homebrew) (?:of|on)|"
  + "(?:a |an )?(?:new|custom|modified|altered|homebrew(?:ed)?|alternate|alternative) (?:version|variant|variation|take) (?:of|on)|"
  + "another)\\b\\s*");

const ARTICLE = "(?:the|a|an|my|our|your|that|this|its|it'?s|their)\\s+";

// "make (me) a copy of", "an exact duplicate of", "another version of", "one more of" after (or without) a lead-in.
const COPY_OF = new RegExp("^(?:of\\s+)?(?:(?:me|us|them|him|her)\\s+)?(?:(?:an?|another|one more|a new|a second|a fresh|the|some)\\s+)?"
  + "(?:(?:exact|new|quick|fresh|custom|modified|second|perfect|identical|faithful|true|near|close)\\s+)?"
  + "(?:(?:copy|copies|clone|duplicate|dupe|replica|reproduction|recreation|rendition|version|variant|variation|take|edit|remix|spin|twin|double|knock-?off|imitation|facsimile|mockup|reskin)"
  + "\\s+(?:of|on|from|based on)\\s+)?");

// Words that split the request into changes ("but", "except", "however" …).
const HARD_SEP = /\s*(?:[;.!?]+|\s+-+\s+|—|–|\bbut(?:\s+(?:also|then|instead|with))?\b|\bexcept(?:\s+(?:that|for|with))?\b|\bexcepting\b|\bhowever\b|\balthough\b|\bthough\b|\byet\b|\bwhereas\b|\bonly\s+(?:that|with)\b|\bsave (?:that|for)\b|\bapart from\b|\baside from\b|\bbesides\b|\bas well as\b|\balong with\b|\btogether with\b|\bin addition(?:,|\s+to that)?\b|\badditionally\b|\balso\b|\bplus\b|\bthen\b|\bafter that\b|\bon top of that\b|\bwith the exception that\b|\bunlike the original\b|\bother than that\b)\s*/i;

// Clause openers: a "," or "and" only splits the request when one of these follows it.
const CLAUSE_START = "(?:change|changing|swap|swapping|switch|replace|replacing|turn|convert|transform|exchange|substitute|trade|set|update|"
  + "upgrade|downgrade|raise|lower|increase|decrease|reduce|boost|bump|drop|up|buff|nerf|improve|weaken|strengthen|double|halve|cut|make|"
  + "remove|removing|delete|take|get|strip|eliminate|lose|ditch|omit|exclude|leave|scrap|nix|discard|erase|skip|forget|kill|disable|"
  + "add|adding|give|giving|include|grant|append|attach|put|imbue|infuse|enchant|bestow|tack|throw|equip|"
  + "call|name|rename|dub|title|label|christen|it|its|it's|the|this|that|have|has|now|no|without|require|requires|needs?|"
  + "deals?|does|uses?|let|allow|keep|instead|rarity|dc|save|minus|sans|without|with|w/o|lacking|except|excluding|including|plus)\\b";
const SOFT_SEP = new RegExp(`\\s*(?:,\\s*(?:and\\s+|&\\s+)?|\\s+and\\s+|\\s+&\\s+)(?=${CLAUSE_START})`, "i");

// Change verbs: "change / swap / replace X with/to/for Y".
const CHANGE = "(?:change|changes|changing|swap(?: out)?|swaps|swapping|switch(?: out)?|switches|replace|replaces|replacing|turn|turns|"
  + "convert|converts|transform|transforms|exchange|exchanges|substitute|substitutes|trade(?: out)?|trades|make|makes|set|sets|update|updates|"
  + "upgrade|upgrades|downgrade|downgrades|raise|raises|lower|lowers|increase|increases|decrease|decreases|reduce|reduces|boost|boosts|"
  + "bump(?: up| down)?|bumps|drop|drops|up|buff|nerf|improve|improves|weaken|strengthen|alter|alters|modify|modifies|move|adjust|adjusts|"
  + "tweak|revise|redo|rework|reskin|go|goes)";
const INTO = "(?:to|into|for|with|by|as|over to|out for|to be|so (?:it|that it)(?:'s| is| becomes)|so it'?s)";
const INSTEAD = "(?:instead of|in place of|rather than|in lieu of|replacing|over|not|and not|as opposed to|as a replacement for|in exchange for)";
const BECOMES = "(?:becomes?|is now|are now|is|are|turns? into|changes? (?:to|into)|changed (?:to|into)|(?:is|are|gets?) (?:replaced|swapped|switched|exchanged|substituted|traded|changed|converted|turned) (?:by|with|for|to|into)|switch(?:es)? to|now|will be|should be|shall be|=)";

const REMOVE = "(?:remove|removes|removing|delete|deletes|drop|drops|take (?:out|away|off)|takes (?:out|away|off)|get rid of|gets rid of|"
  + "strip(?: out| away| off)?|cut(?: out)?|eliminate|eliminates|lose|loses|ditch|omit|omits|exclude|excludes|leave out|leave off|"
  + "scrap|nix|discard|erase|skip|forget|kill|disable|disables|deactivate|ignore|axe|purge|no longer (?:has|have|grants?|gives?|includes?|comes? with)|"
  + "doesn'?t (?:have|get|include|come with|grant|need)|does not (?:have|get|include|come with|grant|need)|don'?t (?:include|need|want)|"
  + "without|minus|no|lacks?|lacking|sans|less|w/o)";
const REMOVED = "(?:is|are|gets?|got|should be|will be|has been|have been)\\s+(?:removed|deleted|dropped|gone|cut|scrapped|eliminated|taken out|stripped|omitted|disabled|left out)";
const FLUFF = "(?:\\s+(?:feature|features|ability|abilities|property|properties|power|powers|option|options|mode|modes|button|buttons|action|actions|activity|activities|effect|effects|part|parts|function|functions|section|sections|benefit|benefits|trait|traits|form|forms|use|uses|thing|bit|stuff|entirely|completely|altogether|too|as well))*";

const ADD = "(?:add|adds|adding|give(?: it| this| the item| them)?|gives|giving|include|includes|including|grant(?: it)?|grants|granting|append|attach|"
  + "put(?: in| on)?|imbue(?: it)? with|infuse(?: it)? with|enchant(?: it)? with|bestow|tack on|throw in|toss in|slap on|bolt on|equip(?: it)? with|"
  + "let (?:it|the wielder|the wearer|the user|you) (?:have|get|gain)|allow (?:it|the wielder|the wearer|you) to have|"
  + "(?:it )?(?:also |now |additionally )?(?:has|have|gets|get|gains|gain|grants|gives|comes with|provides|offers|bestows|confers)|"
  + "with|plus|and|having|that has|that gives|that grants|which (?:has|gives|grants)|new)";

const RENAME = new RegExp("^(?:and\\s+)?(?:(?:call|name|rename|re-?name|dub|title|label|christen|brand|designate)(?:\\s+(?:it|this|the item|the new item|the weapon|the armou?r|the rod|the staff|the wand|the ring|the cloak|the new one|that))?(?:\\s+(?:to|as))?"
  + "|(?:it(?:'s| is| will be| should be)?|which is|this is|to be)\\s+(?:called|named|titled|known as|dubbed|labell?ed)"
  + "|(?:its|the|a)\\s+(?:new\\s+)?name\\s*(?:is|becomes|will be|should be|to|of|:|=)?"
  + "|named|called|titled|known as|dubbed|labell?ed)\\s+[\"“'‘]?(.+?)[\"”'’]?$", "i");

const NUMBER_WORDS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, fifty: 50 };
const NUM = `(\\d+|${Object.keys(NUMBER_WORDS).join("|")})`;
const num = s => s === undefined || s === null ? null : /^\d+$/.test(s) ? Number(s) : NUMBER_WORDS[String(s).toLowerCase()] ?? null;

const RARITIES = [["very rare", "veryRare"], ["veryrare", "veryRare"], ["uncommon", "uncommon"], ["common", "common"], ["rare", "rare"],
  ["legendary", "legendary"], ["artifact", "artifact"], ["artefact", "artifact"], ["mundane", ""], ["nonmagical", ""], ["non-magical", ""]];
const RARITY_RE = /\b(very[ -]?rare|uncommon|common|rare|legendary|artifact|artefact)\b/;

const PERIODS = [[/\bdawn|sunrise|daybreak|morning\b/, "dawn"], [/\bdusk|sunset|nightfall|evening\b/, "dusk"], [/\bmidnight|day|daily|24 hours\b/, "day"],
  [/\blong rest\b/, "lr"], [/\bshort rest\b/, "sr"], [/\bturn\b/, "turn"], [/\bround\b/, "round"]];

const DICE = "(\\d*d\\d+(?:\\s*[+-]\\s*\\d+)?)";
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Lower-case, straight quotes, one space. */
export function normalize(text) {
  return String(text ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[’‘]/g, "'").replace(/[“”]/g, "\"")
    .replace(/\s+/g, " ").trim().toLowerCase();
}

/** "Longsword, +1" / "+1 Longsword" / "Armor of Resistance (Fire)" -> forms a user might type. */
function nameForms(name) {
  const n = normalize(name).replace(/[()]/g, " ").replace(/\s*,\s*/g, " ").replace(/\s+/g, " ").trim();
  const forms = new Set([n]);
  const plus = n.match(/^(.*?) \+(\d)$/);
  if ( plus ) { forms.add(`+${plus[2]} ${plus[1]}`); forms.add(`${plus[1]} +${plus[2]}`); }
  // "Weapon, +1, +2, or +3": "+2 weapon", "weapon +2", "magic weapon" and the name as written.
  const many = n.match(/^(.*?) \+1 \+2 or \+3$/);
  if ( many ) { forms.add(normalize(name)); forms.add(`magic ${many[1]}`); for ( const b of [1, 2, 3] ) { forms.add(`+${b} ${many[1]}`); forms.add(`${many[1]} +${b}`); } }
  forms.add(n.replace(/-/g, " "));
  forms.add(n.replace(/'/g, ""));
  return [...forms].filter(f => f.length >= 3);
}

/* -------------------------------------------- */
/*  Finding the item to start from              */
/* -------------------------------------------- */

/**
 * The longest item name at the start of `text` (after any lead-in words).
 * @returns {{entry: object, end: number}|null}
 */
function itemAt(text, index) {
  let best = null;
  const body = text.replace(new RegExp(`^${ARTICLE}`), "");
  const shift = text.length - body.length;
  for ( const entry of index ) {
    for ( const form of entry._forms ?? (entry._forms = nameForms(entry.name)) ) {
      if ( !body.startsWith(form) ) continue;
      const after = body.charAt(form.length);
      if ( after && /[a-z0-9]/.test(after) && !(after === "s" && !/[a-z0-9]/.test(body.charAt(form.length + 1) || " ")) ) continue;
      if ( !best || form.length > best.len ) best = { entry, len: form.length, end: shift + form.length + (after === "s" ? 1 : 0) };
    }
  }
  if ( best ) return best;
  // One extra word inside a name picks a version: "Armor of Fire Resistance" is the fire version of "Armor of Resistance".
  for ( const entry of index ) {
    const words = normalize(entry.name).replace(/[(),]/g, " ").split(/\s+/).filter(Boolean);
    if ( words.length < 2 ) continue;
    for ( let i = 1; i < words.length; i++ ) {
      const m = body.match(new RegExp(`^${words.slice(0, i).map(esc).join(" ")} ([a-z]+) ${words.slice(i).map(esc).join(" ")}(?![a-z0-9])`));
      if ( m && (!best || m[0].length > best.len) ) best = { entry, len: m[0].length, end: shift + m[0].length, version: m[1] };
    }
  }
  return best;
}

/**
 * Is this a request to start from an existing item? Finds the item and splits off the changes.
 * @param {string} raw            What the user wrote.
 * @param {object} ctx
 * @param {object[]} ctx.itemIndex  Existing items that can be copied: {name, uuid, type}.
 * @returns {{base: object, rest: string, restRaw: string}|null}
 */
export function findStartItem(raw, { itemIndex=[], bases=[] }={}) {
  if ( !itemIndex.length ) return null;
  const text = normalize(raw);
  const leadMatch = text.match(LEAD);
  let start = leadMatch ? leadMatch[0].length : 0;
  const copyOf = text.slice(start).match(COPY_OF)?.[0] ?? "";
  // Only counts as a lead-in when it names a copy ("a copy of"), or follows a real lead-in ("make me a").
  const copyLead = /\b(?:cop(?:y|ies)|clone|duplicate|dupe|replica|reproduction|recreation|rendition|version|variant|variation|take|edit|remix|spin|twin|double|knock-?off|imitation|facsimile|mockup|reskin)\b/.test(copyOf);
  if ( leadMatch || copyLead ) start += copyOf.length;
  const lead = leadMatch || copyLead;
  let hit = itemAt(text.slice(start), itemIndex);
  // "a longsword Flame Tongue", "+1 plate Mithral Armor": a base item named before the magic item.
  let prefix = "";
  const BASE = bases.length ? `(?:\\+\\s?\\d\\s+)?(?:${[...new Set(bases)].sort((a, b) => b.length - a.length).map(baseForm).join("|")})` : null;
  if ( !hit && BASE ) {
    const m = text.slice(start).match(new RegExp(`^(?:${ARTICLE})?(${BASE})\\s+`));
    if ( m ) {
      const after = itemAt(text.slice(start + m[0].length), itemIndex);
      if ( after ) { prefix = m[1]; hit = { ...after, end: m[0].length + after.end }; }
    }
  }
  if ( !hit ) return null;
  const end = start + hit.end;
  let rest = text.slice(end).trim();
  // Without a lead-in ("make", "copy" …) the name alone must be followed by a change, or be the whole request.
  if ( !lead && !prefix && rest && !/^(?:[,;:.!?-]|—|–|but\b|except\b|with\b|without\b|only\b|and\b|where\b|that\b|which\b|however\b|though\b|minus\b|plus\b|sans\b|w\/o\b|\()/.test(rest)
    && !(BASE && new RegExp(`^${BASE}\\b`).test(rest)) && !readBase(rest.split(/[,;]|\s+(?:and|with|but|plus)\s+/)[0].trim(), bases) ) return null;
  // Same position in the original text, to keep the capitals of new names.
  let restRaw = sliceRaw(raw, text.length - rest.length);
  // "+2 Weapon" picked from "Weapon, +1, +2, or +3": that bonus is a change too.
  const pluses = text.slice(start, end).match(/\+\d/g) ?? [];
  const named = pluses.length === 1 ? pluses[0].slice(1) : null;
  if ( named && /\+1\b.*\+2\b.*\+3\b/.test(hit.entry.name) ) prefix = prefix ? `${prefix}; +${named}` : `+${named}`;
  if ( prefix ) { rest = rest ? `${prefix}; ${rest}` : prefix; restRaw = restRaw ? `${prefix}; ${restRaw}` : prefix; }
  return { base: hit.entry, rest, restRaw, version: hit.version ?? "" };
}

/** The original-case tail of `raw` that matches the last `n` characters of its normalized form. */
function sliceRaw(raw, from) {
  const norm = normalize(raw);
  const tail = norm.slice(from);
  // Walk back through the raw text to the same number of normalized characters.
  const compact = String(raw).replace(/\s+/g, " ").trim();
  return compact.length === norm.length ? compact.slice(from) : tail;
}

/* -------------------------------------------- */
/*  Reading the changes                         */
/* -------------------------------------------- */

/** Split the changes on "but", "except", ";" … and on ", and"/"and" when a new instruction follows. */
export function splitClauses(text, listWords=[]) {
  const out = [];
  const listRe = listWords.length ? new RegExp(`^(?:or\\s+|and\\s+)?(?:${listWords.map(esc).join("|")})\\b`, "i") : null;
  // …and only when what came before ended in one too: "make it a greataxe, cold damage instead of fire" is two changes.
  const listEnd = listWords.length ? new RegExp(`\\b(?:${listWords.map(esc).join("|")})(?:\\s+damage)?$`, "i") : null;
  for ( const part of String(text).split(HARD_SEP) ) {
    // Commas split too, unless what follows continues a list ("fire, cold and lightning damage").
    const segs = [];
    for ( const seg of part.split(/\s*,\s*/) ) {
      const prev = segs.at(-1)?.trim() ?? "";
      if ( segs.length && (!seg.trim() || (listRe && listRe.test(seg.trim()) && listEnd?.test(prev)) || /^\d/.test(seg.trim())) ) segs[segs.length - 1] += `, ${seg}`;
      else segs.push(seg);
    }
    for ( const seg of segs ) for ( const piece of seg.split(SOFT_SEP) ) {
      const c = piece.replace(/^[\s,:()-]+|[\s,:()-]+$/g, "").replace(/^(?:and|&|with|only|where|that|which|so|to|it should|it'?ll|it will|just|please|maybe|i want(?: it)? to|i want|i'?d like(?: it)? to|let'?s)\s+/i, "").trim();
      // A clause that is only "it" / "this" (left over from "it also grants …") says nothing.
      if ( c && !/^(?:it|this|that|they|them|it'?s|its|and|so|then|now|too|as well)$/i.test(c) ) out.push(c);
    }
  }
  return out;
}

/**
 * Read the changes in a request.
 * @param {string} rest        The request after the item name (lower case).
 * @param {string} restRaw     The same text with its original capitals.
 * @param {object} vocab
 * @param {string[]} vocab.weapons      Base weapon names (lower case).
 * @param {string[]} vocab.damageTypes  Damage type names (lower case).
 * @returns {{edits: object[], other: string[]}}  `other`: clauses for the normal Describe It reader.
 */
export function parseEdits(rest, restRaw, { weapons=[], armor=[], damageTypes=[] }={}) {
  const listWords = [...damageTypes, "saving", "ability", "attack", "damage", "skill", "checks", "rolls", "or", "strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];
  // "50,000 gp" is one number, not two clauses.
  const thousands = t => String(t).replace(/(\d),(?=\d{3}\b)/g, "$1");
  const clauses = splitClauses(thousands(rest), listWords);
  const rawClauses = splitClauses(thousands(restRaw), listWords);
  const edits = [], other = [];
  clauses.forEach((c, i) => {
    const found = readClause(c, rawClauses[i] ?? c, { weapons, armor, damageTypes });
    if ( found.length ) edits.push(...found.map(e => ({ ...e, clause: c })));
    else other.push(rawClauses[i] ?? c);
  });
  return { edits, other };
}

function readClause(c, raw, { weapons, armor=[], damageTypes }) {
  const out = [];
  let m;

  // --- Button labels: "label the buttons by what they do", "rename Button 2 to Greataxe Strike" ---
  const act = readActivityEdits(c, raw);
  if ( act.length ) return act;

  // --- Another weapon form: "add a maul form", "give it a maul head" ---
  const form = readFormClause(c, weapons);
  if ( form ) return [form];

  // --- Name ---
  if ( (m = c.match(RENAME)) ) {
    const r = raw.match(RENAME);
    const name = (r?.[1] ?? m[1]).replace(/[.!]+$/, "").trim();
    if ( name ) return [{ kind: "name", name, label: `Name: ${titleCase(name)}`, value: titleCase(name) }];
  }

  // --- Attunement (can share a clause with other changes) ---
  const col = [];
  if ( /\battun/.test(c) ) {
    if ( /\b(?:doesn'?t|does not|don'?t|do not|won'?t|will not|shouldn'?t|should not|no longer|never|not|without|no)\s+(?:\w+\s+)?(?:require|requires|need|needs|demand|demands|call for|have|use)?\s*(?:\w+\s+)?attun/.test(c)
      || new RegExp(`\\b(?:${REMOVE}|optional|unnecessary|no need|anyone can)\\b[^.]*attun`).test(c) || new RegExp(`attun\\w*\\s+${REMOVED}`).test(c)
      || /attun\w*\s+(?:is\s+)?(?:not required|not needed|optional|unnecessary)/.test(c) ) col.push({ kind: "attunement", value: "", label: "No attunement" });
    else if ( /\b(?:requir|need|must|demand|call for|calls for|add|with|have|has|make it)/.test(c) ) col.push({ kind: "attunement", value: "required", label: "Requires attunement" });
  }
  else if ( /\banyone can use\b|\bno one needs to attune\b/.test(c) ) col.push({ kind: "attunement", value: "", label: "No attunement" });

  // --- Removing a part ---
  const rem = c.match(new RegExp(`^(?:${REMOVE})\\s+(?:${ARTICLE}|any\\s+|all\\s+|of\\s+(?:the|its)\\s+)*(.+?)${FLUFF}$`))
    ?? c.match(new RegExp(`^(?:${ARTICLE})?(.+?)${FLUFF}\\s+${REMOVED}$`))
    ?? c.match(new RegExp(`^(?:${ARTICLE})?(.+?)${FLUFF}\\s+(?:isn'?t|aren'?t|is not|are not) (?:there|included|needed|wanted)$`));
  if ( rem && !col.length ) {
    const what = rem[1].replace(new RegExp(`${FLUFF}$`), "").trim();
    if ( /\b(?:to|into|at)\s+\+?\d/.test(what) ) { /* "drop the bonus to +2" is a change, not a removal */ }
    else if ( /^(?:the )?(?:magic(?:al)? )?(?:\+\d+ )?bonus|^\+\d+$|^enhancement/.test(what) ) return [{ kind: "bonus", value: 0, label: "Magic bonus: none" }];
    else if ( /^(?:charges?|uses?|limited uses?)$/.test(what) ) return [{ kind: "charges", value: null, label: "No charges" }];
    else if ( /^(?:the )?rarity$/.test(what) ) return [{ kind: "rarity", value: "", label: "Rarity: none" }];
    else if ( what && !/^(?:it|this|that|them)$/.test(what) ) return [{ kind: "remove", target: what, label: `Remove: ${what}` }];
  }

  // --- Weapon swap: "change the battleaxe head to a greataxe", "a greataxe instead of the battleaxe" ---
  const wForm = w => {
    const m = w.match(/^([a-z]{3,})(axe|sword|hammer|bow|club|star|staff|pick|spear|blade|mace|arm)$/);
    return m ? `${esc(m[1])}[ -]?${m[2]}` : esc(w).replace(/\\ /g, "[ -]?");
  };
  const W = weapons.length ? `(${[...weapons].sort((a, b) => b.length - a.length).map(wForm).join("|")})(?:e?s)?` : null;
  const WPART = "(?:\\s+(?:head|heads|blade|blades|form|forms|mode|modes|option|setting|shape|version|part|end|point|tip|edge|configuration|function|button|attack|attacks))?";
  if ( W ) {
    const pair = pickPair(c, W + WPART, W + WPART);
    if ( pair ) return [{ kind: "weapon", from: canon(pair.from, weapons), to: canon(pair.to, weapons), label: `Weapon: ${canon(pair.from, weapons)} → ${canon(pair.to, weapons)}` }];
  }

  // --- The base item: "make it a longsword", "as plate armor", "longsword version" (any weapon, armor or shield) ---
  {
    const bases = [...weapons, ...armor];
    const asEdits = found => {
      const edits = [{ kind: "base", to: found.name, label: `Base item: ${titleCase(found.name)}` }];
      if ( found.bonus ) edits.push({ kind: "bonus", value: found.bonus, label: `Magic bonus: +${found.bonus}` });
      return edits;
    };
    const found = readBase(c, bases);
    if ( found ) return asEdits(found);
    // "as a rapier and fire damage instead of cold": the base, then another change.
    const split = c.match(/^(.+?)\s+(?:and|&|with|but|plus)\s+(.+)$/);
    const first = split ? readBase(split[1], bases) : null;
    if ( first ) {
      const restRaw = raw.slice(Math.max(0, raw.length - split[2].length));
      return [...asEdits(first), ...readClause(split[2], restRaw, { weapons, armor, damageTypes })];
    }
  }

  // --- Damage type swap ---
  const D = damageTypes.length ? `(${damageTypes.map(esc).join("|")})(?:\\s+damage)?` : null;
  if ( D ) {
    const pair = pickPair(c, D, D);
    if ( pair ) return [{ kind: "damageType", from: pair.from.replace(/ damage$/, ""), to: pair.to.replace(/ damage$/, ""), label: `Damage: ${pair.from.replace(/ damage$/, "")} → ${pair.to.replace(/ damage$/, "")}` }];
    if ( (m = c.match(new RegExp(`^(?:(?:it |the (?:extra |bonus |additional )?damage )?(?:deals?|does|inflicts?|causes?|uses?|is|becomes?|now deals?|deal|do)|(?:${CHANGE}) (?:the |its )?(?:extra |bonus |additional )?(?:damage(?: type)?|element|energy)(?: type)? ${INTO}|make (?:it|the (?:extra |bonus |additional )?damage)|(?:the )?(?:damage|element|energy)(?: type)? ${BECOMES})\\s+${D}$`))) )
      return [{ kind: "damageType", from: "", to: m[1], label: `Damage: → ${m[1]}` }];
  }

  // --- Damage dice: "3d6 instead of 2d6", "increase the fire damage to 3d6" ---
  {
    const pair = pickPair(c, DICE + "(?:\\s+(?:damage|dice))?", DICE + "(?:\\s+(?:damage|dice))?");
    if ( pair ) return [{ kind: "dice", from: pair.from.replace(/\s+/g, "").replace(/\s*(?:damage|dice)$/, ""), to: pair.to.replace(/\s+/g, "").replace(/\s*(?:damage|dice)$/, ""), type: "", label: `Damage dice: ${pair.from.replace(/\s*(?:damage|dice)$/, "")} → ${pair.to.replace(/\s*(?:damage|dice)$/, "")}` }];
    const T = damageTypes.length ? `(${damageTypes.map(esc).join("|")})` : null;
    const typed = T ? c.match(new RegExp(`^(?:${CHANGE})\\s+(?:the |its )?(?:extra |bonus |additional )?${T}(?:\\s+damage)?(?:\\s+dice)?\\s+${INTO}\\s+${DICE}`)) : null;
    if ( typed ) return [{ kind: "dice", from: "", to: typed[2].replace(/\s+/g, ""), type: typed[1], label: `${cap(typed[1])} damage: → ${typed[2].replace(/\s+/g, "")}` }];
  }

  // --- Save DC ---
  if ( /\bdc\b|\bdifficulty class\b|\bsave (?:difficulty|target)\b/.test(c) ) {
    const n = lastTarget(c);
    if ( n !== null ) col.push({ kind: "dc", value: n, label: `Save DC: ${n}` });
  }

  // --- Charges and recharging ---
  if ( (m = c.match(/\b(regains?|recovers?|recharges?|restores?|replenish(?:es)?|gets? back|refills?|regenerates?|renews?|resets?|refreshes|recoups?)\b(.*)$/)) && /\bcharges?|\buses?|\bdawn|\bdusk|\bday|\brest|\bdaily|\bsunrise|\bsunset|\bmidnight/.test(c) ) {
    const tail = m[2];
    const amount = tail.match(new RegExp(`\\b(all(?: of (?:its|their|the))?(?: expended| spent| used)?|${DICE}|${NUM})\\b`));
    let formula = "";
    if ( amount ) formula = /^all/.test(amount[1]) ? "" : (amount[2] ?? String(num(amount[3]) ?? ""));
    const period = PERIODS.find(([re]) => re.test(tail))?.[1] ?? "";
    if ( period ) out.push({ kind: "recovery", period, formula: formula.replace(/\s+/g, ""), label: `Recharges ${formula ? formula.replace(/\s+/g, "") : "all"} ${periodWord(period)}` });
  }
  {
    // "10 charges", "charges to 10", "maximum of 10 charges" (before any "regains …").
    const head = c.split(/\b(?:regains?|recovers?|recharges?|restores?|replenish(?:es)?|gets? back|refills?|regenerates?)\b/)[0];
    const n = head.match(new RegExp(`\\b${NUM}\\s+(?:max(?:imum)?\\s+)?(?:charges?|uses?)\\b`))
      ?? head.match(new RegExp(`(?:charges?|uses?)\\b[^0-9]*?\\b(?:to|of|is|are|=|becomes?|at|:)\\s+${NUM}\\b`))
      ?? head.match(new RegExp(`\\bmax(?:imum)?\\s+(?:of\\s+)?${NUM}\\s+charges?`));
    if ( n && num(n[1]) !== null ) out.unshift({ kind: "charges", value: num(n[1]), label: `Charges: ${num(n[1])}` });
  }
  col.push(...out);

  // --- Magic bonus: "+2 instead of +3", "make it +1", "raise the bonus to +2" ---
  if ( !/\b(?:ac|armou?r class|saving throws?|saves?|initiative|speed|skill|checks?|spell attack|spell save|perception|stealth)\b/.test(c) ) {
    const pair = pickPair(c, "\\+\\s?(\\d)", "\\+\\s?(\\d)");
    if ( pair ) col.push({ kind: "bonus", value: Number(pair.to.replace(/\D/g, "")), label: `Magic bonus: +${pair.to.replace(/\D/g, "")}` });
    else if ( (m = c.match(/^(?:(?:make|set|turn|change|upgrade|downgrade|bump|raise|lower|increase|decrease|reduce|drop|boost|improve|it(?:'s| is| becomes| should be| will be)?)(?: it| the (?:magic(?:al)? |enhancement )?bonus| its (?:magic(?:al)? |enhancement )?bonus)?(?: up| down)?(?: to| into)?(?: a| an)?\s*|(?:a|an)\s+|(?:the |its )?(?:magic(?:al)? |enhancement )?bonus (?:is |becomes |of |to |=\s*)?|)\+\s?(\d)(?:\s+(?:weapon|item|armou?r|version|bonus|magic(?: item| weapon)?|enchantment))?(?=$|\s+and\b|,)/)) )
      col.push({ kind: "bonus", value: Number(m[1]), label: `Magic bonus: +${m[1]}` });
    else if ( (m = c.match(/\b(?:magic(?:al)?|enhancement|attack and damage)? ?bonus\b.*?\b(?:to|of|is|becomes|=)\s*\+?\s?(\d)\b/)) )
      col.push({ kind: "bonus", value: Number(m[1]), label: `Magic bonus: +${m[1]}` });
  }

  // --- Rarity ---
  const rarityPair = RARITY_RE.test(c) ? pickPair(c, RARITY_RE.source.replace(/^\\b|\\b$/g, ""), RARITY_RE.source.replace(/^\\b|\\b$/g, "")) : null;
  if ( (m = c.match(RARITY_RE)) && (rarityPair || /^(?:make|set|turn|change|bump|upgrade|downgrade|raise|lower|it(?:'s| is| becomes| should be| will be)?|now|rarity|the rarity|its rarity|as an?|an?)\b/.test(c) || c === m[0] || /\brarity\b/.test(c) || new RegExp(`(?:^|\\band\\s+|,\\s*)(?:an?\\s+)?${esc(m[1])}(?:\\s+(?:item|weapon|rarity))?\\s*(?:$|,|\\band\\b)`).test(c)) ) {
    const pair = pickPair(c, RARITY_RE.source.replace(/^\\b|\\b$/g, ""), RARITY_RE.source.replace(/^\\b|\\b$/g, ""));
    const word = (pair?.to ?? m[1]).replace(/[ -]/g, "");
    const key = RARITIES.find(([w]) => w.replace(/[ -]/g, "") === word)?.[1];
    if ( key !== undefined ) col.push({ kind: "rarity", value: key, label: `Rarity: ${cap((pair?.to ?? m[1]).replace("veryrare", "very rare"))}` });
  }
  else if ( /^(?:make it |it(?:'s| is) |now )?(?:mundane|non-?magical|not magic(?:al)?)$/.test(c) ) col.push({ kind: "rarity", value: "", label: "Not magical" });

  // --- Price ---
  if ( (m = c.match(/\b(?:costs?|worth|prices?d?|values?d?|sells? for|buy(?:s)? for|is valued at)\b[^0-9]*([\d,]+)\s*(pp|gp|ep|sp|cp|gold|silver|copper|platinum|electrum)?/)) ) {
    const den = { gold: "gp", silver: "sp", copper: "cp", platinum: "pp", electrum: "ep" }[m[2]] ?? m[2] ?? "gp";
    col.push({ kind: "price", value: Number(m[1].replace(/,/g, "")), currency: den, label: `Price: ${m[1]} ${den}` });
  }

  return col;
}

/** A regex source matching a base item's name the ways people write it ("battle axe", "plate", "chainmail"). */
function baseForm(name) {
  const n = normalize(name).replace(/\s+armou?r$/, "");
  const m = n.match(/^([a-z]{3,})(axe|sword|hammer|bow|club|star|staff|pick|spear|blade|mace|arm|mail|plate|shirt)$/);
  const core = m ? `${esc(m[1])}[ -]?${m[2]}` : esc(n).replace(/\\ /g, "[ -]?").replace(/ /g, "[ -]?");
  return `${core}(?:e?s)?(?:[ -]armou?r)?`;
}
const squash = s => normalize(s).replace(/\s+armou?r$/, "").replace(/[^a-z0-9]+/g, "");
/** The catalog name a written base name stands for. */
function baseName(word, bases) {
  const w = squash(word).replace(/e?s$/, "");
  return bases.find(b => squash(b) === squash(word)) ?? bases.find(b => squash(b).replace(/e?s$/, "") === w) ?? word;
}

/**
 * "make it a longsword", "turn it into plate armor", "as a +1 rapier", "on a greataxe", "longsword version",
 * "the base weapon is a maul", "with a shield as its base", or just "longsword".
 * @returns {{name: string, bonus: number}|null}
 */
export function readBase(c, bases=[]) {
  if ( !bases.length ) return null;
  const X = `(?:an?\\s+|the\\s+|some\\s+)?(?:\\+\\s?(\\d)\\s+)?(${[...new Set(bases)].sort((a, b) => b.length - a.length).map(baseForm).join("|")})`;
  const THING = "(?:it|this|that|the (?:item|weapon|armou?r|shield|thing|template|base(?: item| weapon| armou?r)?|magic item))";
  const KIND = "(?:version|variant|edition|form|one|kind|type|base|model|style|instead|copy)";
  const patterns = [
    `^(?:${CHANGE}|make|have|build|craft|forge|create|apply|put|place|use|base)\\s+${THING}(?:\\s+(?:to be|be|into|in to|to|as|on|onto|upon|out of|from|for|with|as if it were))?\\s+${X}(?:\\s+${KIND})?$`,
    `^(?:as|on|onto|upon|for|in|into|using|use|uses|with|from|over|via|based on|built on|built from|made from|made as|applied to|apply (?:it|this) to|put (?:it|this) on|enchant|enchanting)\\s+${X}(?:\\s+(?:${KIND}|as (?:the|its) base))?$`,
    `^${X}(?:\\s+${KIND}|\\s+as (?:the|its) base(?: (?:item|weapon|armou?r))?)?$`,
    `^(?:(?:it|that|which|this)(?:'s| is| should be| will be| becomes| turns into| must be| has to be| was)|it'?s now|now|should be|becomes?|turns? into|is now)\\s+${X}(?:\\s+${KIND})?$`,
    `^(?:the |its )?(?:base(?: item| weapon| armou?r)?|weapon(?: type)?|armou?r(?: type)?|item type|underlying (?:item|weapon|armou?r))\\s*(?:is|=|:|should be|becomes?|of|to|will be)?\\s*${X}$`
  ];
  for ( const p of patterns ) {
    const m = c.match(new RegExp(p));
    if ( m ) return { name: baseName(m[2], bases), bonus: m[1] ? Number(m[1]) : 0 };
  }
  return null;
}

/* -------------------------------------------- */
/*  Button labels                               */
/* -------------------------------------------- */

const ACT_NOUN = "(?:buttons?|activit(?:y|ies)|actions?|attacks?|options?|abilit(?:y|ies)|powers?|modes?|uses?|features?|properties|functions?|commands?|controls?|switches|settings?|choices|cards?)";
const LABEL_VERB = "(?:label|re-?label|name|re-?name|title|re-?title|tag|caption|describe|identify|mark|annotate|explain|word|re-?word|spell out|clarify|fix)";
const WHAT_THEY_DO = "(?:(?:what|how)\\s+(?:they|it|each(?:\\s+one)?|each\\s+\\w+|the\\s+\\w+|that\\s+\\w+)\\s+(?:do|does|is for|are for|works?|accomplish(?:es)?|achieves?)"
  + "|(?:their|its|the)\\s+(?:effects?|functions?|purposes?|uses?|jobs?|results?|actions?|roles?)"
  + "|descriptively|clearly|properly|meaningfully|sensibly|better|accordingly|plainly|in plain english|helpfully|informatively)";
const LABELS = [
  `^(?:please\\s+)?(?:also\\s+)?${LABEL_VERB}\\s+(?:all\\s+(?:of\\s+)?|each\\s+(?:of\\s+)?|every\\s+)?(?:the\\s+|its\\s+|their\\s+|his\\s+|her\\s+)?(?:item'?s\\s+|weapon'?s\\s+|rod'?s\\s+)?(?:${ACT_NOUN}|them|each one|everything)(?:\\s+(?:names?|labels?|titles?))?`
    + `(?:\\s+(?:with|by|for|after|based on|according to|to (?:say|show|match|describe|reflect|explain|tell|state|indicate)|so (?:they|it|that they) (?:say|says|show|shows|describe|match|tell)|as|by))?(?:\\s+${WHAT_THEY_DO})?$`,
  `^(?:give|make|use|add|put|write|set)\\s+(?:the\\s+|its\\s+|each\\s+|every\\s+|all\\s+(?:the\\s+)?)?(?:${ACT_NOUN}\\s+)?(?:an?\\s+)?(?:descriptive|clear|clearer|better|real|proper|meaningful|useful|helpful|readable|sensible|good|accurate|plain(?: english)?)\\s+(?:${ACT_NOUN}\\s+)?(?:names?|labels?|titles?)(?:\\s+(?:to|for|on)\\s+(?:the\\s+|its\\s+|each\\s+)?${ACT_NOUN})?$`,
  `^(?:descriptive|clear|clearer|better|proper|meaningful|readable|accurate)\\s+(?:${ACT_NOUN}\\s+)?(?:names?|labels?)$`,
  `^(?:the\\s+)?${ACT_NOUN}(?:\\s+(?:names?|labels?))?\\s+(?:should|must|need to|ought to|have to|will)?\\s*(?:be\\s+)?(?:labell?ed|named|titled|called|say|show|describe|tell|explain|state)\\s+(?:by|for|after|with|as)?\\s*${WHAT_THEY_DO}$`,
  `^(?:make|have|let)\\s+(?:the\\s+|its\\s+|each\\s+)?${ACT_NOUN}\\s+(?:say|show|describe|tell|explain|state)\\s+${WHAT_THEY_DO}$`,
  `^(?:make|have)\\s+(?:the\\s+)?(?:${ACT_NOUN}\\s+)?(?:names?|labels?)\\s+(?:descriptive|clear|clearer|better|meaningful|readable|accurate)$`
].map(p => new RegExp(p, "i"));
const ITEM_REF = /^(?:it|this|that|the (?:new )?(?:item|weapon|armou?r|thing|copy|new one)|the rod|the staff|the wand|the ring|the cloak)$/i;
const ACT_RENAME = [
  /^(?:re-?name|re-?label|re-?title|label|call|name|title)\s+(?:the\s+)?(.+?)(?:'s)?(?:\s+(?:name|label|title))?\s+(?:to|as|into)\s+["“'‘]?(.+?)["”'’]?$/i,
  /^(?:call|name|label|title)\s+(?:the\s+)?((?:button|option|mode|power|form|setting|side|head|end|half|face|blade)\s*#?\s*\w+(?:\s+(?:attack|activity|action|button|option))?|.+?\s+(?:button|attack|activity|action|option|side|head|end|half|face|form|mode))\s+(?:as\s+|to\s+)?["“'‘]?(.+?)["”'’]?$/i,
  /^(?:the\s+)?(.+?)\s+(?:should|must|will|is to)?\s*(?:be\s+)?(?:called|named|labell?ed|titled|renamed(?:\s+to)?)\s+["“'‘]?(.+?)["”'’]?$/i,
  /^(?:the\s+)?(.+?)\s*(?:->|→|=>|:)\s*["“'‘]?(.+?)["”'’]?$/i
];

// "Label button 1 "Greataxe" and button 2 "Maul"": one verb, several buttons.
const MULTI_VERB = /^((?:please\s+)?(?:re-?name|re-?label|label|call|name|title))\s+(.+)$/i;
const MULTI_SPLIT = /\s*(?:,\s*(?:and\s+|&\s+)?|;\s*|\s+and\s+|\s+&\s+)(?=(?:the\s+|its\s+)?(?:[\w-]+\s+){0,2}(?:button|option|mode|power|form|setting|side|head|end|half|face|blade|attack)\b|(?:the\s+)?(?:first|second|third|fourth|fifth|sixth|other|last)\b)/i;

/** Split on MULTI_SPLIT, but never inside a quoted name ("Hack and Slash"). */
function splitOutsideQuotes(text) {
  const t = String(text), out = [];
  const re = new RegExp(MULTI_SPLIT.source, "gi");
  let last = 0, m;
  while ( (m = re.exec(t)) ) {
    if ( !m[0].length ) { re.lastIndex++; continue; }
    const before = t.slice(0, m.index);
    const open = (before.match(/["“”]/g) ?? []).length % 2;
    if ( open ) continue;
    out.push(t.slice(last, m.index));
    last = m.index + m[0].length;
  }
  out.push(t.slice(last));
  return out;
}

/**
 * Every button rename or labelling request in a clause: "label button 1 "Greataxe" and button 2 "Maul"".
 * @returns {object[]}  Empty when the clause isn't about buttons.
 */
export function readActivityEdits(c, raw=c) {
  const m = String(c).match(MULTI_VERB), mr = String(raw).match(MULTI_VERB);
  if ( m ) {
    const parts = splitOutsideQuotes(m[2]), rawParts = splitOutsideQuotes(mr?.[2] ?? m[2]);
    if ( parts.length > 1 ) {
      const verb = m[1].replace(/^please\s+/i, "");
      const got = parts.map((p, i) => readActivityEdit(`${verb} ${p}`, `${verb} ${rawParts.length === parts.length ? rawParts[i] : p}`));
      if ( got.every(Boolean) ) return got;
    }
  }
  const one = readActivityEdit(c, raw);
  return one ? [one] : [];
}

/** "label the buttons by what they do" or "rename Button 2 to Greataxe Strike". */
export function readActivityEdit(c, raw=c) {
  if ( LABELS.some(re => re.test(c)) ) return { kind: "labels", label: "Label the buttons by what they do" };
  for ( const re of ACT_RENAME ) {
    const m = c.match(re); if ( !m ) continue;
    const from = m[1].trim(), mr = String(raw).match(re);
    const to = (mr?.[2] ?? m[2]).replace(/[.!]+$/, "").trim();
    if ( !from || !to || ITEM_REF.test(from) ) continue;
    // Only things that name a button or action: "Button 2", "the spear attack", "Drain Life button"; arrow/colon forms need a button word.
    const actWord = new RegExp(`\\b${ACT_NOUN}\\b|\\battack\\b|\\bsave\\b|\\b(?:side|head|end|half|face)\\b|^(?:button|option|mode)\\s*#?\\s*\\w+$`, "i");
    // A button word is needed ("rename the sword to …" renames the item); "relabel X to Y" is always a button.
    if ( !actWord.test(from) && !/^re-?label\b/i.test(c) ) continue;
    if ( /^(?:the\s+)?(?:name|item name)$/i.test(from) ) continue;
    return { kind: "actName", from, to: titleCase(to), label: `Button: ${titleCase(from)} → ${titleCase(to)}` };
  }
  return null;
}

const GENERIC_NAME = /^(?:midi\s+)?(?:attack|save|saving throw|utility|use|cast|heal|healing|damage|check|enchant|summon|forward|transform|activate|activation|effect|roll|button|option|action|ability|power)?$/;
const GENERIC_LEAD = /^(?:button|option|mode|form|setting|power|use|effect|ability|feature|property|function|switch|stud|rune|gem|face|charge|stage|tier|step|phase|command|word)\s*#?\s*(?:\d+|[a-z]|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|fourth|fifth|sixth)\b/;
const GENERIC_TAIL = /^(?:(?:versatile|two[- ]?handed|one[- ]?handed|melee|ranged|thrown|weapon|spell|main|alt(?:ernate)?|secondary|primary|\d+)\s+)*(?:attack|save|saving throw|use|activation|effect|roll|damage|heal|healing|utility|cast|enchant|summon)?$/;
const ABILITY_SHORT = { str: "Str", dex: "Dex", con: "Con", int: "Int", wis: "Wis", cha: "Cha" };
const titleWords = s => String(s).replace(/\b[a-z]/g, ch => ch.toUpperCase());

/** Is this action's name generic ("Button 2 Attack", "Attack", "")? */
function isGenericName(name, heading) {
  const n = normalize(name).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  if ( GENERIC_NAME.test(n) ) return true;
  const lead = n.match(GENERIC_LEAD);
  if ( lead && GENERIC_TAIL.test(n.slice(lead[0].length).trim()) ) return true;
  const h = normalize(heading ?? "").replace(/[^a-z0-9 ]+/g, " ").trim();
  return !!h && n.startsWith(h) && GENERIC_TAIL.test(n.slice(h.length).trim());
}

/** Rename an item's generic buttons after what they do: "Button 2 Attack" -> "Button 2: Greataxe Attack". */
function labelActivities(data, names, log) {
  const all = blocks(data.system?.description?.value).map(b => ({ ...b, heading: headingOf(b) })).filter(b => b.heading);
  const effects = new Map((data.effects ?? []).map(e => [e._id, e]));
  const own = ownBaseName(data, names);
  const physical = new Set(["bludgeoning", "piercing", "slashing"]);
  const changed = [], used = new Set(activitiesOf(data).map(([, a]) => normalize(a.name ?? "")));
  for ( const [, a] of activitiesOf(data) ) {
    const name = String(a.name ?? "");
    const nn = normalize(name).replace(/[^a-z0-9 ]+/g, " ");
    const block = all.filter(b => new RegExp(`(?:^|\\s)${esc(normalize(b.heading).replace(/[^a-z0-9 ]+/g, " ").trim())}(?:\\s|$)`).test(nn))
      .sort((x, y) => y.heading.length - x.heading.length)[0] ?? null;
    if ( !isGenericName(name, block?.heading) ) continue;
    const parts = a.damage?.parts ?? [];
    const types = [...new Set(parts.flatMap(partTypes))];
    const special = types.filter(t => !physical.has(t)).map(titleWords);
    const genericHeading = block && GENERIC_LEAD.test(normalize(block.heading));
    let what = "";
    if ( a.type === "attack" ) {
      const ws = block ? weaponNamesIn(block.text, names) : [];
      const weapon = ws.length ? ws.slice(0, 2).join("/") : (!block ? own : "");
      const twoHanded = /versatile|two[- ]?hand/i.test(name);
      if ( weapon ) what = `${titleWords(weapon)} Attack${twoHanded ? " (Two-Handed)" : ""}${special.length ? ` (${special.join(", ")})` : ""}`;
      else if ( block && !genericHeading ) what = block.heading;
      else what = special.length ? `${special.join(" and ")} Attack` : types.length ? `${types.map(titleWords).join("/")} Attack` : "Weapon Attack";
    } else if ( block && !genericHeading ) what = block.heading;
    else if ( a.type === "save" ) {
      const abl = [...(Array.isArray(a.save?.ability) ? a.save.ability : a.save?.ability instanceof Set ? [...a.save.ability] : [a.save?.ability])].filter(Boolean).map(x => ABILITY_SHORT[x] ?? titleWords(x));
      const conds = (a.effects ?? []).map(r => effects.get(r._id)?.name).filter(Boolean);
      const vs = conds.length ? conds.join("/") : types.length ? `${types.map(titleWords).join("/")} Damage` : "";
      what = `${abl.join("/") || "Saving"} Save${vs ? ` vs ${vs}` : ""}`;
    } else if ( a.type === "heal" ) what = "Healing";
    else if ( a.type === "enchant" ) what = (a.effects ?? []).map(r => effects.get(r._id)?.name).filter(Boolean).join("/") || "Enchant";
    else if ( a.type === "cast" ) what = "Cast a Spell";
    else if ( a.type === "summon" ) what = "Summon";
    else if ( block ) {
      // The paragraph's first words: "Button 4. A climbing pole …" -> "A Climbing Pole".
      const first = block.text.slice(block.heading.length).replace(/^[\s.:—–-]+/, "").split(/[.;,]/)[0].split(/\s+/).slice(0, 4).join(" ");
      what = titleWords(first);
    }
    if ( !what ) continue;
    let label = genericHeading ? `${block.heading}: ${what}` : what;
    if ( normalize(label) === normalize(name) ) continue;
    let n = 2; const baseLabel = label;
    while ( used.has(normalize(label)) ) label = `${baseLabel} (${n++})`;
    used.add(normalize(label));
    changed.push(`${name ? `"${name}"` : "the unnamed attack"} → "${label}"`);
    a.name = label;
  }
  log.push(changed.length ? `Buttons labelled: ${changed.join(", ")}.` : "The buttons already say what they do.");
}

/** Weapons named in a text, in order (the same matching as weapon forms). */
function weaponNamesIn(text, names) {
  const found = [];
  const t = normalize(text);
  for ( const n of names ) {
    const m = t.match(new RegExp(`\\b${esc(normalize(n)).replace(/ /g, "[ -]?")}(?:e?s)?\\b`));
    if ( m ) found.push({ n, i: m.index, len: n.length });
  }
  found.sort((x, y) => x.i - y.i || y.len - x.len);
  const out = [];
  for ( const f of found ) if ( !out.some(o => f.i >= o.i && f.i < o.i + o.len) ) out.push(f);
  return out.map(f => f.n);
}

/** "rename Button 2 to Greataxe Strike": the actions it names get the new name. */
function renameActivity(data, e, log, problems, names=[]) {
  const from = normalize(e.from).replace(/^the\s+/, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const bare = from.replace(/\s+(?:button|attack|activity|action|option|side|head|end|half|face|form|mode|blade)$/, "");
  let acts = activitiesOf(data).filter(([, a]) => {
    const n = normalize(a.name ?? "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ");
    return n === from || n === bare || new RegExp(`(?:^|\\s)${esc(bare)}(?:\\s|$)`).test(n) || (!n.trim() && a.type === "attack" && /^(?:the\s+)?(?:attack|weapon attack|base attack|normal attack|plain attack)$/.test(from));
  });
  // "Button 2", "the second button", "side 1": by position, when no button is called that.
  if ( !acts.length ) acts = activityAt(data, from);
  // "the greataxe side", "the maul head": the attacks of that weapon form.
  if ( !acts.length ) acts = formAttacks(data, bare, names);
  if ( !acts.length ) { problems.push(`No button called "${e.from}" was found to rename.`); return; }
  const done = [];
  for ( const [, a] of acts ) {
    const old = String(a.name ?? "");
    // Several matches ("Button 2 Attack", "Button 2 Versatile Attack"): keep what tells them apart.
    const extra = acts.length > 1 ? normalize(old).replace(new RegExp(`(?:^|\\s)${esc(bare)}(?:\\s|$)`), " ").replace(/\b(?:attack|button|activity|action)\b/g, " ").replace(/\s+/g, " ").trim() : "";
    a.name = extra ? `${e.to} (${titleWords(extra)})` : e.to;
    done.push(`"${old || "Attack"}" → "${a.name}"`);
  }
  log.push(`Renamed ${done.join(", ")}.`);
}

const ORDINAL = { one: 1, first: 1, two: 2, second: 2, three: 3, third: 3, four: 4, fourth: 4, five: 5, fifth: 5, six: 6, sixth: 6,
  seven: 7, seventh: 7, eight: 8, eighth: 8, nine: 9, ninth: 9, ten: 10, tenth: 10, other: -1, last: -1, final: -1 };
const POS_WORD = "(?:button|option|mode|power|setting|activity|action|attack|form|side|head|end|half|face|blade)";
const FORM_FLAG = "item-builder-5e";

/** An item's activities in the order its sheet shows them. */
function sortedActivities(data) {
  return activitiesOf(data).map((x, i) => [x, i]).sort((p, q) => (Number(p[0][1].sort) || 0) - (Number(q[0][1].sort) || 0) || p[1] - q[1]).map(p => p[0]);
}

/** "button 2", "the second button", "side 1", "the other side": the activity at that place. */
function activityAt(data, from) {
  const f = from.replace(/^the\s+/, "");
  const m = f.match(new RegExp(`^${POS_WORD}\\s*#?\\s*(\\d+|[a-z]+)$`)) ?? f.match(new RegExp(`^([a-z]+)\\s+${POS_WORD}$`));
  if ( !m ) return [];
  const n = /^\d+$/.test(m[1]) ? Number(m[1]) : ORDINAL[m[1]];
  if ( !n ) return [];
  // Sides, heads and forms count the weapon's attacks; buttons count everything.
  const attacksOnly = /^(?:attack|form|side|head|end|half|face|blade)\b|\b(?:attack|form|side|head|end|half|face|blade)$/.test(f);
  const list = sortedActivities(data).filter(([, a]) => !attacksOnly || a.type === "attack");
  const hit = n === -1 ? list.at(-1) : list[n - 1];
  return hit ? [hit] : [];
}

/** "the maul side": the attacks of the item's Maul form (or its own weapon's attacks). */
function formAttacks(data, word, names) {
  const w = names.find(n => normalize(n) === word || normalize(n).replace(/[ -]/g, "") === word.replace(/[ -]/g, ""));
  if ( !w ) return [];
  const map = data.flags?.[FORM_FLAG]?.formWeapons ?? {};
  const sq = s => normalize(s).replace(/[^a-z0-9]+/g, "");
  const own = sq(data.system?.type?.baseItem ?? "") === sq(w);
  return activitiesOf(data).filter(([id, a]) => a.type === "attack" && (map[id] ? sq(map[id]) === sq(w) : own));
}

/* -------------------------------------------- */
/*  Weapon forms ("one side is a greataxe …")    */
/* -------------------------------------------- */

// Words that say the item has more than one weapon shape.
const FORM_CUE = /\b(?:sides?|heads?|ends?|halves|half|forms?|modes?|shapes?|blades?|faces?|configurations?|transforms?|transforming|turns? into|turning into|becomes?|becoming|shifts?|shifting|switch(?:es)?|switching|changes? into|changing into|morphs?|morphing|reshapes?|can (?:also )?be|either|other|another|alternat\w*|both|double[- ](?:sided|headed|ended|bladed))\b/;
// …and the stronger ones that say so with only one weapon named ("it can also turn into a maul").
const FORM_STRONG = /\b(?:other (?:side|head|end|half|face|blade|form|mode)|another (?:side|head|end|half|face|blade|form|mode|shape)|second (?:side|head|end|half|face|blade|form|mode)|(?:transforms?|transforming|turns?|turning|shifts?|shifting|changes?|changing|morphs?|morphing|switch(?:es)?|switching) (?:in)?to|can (?:also )?become|can also be)\b/;
// "a weapon with two sides": says so, but names no weapon.
const FORM_INTRO = /\b(?:two|three|four|five|six|2|3|4|5|6|multiple|several|different|many)\s+(?:different\s+)?(?:sides|heads|ends|forms|modes|shapes|blades|faces|halves|configurations|weapons)\b|\bdouble[- ](?:sided|headed|ended|bladed)\b|\b(?:shape|form)[- ]?(?:shifting|changing)\b/;

/**
 * The weapon forms a description asks for: "One side is a greataxe and the other side is a maul."
 * @param {string[]} sentences          The description's sentences.
 * @param {string[]} weapons            Base weapon names (lower case).
 * @param {object} [options]
 * @param {string|null} [options.current]  The base weapon of the item being edited (null for a new item).
 * @returns {{weapons: string[], used: number[], intro: number[]}|null}  Weapons in order and the sentences that said so.
 */
export function readFormsText(sentences, weapons=[], { current=null }={}) {
  const found = [], used = [], intro = [];
  const sq = s => normalize(s).replace(/[^a-z0-9]+/g, "");
  sentences.forEach((s, i) => {
    const n = normalize(s);
    const ws = weaponNamesIn(n, weapons);
    if ( !ws.length ) { if ( FORM_INTRO.test(n) ) intro.push(i); return; }
    if ( !FORM_CUE.test(n) && !FORM_INTRO.test(n) ) return;
    // One weapon is only a form when it is clearly another shape ("it can also turn into a maul").
    if ( ws.length === 1 && !FORM_STRONG.test(n) && !FORM_INTRO.test(n) && !/\b(?:one|first) (?:side|head|end|half|face|blade|form|mode)\b/.test(n) ) return;
    used.push(i);
    for ( const w of ws ) if ( !found.includes(w) ) found.push(w);
  });
  const others = current === null ? found.slice(1) : found.filter(w => sq(w) !== sq(current));
  if ( !others.length ) return null;
  return { weapons: found, used, intro };
}

/** "add a maul form", "give it a maul head", "another side that is a maul": one more weapon form. */
export function readFormClause(c, weapons=[]) {
  const n = normalize(c);
  const SHAPE = "(?:form|side|head|end|half|face|blade|mode|shape)";
  const m = n.match(new RegExp(`^(?:add|give(?: it)?|include|put on)\\s+(?:a|an|another|one more|a second|a third)\\s+(?:new\\s+)?(.+?)\\s+${SHAPE}$`))
    ?? n.match(new RegExp(`^(?:add|give(?: it)?)?\\s*(?:a|an)?\\s*(?:another|a second|a third|one more|the other)\\s+${SHAPE}\\s+(?:that is|that's|which is|is|as|shaped like)\\s+(?:a|an)\\s+(.+)$`));
  if ( !m ) return null;
  const w = weaponNamesIn(m[1], weapons);
  if ( w.length !== 1 ) return null;
  return { kind: "form", weapon: w[0], label: `Weapon form: ${titleWords(w[0])}` };
}

/**
 * Give an item another weapon form: its own attack button, which switches the item into that weapon
 * (properties, mastery, damage) when used. Item Builder's weapon forms do the switching.
 */
async function addForm(data, e, weapon, log, problems) {
  const w = await weapon(e.weapon);
  if ( !w?.system ) { problems.push(`There is no base weapon called "${e.weapon}" to add as a form.`); return; }
  const sq = s => normalize(s).replace(/[^a-z0-9]+/g, "");
  const name = w.name ?? titleWords(e.weapon);
  const own = data.system?.type?.baseItem ?? "";
  if ( sq(own) && (sq(own) === sq(w.system?.type?.baseItem ?? "") || sq(own) === sq(name)) ) { log.push(`${name} is already the item's own weapon.`); return; }
  data.flags ??= {};
  data.flags[FORM_FLAG] ??= {};
  const map = data.flags[FORM_FLAG].formWeapons ??= {};
  if ( Object.values(map).some(v => sq(v) === sq(name)) ) { log.push(`The item already has a ${name} form.`); return; }
  data.system.activities ??= {};
  const list = sortedActivities(data);
  // A copy of the item's own attack, so it keeps the item's attack settings (ability, bonuses, …).
  const template = list.find(([id, a]) => a.type === "attack" && !map[id] && a.damage?.includeBase !== false)?.[1]
    ?? list.find(([id, a]) => a.type === "attack" && !map[id])?.[1];
  const ranged = /R$/.test(w.system?.type?.value ?? "");
  const id = randomId();
  const act = template ? structuredClone(template) : {
    type: "attack", activation: { type: "action", value: 1 }, consumption: { targets: [] },
    attack: { ability: "", bonus: "", critical: { threshold: null }, flat: false, type: { value: ranged ? "ranged" : "melee", classification: "weapon" } },
    damage: { critical: { bonus: "" }, includeBase: true, parts: [] }
  };
  act._id = id;
  act.name = name;
  act.sort = Math.max(0, ...list.map(([, a]) => Number(a.sort) || 0)) + 100000;
  act.damage ??= { parts: [] };
  act.damage.includeBase = true;
  act.attack ??= {};
  act.attack.type = { ...(act.attack.type ?? {}), value: ranged ? "ranged" : "melee", classification: "weapon" };
  if ( Array.isArray(data.system.activities) ) data.system.activities.push(act);
  else data.system.activities[id] = act;
  map[id] = name;
  log.push(`Added a ${name} form with its own attack button; using it turns the item into a ${name}.`);
}

function randomId() {
  if ( globalThis.foundry?.utils?.randomID ) return foundry.utils.randomID();
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

/**
 * "change A to B", "replace A with B", "swap A for B", "B instead of A", "A becomes B", "use B rather than A".
 * @returns {{from: string, to: string}|null}
 */
function pickPair(c, A, B) {
  // A and B each hold exactly one capture group.
  const art = `(?:${ARTICLE}|(?:the |its |it'?s |their |a |an )?(?:extra |bonus |additional |magic(?:al)? |normal |base |current |original |existing |default )*)`;
  const g = (m, i) => String(m[i] ?? "").trim();
  let m;
  if ( (m = c.match(new RegExp(`\\b${CHANGE}(?:\\s+(?:out|up|down|over))?\\s+${art}${A}.*?\\s+${INTO}\\s+${art}${B}`))) ) return { from: g(m, 1), to: g(m, 2) };
  if ( (m = c.match(new RegExp(`${art}${B}\\s+${INSTEAD}\\s+${art}${A}`))) ) return { from: g(m, 2), to: g(m, 1) };
  if ( (m = c.match(new RegExp(`${art}${A}.*?\\s+${BECOMES}\\s+(?:now\\s+)?${art}${B}`))) ) return { from: g(m, 1), to: g(m, 2) };
  if ( (m = c.match(new RegExp(`\\bmake\\s+${art}${A}\\s+(?:an?\\s+|the\\s+|into\\s+(?:an?\\s+)?)?${B}(?:\\s|$)`))) && g(m, 1) !== g(m, 2) ) return { from: g(m, 1), to: g(m, 2) };
  if ( (m = c.match(new RegExp(`\\b(?:from|of)\\s+${art}${A}\\s+(?:to|into)\\s+${art}${B}`))) ) return { from: g(m, 1), to: g(m, 2) };
  if ( (m = c.match(new RegExp(`${A}\\s*(?:->|→|=>|>)\\s*${B}`))) ) return { from: g(m, 1), to: g(m, 2) };
  return null;
}

/** The number a clause sets something to: "to 17", "17 instead of 15", "becomes 17", "DC 17". */
function lastTarget(c) {
  let m;
  if ( (m = c.match(new RegExp(`\\b${NUM}\\s+${INSTEAD}\\s+\\d+`))) ) return num(m[1]);
  if ( (m = c.match(new RegExp(`\\b(?:to|into|becomes?|is|of|=|at|:)\\s+(?:a\\s+)?(?:dc\\s+)?${NUM}\\b(?!.*\\b(?:to|into|becomes?|is)\\s+\\d)`))) ) return num(m[1]);
  if ( (m = c.match(new RegExp(`\\bdc\\s*${NUM}\\b`))) ) return num(m[1]);
  if ( (m = c.match(new RegExp(`\\b${NUM}\\s+dc\\b`))) ) return num(m[1]);
  return null;
}

const canon = (s, list) => {
  const t = normalize(s).replace(/\s+(?:head|heads|blade|blades|form|forms|mode|modes|option|setting|shape|version|part|end|point|tip|edge|configuration|function|button|attack|attacks)$/, "");
  return list.find(w => w === t || `${w}s` === t || `${w}es` === t || w.replace(/ /g, "") === t.replace(/[ -]/g, "")) ?? t;
};
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const titleCase = s => /[A-Z]/.test(s) ? cap(s) : String(s).replace(/\b([a-z])/g, (x, c, i) => (i && /^(?:of|the|and|a|an|in|on|to)\b/.test(s.slice(i)) ? c : c.toUpperCase()));
const periodWord = p => ({ dawn: "at dawn", dusk: "at dusk", day: "each day", lr: "on a long rest", sr: "on a short rest", turn: "each turn", round: "each round" })[p] ?? p;

/* -------------------------------------------- */
/*  Changing the item                           */
/* -------------------------------------------- */

const WEAPON_PROPS = new Set(["amm", "fin", "fir", "foc", "hvy", "lgt", "lod", "rch", "rel", "ret", "spc", "thr", "two", "ver"]);
const keepCase = (from, to) => from === from.toUpperCase() && from.length > 1 ? to.toUpperCase()
  : /^[A-Z]/.test(from) ? to.replace(/\b([a-z])/g, c => c.toUpperCase()) : to.toLowerCase();

/** Replace text in HTML outside of tags. */
function replaceInText(html, re, fn) {
  return String(html ?? "").split(/(<[^>]*>)/).map(part => part.startsWith("<") ? part : part.replace(re, fn)).join("");
}
/** Replace a word (and its plural), keeping its capitals and fixing "a"/"an" in front of it. */
function swapWord(html, from, to) {
  const re = new RegExp(`\\b(an?\\s+(?:(?:magic|magical|\\+\\d)\\s+)*)?(${esc(from).replace(/\\ /g, "[ -]?")})(e?s)?\\b`, "gi");
  return replaceInText(html, re, (all, article, word, plural) => {
    let a = article ?? "";
    if ( a ) {
      const between = a.replace(/^an?\s+/i, "");
      const next = between || to;
      const an = /^[aeiou]/i.test(next) && !/^(?:one|uni|use|eu)/i.test(next);
      a = `${/^A/.test(a) ? (an ? "An" : "A") : (an ? "an" : "a")} ${between}`;
    }
    return `${a}${keepCase(word, to)}${plural ? (/(s|x|ch|sh)$/i.test(to) ? "es" : "s") : ""}`;
  });
}
const textOf = html => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const blocks = html => [...String(html ?? "").matchAll(/<(p|li|tr|h[1-6]|div)\b[^>]*>[\s\S]*?<\/\1>/gi)].map(m => ({ html: m[0], index: m.index, text: textOf(m[0]) }));
/** "Button 2", "Drain Life": the bold heading of a description paragraph. */
function headingOf(block) {
  const m = block.html.match(/<(strong|b|em|i)\b[^>]*>([\s\S]*?)<\/\1>/i);
  const t = textOf(m?.[2] ?? "").replace(/[.:]+$/, "").trim();
  if ( t && t.length <= 40 ) return t;
  const lead = block.text.match(/^([A-Z][\w' ]{1,30}?)[.:]\s/);
  return lead?.[1] ?? "";
}
const words = s => normalize(s).replace(/[^a-z0-9 ]+/g, " ").split(" ").filter(w => w && !["the", "a", "an", "of", "its", "it", "rod", "item"].includes(w));
const sameDice = (part, dice) => part && dice && Number(part.number) === Number(dice.number) && Number(part.denomination) === Number(dice.denomination);
const partTypes = p => Array.isArray(p?.types) ? p.types : [...(p?.types ?? [])];
const activitiesOf = data => {
  const acts = data.system?.activities ?? {};
  return Array.isArray(acts) ? acts.map(a => [a._id, a]) : Object.entries(acts);
};

/**
 * Change a copy of an item's data.
 * @param {object} source    The item's data (`item.toObject()`); not changed.
 * @param {object[]} edits   From parseEdits().
 * @param {object} helpers
 * @param {Function} [helpers.weapon]  async (name) => the base weapon's data, for weapon swaps.
 * @returns {Promise<{data: object, log: string[], problems: string[]}>}
 */
export async function applyEdits(source, edits, { weapon=async () => null, base=null, names=[] }={}) {
  let data = structuredClone(source);
  data.system ??= {};
  data.system.description ??= { value: "", chat: "" };
  const log = [], problems = [];
  // A new base item comes first: the other changes apply to the rebuilt item.
  const baseEdit = edits.find(e => e.kind === "base");
  if ( baseEdit ) {
    const bonus = edits.find(e => e.kind === "bonus")?.value ?? null;
    data = await changeBase(data, baseEdit.to, { find: base ?? weapon, names, bonus, hint: baseEdit.hint ?? "", log, problems });
    data.system ??= {};
    data.system.description ??= { value: "", chat: "" };
  }
  // New weapon forms next, so buttons can be labelled by their place ("button 2").
  for ( const e of edits.filter(e => e.kind === "form") ) await addForm(data, e, weapon, log, problems);
  let html = String(data.system.description.value ?? "");
  const acts = () => activitiesOf(data);

  for ( const e of edits ) {
    switch ( e.kind ) {
      case "base": break;
      case "labels": break;
      case "actName": renameActivity(data, e, log, problems, names); break;
      case "form": break;

      case "name": data.name = e.value; log.push(`Named "${e.value}".`); break;

      case "rarity": setRarity(data.system, e.value); log.push(e.value ? `Rarity set to ${e.label.replace(/^Rarity: /, "")}.` : "Made non-magical."); break;

      case "attunement":
        data.system.attunement = e.value;
        if ( !e.value ) data.system.attuned = false;
        html = replaceInText(html, /\s*\((?:requires|requiring) attunement[^)]*\)/gi, "");
        log.push(e.value ? "Requires attunement." : "No longer requires attunement.");
        break;

      case "price": data.system.price = { value: e.value, denomination: e.currency }; log.push(`Price set to ${e.value} ${e.currency}.`); break;

      case "bonus": {
        const armor = data.type === "equipment" && data.system.armor && (data.system.armor.value || data.system.type?.value === "shield");
        const old = Number(armor ? data.system.armor.magicalBonus : data.system.magicalBonus) || 0;
        if ( armor ) data.system.armor.magicalBonus = e.value;
        else data.system.magicalBonus = e.value;
        if ( old && e.value ) html = replaceInText(html, new RegExp(`\\+\\s?${old}(?=\\s+(?:bonus|to\\b))`, "g"), `+${e.value}`);
        log.push(`Magic bonus +${old} → +${e.value}.`);
        break;
      }

      case "dc": {
        const olds = new Set();
        for ( const [, a] of acts() ) {
          const dc = a.save?.dc;
          if ( !dc ) continue;
          if ( !dc.calculation || /^\d+$/.test(String(dc.formula ?? "")) ) { if ( dc.formula ) olds.add(String(dc.formula)); dc.calculation = ""; dc.formula = String(e.value); }
        }
        for ( const o of olds ) html = replaceInText(html, new RegExp(`\\bDC\\s*${o}\\b`, "g"), `DC ${e.value}`);
        if ( olds.size ) log.push(`Save DC ${[...olds].join("/")} → ${e.value}.`);
        else problems.push(`No saving throw with a fixed DC to change to ${e.value}.`);
        break;
      }

      case "charges": {
        data.system.uses ??= {};
        const old = data.system.uses.max;
        data.system.uses.max = e.value === null ? "" : String(e.value);
        data.system.uses.spent = 0;
        if ( old && e.value !== null ) html = replaceInText(html, new RegExp(`\\b${old}(?=\\s+charges)`, "gi"), String(e.value));
        log.push(e.value === null ? "Charges removed." : `Charges ${old || "none"} → ${e.value}.`);
        break;
      }

      case "recovery": {
        data.system.uses ??= {};
        const oldF = data.system.uses.recovery?.find?.(r => r.formula)?.formula;
        if ( oldF && e.formula ) html = replaceInText(html, new RegExp(esc(String(oldF)).replace(/\\([+-])/g, "\\s*\\$1\\s*").replace(/\s+/g, "\\s*"), "g"), e.formula.replace(/([+-])/, " $1 "));
        data.system.uses.recovery = [e.formula ? { period: e.period, type: "formula", formula: e.formula } : { period: e.period, type: "recoverAll" }];
        if ( !data.system.uses.max ) problems.push("Recharging was set, but the item has no charges: set them too (for example “it has 3 charges”).");
        log.push(`${e.label}.`);
        break;
      }

      case "damageType": {
        let from = e.from;
        if ( !from ) {
          const found = new Set();
          for ( const [, a] of acts() ) for ( const p of a.damage?.parts ?? [] ) for ( const t of partTypes(p) ) found.add(t);
          const extra = [...found].filter(t => !["bludgeoning", "piercing", "slashing"].includes(t));
          if ( extra.length === 1 ) from = extra[0];
          else { problems.push(`Which damage should become ${e.to}? Say “${e.to} instead of …”.`); break; }
        }
        let n = 0;
        const swap = p => { if ( !p ) return; const t = partTypes(p); if ( t.includes(from) ) { p.types = t.map(x => x === from ? e.to : x); n++; } };
        for ( const [, a] of acts() ) { for ( const p of a.damage?.parts ?? [] ) swap(p); if ( a.name ) a.name = swapWord(a.name, from, e.to); }
        swap(data.system.damage?.base); swap(data.system.damage?.versatile);
        // Effect changes: a plain type, JSON text, or (enchantments) nested arrays like [["2d6", "fire"]].
        const deep = v => {
          if ( typeof v === "string" ) {
            if ( v === from ) { n++; return e.to; }
            if ( v.includes(`"${from}"`) ) { n++; return v.replaceAll(`"${from}"`, `"${e.to}"`); }
            return v;
          }
          if ( Array.isArray(v) ) return v.map(deep);
          if ( v && typeof v === "object" ) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)]));
          return v;
        };
        for ( const fx of data.effects ?? [] ) for ( const ch of fx.changes ?? fx.system?.changes ?? [] ) ch.value = deep(ch.value);
        html = replaceInText(html, new RegExp(`\\b(${esc(from)})(?=\\s+(?:damage|resistance|immunity|vulnerability))|(?<=(?:resistance|immunity|vulnerability) to )(${esc(from)})\\b`, "gi"), w => keepCase(w, e.to));
        if ( n ) log.push(`${cap(from)} damage → ${e.to}.`);
        else problems.push(`The item doesn't deal ${from} damage.`);
        break;
      }

      case "dice": {
        const [fn, fd] = (e.from.match(/^(\d*)d(\d+)/) ?? []).slice(1);
        const [tn, td, tb] = (e.to.match(/^(\d*)d(\d+)\s*([+-]\s*\d+)?/) ?? []).slice(1);
        let n = 0;
        for ( const [, a] of acts() ) for ( const p of a.damage?.parts ?? [] ) {
          const hitDice = e.from ? (Number(p.number) === Number(fn || 1) && Number(p.denomination) === Number(fd)) : (!e.type || partTypes(p).includes(e.type));
          if ( !hitDice || p.custom?.enabled ) continue;
          p.number = Number(tn || 1); p.denomination = Number(td); if ( tb ) p.bonus = tb.replace(/\s+/g, "");
          n++;
        }
        if ( e.from ) html = replaceInText(html, new RegExp(`\\b${esc(e.from)}\\b`, "gi"), e.to);
        else if ( e.type ) html = replaceInText(html, new RegExp(`\\b\\d*d\\d+(?=\\s+${esc(e.type)}\\b)`, "gi"), e.to);
        if ( n ) log.push(`Damage dice ${e.from || (e.type ? `(${e.type})` : "")} → ${e.to}.`);
        else problems.push(`No damage ${e.from ? `of ${e.from}` : e.type ? `of type ${e.type}` : ""} to change to ${e.to}.`);
        break;
      }

      case "weapon": await swapWeapon(data, e, weapon, log, problems, h => (html = h), () => html); break;

      case "remove": {
        const want = words(e.target);
        if ( !want.length ) break;
        const has = text => { const w = words(text); return want.every(x => w.some(y => y === x || y === `${x}s` || `${y}s` === x)); };
        // Paragraphs about it, and their headings ("Button 5" for the battering ram).
        const hitBlocks = blocks(html).filter(b => has(b.text));
        const headings = hitBlocks.map(headingOf).filter(Boolean);
        const removedActs = [];
        for ( const [id, a] of acts() ) {
          const name = String(a.name ?? "");
          if ( (name && has(name)) || headings.some(h => name && normalize(name).includes(normalize(h))) ) removedActs.push(id);
        }
        const fxGone = new Set();
        for ( const id of removedActs ) {
          const a = data.system.activities[id] ?? acts().find(([x]) => x === id)?.[1];
          for ( const ref of a?.effects ?? [] ) fxGone.add(ref._id);
          if ( Array.isArray(data.system.activities) ) data.system.activities = data.system.activities.filter(x => x._id !== id);
          else delete data.system.activities[id];
        }
        // Effects used only by removed activities, or named after the removed part.
        const stillUsed = new Set(acts().flatMap(([, a]) => (a.effects ?? []).map(r => r._id)));
        const before = (data.effects ?? []).length;
        data.effects = (data.effects ?? []).filter(fx => !((fxGone.has(fx._id) && !stillUsed.has(fx._id)) || has(fx.name ?? "")));
        for ( const b of hitBlocks.sort((x, y) => y.index - x.index) ) html = html.slice(0, b.index) + html.slice(b.index + b.html.length);
        const parts = [removedActs.length && `${removedActs.length} activit${removedActs.length === 1 ? "y" : "ies"}`, (before - data.effects.length) && `${before - data.effects.length} effect${before - data.effects.length === 1 ? "" : "s"}`, hitBlocks.length && `${hitBlocks.length} description paragraph${hitBlocks.length === 1 ? "" : "s"}`].filter(Boolean);
        if ( parts.length ) log.push(`Removed "${e.target}": ${parts.join(", ")}.`);
        else problems.push(`Nothing called "${e.target}" was found on the item.`);
        break;
      }
    }
  }
  data.system.description.value = html;
  // Labels last, so they describe the item after every other change (a greataxe head is labelled Greataxe).
  if ( edits.some(e => e.kind === "labels") ) labelActivities(data, names, log);
  return { data, log, problems };
}

/** "Change the battleaxe head to a greataxe". */
async function swapWeapon(data, e, weapon, log, problems, setHtml, getHtml) {
  const to = await weapon(e.to);
  if ( !to ) { problems.push(`No base weapon called "${e.to}" was found.`); return; }
  const from = e.from ? await weapon(e.from) : null;
  const ownBase = String(data.system?.type?.baseItem ?? "");
  const fromKey = String(from?.system?.type?.baseItem ?? e.from ?? "").replace(/ /g, "");
  const toDmg = to.system?.damage ?? {};
  const toVers = toDmg.versatile?.denomination ? toDmg.versatile : null;
  let html = getHtml();
  const changes = [];

  // The item itself is that weapon (or no weapon was named: "make it a greataxe").
  if ( data.type === "weapon" && (!e.from || ownBase === fromKey || normalize(ownBase) === normalize(e.from)) ) {
    data.system.type ??= {};
    data.system.type.baseItem = to.system?.type?.baseItem ?? data.system.type.baseItem;
    if ( to.system?.type?.value ) data.system.type.value = to.system.type.value;
    // The new weapon's dice; a magic weapon keeps its own damage type (Sun Blade: radiant) and damage bonus.
    const own = data.system.damage ?? {};
    const ownTypes = partTypes(own.base ?? {}), fromTypes = partTypes(from?.system?.damage?.base ?? {});
    const physical = t => ["bludgeoning", "piercing", "slashing"].includes(t);
    const customType = ownTypes.length && (fromTypes.length ? ownTypes.slice().sort().join() !== fromTypes.slice().sort().join() : !ownTypes.every(physical));
    data.system.damage = structuredClone(to.system?.damage ?? own);
    if ( customType && data.system.damage.base ) {
      data.system.damage.base.types = [...ownTypes];
      if ( data.system.damage.versatile?.denomination ) data.system.damage.versatile.types = [...ownTypes];
      changes.push(`it keeps its ${ownTypes.join("/")} damage`);
    }
    if ( own.base?.bonus && data.system.damage.base ) data.system.damage.base.bonus = own.base.bonus;
    if ( to.system?.range ) data.system.range = structuredClone(to.system.range);
    if ( to.system?.mastery !== undefined ) data.system.mastery = to.system.mastery;
    const keep = [...(data.system.properties ?? [])].filter(p => !WEAPON_PROPS.has(p) || p === "foc");
    data.system.properties = [...new Set([...keep, ...[...(to.system?.properties ?? [])].filter(p => WEAPON_PROPS.has(p))])];
    changes.push(`the item's own weapon is now a ${e.to}`);
  }

  // Its forms: description paragraphs that name the old weapon, and activities under those headings.
  if ( e.from ) {
    const wordRe = new RegExp(`\\b${esc(e.from).replace(/\\ /g, "[ -]?")}(?:e?s)?\\b`, "i");
    const heads = blocks(html).filter(b => wordRe.test(b.text)).map(headingOf).filter(Boolean);
    const fromDmg = from?.system?.damage ?? {};
    const fromVers = fromDmg.versatile?.denomination ? fromDmg.versatile : null;
    const gone = [];
    for ( const [id, a] of activitiesOf(data) ) {
      const name = String(a.name ?? "");
      const mine = (name && wordRe.test(name)) || heads.some(h => name && normalize(name).includes(normalize(h)));
      if ( !mine ) continue;
      const versatileAct = /versatile|two[- ]hand/i.test(name) || (a.damage?.parts ?? []).some(p => sameDice(p, fromVers) && !sameDice(p, fromDmg.base));
      if ( versatileAct && !toVers ) { gone.push(id); continue; }
      const target = versatileAct ? toVers : toDmg.base;
      for ( const p of a.damage?.parts ?? [] ) {
        if ( sameDice(p, versatileAct ? fromVers : fromDmg.base) || (!from && p.denomination) ) {
          p.number = target.number; p.denomination = target.denomination;
          const t = partTypes(target);
          if ( t.length && partTypes(p).some(x => ["bludgeoning", "piercing", "slashing"].includes(x)) ) p.types = [...t];
        }
      }
      if ( name ) a.name = swapWord(name, e.from, e.to);
      changes.push(`"${name}" uses ${target.number}d${target.denomination}`);
    }
    for ( const id of gone ) {
      const name = data.system.activities[id]?.name;
      if ( Array.isArray(data.system.activities) ) data.system.activities = data.system.activities.filter(x => x._id !== id);
      else delete data.system.activities[id];
      changes.push(`removed "${name}" (a ${e.to} has no versatile grip)`);
    }
    const before = html;
    html = swapWord(html, e.from, e.to);
    if ( html !== before ) changes.push("description updated");
    if ( !activitiesOf(data).some(([, a]) => a.name && (wordRe.test(a.name) || /./.test(a.name)) && changes.some(c => c.includes(a.name))) && !changes.some(c => c.startsWith("the item's own")) && html !== getHtml() )
      problems.push(`The item has no separate attack for its ${e.from} form, so only its description changed.`);
  }
  setHtml(relink(html, to));
  if ( changes.length ) log.push(`${cap(e.from || "Weapon")} → ${e.to}: ${changes.join("; ")}.`);
  else problems.push(`Nothing on the item is a ${e.from || "weapon"}.`);
}

/* -------------------------------------------- */
/*  A new base item                             */
/* -------------------------------------------- */

/** Rarity lives in `rarities` (a list) on D&D5e 6, and in `rarity` before that. */
function setRarity(system, value) {
  if ( "rarities" in system ) { system.rarities = value ? [value] : []; delete system.rarity; }
  else system.rarity = value;
}
const rarityOf = system => system?.rarity || (Array.isArray(system?.rarities) ? system.rarities[0] : "") || "";

const CHANGE_TYPES = { 0: "custom", 1: "multiply", 2: "add", 3: "downgrade", 4: "upgrade", 5: "override" };
const changesOf = e => e?.system?.changes ?? e?.changes ?? [];
const typeOf = c => c.type ?? CHANGE_TYPES[c.mode] ?? "add";
const isArmor = d => d?.type === "equipment" && (!!d.system?.armor?.value || ["light", "medium", "heavy", "shield"].includes(d.system?.type?.value));
const isWeapon = d => d?.type === "weapon";
const listOf = v => Array.isArray(v) ? [...v] : v instanceof Set ? [...v] : [];
/** Material and magic properties travel with the magic; shape properties (Heavy, Finesse, stealth …) come from the base. */
const SHAPE = new Set([...WEAPON_PROPS, "stealthDisadvantage"]);

/** The activity that enchants another item with this item's magic (the 2024 "any sword" items). */
function mainEnchant(data) {
  return activitiesOf(data).find(([, a]) => a?.type === "enchant" && !a.enchant?.self && (a.effects ?? []).length) ?? null;
}

/** A magic item meant to be laid over a base item ("Weapon (Any Sword)"), rather than a weapon of its own. */
export function isTemplateItem(data) {
  if ( mainEnchant(data) ) return true;
  const lead = textOf(data?.system?.description?.value).slice(0, 160);
  return !data?.system?.type?.baseItem && /\b(?:weapon|armou?r)\s*\(\s*any\b/i.test(lead);
}

/** The name of an item's own base ("longsword") from its id, using the catalog names. */
function ownBaseName(data, names) {
  const id = String(data?.system?.type?.baseItem ?? "");
  if ( !id ) return "";
  return names.find(n => squash(n) === id || squash(n) === squash(id)) ?? "";
}

/**
 * Put an item's magic on another base item: "Copy the Flame Tongue and make it a longsword".
 * Templates (and changes between weapons and armor) are rebuilt on the base; a real weapon or armor is changed in place.
 */
async function changeBase(source, toName, { find, names, bonus, hint="", log, problems }) {
  const target = await find(toName);
  if ( !target ) { problems.push(`No base item called "${toName}" was found.`); return source; }
  const sameKind = (isWeapon(source) && isWeapon(target)) || (isArmor(source) && isArmor(target));
  if ( !isTemplateItem(source) && sameKind && source.system?.type?.baseItem ) {
    const fromName = ownBaseName(source, names);
    const data = structuredClone(source);
    if ( isWeapon(source) ) {
      let html = String(data.system.description?.value ?? "");
      await swapWeapon(data, { from: fromName, to: target.name }, async n => (n === target.name ? target : await find(n)), log, problems, h => { html = h; }, () => html);
      data.system.description.value = relink(html, target);
    } else {
      swapArmor(data, target, fromName, log);
    }
    if ( fromName ) data.name = swapWord(data.name, fromName, target.name);
    return data;
  }
  return rebuildOn(source, target, { bonus, hint, log, problems, names });
}

/** Point "@UUID[…]{Greatsword}" links at the new base item after its name was swapped in. */
function relink(html, target) {
  if ( !target?._uuid || !target.name ) return html;
  return String(html).replace(new RegExp(`@UUID\\[[^\\]]+\\]\\{(${esc(target.name)})\\}`, "gi"), (m, label) => `@UUID[${target._uuid}]{${label}}`);
}

/** Armor in place: "Dwarven Plate, but make it chain mail". */
function swapArmor(data, target, fromName, log) {
  const t = target.system ?? {};
  data.system.armor = { ...(data.system.armor ?? {}), value: t.armor?.value ?? data.system.armor?.value, dex: t.armor?.dex ?? null };
  data.system.type = { ...(data.system.type ?? {}), value: t.type?.value, baseItem: t.type?.baseItem };
  data.system.strength = t.strength ?? null;
  const keep = listOf(data.system.properties).filter(p => !SHAPE.has(p));
  data.system.properties = [...new Set([...keep, ...listOf(t.properties).filter(p => SHAPE.has(p))])];
  if ( t.weight ) data.system.weight = structuredClone(t.weight);
  if ( fromName ) data.system.description.value = relink(swapWord(String(data.system.description.value ?? ""), fromName, target.name), target);
  log.push(`Base armor ${fromName || "changed"} → ${target.name}: AC ${t.armor?.value ?? "?"}${t.type?.value ? `, ${t.type.value}` : ""}.`);
}

/**
 * Build the item from the base item, then lay the magic over it the way D&D5e's enchanting would, but without the
 * template's limits: name, rarity, attunement, price, properties and bonus are written into the item; anything else
 * the enchantment changes stays as an enchantment on the item. Its extra actions and effects come along.
 */
function rebuildOn(source, target, { bonus, hint="", log, problems, names }) {
  const S = source, data = structuredClone(target);
  delete data._id;
  data.system ??= {};
  data.effects = [...(data.effects ?? [])];
  const armorBase = isArmor(data);
  const bonusKey = armorBase ? "armor.magicalBonus" : "magicalBonus";
  const effects = new Map((S.effects ?? []).map(e => [e._id, e]));
  const main = mainEnchant(S);
  const profiles = main?.[1].effects ?? [];
  const profileBonus = p => {
    const c = changesOf(effects.get(p._id)).find(x => /magicalBonus$/.test(x.key));
    return c ? Number(c.value) : null;
  };
  // Which version: the bonus asked for, else a word from the request in a version's name ("fire" -> Armor of Fire Resistance).
  const own = new Set(normalize(S.name).split(/[^a-z0-9]+/));
  const hintWords = new Set(normalize(hint ?? "").split(/[^a-z0-9]+/).filter(w => w.length > 2 && !own.has(w)));
  const byHint = p => normalize(effects.get(p._id)?.name ?? "").split(/[^a-z0-9]+/).some(w => hintWords.has(w));
  const profile = profiles.find(p => bonus !== null && profileBonus(p) === bonus) ?? profiles.find(byHint) ?? profiles[0] ?? null;
  const ench = profile ? effects.get(profile._id) : null;

  // The template's own magic settings first, then the enchantment's.
  const set = (path, v) => {
    const parts = path.split(".");
    let o = data.system;
    for ( const k of parts.slice(0, -1) ) o = o[k] ??= {};
    o[parts.at(-1)] = v;
  };
  const get = path => path.split(".").reduce((o, k) => o?.[k], data.system);
  if ( rarityOf(S.system) ) setRarity(data.system, rarityOf(S.system));
  if ( S.system?.attunement ) data.system.attunement = S.system.attunement;
  const magicProps = listOf(S.system?.properties).filter(p => !SHAPE.has(p));
  data.system.properties = [...new Set([...listOf(data.system.properties), ...magicProps])];
  const ownBonus = Number(S.system?.magicalBonus ?? S.system?.armor?.magicalBonus) || 0;
  if ( ownBonus ) set(bonusKey, ownBonus);
  if ( S.system?.uses?.max ) data.system.uses = structuredClone(S.system.uses);
  let name = S.name;
  const sourceBase = ownBaseName(S, names);
  if ( sourceBase && !ench ) name = swapWord(S.name, sourceBase, target.name);
  else if ( !ench && !sourceBase ) {
    // "+2 Weapon" -> "+2 Rapier", "Armor of Fire Resistance" -> "Chain Mail of Fire Resistance", "Frost Brand" -> "Frost Brand Rapier".
    const generic = /\b(?:weapon|armou?r|shield)\b/i;
    if ( generic.test(name) ) name = name.replace(generic, target.name);
    else if ( !normalize(name).includes(normalize(target.name)) ) name = `${name} ${target.name}`;
    // "+2 Weapon" with no bonus set: the name says +2.
    const plus = name.match(/(?:^|\s)\+(\d)\b/);
    if ( plus && !ownBonus ) set(bonusKey, Number(plus[1]));
  }
  if ( !ench && !main && !isTemplateItem(S) && S.system?.price?.value ) data.system.price = structuredClone(S.system.price);

  const leftover = [];
  for ( const c of changesOf(ench) ) {
    const type = typeOf(c), v = c.value;
    const key = String(c.key ?? "").replace(/^system\.armor\.magicalBonus$|^system\.magicalBonus$/, `system.${bonusKey}`);
    switch ( key ) {
      case "name": name = type === "override" ? String(v).replace("{}", target.name) : name; break;
      case "img": data.img = String(v); break;
      case "system.description.value": break;
      case "system.unidentified.name": case "system.unidentified.description":
        set(key.slice(7), String(v).replace("{}", key.endsWith("name") ? target.name : String(get(key.slice(7)) ?? ""))); break;
      case "system.properties": {
        const props = new Set(listOf(data.system.properties));
        for ( const x of String(v).split(/[\s,]+/).filter(Boolean) ) { if ( x.startsWith("-") ) props.delete(x.slice(1)); else props.add(x); }
        data.system.properties = [...props];
        break;
      }
      case "system.price.value":
        data.system.price ??= { value: 0, denomination: "gp" };
        data.system.price.value = type === "add" ? (Number(data.system.price.value) || 0) + (Number(v) || 0) : Number(v) || 0;
        break;
      case "system.damage.base.types": {
        const list = Array.isArray(v) ? v : String(v).split(/[\s,]+/).filter(Boolean);
        data.system.damage ??= {}; data.system.damage.base ??= {};
        data.system.damage.base.types = type === "add" ? [...new Set([...listOf(data.system.damage.base.types), ...list])] : list;
        break;
      }
      case "system.rarity": case "system.rarities": setRarity(data.system, Array.isArray(v) ? v[0] ?? "" : String(v)); break;
      case "system.attunement": case "system.price.denomination": case "system.strength": case "system.proficient":
      case `system.${bonusKey}`: case "system.damage.base.bonus":
        if ( key === "system.strength" ) set("strength", Number(v) || null);
        else set(key.slice(7), /magicalBonus|proficient/.test(key) && v !== "" && !isNaN(Number(v)) ? Number(v) : v);
        break;
      default: leftover.push(c);
    }
  }
  // A template whose enchantment doesn't price it adds its own price to the base's.
  if ( (main || isTemplateItem(S)) && !changesOf(ench).some(c => /^system\.price\.value$/.test(c.key)) && Number(S.system?.price?.value) > 0 ) {
    data.system.price ??= { value: 0, denomination: S.system.price.denomination ?? "gp" };
    data.system.price.value = (Number(data.system.price.value) || 0) + Number(S.system.price.value);
  }
  data.name = name;
  if ( data.system.attunement ) data.system.attuned = false;

  // Description: the magic item's, with "Weapon (Any Sword)" naming the base it is now.
  let html = String(S.system?.description?.value ?? "");
  const baseLink = target._uuid ? `@UUID[${target._uuid}]{${target.name}}` : target.name;
  html = html.replace(/\b(Weapon|Armou?r)(\s*)\((?:[^()]|\([^()]*\))*?\)/, (m, kind, sp) => `${armorBase ? "Armor" : "Weapon"}${sp}(${baseLink})`);
  if ( sourceBase ) html = relink(swapWord(html, sourceBase, target.name), target);
  data.system.description = { ...(data.system.description ?? {}), value: html };

  // Anything else the enchantment does stays an enchantment on the item, switched on.
  if ( ench && leftover.length ) {
    const e = structuredClone(ench);
    if ( Array.isArray(e.system?.changes) ) e.system.changes = leftover; else e.changes = leftover;
    if ( e.system?.rider ) e.system.rider = { activities: [], effects: [], items: [] };
    Object.assign(e, { transfer: true, disabled: false, origin: null });
    data.effects.push(e);
  }

  // Its actions and effects (Engulf in Flames, Luck, Attack vs Giant …), except the enchanting itself.
  const otherProfiles = new Set(profiles.map(p => p._id));
  // Riders belong to one version: leave out the other versions' extra effects and actions.
  const mine = { effect: new Set(profile?.riders?.effect ?? []), activity: new Set(profile?.riders?.activity ?? []) };
  for ( const p of profiles ) {
    if ( p === profile ) continue;
    for ( const id of p.riders?.effect ?? [] ) if ( !mine.effect.has(id) ) otherProfiles.add(String(id).split(".").pop());
  }
  const skipActs = new Set(profiles.filter(p => p !== profile).flatMap(p => p.riders?.activity ?? []).filter(id => !mine.activity.has(id)));
  const baseAttack = activitiesOf(data).some(([, a]) => a.type === "attack");
  const acts = Array.isArray(data.system.activities) ? Object.fromEntries(data.system.activities.map(a => [a._id, a])) : { ...(data.system.activities ?? {}) };
  const added = [];
  for ( const [id, a] of activitiesOf(S) ) {
    if ( main && id === main[0] ) continue;
    if ( skipActs.has(id) ) continue;
    if ( baseAttack && a.type === "attack" && !String(a.name ?? "").trim() ) continue;
    acts[id] = structuredClone(a); added.push(a.name || cap(a.type));
  }
  data.system.activities = acts;
  for ( const e of S.effects ?? [] ) {
    if ( otherProfiles.has(e._id) ) continue;
    if ( data.effects.some(x => x._id === e._id) ) continue;
    data.effects.push(structuredClone(e));
  }
  if ( (profile?.riders?.item ?? []).length ) problems.push(`${S.name} also gives other items when enchanting; add them by hand if you want them.`);

  const which = profiles.length > 1 && ench ? ` (${ench.name})` : "";
  log.push(`Built on a ${target.name}: ${S.name}${which} magic applied${added.length ? `, with ${added.join(", ")}` : ""}${leftover.length ? "; the rest of its magic is an enchantment on the item" : ""}.`);
  return data;
}

/**
 * Ways to read an "add …" clause with the normal Describe It reader, best first:
 * "give it resistance to fire damage" -> "resistance to fire damage", "You have resistance to fire damage." …
 */
export function ruleCandidates(clause) {
  const raw = String(clause ?? "").trim().replace(/[.!]+$/, "");
  const stripped = raw.replace(new RegExp(`^(?:additionally,?\\s+|also\\s+|now\\s+)*(?:(?:${ADD})\\s+)?(?:it\\s+|the (?:wielder|wearer|user|holder)\\s+|you\\s+)?(?:a\\s+|an\\s+|the\\s+)?`, "i"), "").trim();
  const out = [raw];
  if ( stripped && stripped !== raw ) out.push(stripped);
  const s = stripped || raw;
  for ( const lead of ["You have", "You gain", "While holding it, you have", "It grants", "It deals"] ) out.push(`${lead} ${s.charAt(0).toLowerCase()}${s.slice(1)}`);
  return [...new Set(out)].map(t => `${t}.`);
}
