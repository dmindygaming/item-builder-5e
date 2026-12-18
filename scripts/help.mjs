/**
 * In-game guide for Item Builder 5e: a window with a linked table of contents that tells GMs
 * where every feature lives. Opened from the builder header, the Items sidebar, and Module Settings.
 */
import { MODULE_ID } from "./compat.mjs";

const { ApplicationV2 } = foundry.applications.api;

/* Where-to-find-it breadcrumbs: <span class="where">Items sidebar → Item Builder</span> */
const where = path => `<p class="ibh-where"><i class="fa-solid fa-location-dot"></i> ${path}</p>`;

/** Guide sections, in order. Each becomes a table-of-contents entry with a link. */
export const HELP_SECTIONS = [
  {
    id: "start", title: "Getting Started", icon: "fa-play",
    body: `
      <p>Item Builder makes D&amp;D5e magic items, weapons, armor, foci, consumables and feats without hand-editing item data. Everything it can is written into the item itself, so items keep working for players, in other worlds, and even with Item Builder disabled.</p>
      <h4>Open the builder</h4>
      ${where("Items sidebar → <b>Item Builder</b> button at the top")}
      <h4>Edit an item made with Item Builder</h4>
      ${where("Open the item's sheet → <b>edit</b> (<i class='fa-solid fa-pen-to-square'></i>) button in the sheet header (“Edit in Item Builder”)")}
      <h4>Save</h4>
      ${where("Builder → <b>Create Item</b> / <b>Save Changes</b> at the bottom right")}
      <p>The <b>Preview</b> panel on the right summarises the item as you build it. Hover the <i class="fa-solid fa-circle-info"></i> icons next to fields for tips.</p>
      <h4>Open this guide</h4>
      ${where("Builder → <b>Guide</b> button (opens at the tab you're on), or Items sidebar → <b>book</b> icon, or Game Settings → Configure Settings → Item Builder 5e → <b>Open Guide</b>")}
      <p class="ibh-note"><b>GM only.</b> The builder, the edit, tier and export buttons are only shown to GMs.</p>`
  },
  {
    id: "basics", title: "Basics Tab", icon: "fa-tag",
    body: `
      ${where("Builder → <b>Basics</b> tab")}
      <dl>
        <dt>Name</dt><dd>The item's name.</dd>
        <dt>Item Category</dt><dd>Weapon, Armor, Spellcasting Focus, Other Equipment, Consumable, Feat / Feature, <a data-jump="background">Background</a>, <a data-jump="species">Species</a> or <a data-jump="subclass">Subclass</a>. The other fields change to match.</dd>
        <dt>Weapon Type / Armor Type / Spellcasting Class</dt><dd>Narrows the Base Item list (weapons, armor and shields, or the foci a class can use).</dd>
        <dt>Base Item</dt><dd>Starts from a real D&amp;D5e item (Longsword, Plate, Arcane Focus…), keeping its native data. Click the list and type to search; arrow keys and Enter pick a result.</dd>
        <dt>Damage Dice, Damage Type, Versatile Dice</dt><dd>Weapons only. Filled from the base weapon; change them to make a custom weapon.</dd>
        <dt>Enhancement Bonus</dt><dd>Weapons and armor. Makes the native +1/+2/+3 version (attack and damage, or AC) and marks the item Magical.</dd>
        <dt>Rarity, Attunement, Value</dt><dd>Stored in D&amp;D5e's own fields. Setting attunement or a rarity also marks the item Magical, which D&amp;D5e needs for attunement to count.</dd>
        <dt>2024 Feat Type, Required Level, Required Ability, Minimum Ability Score</dt><dd>Feats only. Prerequisites go in the feat's D&amp;D5e Requirements field.</dd>
      </dl>`
  },
  {
    id: "background", title: "Backgrounds", icon: "fa-scroll",
    body: `
      ${where("Builder → Basics → Item Category: <b>Background</b>")}
      <p>Makes a 2024 background built the same way as D&amp;D5e's own:</p>
      <dl>
        <dt>Ability Scores</dt><dd>Tick three. When the background is added, the player increases one by 2 and another by 1, or all three by 1 (maximum 20).</dd>
        <dt>Skill Proficiency (×2), Tool Proficiency</dt><dd>Granted when the background is added. A tool can be a specific tool, or “Any …” to let the player pick one from that group (such as any Artisan's Tools).</dd>
        <dt>Origin Feat</dt><dd>Granted when the background is added. Your own Item Builder feats are in the list.</dd>
        <dt>Starting Gold, Languages</dt><dd>Gold goes in D&amp;D5e's Wealth field; languages are Common plus two Standard languages the player chooses.</dd>
      </dl>
      <p>D&amp;D5e asks the player for these choices when the background is dropped on a character. Starting equipment can be added on the background's own sheet. Components such as senses or rule effects can be added too. See <a data-jump="charoptions">Character Options compendium</a> for where players find it.</p>`
  },
  {
    id: "species", title: "Species", icon: "fa-people-group",
    body: `
      ${where("Builder → Basics → Item Category: <b>Species</b>, then the <b>Traits</b> tab")}
      <p>Makes a 2024 species built the same way as D&amp;D5e's own:</p>
      <dl>
        <dt>Creature Type, Size, Speed, Senses</dt><dd>On the Basics tab, in the species' own fields. Tick more than one size to let the player choose (Medium or Small); the Size Description is what they see when choosing.</dd>
        <dt>Traits</dt><dd>On the <b>Traits</b> tab. Each trait is its own feature on the character's sheet. <b>Write it here</b>: give it a name and its rules text, and Item Builder builds it as a Species Trait item, reading the text with <a data-jump="describe">Describe It</a> so its rules work (resistances, advantage, spells, uses…). Or <b>use an existing trait</b>, class feature or feat from your compendiums.</dd>
        <dt>Choices</dt><dd><b>Add a Choice</b> for a “choose one” trait such as a lineage or ancestry: the player picks from its options when the species is added.</dd>
      </dl>
      <p><b>Describe It</b> on the Traits tab reads a whole species pasted the way the rules print it: <i>Creature Type: Humanoid</i>, <i>Size: Medium (about 4–5 feet tall)</i>, <i>Speed: 30 feet</i>, then each trait as <i>“Trait Name. What it does.”</i> Darkvision goes into the species' senses.</p>
      <p>When saved, the traits Item Builder wrote are kept in an Items folder named after the species. They, and the species, are copied to the <a data-jump="charoptions">Character Options compendium</a>, and the species grants those copies, so players can add it themselves. Changing a trait's name or text and saving rebuilds that trait; characters keep the choices they made. D&amp;D5e's own species (and ones made by hand) can be opened in Item Builder too: their size, speeds, senses and traits are read in.</p>`
  },
  {
    id: "subclass", title: "Subclasses", icon: "fa-book-open-reader",
    body: `
      ${where("Builder → Basics → Item Category: <b>Subclass</b>, then the <b>Features</b> tab")}
      <p>Makes a 2024 subclass built the same way as D&amp;D5e's own. D&amp;D5e offers it when its class reaches the subclass level, then adds each feature (and asks for any choices) as the character levels up.</p>
      <dl>
        <dt>Class</dt><dd>The class it belongs to, on the Basics tab.</dd>
        <dt>Features</dt><dd>On the <b>Features</b> tab, each at its level. Written here, a feature is built as a Class Feature item and its rules text is read with <a data-jump="describe">Describe It</a>; or use an existing feature or feat. <b>Add a Choice</b> for a “choose one” feature.</dd>
        <dt>Scale Values</dt><dd>Numbers, dice or distances that grow with level, written as <i>3: d8, 10: d10, 18: d12</i>. Features use them in formulas as <code>@scale.&lt;subclass&gt;.&lt;identifier&gt;</code>; the preview shows the exact name.</dd>
        <dt>Always-Prepared Spells</dt><dd>Spells the subclass always has prepared from a class level on (Domain or Oath spells). They don't count against the spells a character prepares.</dd>
        <dt>Spellcasting</dt><dd>Only for subclasses that add spellcasting to a class without it, such as a one-third caster.</dd>
      </dl>
      <p><b>Describe It</b> on the Features tab reads a whole subclass pasted the way the rules print it: <i>Fighter Subclass: Champion</i>, then each feature as <i>Level 3: Improved Critical</i> followed by what it does. A table of spells by class level (<i>3 | Aid, Bless</i>) becomes always-prepared spells. Text before the first feature becomes the subclass's description.</p>
      <p>Like species, the features Item Builder wrote are kept in an Items folder and copied, with the subclass, to the <a data-jump="charoptions">Character Options compendium</a>.</p>`
  },
  {
    id: "charoptions", title: "Character Options Compendium", icon: "fa-box-archive",
    body: `
      ${where("Compendium Packs sidebar → <b>Item Builder Character Options</b>")}
      <p>Every feat, background, species and subclass you make with Item Builder (and the traits and features it writes for them) is copied into this world compendium, which players can see. That is where D&amp;D5e's level-up feat browser and compendium browser look, so your feats appear when a character gains a feat, and your backgrounds when one is made. The compendium is created the first time you save a feat or background, and feats made before it existed are copied in automatically.</p>
      <p>The copy in the <b>Items</b> sidebar is the one you edit; saving it (or changing its tier) refreshes the compendium copy. Editing the compendium copy in Item Builder opens the sidebar original instead. Deleting the sidebar feat leaves the compendium copy in place.</p>`
  },
  {
    id: "description", title: "Description Tab", icon: "fa-align-left",
    body: `
      ${where("Builder → <b>Description</b> tab → Item Description")}
      <p>Your text for the item. Below it, the item's description automatically lists its <b>Item Properties</b> at the current tier (for example “+1 bonus to attack and damage rolls”, “You can cast Misty Step 5 times per long rest”, a reaction, or a resistance), so players can see what it does. Properties from locked tiers are not listed; when you raise the tier, they appear. Chat cards show only your text.</p>`
  },
  {
    id: "components", title: "Components Tab", icon: "fa-puzzle-piece",
    body: `
      ${where("Builder → <b>Components</b> tab → buttons at the top")}
      <p>Components are the item's mechanics. The add buttons are grouped into three rows:</p>
      <ul>
        <li><b>Character Traits</b> — <a data-jump="movement">Movement</a>, <a data-jump="senses">Senses</a>, <a data-jump="ability">Ability Score</a>, <a data-jump="skill">Skill</a>, <a data-jump="tool">Tool</a>, <a data-jump="fightingstyle">Fighting Style</a>, <a data-jump="grantfeat">Feat</a>, <a data-jump="initiative">Initiative</a>, and <a data-jump="halfasi">2024 Half-ASI</a> (feats only).</li>
        <li><b>Actions</b> — <a data-jump="spell">Spell</a>, <a data-jump="reaction">Reaction</a>, <a data-jump="recharge">Recharge</a>, <a data-jump="power">Charged Power</a>, <a data-jump="light">Light</a>, <a data-jump="rulestext">Rules Text</a>.</li>
        <li><b>Restrictions</b> — <a data-jump="requirement">Use Requirement</a>.</li>
        <li><b>Rule Effects</b> — <a data-jump="offensive">Offensive</a>, <a data-jump="defensive">Defensive</a>, <a data-jump="healing">Healing / Recovery</a>, <a data-jump="utility">Utility / Control</a>.</li>
      </ul>
      <p>Every component card has a name (top of the card), a <b>Begins at</b> tier (see <a data-jump="progression">Progression</a>), a trash button to remove it, and its own settings.</p>
      <p>Rather than adding them one by one, you can write the item out in plain English and let <a data-jump="describe">Describe It</a> suggest the components.</p>`
  },
  {
    id: "describe", title: "Describe It", icon: "fa-feather-pointed", parent: "components",
    body: `${where("Builder → <b>Components</b> tab → <b>Describe It</b> (above the add buttons)")}
      <p>Write or paste the item the way a rulebook would, then click <b>Read Description</b>. Item Builder lists what it recognized; untick anything you don't want and click <b>Add Selected</b>. Nothing changes until you do, and the new components are normal cards you can adjust before saving. It works offline: nothing is sent anywhere.</p>
      <p>The text stays in the box until the item is created or updated. If something was missed because of a typo or the wording, fix the text and click <b>Read Description</b> again: <b>Add Selected</b> then replaces what the previous reading added (its components, button labels and description text) rather than adding them twice. Anything you added by hand is kept.</p>
      <h4>Tiers</h4>
      <p>Start a line with a tier name or number, such as <i>“Awakened:”</i> or <i>“Tier 2 –”</i>, and everything after it begins at that tier. A sentence can also say <i>“at the Exalted tier, …”</i>. Missing tiers are added for you.</p>
      <h4>What it understands</h4>
      <dl>
        <dt>Item type</dt><dd>Read from the item's noun: <i>ring, amulet, neckguard, cloak, boots, belt, helm, wand, staff…</i> make it Other Equipment; <i>potion, oil, scroll, arrows…</i> make it a Consumable; a weapon or armor named anywhere (<i>longsword, plate armor, shield</i>) becomes the base item.</dd>
        <dt>Basics</dt><dd>A short title line as the name (also <i>“Cloak of the Mountain: resistance to cold”</i> and <i>“Origin feat: Quick Hands”</i>); <i>“Weapon (longsword), rare (requires attunement by a paladin)”</i> or <i>“+1 longsword”</i> for the base item, rarity, attunement and enhancement bonus. For feats: <i>“Origin Feat named Martial Savant”</i> sets the category and feat type, and <i>“Prerequisite: level 4”</i> or <i>“Prerequisite: Strength 13”</i> fills the requirements.</dd>
        <dt>Character traits</dt><dd><i>darkvision out to 60 feet</i>, blindsight, tremorsense, truesight, Devil's Sight; <i>a flying speed of 30 feet</i>, <i>your speed increases by 10 feet</i>, <i>a climb speed and a swim speed equal to your speed</i>, <i>your speed becomes 30 feet unless your speed is higher</i>; <i>darkvision and truesight, both with a range of 120 feet</i>; <i>your Strength score is 19</i>, <i>increase your Wisdom by 1</i>; <i>proficiency in Stealth</i>, <i>expertise in Insight</i>; <i>a fighting style of your choice</i>, <i>a player's choice of a Fighting Style</i> or <i>the Dueling fighting style</i>; on feats, <i>increase one ability score of your choice by 1</i> or <i>increase your Strength or Constitution by 1</i> becomes a 2024 Half-ASI.</dd>
        <dt>Actions</dt><dd><i>cast Misty Step once per long rest</i> (also “3 charges … regains all expended charges at dawn”, “a number of times equal to your proficiency bonus”, “at will”); <i>sheds bright light in a 20-foot radius and dim light for an additional 20 feet</i>; reactions such as <i>as a reaction when a creature hits you, you gain a +2 bonus to AC</i>; recharges such as <i>once per long rest, as a bonus action, you can regain one expended use of Channel Divinity</i>, <i>when you roll initiative, you regain one use of Rage</i>, <i>regain one expended spell slot of 3rd level or lower</i> or <i>regain 1d4 Focus Points</i>.</dd>
        <dt>Rule effects</dt><dd>Resistance, immunity or vulnerability to damage types; <i>can't be frightened</i>; +AC (also only against ranged or melee attacks), +saving throws, +attack rolls, +ability checks, lists such as <i>a +2 bonus to Armor Class, saving throws, and spell attack rolls</i>; <i>an extra 1d6 radiant damage</i> (against a creature type, if named); advantage or disadvantage on skills, checks, saves, attacks, initiative or concentration; advantage on saves against a condition, optionally only from some creatures (<i>advantage on Vampire charm effects</i>, <i>advantage on saves vs fear from undead</i>); advantage on saves against spells, or against spells and magical effects, optionally only from some creatures (<i>advantage on saves against spells and effects from aberrations</i>); spell attack and spell save DC bonuses (<i>+2 to spell attack rolls and spell save DC</i>); skill and ability check bonuses (<i>+2 Perception and Insight</i>, <i>+2 to Charisma checks</i>); dice on rolls (<i>you can add 1d4 to your attack rolls</i>, <i>+1d4 to saving throws</i>, <i>creatures that attack you subtract 1d4 from their attack rolls</i>, <i>creatures making saving throws against your spells subtract 1d4</i>, <i>the target subtracts 1d4 from its next saving throw</i>, <i>damage you take from attacks is reduced by 1d6</i>); lowering a target's AC (<i>reducing their Armor Class by 2 until the end of your turn</i>, <i>the target takes a -1 penalty to AC until the start of your next turn</i>), with limits such as <i>once per turn, when you hit with an attack</i>; weapon damage bonuses; increased reach; ignoring cover or resistance; growing or shrinking; extra healing. Any of these can depend on size (<i>against creatures larger than you</i>, <i>at least two sizes larger</i>, <i>against Large or larger creatures</i>) or conditions (<i>while raging</i>, <i>against a prone target</i>).</dd>
        <dt>Use requirements</dt><dd><i>requires attunement by a wizard</i>, <i>creatures with a Strength lower than 15 have their speed reduced by 10 feet</i>, <i>a creature that isn't a cleric takes 2d6 psychic damage</i>.</dd>
      </dl>
      <p>It skips what isn't yours: an object's or summoned creature's statistics (<i>“the rope has AC 20, HP 20, and immunity to poison”</i>), the language Common, a skill check written as <i>“Dexterity (Sleight of Hand)”</i> (a skill bonus, not an ability score), and spells that are only mentioned.</p>
      <p>Common shorthand works too: <i>Dex save</i>, <i>vs</i>, <i>adv</i>, <i>1/day</i>, <i>+1 to hit</i>, <i>Reach +5</i>, <i>Battle axe +1</i>.</p>
      <p>A rule it can't automate (part of a sentence, too) is suggested as <b>Rules text (not automated)</b>, so players still see it in the item's description. Sentences that are only flavor are listed under <b>Not turned into rules</b> and by default go into the item's Description.</p>
      <h4>Starting from an existing item</h4>
      <p>Name a magic item from your compendiums or Items sidebar and say what to change: <i>“Make the Rod of Lordly Might, but change the battleaxe head to a greataxe.”</i> Item Builder copies that item (its attacks, saves, effects, uses and description) and lists each change to tick or untick. The original is never changed; a new item is made when you save.</p>
      <dl>
        <dt>Starting</dt><dd><i>make, create, build, craft, forge, give me, copy, clone, duplicate, use, take, start from, modify, edit, alter, adapt, tweak, rework, reskin, customize, based on, like, same as, a copy / clone / duplicate / replica / version / variant of, make me a, make a new, another</i> … the item's name (<i>“Make a copy of the Sun Blade, but make it a greatsword”</i>). The name alone works too: <i>“Flame Tongue, but cold damage”</i>.</dd>
        <dt>Joining changes</dt><dd><i>but, except, except that, however, though, although, yet, whereas, with, and, also, plus, then, as well as, along with, apart from, aside from, besides, other than that</i>, commas and semicolons.</dd>
        <dt>Changing</dt><dd><i>change, swap (out), switch, replace, turn, convert, transform, exchange, substitute, trade, make, set, upgrade, downgrade, raise, lower, increase, reduce, boost, bump</i> X <i>to / into / for / with</i> Y; Y <i>instead of / in place of / rather than / in lieu of</i> X; X <i>becomes / is now / turns into / is replaced by</i> Y; X → Y. This works for:
          <ul>
            <li><b>Weapons</b>: <i>change the battleaxe head to a greataxe</i>. The matching attack gets the new weapon's damage, a form the new weapon can't use (a greataxe has no versatile grip) is removed, and the description is reworded. If the item itself is that weapon, its base weapon, damage and properties change too.</li>
            <li><b>Damage type</b>: <i>cold damage instead of fire</i> (also inside enchantments, such as the Flame Tongue's).</li>
            <li><b>Damage dice</b>: <i>3d6 instead of 2d6</i>, <i>increase the fire damage to 3d6</i>.</li>
            <li><b>Magic bonus</b>: <i>make it +2</i>, <i>+2 instead of +3</i>.</li>
            <li><b>Save DC</b>: <i>the save DC is 19</i>, <i>DC 19 instead of 17</i>.</li>
            <li><b>Charges</b>: <i>10 charges</i>, <i>regains 1d6+2 charges at dawn</i> (dusk, each day, on a long or short rest).</li>
            <li><b>Rarity, attunement, price, name</b>: <i>make it legendary</i>, <i>no attunement</i>, <i>requires attunement</i>, <i>costs 500 gp</i>, <i>call it / name it / rename it / known as …</i>.</li>
          </ul></dd>
        <dt>Removing</dt><dd><i>remove, delete, drop, take out, get rid of, strip, cut, eliminate, lose, ditch, omit, exclude, leave out, scrap, nix, discard, erase, skip, disable, no, without, minus, sans, no longer has, doesn't have</i>, or <i>X is removed / is gone</i>. Removes the activities, effects and description paragraph for that part (<i>remove the battering ram</i> removes Button 5).</dd>
        <dt>Adding</dt><dd><i>add, give it, include, grant, imbue it with, infuse it with, enchant it with, bestow, tack on, throw in, it also has, it now grants, plus, with</i> … any rule from the list above, such as <i>add resistance to fire damage</i>.</dd>
      </dl>
      <p>Anything it can't work out is listed under <b>Not understood (left out)</b> rather than guessed. The Basics tab shows what was changed, and anything to check.</p>
      <h4>Labelling the buttons</h4>
      <p>Items with several actions often have buttons that don't say what they do (<i>Button 2 Attack</i>, <i>Attack</i>, <i>Option 1 Save</i>). Ask Describe It to label them: <i>“Make a copy of the Rod of Lordly Might and label the buttons with what they do”</i>, or just <i>“Label the buttons”</i> while editing an item or with a base item chosen.</p>
      <ul>
        <li>Each generic button is named for what it does, keeping which button it is: <i>Button 2: Greataxe Attack</i>, <i>Button 2: Battleaxe Attack (Two-Handed)</i>, <i>Button 1: Longsword/Shortsword Attack (Fire)</i>, <i>Mace Attack</i>, <i>Option 1: Dex Save vs Fire Damage</i>, <i>Option 2: Wis Save vs Frightened</i>, <i>Option 3: Healing</i>.</li>
        <li>Buttons that already have a real name (<i>Drain Life</i>, <i>Engulf in Flames</i>) are left alone. Labels are made after every other change, so a battleaxe head changed to a greataxe is labelled <i>Greataxe</i>.</li>
        <li>Ways to say it: <i>label / name / rename / relabel / title</i> the <i>buttons / actions / attacks / activities / options</i> (<i>by / with / after</i> what they do); <i>give the buttons descriptive / clear names</i>; <i>the buttons should say what they do</i>; <i>descriptive button names</i>.</li>
        <li>Rename one button yourself: <i>“rename Button 2 to Cleaver”</i>, <i>“label button 1 ‘Greataxe’ and button 2 ‘Maul’”</i>, <i>“the second button”</i>, <i>“call button 3 Impaling Spear”</i>, <i>“the Drain Life button should be called Soul Siphon”</i>, <i>“relabel Drain Life to Soul Siphon”</i>, <i>“button 1 → Flame Blade”</i>. If a button has two attacks (one-handed and two-handed), both are renamed and told apart: <i>Cleaver</i>, <i>Cleaver (Versatile)</i>.</li>
      </ul>
      <h4>Using a magic item as a template</h4>
      <p>Put any magic weapon or armor on any base item: <i>“Copy the Flame Tongue and make it a longsword”</i>, <i>“Vorpal Sword, but as a warhammer”</i>, <i>“Mithral Armor on plate”</i>, <i>“a +2 Weapon as a rapier”</i>. The item's own limits (<i>any sword</i>, <i>any medium or heavy armor</i>) don't apply: you choose.</p>
      <ul>
        <li>You get a real copy of the base item (its damage, properties, mastery, AC, Strength and stealth), named for it (<i>Flame Tongue Longsword</i>, <i>Rapier +2</i>), with the magic item's rarity, attunement, price, bonus, description and actions (Flame Tongue's <i>Engulf in Flames</i>, Giant Slayer's extra attack …).</li>
        <li>Anything else the magic does (Frost Brand's extra cold damage, Vorpal Sword's critical hits) stays as an enchantment on the item, switched on, and can still be changed: <i>“… and fire damage instead of cold”</i>.</li>
        <li>Items with several versions use the one you ask for: <i>“a +2 Weapon as a rapier”</i>, <i>“Armor of Fire Resistance as chain mail”</i> (only that version's extras come along).</li>
        <li>A magic weapon or armor with its own base (Sun Blade, Dwarven Thrower, Dwarven Plate) is changed in place; weapons can even become armor or shields.</li>
        <li>Ways to say it: <i>make it a / turn it into a / change it to a / as a / on a / for a / using a / built on a / based on a / apply it to a / with a … as the base / the base weapon is a / … version / … one</i>, or just name the base before or after the item: <i>a longsword Flame Tongue</i>, <i>Frost Brand rapier</i>.</li>
      </ul>
      <h4>Weapon forms</h4>
      <p>Some weapons turn into other weapons, such as the Rod of Lordly Might's buttons. D&amp;D5e keeps weapon properties, mastery and the base weapon on the whole item, not on each attack, so Item Builder gives the item one <b>Form</b> enchantment per weapon it can become (for example <b>Greataxe Form</b>: Heavy, Two-Handed, Cleave mastery, counts as a greataxe).</p>
      <ul>
        <li>Using a form's attack switches the item into that form before the attack, so feats, rules and other modules see the right weapon (Heavy for Great Weapon Master, the right mastery, proficiency with that weapon, and so on).</li>
        <li>Using one of the item's own attacks switches it back to its normal form. Saves and other uses don't change the form.</li>
        <li>You can also switch by hand: turn a Form on in the item's <b>Effects</b> tab and the others turn off.</li>
        <li>The Form also sets the weapon's damage dice (a maul form rolls 2d6 bludgeoning), and its damage type unless the item deals a special type such as radiant.</li>
        <li><b>Make a weapon with several forms</b> in Describe It: <i>“Make a weapon that has two sides. One side is a greataxe and the other side is a maul.”</i>, <i>“It can be a longsword, a spear or a greataxe”</i>, <i>“half greataxe, half maul”</i>, <i>“one end is a spear, the other a mace”</i>. The first weapon is the base item; every other one gets its own attack button and Form. While editing a weapon: <i>“It can also turn into a maul”</i>; when starting from an item: <i>“… and add a maul head”</i>.</li>
        <li>Name the buttons in the same text: <i>“Label button 1 ‘Greataxe’ and button 2 ‘Maul’”</i>, <i>“call the first button Cleave and the other button Crush”</i>, <i>“label the greataxe side Cleave and the maul side Crush”</i>. Buttons are counted in the order the item sheet shows them.</li>
        <li>Forms are found from the description: an attack named after a paragraph (<i>Button 2 Attack</i> → <i>Button 2. … transforming the rod into a magic Greataxe</i>), or an attack named after a weapon (<i>Whip Form</i>). This happens for any weapon Item Builder saves, including items you start from or edit with Item Builder. If a paragraph offers a choice (<i>a Longsword or Shortsword</i>), the first is used and the Basics tab says so.</li>
      </ul>`
  },
  {
    id: "movement", title: "Movement", icon: "fa-person-running", parent: "components",
    body: `${where("Components → Character Traits → <b>Movement</b>")}
      <p>Increase a speed by some feet, grant/set a speed, make it <b>At Least</b> some feet (a higher speed is kept), or make it <b>Equal to Walking Speed</b> (a climbing or swimming speed equal to your speed), for walk, fly, swim, climb or burrow. <b>Active While</b> chooses Owned, Equipped or Attuned.</p>`
  },
  {
    id: "senses", title: "Senses", icon: "fa-eye", parent: "components",
    body: `${where("Components → Character Traits → <b>Senses</b>")}
      <p>Darkvision, blindsight, tremorsense, truesight or <b>Devil's Sight</b>: grant a minimum range, increase an existing range, or set it. Devil's Sight gives darkvision at that range and notes Devil's Sight under the character's special senses (D&amp;D5e has no separate Devil's Sight sense).</p>`
  },
  {
    id: "ability", title: "Ability Score", icon: "fa-dumbbell", parent: "components",
    body: `${where("Components → Character Traits → <b>Ability Score</b>")}
      <p>Increase an ability score, or set it (like a Belt of Giant Strength).</p>`
  },
  {
    id: "skill", title: "Skill", icon: "fa-graduation-cap", parent: "components",
    body: `${where("Components → Character Traits → <b>Skill</b>")}
      <p>Proficiency or Expertise in a skill, optionally using a different ability.</p>`
  },
  {
    id: "tool", title: "Tool", icon: "fa-screwdriver-wrench", parent: "components",
    body: `${where("Components → Character Traits → <b>Tool</b>")}
      <p>Proficiency or Expertise with a tool (Thieves' Tools, Smith's Tools, a Lute, a Disguise Kit …), optionally using a different ability. The character's tool checks then use D&amp;D5e's own proficiency. A better training the character already has is kept.</p>
      <p>Describe It reads it too: <i>“You have proficiency with thieves' tools”</i>, <i>“expertise with smith's tools”</i>, <i>“Tool proficiency: Dice Set”</i>. Backgrounds keep their own Tool Proficiency setting on the Basics tab.</p>`
  },
  {
    id: "fightingstyle", title: "Fighting Style", icon: "fa-hand-fist", parent: "components",
    body: `${where("Components → Character Traits → <b>Fighting Style</b>")}
      <p>Grants a Fighting Style feat. <b>Who Chooses</b>: the GM picks one style, or the player chooses — from the styles you tick, or from every Fighting Style in your compendiums if you tick none.</p>
      <p>On a tier-1 feat it is written as D&amp;D5e advancement, so D&amp;D5e adds the style (or asks the player) when the feat is dropped on a character. On other items, or at higher tiers, Item Builder adds it when the character gets the item or reaches the tier, and removes it with the item.</p>`
  },
  {
    id: "grantfeat", title: "Feat", icon: "fa-medal", parent: "components",
    body: `${where("Components → Character Traits → <b>Feat</b>")}
      <p>Grants a feat. <b>Who Chooses</b>: the GM picks one feat, or the player chooses — from any Origin, General, Fighting Style or Epic Boon feat, any feat at all, or only the feats you list. Feats you made with Item Builder are included.</p>
      <p>On a tier-1 feat it is written as D&amp;D5e advancement, so D&amp;D5e adds the feat (or asks the player) when the feat is dropped on a character. On items it follows <b>Active While</b>: the feat is on the character while the item is owned, equipped or attuned, and removed when it isn't. A player's choice is asked for once and remembered. When a player chooses, feats above their level are left out.</p>
      <p class="ibh-note">A granted feat's own advancement (such as an ability increase it offers) is not run; add it on the character if needed.</p>`
  },
  {
    id: "initiative", title: "Initiative", icon: "fa-stopwatch", parent: "components",
    body: `${where("Components → Character Traits → <b>Initiative</b>")}
      <p>A bonus to Initiative — a fixed number, the proficiency bonus (like the Alert feat), an ability modifier, or proficiency bonus plus an ability modifier — and optionally advantage on Initiative rolls. It is an Active Effect on the character, so it works even with Item Builder disabled.</p>`
  },
  {
    id: "halfasi", title: "2024 Half-ASI", icon: "fa-arrow-up-1-9", parent: "components",
    body: `${where("Basics → Item Category: Feat → Components → Character Traits → <b>2024 Half-ASI</b>")}
      <p>+1 to an ability (maximum 20). <b>Who Chooses?</b> lets the player pick from the abilities you allow, or you set it.</p>
      <p>On a tier-1 feat it becomes D&amp;D5e's own Ability Score Improvement, so D&amp;D5e asks for the +1 when the feat is dropped on a character. If that prompt never ran, a <b>choose ability</b> button appears in the feat's sheet header.</p>`
  },
  {
    id: "spell", title: "Spell", icon: "fa-wand-sparkles", parent: "components",
    body: `${where("Components → Actions → <b>Spell</b>")}
      <p>Grants a spell the item can cast. Click the <b>Spell</b> list and type to search. Set the casting ability and level, whether it shows in Item Spells, and its <a data-jump="uses">Uses</a>.</p>`
  },
  {
    id: "reaction", title: "Reaction", icon: "fa-bolt-lightning", parent: "components",
    body: `${where("Components → Actions → <b>Reaction</b>")}
      <p>Something the user does with their reaction. It appears on the character sheet as a D&amp;D5e reaction.</p>
      <dl>
        <dt>Trigger</dt><dd>Hit by an attack, targeted, taking damage, making a save, an ally attacked, a creature leaving your reach, or a custom trigger.</dd>
        <dt>What Happens</dt><dd>Bonus to AC, resistance, or a save bonus until your next turn; reduce the triggering damage; damage the attacker or make them save; regain hit points or gain temporary hit points; or rules text only.</dd>
        <dt>Uses / Recovery</dt><dd>See <a data-jump="uses">Uses</a>.</dd>
      </dl>
      <p class="ibh-note">D&amp;D5e does not prompt for reactions; the player uses it from their sheet when it's triggered.</p>`
  },
  {
    id: "recharge", title: "Recharge", icon: "fa-rotate", parent: "components",
    body: `${where("Components → Actions → <b>Recharge</b>")}
      <p>Restores uses of the holder's class abilities, such as Channel Divinity, Wild Shape, Rage, Bardic Inspiration, Action Surge, Focus Points or Sorcery Points, or an expended spell slot.</p>
      <dl>
        <dt>Recharges</dt><dd><b>A Specific Class Ability</b>, named as it is on the character sheet (partial names work, and Focus Points, Ki, Sorcery Points and Superiority Dice find the feature that tracks them); <b>Player's Choice</b> of any limited-use class, species or feat ability; or <b>An Expended Spell Slot</b> up to a level you pick (Pact Magic slots included).</dd>
        <dt>Uses / Slots Regained</dt><dd>A number or formula (1, 2, 1d4, @prof), or <b>Regain all expended uses</b>. It never goes above the ability's maximum.</dd>
        <dt>How It Happens</dt><dd><b>As an action, bonus action or reaction</b>: added as a D&amp;D5e activity the player uses from their sheet. <b>When you finish a short rest, a long rest, either, or at dawn</b>; <b>when you roll initiative</b>; <b>at the start of each of your turns</b>; <b>when you score a critical hit</b> (optionally only with this item): happens on its own and posts a chat message saying what was regained.</dd>
        <dt>Only when no uses are left</dt><dd>For rules like “when you roll initiative and have no uses of Bardic Inspiration left”.</dd>
        <dt>Uses / Recovery</dt><dd>How often it can happen, such as once per long rest. Recharges that happen on their own respect this limit too. See <a data-jump="uses">Uses</a>.</dd>
      </dl>
      <p class="ibh-note">When there is a choice (Player's Choice, or several slot levels), the player is asked which. If there is nothing to regain, using it does nothing and doesn't spend a use.</p>`
  },
  {
    id: "power", title: "Charged Power", icon: "fa-burst", parent: "components",
    body: `${where("Components → Actions → <b>Charged Power</b>")}
      <p>Something the item does by spending its charges: damage to one target or an area, with or without a saving throw. It becomes a D&amp;D5e Damage (or Save) activity that spends the item's own charges.</p>
      <ul>
        <li><b>Spend more for more:</b> set <b>Most Charges at Once</b> above the cost, and <b>Each Extra Charge Adds</b> (damage) and <b>Grows It By</b> (area). When it's used, D&amp;D5e asks how many charges to spend; each extra one adds the dice, and the area template grows to match.</li>
        <li><b>A bigger version at a threshold</b> (“if you use at least 5 charges, the damage becomes 10d6 and the radius 30 feet”) is a second Charged Power with that cost. Its button sits beside the first.</li>
        <li><b>Damage Ignores</b> resistance and/or immunity: applied by Item Builder when that power's damage is applied, and only that power's.</li>
        <li><b>Item Charges</b>, <b>Charges Come Back</b> and <b>Charges Regained</b> give the item its charges, when it has none set already.</li>
      </ul>
      <p>Describe It reads it from the usual wording: <i>“It has 6 charges. You can expend a charge to deal an additional 1d6 Force damage to all creatures within 5 feet of the target. You can expend one additional charge for an additional 1d6 Force damage, and this expands the radius by 5 feet per charge. If you use at least 5 charges, this damage becomes 10d6 Force damage, the radius becomes 30 feet, and the damage ignores resistance and immunity to Force damage. It regains all charges at dawn.”</i> Saves (<i>“a DC 15 Dexterity saving throw … half as much damage on a success”</i>), actions (<i>“As an action, you can expend 1 or more of its charges …”</i>) and limits (<i>“up to a maximum of 5 charges”</i>) are read too. Spells cast with charges stay <a data-jump="spell">Spell</a> components.</p>`
  },
  {
    id: "light", title: "Light", icon: "fa-lightbulb", parent: "components",
    body: `${where("Components → Actions → <b>Light</b>")}
      <p>Makes the item a light source: bright and dim radius, color, animation, and whether turning it on or off takes an action, a bonus action or no action. It can start lit.</p>
      <p>The item gets an activity with the component's name. Using it turns the light on or off. While it is lit (and equipped, if the item can be), the owner's tokens shed the light; their own light comes back when it goes out or the item is unequipped. Needs Item Builder enabled.</p>`
  },
  {
    id: "rulestext", title: "Rules Text", icon: "fa-align-left", parent: "components",
    body: `${where("Components → Actions → <b>Rules Text</b>")}
      <p>A rule Item Builder doesn't automate, kept with the item's components for reference (for example “you can wield this two-handed weapon in one hand”).</p>`
  },
  {
    id: "requirement", title: "Use Requirement", icon: "fa-user-lock", parent: "components",
    body: `${where("Components → Restrictions → <b>Use Requirement</b>")}
      <p>Who the item is meant for, and what happens to anyone else.</p>
      <dl>
        <dt>Who Can Use It</dt><dd>A specific class (any of the ones you tick), a minimum ability score (such as Strength 15), or a minimum character level.</dd>
        <dt>If Someone Else Uses It</dt><dd>They cannot attune to it; they cannot equip or wield it; they take damage when they try (and can also fail); disadvantage on attack rolls made with it; disadvantage on ability checks and saving throws (all, or one ability); their speed is reduced; or rules text only.</dd>
      </dl>
      <p>Item Builder checks the character when they attune, equip or use the item, and again when their class, level or ability scores change. The requirement is listed in the item's description.</p>`
  },
  {
    id: "rules", title: "Rule Effects: How They Work", icon: "fa-sliders",
    body: `
      ${where("Components → Rule Effects → any of the four buttons")}
      <p>Each rule effect card has three parts:</p>
      <ol>
        <li><b>Effect</b> and its settings at the top (amount, damage type, when it applies…).</li>
        <li><b>Only when… (optional)</b> — creature type, subtype, and attack or ability name filters. Leave them blank and the effect always applies; every box you fill in must match.</li>
        <li><b>Has a Condition</b> (under Only when…) — the rule applies only while a creature has at least one of the checked conditions: any D&amp;D5e condition (Prone, Frightened, Grappled, Restrained, Invisible…) plus <b>Bloodied</b> (at or below half its hit points), <b>Concentrating</b> and <b>Raging</b>. There is one list for the item's user (<i>+2 to attack rolls while you are raging</i>, <i>resistance to all damage while bloodied</i>) and one for the other creature (<i>an extra 1d6 damage against a prone target</i>, <i>+2 AC against invisible attackers</i>). Built-in effects such as a speed bonus are switched on and off with the user's condition; the rest are checked at roll time.</li>
        <li><b>Size</b> (under Only when…) — the other creature's size compared with the item user's: <b>Larger Than</b> or <b>Smaller Than</b> the item user (optionally by at least 2, 3 or 4 sizes), the user's size or larger/smaller, the same size, or a fixed size such as <b>Large or Larger</b>. Uses the user's current size, so it follows Enlarge and other size changes (<i>an extra 1d6 damage against creatures larger than you</i>, <i>+2 AC against attacks from smaller creatures</i>).</li>
        <li>A <b>plain-English summary</b> at the bottom that updates as you edit.</li>
      </ol>
      <p>The coloured banner on each card says how the rule works:</p>
      <ul class="ibh-badges">
        <li><span class="ibh-badge native">Built into item</span> written into the item's own D&amp;D5e data; works without Item Builder.</li>
        <li><span class="ibh-badge runtime">Automated</span> applied by Item Builder while it's enabled, because D&amp;D5e can't express it (usually rules that depend on the other creature).</li>
        <li><span class="ibh-badge reference">Reference only</span> shown for the GM to adjudicate.</li>
      </ul>
      <p>Rules follow the item's equipped and attuned state, and its <a data-jump="progression">tier</a>.</p>`
  },
  {
    id: "offensive", title: "Offensive Effects", icon: "fa-burst", parent: "rules",
    body: `${where("Components → Rule Effects → <b>Offensive</b> → Effect")}
      <ul>
        <li><b>Extra Damage</b>, <b>Additional Same-Type Damage</b> — with <b>Can This Damage Crit?</b></li>
        <li><b>Attack Bonus</b>, <b>Attack Advantage</b></li>
        <li><b>Increase Reach</b> — on weapons, written into the weapon's reach.</li>
        <li><b>Ignore Half / Three-Quarters / All Cover</b></li>
        <li><b>Ignore Damage Resistance / Immunity / Both</b>, <b>Cause Damage Vulnerability</b></li>
      </ul>`
  },
  {
    id: "defensive", title: "Defensive Effects", icon: "fa-shield-halved", parent: "rules",
    body: `${where("Components → Rule Effects → <b>Defensive</b> → Effect")}
      <ul>
        <li><b>Resistance</b>, <b>Immunity</b>, <b>Vulnerability</b> — to one damage type or any damage.</li>
        <li><b>AC Bonus</b> — against any, melee, ranged or spell attacks.</li>
        <li><b>Saving Throw Bonus</b>, <b>Saving Throw Advantage</b> — any save, only saves against spells, against spells and magical effects, or <b>against a condition</b> you pick (such as Charmed). Item Builder reads the condition from the effects of the spell or ability that called for the save (or its description). Add a creature type or subtype under Only when… to limit it further, e.g. Vampire.</li>
      </ul>
      <p><b>Applies When</b> picks the triggering event. <b>Attacker's Attack or Ability Named</b> (under Only when…) limits the rule to attacks whose name contains that text, e.g. “Bite”.</p>`
  },
  {
    id: "healing", title: "Healing / Recovery Effects", icon: "fa-heart-pulse", parent: "rules",
    body: `${where("Components → Rule Effects → <b>Healing / Recovery</b> → Effect")}
      <ul>
        <li><b>Bonus Healing</b> — healing the user does restores more.</li>
        <li><b>Healing Received Modifier</b> — healing the user receives changes.</li>
        <li><b>Temporary HP</b> — granted when the user's healing is applied.</li>
        <li><b>Recovery Roll Bonus</b> — extra per Hit Die spent.</li>
      </ul>`
  },
  {
    id: "utility", title: "Utility / Control Effects", icon: "fa-wand-magic-sparkles", parent: "rules",
    body: `${where("Components → Rule Effects → <b>Utility / Control</b> → Effect")}
      <ul>
        <li><b>Movement / Control</b> — change a speed (negative to reduce).</li>
        <li><b>Change Size</b> — grow or shrink by 1–3 sizes, or become a set size. Tokens on the map resize to match (see <a data-jump="size">Change Size</a>).</li>
        <li><b>Status / Condition</b> — the user has a condition while the item is active, or the item's attack and save cards get an Apply Effect button for the target.</li>
        <li><b>Advantage</b>, <b>Disadvantage</b> — on attacks, saves, checks, skills, initiative or concentration.</li>
        <li><b>Roll Bonus / Penalty (Dice)</b> — add or subtract dice (or a number) on a roll, like Bless (+1d4) or Bane (−1d4). Choose <b>Add</b> or <b>Subtract</b>, the dice, the roll (attack, damage, save, ability check, skill, initiative or concentration, with an ability or skill if you like), and whose rolls it changes:
          <ul>
            <li><b>The item user's own rolls</b>. With no filters it's built into the item as a D&amp;D5e bonus; with creature, size or target-condition filters Item Builder adds it at roll time.</li>
            <li><b>Creatures attacking the item user</b>: their attack rolls against you (<i>creatures that attack you subtract 1d4</i>), or the damage they deal you (<i>damage you take from attacks is reduced by 1d4</i>, never below 0).</li>
            <li><b>Creatures making saves against the item user</b>: their saving throws against your spells and abilities.</li>
            <li><b>The target</b>: the item's attack, save and damage cards get an Apply Effect button that gives the target the bonus or penalty for the activity's duration, or (with <b>Only Its Next Roll</b>) until it makes one matching roll.</li>
          </ul>
          Creature-type, condition and size filters work as on every other rule. A penalty can't make damage heal: damage below 0 counts as 0.</li>
        <li><b>AC Bonus / Penalty</b> — change AC by a number. <b>Who Gets It</b>: the item user (while the item is active), or the target, through an Apply Effect button on the item's attack, save and damage cards (<i>reduce the target's AC by 2</i>; use a negative number to lower it).</li>
        <li><b>How Long</b> (for anything applied to a target: a condition, a roll bonus or penalty, or an AC change) — the activity's duration, until the end of your turn, until the start of your next turn, or until the end of your next turn. Turns are counted on the item user's turns in combat, and the effect is removed automatically.</li>
        <li><b>How Often</b> (also for anything applied to a target) — no limit puts an Apply Effect button on every attack, save and damage card. <b>Once per turn</b>, once per short or long rest, once per long rest or once per day gives the item its own activity instead (named after the component, with an optional <b>Use When</b> note such as <i>when you hit with an attack</i>). It has one use that D&amp;D5e recovers on its own schedule, and D&amp;D5e refuses another use until then. Use it after a hit to give the target the effect.</li>
        <li><b>Apply Active Effect</b> — any D&amp;D5e data key, for advanced GMs.</li>
      </ul>`
  },
  {
    id: "size", title: "Change Size", icon: "fa-up-right-and-down-left-from-center", parent: "rules",
    body: `${where("Components → Rule Effects → Utility / Control → Effect: <b>Change Size</b> → How / Amount")}
      <p><b>Grow</b> and <b>Shrink</b> are relative to the creature's normal size (Enlarge-style); <b>Become a set size</b> is absolute. The size is built into the item; resizing tokens on the map needs Item Builder running.</p>
      <p class="ibh-note">A copy of an item on a character is separate from the one in the Items sidebar. After editing the sidebar item, edit the character's copy too (or give them a fresh copy).</p>`
  },
  {
    id: "uses", title: "Uses & Recovery", icon: "fa-battery-half",
    body: `${where("Spell or Reaction component → <b>Uses</b> / <b>Recovery</b>")}
      <p><b>Uses</b>: Unlimited, Fixed number, Proficiency bonus, Ability modifier (minimum 1), or Proficiency bonus + ability modifier, with an ability choice. Uses scale with the character automatically.</p>
      <p><b>Recovery</b> (limited uses only): Long Rest, Short Rest, Dawn, Day, or Never.</p>`
  },
  {
    id: "progression", title: "Progression & Tiers", icon: "fa-arrow-trend-up",
    body: `
      ${where("Builder → <b>Progression</b> tab")}
      <dl>
        <dt>Tiers</dt><dd>Name each tier (Dormant, Awakened, Exalted…). <b>Add Tier</b> adds one; the trash button removes one.</dd>
        <dt>Begins at</dt><dd>On every component card: the tier it switches on.</dd>
        <dt>GM-only notes</dt><dd>Under each tier: how the item reaches it (the first tier's note describes its starting state). <b>Progression Notes</b> holds your overall plan. Players never see these in the game screens.</dd>
        <dt>Rarity at this tier</dt><dd>Under each tier after the first: the rarity the item becomes when it reaches that tier (for example Uncommon → Rare → Very Rare). <b>No change</b> keeps the rarity from the tier before; the first tier uses the rarity on the Basics tab.</dd>
        <dt>Starting Tier</dt><dd>The tier a new item starts at.</dd>
        <dt>Unlock Summary</dt><dd>What each tier unlocks, with your notes.</dd>
      </dl>
      <h4>Change an item's tier</h4>
      ${where("Item sheet → <b>Item Builder Tier</b> button in the header (shows the current tier number) → choose → <b>Apply</b>")}
      <p>The tier window also shows your GM notes, so you can check your plan before applying it. Applying a tier updates the item's <a data-jump="description">Item Properties</a> list.</p>`
  },
  {
    id: "sheet", title: "Item Sheet Buttons", icon: "fa-window-maximize",
    body: `
      ${where("Open any Item Builder item → buttons in the sheet header")}
      <dl>
        <dt><i class="fa-solid fa-pen-to-square"></i> Edit in Item Builder</dt><dd>Reopens the item in the builder.</dd>
        <dt><i class="fa-solid fa-arrow-trend-up"></i> Item Builder Tier</dt><dd>Changes the item's tier (items with more than one tier).</dd>
        <dt><i class="fa-solid fa-file-export"></i> Export</dt><dd>Downloads this item for another world.</dd>
        <dt><i class="fa-solid fa-arrow-up-1-9"></i> Choose Half-ASI Ability</dt><dd>Shown to the item's owner when a Half-ASI still needs a choice.</dd>
      </dl>`
  },
  {
    id: "portability", title: "Export & Import", icon: "fa-file-export",
    body: `
      <h4>Export</h4>
      ${where("Items sidebar → <b>export</b> icon, or Builder → <b>Export Items</b> / <b>Export This Item</b>, or an item sheet's <b>export</b> button")}
      <p>Saves items (and their granted spells) to a file another world can import.</p>
      <h4>Import</h4>
      ${where("Items sidebar → <b>import</b> icon, or Builder → <b>Import Items</b>")}
      <p>Choose the file, a destination folder or compendium, and what to do with items that already exist (copy, skip or replace). Items are converted for the importing world's Foundry and D&amp;D5e versions.</p>`
  },
  {
    id: "native", title: "Works With or Without Item Builder", icon: "fa-layer-group",
    body: `
      <p>Rules marked <span class="ibh-badge native">Built into item</span>, plus movement, senses, ability scores, skills, spells, reactions, Half-ASI and size are stored in the item's own D&amp;D5e data. They keep working with Item Builder disabled, in worlds without it, and alongside Midi-QOL, DAE, AC5e and similar modules.</p>
      <p>Rules marked <span class="ibh-badge runtime">Automated</span> (usually those limited to certain creatures or sources), <a data-jump="requirement">Use Requirements</a>, token resizing, and the tier changes (rarity and the Item Properties list updating when you change tiers) need Item Builder enabled. The description an item already has stays readable without it. For advantage and disadvantage rules, the item also carries Midi-QOL conditions, so Midi applies them in its own roll dialogs.</p>`
  },
  {
    id: "troubleshooting", title: "Troubleshooting", icon: "fa-screwdriver-wrench",
    body: `
      <dl>
        <dt>A character's item didn't change after I edited it</dt><dd>Editing the item in the Items sidebar doesn't change copies characters already have. Edit the character's copy, or replace it.</dd>
        <dt>A rule doesn't seem to apply</dt><dd>Check the item is equipped (and attuned, if required), its tier has been reached, and the card's <b>Only when…</b> filters match. Creature-type filters don't match creatures with no type set. A condition filter needs that condition on the creature (as a status on its token, or for Raging an active Rage effect); Bloodied is read from hit points.</dd>
        <dt>Rule diagnostics</dt><dd>${where("Game Settings → Configure Settings → Item Builder 5e → <b>Item Builder rule diagnostics</b>")}Logs why each rule did or didn't match to the browser console (F12).</dd>
        <dt>Updates</dt><dd>Installed from the manifest link, Foundry's <b>Check for Updates</b> offers new versions. Version history: <a href="https://github.com/dmindygaming/item-builder-5e/blob/main/CHANGELOG.md" target="_blank" rel="noopener">changelog</a>.</dd>
      </dl>`
  }
];

export function renderGuide(sections=HELP_SECTIONS) {
  const tops = sections.filter(s => !s.parent);
  const toc = tops.map(s => {
    const kids = sections.filter(k => k.parent === s.id);
    return `<li><a data-jump="${s.id}"><i class="fa-solid ${s.icon}"></i> ${s.title}</a>${kids.length
      ? `<ul>${kids.map(k => `<li><a data-jump="${k.id}">${k.title}</a></li>`).join("")}</ul>` : ""}</li>`;
  }).join("");
  const body = sections.map(s => `
    <section class="ibh-section${s.parent ? " sub" : ""}" id="ibh-${s.id}" data-section="${s.id}">
      <h${s.parent ? 3 : 2}><i class="fa-solid ${s.icon}"></i> ${s.title}<a class="ibh-top" data-jump="toc" title="Back to contents"><i class="fa-solid fa-arrow-up"></i></a></h${s.parent ? 3 : 2}>
      ${s.body}
    </section>`).join("");
  return `<div class="ibh-root">
    <nav class="ibh-toc" data-section="toc"><h2><i class="fa-solid fa-list"></i> Contents</h2><ul>${toc}</ul></nav>
    <div class="ibh-body">${body}</div>
  </div>`;
}

export class ItemBuilderHelp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "item-builder-5e-help",
    classes: ["item-builder-5e-help"],
    window: { title: "Item Builder 5e — Guide", icon: "fa-solid fa-book-open", resizable: true },
    position: { width: 860, height: 720 }
  };

  constructor(options={}) {
    super(options);
    this.section = options.section ?? null;
  }

  async _renderHTML() {
    const tpl = document.createElement("template");
    tpl.innerHTML = renderGuide().trim();
    return tpl.content.firstElementChild;   // the .ibh-root grid itself, so it fills the window
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
    const body = content.querySelector(".ibh-body");
    content.querySelectorAll("[data-jump]").forEach(a => a.addEventListener("click", e => {
      e.preventDefault();
      const id = a.dataset.jump;
      const target = id === "toc" ? content.querySelector(".ibh-toc") : content.querySelector(`#ibh-${id}`);
      if ( !target ) return;
      if ( id === "toc" ) { body.scrollTop = 0; content.querySelector(".ibh-toc").scrollTop = 0; return; }
      // Jump straight there: smooth scrolling is unreliable inside Foundry windows.
      body.scrollTop = body.scrollTop + target.getBoundingClientRect().top - body.getBoundingClientRect().top - 6;
      target.classList.remove("ibh-flash"); void target.offsetWidth; target.classList.add("ibh-flash");
    }));
    if ( this.section ) requestAnimationFrame(() => content.querySelector(`[data-jump="${this.section}"]`)?.click());
  }

  /** Open the guide, optionally at a section id. */
  static open(section=null) {
    const existing = foundry.applications.instances?.get("item-builder-5e-help");
    if ( existing ) { existing.section = section; return existing.render({ force: true }); }
    return new ItemBuilderHelp({ section }).render({ force: true });
  }
}

/** Settings-menu entry that opens the guide. */
export class ItemBuilderHelpMenu extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "item-builder-5e-help-menu", window: { title: "Item Builder 5e — Guide" } };
  render() { ItemBuilderHelp.open(); return this; }
}

export function registerHelpMenu() {
  game.settings.registerMenu(MODULE_ID, "guide", {
    name: "Item Builder Guide",
    label: "Open Guide",
    hint: "Where every Item Builder feature is and how it works.",
    icon: "fa-solid fa-book-open",
    type: ItemBuilderHelpMenu,
    restricted: true
  });
}
