# Changelog

All notable changes to Item Builder 5e.

## v1.7.0 Charged powers

- **New: Charged Power component** (Components → Actions). The item spends its charges to deal damage, to one target or an area, with or without a saving throw. It’s built as a D&D5e Damage (or Save) activity that spends the item’s own charges.
  - **Spend more for more.** With *Most Charges at Once* above the cost, D&D5e asks how many charges to spend. Each extra charge adds the extra dice (*Each Extra Charge Adds*), and the area grows to match (*Grows It By*), on the template that’s placed.
  - **A bigger version at a threshold** is a second Charged Power at that cost, with its own button. An example is *“if you use at least 5 charges, the damage becomes 10d6 and the radius 30 feet”*.
  - **Damage Ignores resistance and/or immunity.** Item Builder applies it to that power’s damage only.
  - The power can also give the item its charges and when they come back (*“It has 6 charges … regains all charges at dawn”*), if the item has none set already.
- **Describe It reads charged powers**, as a group, from the usual wording. For example *“You can expend a charge to do an additional 1d6 Force damage to all creatures within 5 feet of the target. You can expend one additional charge for an additional 1d6 Force damage and this expands the radius by 5 feet per charge. If you use at least 5 charges, this damage becomes 10d6 Force damage, the radius becomes 30 feet, and the damage ignores resistance and immunity to Force damage.”*
  - Saves, actions (*“As an action, you can expend 1 or more of its charges…”*), damage in the next sentence and limits (*“up to a maximum of 5 charges”*) are read too.
  - This also works when starting from an existing item (*“+2 Maul. … It has 6 charges. …”*). The threshold sentence is no longer misread as “Charges: 5”, and the extra dice are no longer added to every hit.

## v1.6.0 Species and subclasses

- **New: Species.** Choose *Species* as the Item Category. It’s built like D&D5e’s 2024 species, and D&D5e runs it when the species is dropped on a character.
  - Creature type, size (one, or the player’s choice such as Medium or Small), speeds and senses go in the species’ own fields.
  - Traits go on the new **Traits** tab. Each is its own feature on the character sheet.
  - Write a trait’s rules text and Item Builder builds it as a Species Trait, reading the text with Describe It so its rules work (resistances, advantage, spells, uses…). Or pick an existing trait or feat.
  - **Add a Choice** for “choose one” traits such as a lineage or ancestry.
- **New: Subclasses.** Choose *Subclass* as the Item Category and pick its class. D&D5e offers it when the class reaches the subclass level, then adds each feature as the character levels up.
  - Features go on the new **Features** tab, each at its level. Written ones are built as Class Features with their rules read by Describe It; existing ones can be picked too. Choices work as for species.
  - **Scale Values:** numbers, dice or distances that grow with level (*3: d8, 10: d10, 18: d12*), used in formulas as `@scale.<subclass>.<name>`.
  - **Always-Prepared Spells** by class level (Domain or Oath spells), and optional spellcasting for subclasses such as a one-third caster.
- **Describe It reads a whole species or subclass**, pasted the way the rules print it.
  - Species: *“Creature Type: Humanoid / Size: Medium / Speed: 30 feet / Trait Name. What it does.”*
  - Subclass: *“Fighter Subclass: Champion / Level 3: Improved Critical / …”*. A table of spells by level becomes always-prepared spells.
- The species or subclass and the traits or features Item Builder wrote are copied to the **Item Builder Character Options** compendium, and the species or subclass grants those copies, so players can add them themselves. The written ones are kept in an Items folder named after the species or subclass.
- Editing a species or subclass rebuilds only the traits or features whose text changed. Characters keep the choices they made.
- D&D5e’s own species and subclasses (and hand-made ones) can be opened in Item Builder: their size, speeds, senses, features, scale values and spells are read in.

## v1.5.0 Weapons with several forms, tool proficiencies

- **Describe It can make a new weapon with several forms.** For example *“Make a weapon that has two sides. One side is a greataxe and the other side is a maul. Label button 1 ‘Greataxe’ and button 2 ‘Maul’.”*
  - The first weapon is the base item. Every other weapon gets its own attack button and a **Form** enchantment, so using that button turns the item into that weapon (properties, mastery, damage).
  - Other ways to say it: *“It can be a longsword, a spear or a greataxe”*, *“half greataxe, half maul”*, *“one end is a spear, the other a mace”*, *“a double-headed weapon: one head is a battleaxe, the other a warhammer”*.
  - While editing a weapon: *“It can also turn into a maul”*. When starting from an item: *“… and add a maul head”*.
- **Buttons can be named by their place, several at once.** *“Label button 1 ‘Greataxe’ and button 2 ‘Maul’”*, *“call the first button Cleave and the other button Crush”*, *“label the greataxe side Cleave and the maul side Crush”*. Buttons are counted in the order the item sheet shows them.
- **New Tool component** (Components → Character Traits → Tool): proficiency or expertise with any tool, such as *Thieves’ Tools*, *Smith’s Tools*, a *Lute* or a *Disguise Kit*, optionally using a different ability. The character’s tool checks use it, and a better training they already have is kept. Describe It reads *“You have proficiency with thieves’ tools”*, *“expertise with smith’s tools”* and *“Tool proficiency: Dice Set”*.
- **Describe It keeps your text until the item is created or updated.** If a typo or the wording made it miss something, fix the text and read it again. *Add Selected* replaces what the previous reading added instead of adding it twice.
- **Weapon forms now switch the damage dice too.** A maul form rolls 2d6 bludgeoning, a battleaxe form 1d8 slashing (1d10 two-handed). A special damage type such as radiant is kept.

## v1.4.1 Changelog quotes

- **The changelog uses typographic quotes and apostrophes (“ ” ’).** Some changelog viewers in Foundry showed straight ones as *&quot;* and *&#39;*.

## v1.4.0 Describe It labels the buttons

- **Describe It can name an item’s buttons after what they do.** For example *“Make a copy of the Rod of Lordly Might and label the buttons with what they do”*, or just *“Label the buttons”* while editing an item or with a base item chosen.
  - Generic buttons (*Button 2 Attack*, *Attack*, *Option 1 Save*, unnamed attacks) get names like *Button 2: Greataxe Attack*, *Button 2: Battleaxe Attack (Two-Handed)*, *Button 1: Longsword/Shortsword Attack (Fire)*, *Mace Attack*, *Option 1: Dex Save vs Fire Damage*, *Option 2: Wis Save vs Frightened* and *Option 3: Healing*.
  - Names come from the item’s description paragraphs, the weapon each form becomes, the damage, saves and conditions. Buttons with a real name (*Drain Life*) are left alone. Labels are made after every other change.
  - Many ways to say it: *label / name / rename / relabel* the *buttons / actions / attacks / options*, *give the buttons descriptive names*, *the buttons should say what they do*.
- **Rename one button:** *“rename Button 2 to Cleaver”*, *“call button 3 Impaling Spear”*, *“the Drain Life button should be called Soul Siphon”*. Two attacks on one button are both renamed and told apart (*Cleaver*, *Cleaver (Versatile)*).

## v1.3.4 Magic weapons keep their own damage type on a new base

- **Changing a magic weapon’s base no longer replaces its own damage type.** *“Make a copy of the Sun Blade, but make it a greatsword”* now gives 2d6 radiant, not 2d6 slashing.
  - A weapon whose damage is the ordinary physical type of its base (Dwarven Thrower) still takes the new weapon’s type.
  - A damage bonus on the weapon is kept too.
- **Links in the description point at the new base.** Before, *Weapon (Greatsword)* still opened the Longsword. This applies to templates too (*Flame Tongue Longsword*).

## v1.3.3 “Make a copy of …”

- **Describe It now recognizes the item after “a copy of” and similar wording.** For example *“Make a copy of the Sun Blade, but make it a greatsword”*.
  - Before, the item was missed and the request was read as a brand-new greatsword.
  - Also understood: *make me a copy of*, *an exact copy of*, *copy of*, *a duplicate / clone / replica / version / variant of*, *make me a Sun Blade*, *make a new Sun Blade*, *another Sun Blade*, *can you make a replica of*.

## v1.3.2 Any magic item as a template

- **Put any magic weapon or armor on any base item.** For example *“Copy the Flame Tongue and make it a longsword”*, *“Vorpal Sword, but as a warhammer”*, *“Mithral Armor on plate”* or *“a +2 Weapon as a rapier”*. The item’s own limits (*any sword*, *any medium or heavy armor*) don’t apply.
  - You get a real copy of the base item: its damage, properties, mastery, AC, Strength and stealth.
  - It’s named for the base (*Flame Tongue Longsword*, *Rapier +2*).
  - It carries the magic item’s rarity, attunement, price, bonus, description and extra actions (Flame Tongue’s *Engulf in Flames*, Giant Slayer’s extra attack).
  - Anything else the magic does (Frost Brand’s cold damage, Vorpal Sword’s critical hits) stays as a switched-on enchantment on the item. It can still be changed: *“… and fire damage instead of cold”*.
  - Items with several versions use the one you ask for: *“a +2 Weapon as a rapier”*, *“Armor of Fire Resistance as chain mail”*. Only that version’s extras come along. Magic weapons and armor with their own base (Sun Blade, Dwarven Plate) are changed in place. Weapons can even become armor or shields.
- **Many ways to say it:** *make it a*, *turn it into a*, *change it to a*, *as a*, *on a*, *for a*, *using a*, *built on*, *based on*, *apply it to*, *with a … as the base*, *the base weapon is*, *… version*, or just the base before or after the name (*a longsword Flame Tongue*, *Frost Brand rapier*).
- A comma no longer joins two different changes into one (*“make it a greataxe, cold damage instead of fire”*).
- Plain magic items such as your own “+2 Weapon” can be put on a base too. They’re named for it (*+2 Rapier*) and the bonus comes from the name.
- Rarity changes in Describe It (*“make it legendary”*) now work on D&D5e 6.

## v1.3.1 Weapon forms change the item’s real properties

- **Weapons that turn into other weapons now change their real properties.** The Rod of Lordly Might’s buttons, a rod changed to a greataxe in Describe It, or any weapon whose attacks are named after a form.
  - D&D5e keeps properties, mastery and the base weapon on the whole item. Item Builder now gives the item one **Form** enchantment per weapon it can become, for example **Greataxe Form**: Heavy, Two-Handed, Cleave mastery, counts as a martial greataxe.
  - Using a form’s attack switches the item into that form *before* the attack. Feats, rules and other modules see the right weapon: Heavy for Great Weapon Master, the right mastery, the right proficiency.
  - Using the item’s own attack switches it back. You can also switch by hand in the item’s Effects tab; turning one form on turns the others off.
  - Forms are set up for any weapon Item Builder saves, including items started from or edited in Item Builder. The Basics tab lists them.
- The warning *“properties can’t be set on one attack”* is gone, since they now can be.
- **Editing an item in Item Builder keeps its formatted description** (paragraphs, bold headings, links) when you haven’t changed the text. Before, saving turned it into plain text.

## v1.3.0 Describe It: start from an existing item

- **Describe It can start from an existing magic item** (from your compendiums or the Items sidebar) and change it: *“Make the Rod of Lordly Might, but change the battleaxe head to a greataxe.”*
  - The item is copied with its attacks, saves, effects, uses and description, then the changes are listed to tick or untick. The original is never changed.
  - The Basics tab shows what changed, plus anything worth checking.
- **What it can change:**
  - **Weapon forms.** The matching attack gets the new weapon’s damage. A form the new weapon can’t use is removed (a greataxe has no versatile grip). The description is reworded.
  - **Damage type**, including inside enchantments.
  - **Damage dice.**
  - **Magic bonus.**
  - **Save DC.**
  - **Charges, and how they recharge.**
  - **Rarity, attunement, price and name.**
- **Removing a part** removes its activities, its effects and its description paragraph.
- **Adding rules** uses the normal Describe It reader.
- **Many synonyms are understood:**
  - Starting from the item: make, copy, clone, base it on, a version of…
  - Joining changes: but, except, however, with, and, plus…
  - Changing: swap, replace, turn into, X instead of Y, X becomes Y…
  - Removing: remove, delete, drop, get rid of, without, minus, no longer has…
  - Adding: add, give it, include, grant, imbue it with…
- **Not understood (left out):** anything it can’t work out is listed there rather than guessed.

## v1.2.5 D&D5e 6.1.1, and starting up alongside other modules

- **Verified with D&D5e 6.1.1** (Foundry 14). Checked the hooks, data paths, activities, effects, damage and rest handling Item Builder relies on; nothing it uses changed.
- **Fix: Item Builder could stop loading part-way.** If another module had already wrapped ActiveEffect “is suppressed” through libWrapper, Item Builder’s start-up hit an error. Its roll, damage, recharge, token-size, requirement, light and feat hooks were then never set up, and its settings weren’t registered.
  - Item Builder now wraps that check through libWrapper when it’s active, so both modules work together.
  - Each part of Item Builder now starts independently, so a clash in one can’t stop the rest.
- **Describe It** reads “your size becomes Large” as a size change. Before, it was left as rules text (or read as a “your size” filter).

## v1.2.4 Fix: “until the end of your turn” with unlinked tokens

- An effect lasting “until the end of your turn” (or the start or end of your next turn) is now removed when the item user’s token isn’t linked to its actor. Before, Item Builder didn’t recognize the token’s actor as the same creature, so the effect stayed until D&D5e removed it a turn later.
- The builder’s summary for a limited target effect now says how often it can be used (“…, once per turn”).

## v1.2.3 Once per turn

- **How Often** (new choice for anything applied to a target: a condition, a roll bonus or penalty, or an AC change). The choices are no limit, once per turn, once per short or long rest, once per long rest, or once per day.
  - With a limit, the effect gets its own activity on the item instead of an Apply Effect button on every attack, save and damage card.
  - That activity has one use that D&D5e recovers each turn (or rest, or day), so D&D5e refuses a second use until it recovers.
  - An optional **Use When** note (such as “when you hit with an attack”) is shown on the activity.
- **Describe It** reads “once per turn”, “once per short rest”, “once per long rest” and “once per day”, plus “when you hit…”, on effects put on a target. The Sundering’s “Once per turn, when you hit with an attack, … reducing their Armor Class by 2 until the end of your turn” becomes a once-per-turn “Lower Target’s AC” activity.
- Item Builder’s own activities (recharges and limited effects) no longer pick up other target effects.

## v1.2.2 Lowering a target’s AC, and how long target effects last

- **AC Bonus / Penalty** (new Utility effect): changes AC by a number. Who gets it:
  - The item user, while the item is active.
  - The target. The item’s attack, save and damage cards get an Apply Effect button: *reduce the target’s AC by 2*.
- **How Long** (new choice for anything applied to a target: a condition, a roll bonus or penalty, or an AC change):
  - The activity’s duration.
  - Until the end of your turn.
  - Until the start of your next turn.
  - Until the end of your next turn.

  Turns are counted on the item user’s turns in combat. The effect is removed automatically, by D&D5e 6 where it can and by Item Builder otherwise.
- **Describe It** reads “reducing their Armor Class by 2”, “its AC is reduced by two”, “the target takes a -1 penalty to AC”, and “until the end of your turn / the start of your next turn / the end of your next turn” on effects applied to a target.

## v1.2.1 Adding and subtracting dice on rolls

- **Roll Bonus / Penalty (Dice)** (new Utility effect): adds or subtracts dice, or a number, on a roll, like Bless (+1d4) or Bane (−1d4).
  - Rolls: attack, damage, saving throws, ability checks (including skills), one skill or all skills, initiative, or concentration. Saves and checks can be limited to one ability.
  - Whose rolls it changes:
    - The item user’s own rolls. Built into the item as a D&D5e bonus when it has no filters, or when its only filter is a condition on you (such as while raging). Otherwise it’s added at roll time.
    - Creatures attacking the item user: a penalty (or bonus) on their attack rolls against you, or less (or more) damage taken from them, never below 0.
    - Creatures making saves against the item user’s spells and abilities.
    - The target: an Apply Effect button on the item’s attack, save and damage cards. The effect lasts for the activity’s duration, or with **Only Its Next Roll** it ends after the target makes one matching roll.
  - Creature-type, condition and size filters work as on every other rule.
- A penalty on a damage roll can no longer leave damage below 0, so damage never heals.
- **Item descriptions** say negative bonuses properly: “Subtract 1d4 from attack rolls” instead of “+-1d4 to attack rolls”, and “-2 to saving throws” instead of “+-2”. This also covers AC, reach and Hit Die bonuses.
- **Describe It** reads “you can add 1d4 to your attack rolls”, “+1d4 to saving throws”, “roll a d4 and add the number rolled to the saving throw”, “creatures that attack you subtract 1d4 from their attack rolls”, “creatures making saving throws against your spells subtract 1d4”, “the target subtracts 1d4 from its next saving throw”, “a 1d4 penalty to initiative” and “damage you take from attacks is reduced by 1d6”. Limited-use boosts such as Tactical Mind (“expend a use of Second Wind… add 1d10 to the check”) stay as rules text, because they’re a choice made at the table.

## v1.2.0 Recharging class abilities, and size checks

- **Recharge** (new component, under Actions): restores uses of the holder’s class abilities, such as Channel Divinity, Wild Shape, Rage, Bardic Inspiration, Action Surge, Second Wind, Lay on Hands, Focus Points or Sorcery Points, or an expended spell slot up to a level you pick.
  - What it restores: a named ability, the player’s choice of any limited-use ability, or a spell slot. Focus Points, Ki, Sorcery Points and Superiority Dice find the feature that tracks them.
  - How much: a number or formula (1, 2, 1d4, @prof), or all expended uses. Optionally only when no uses are left.
  - How it happens: as an action, bonus action or reaction (a D&D5e activity on the sheet); when you finish a short rest, a long rest or either; at dawn; when you roll initiative; at the start of each of your turns; or when you score a critical hit (optionally only with this item). The automatic ones post a chat message saying what was regained.
  - Limits such as “once per long rest” or “a number of times equal to your proficiency bonus” are tracked as the activity’s own uses, for the automatic ones too. Nothing to regain means nothing happens and no use is spent.
- **Size** on every Offensive, Defensive and Utility rule (under Only when…): the other creature compared with the item user’s current size: larger or smaller (optionally by at least 2, 3 or 4 sizes), your size or larger/smaller, the same size, or a fixed size such as Large or larger. Checked at roll time and written into Midi-QOL’s conditions when it’s installed.
- **Describe It** reads both:
  - Recharges: “once per long rest, as a bonus action, you can regain one expended use of Channel Divinity”, “when you roll initiative and have no uses of Bardic Inspiration left, you regain one use”, “regain one expended spell slot of 3rd level or lower”, “regain 1d4 Focus Points”, “recharges Action Surge when you roll initiative”. It also takes the limit from the next sentence (“Once used, it can’t be used again until dawn.”).
  - Sizes: “against creatures larger than you”, “at least two sizes larger than you”, “smaller creatures”, “Large or larger creatures”.
- “Two sizes larger than you” is no longer read as the item making you grow.

## v1.1.9 Conditions on every rule

- **Has a Condition**: every Offensive, Defensive, Healing and Utility rule card has two new lists under **Only when…**: conditions the item’s user must have, and conditions the other creature must have. Any D&D5e condition (Prone, Frightened, Grappled, Restrained, Invisible, Poisoned…) is offered, plus Bloodied (at or below half hit points), Concentrating and Raging. Checking several means any one of them is enough. Examples:
  - Offensive: an extra 1d6 damage against a prone target; advantage on attacks against frightened or grappled creatures; +2 to attack rolls while you are raging.
  - Defensive: resistance to all damage while bloodied; +2 AC against invisible attackers; advantage on saves against spells while concentrating.
  - Utility: +10 ft. speed while raging; advantage on Stealth checks while invisible.
- Built-in effects (speed, Active Effects, conditions you gain) that depend only on your own condition are switched on and off by Item Builder as the condition comes and goes, without changing the item. Everything else is checked when the roll or damage happens, and is also written into Midi-QOL’s own conditions when Midi-QOL is installed (Raging is handled by Item Builder only, because it has no roll-data form).
- Describe It reads “while you are raging”, “while bloodied”, “against a prone target”, “if the target is grappled or restrained”, “against frightened creatures” and similar wording, and puts each condition on the right side of the rule. A speed bonus “while raging” becomes a switchable rule.
- The item description says it the way players read it: “Deals an extra 1d6 fire damage, only against a target that is prone.” “Resistance to all damage, only while you are bloodied.”

## v1.1.8 Spells and effects from creatures, done right

- “Advantage on saving throws against spells and effects from” any creature types (all 14, in any mix) now becomes advantage on saves against **spells and magical effects** from those creatures, which is the builder’s “Only Saves Against Spells and Magical Effects” rule with the creatures filled in. v1.1.7 set it to “Any Saving Throw”, which also covered their non-magical attacks, such as a poison bite. The rule is named after the creatures (“Magic Resistance vs Aberrations and Monstrosities”).
- A creature’s feature now counts as a magical effect when its text calls it magic (for example “magical eye rays”), since monster features rarely carry D&D5e’s Magical property.
- The builder’s preview spells out each rule the way players will read it (“Advantage on saving throws against spells and magical effects, only from aberrations or monstrosities”) instead of just “Defensive Effect — Saving Throw Advantage”.

## v1.1.7 Describe It: spells and effects from creatures

- “Advantage on saving throws against spells and effects from” one or more creature types now gives advantage on every save those creatures cause (their spells, plus breath weapons, gaze attacks, Mind Blast and the like). It used to cover only their spells. This works for all 14 creature types (aberrations, beasts, celestials, constructs, dragons, elementals, fey, fiends, giants, humanoids, monstrosities, oozes, plants and undead), any mix of them, and wording such as “the spells and abilities of fiends”. “Spells and effects” with no creatures named becomes advantage against spells and magical effects.
- Unarmed Strike no longer appears in the base weapon list.

## v1.1.6 Describe It, closer to 100%

Describe It was scored again, this time feature by feature against an answer key taken from D&D5e’s own SRD item data (rarity, attunement, base item, enhancement, spells, resistances, immunities, senses, movement, ability scores and bonuses), and against 100 new GM-style write-ups that were not used to tune it. Of the rules the SRD text states, it now finds 97% (up from about 80%); on the new write-ups it got 91 of 100 fully right before any fixes for them (the last 40, written after the other fixes, 38 of 40), and all 100 after.

- **Movement**: “a climb speed and a swim speed equal to your speed” (new **Equal to Walking Speed** option on the Movement card, written the way D&D5e’s own Gloves of Swimming and Climbing are) and “your speed becomes 30 feet unless your speed is higher” (new **At Least** option). It no longer reads “the sword flies up to 30 feet” as your flying speed.
- **Lists of bonuses**: “+2 bonus to Armor Class, saving throws, and spell attack rolls”, “your spell save DC and spell attack bonus each increase by 2”, “+1 bonus to ability checks and saving throws” (new ability check bonus).
- **Senses**: “Darkvision and Truesight, both with a range of 120 feet”.
- **Attunement** from wording such as “if your attunement to the stone ends”, “attunement required”, “while attuned to it”.
- **Conditional AC**: “+2 to AC against ranged attack rolls” becomes an AC rule for ranged attacks instead of the armor’s enhancement bonus.
- **Names**: “Cloak of the Mountain: resistance to cold…” and “Origin feat: Quick Hands.” name the item; “Rapier of Wounding. +1.” and “Breastplate, +2.” set the bonus; “half plate” finds Half Plate Armor.
- **Fewer wrong suggestions**: an object’s or summoned creature’s statistics (“the rope has AC 20, HP 20, and immunity to poison”; “the spirits have immunity to the charmed condition”), “can speak Common” as a rarity, “Dexterity (Sleight of Hand) checks” as an ability score, “damage from a +3 weapon” as an enhancement, “except hide armor” as the base item, “each casting of Wish” as a spell, and truesight seen through a scrying sensor.
- **Base weapons**: monster attacks such as Ram, Thunderbolt and Chain no longer appear in the base weapon list or get picked from a description.
- Also reads “Immunity to the Poisoned condition and Poison damage” (both), “you ignore difficult terrain” no longer hides a resistance in the same sentence, and “Background: … Skills: … Tool: …” lines.

## v1.1.5 Describe It, rebuilt

Describe It was measured against every magic item in D&D5e’s 2024 SRD and against GM-style write-ups, then reworked. On casual descriptions it went from about 1 in 5 fully right to nearly all, and it now picks the right item type for about 9 in 10 SRD items (from under 2 in 10).

- **Item type from the item’s noun**: rings, amulets, neckguards, cloaks, boots, belts, helms, wands, staffs and the like become Other Equipment; potions, oils, scrolls and arrows become Consumables. Items that name no weapon or armor no longer stay set to Weapon.
- **Advantage against conditions and creatures**: “advantage on Vampire charm effects”, “advantage on saves vs fear from undead”, “advantage on saving throws against being charmed”. Also several advantages in one sentence (“advantage on initiative and Perception checks”), and it no longer misreads “creatures have disadvantage on attacks against you” or “no disadvantage”.
- **Save advantage or bonus against a condition** (Defensive Effect → Applies When → Only Saves Against a Condition): new in the rules engine. The condition is read from the effects of the spell or ability that calls for the save (or its description), and can be limited to a creature type or subtype.
- **New bonuses**: spell attack and spell save DC (“+2 to spell attack rolls and spell save DC”), skill checks (“+2 Perception and Insight”, “Stealth +3”), ability checks (“+2 to Charisma checks”), weapon damage (“+2 to damage rolls with ranged weapons”).
- **Rules it can’t automate are kept as Rules Text** (even part of a sentence), so they still appear in the item’s description for players; only flavor goes to the Description.
- Also: “casts”, “Scroll of Fireball”, short spell names (Web), charges that regain at dawn, “emits green dim light”, “bright light 20 ft, dim 40”, “fly 40 ft”, “Intelligence 19”, “Constitution +2”, “Dex save”, “vs”, “adv”, a base item named in the title (“Sentinel Shield”), and only one value per basic setting (no second base item or rarity from a table).

## v1.1.4 Extra damage without a damage type

- Describe It reads extra damage that names no type (“Does an additional 3d6 damage against humanoids”, “adds 1d4 damage”) as damage of the weapon’s own type, taken from the base weapon (also when the base weapon is set in the same description). With no base weapon it uses Force and says so, so you can change it on the card.

## v1.1.3 Describe It finds the base item anywhere

- The base weapon, armor or shield is found wherever the description first names it, not only at the very start: “A longsword that deals an extra 1d6 fire damage”, “Base weapon: longsword”, “Weapon: Longsword”, “The Frostbrand is a greatsword”.
- Spelling variants match: “long sword”, “battle axe”, “great axe”, “war pick”.
- “Longsword.” on its own line is read as the base item, not the item’s name.
- Comparisons such as “light as a dagger” don’t count as the base item.
- A bare bonus after the base item (“Battle axe +1.”, “Light crossbow +1”) sets the enhancement bonus.

## v1.1.2 Backgrounds, Feat component, Initiative, Character Options compendium

- **Backgrounds** (Basics → Item Category: Background): build a 2024 background the way D&D5e’s own are made: three ability scores (+2/+1 or +1/+1/+1, max 20), two skill proficiencies, a tool proficiency (a set tool or the player’s pick from a group), an Origin feat, languages (Common + two of choice) and starting gold. D&D5e runs it all when the background is dropped on a character. Custom Origin feats now work the standard way, through a background.
- **Character Options compendium**: every feat and background made with Item Builder is copied into the player-visible world compendium “Item Builder Character Options”, so they show up in D&D5e’s level-up feat browser and compendium browser. Feats made earlier are copied in automatically. The Items-sidebar copy stays the one you edit; saving or tiering it refreshes the compendium copy.
- **Feat** component (Components → Character Traits): an item or feat grants a feat, picked by the GM or chosen by the player (any Origin / General / Fighting Style / Epic Boon feat, any feat, or a list you set). On tier-1 feats it is D&D5e advancement; on items it follows Active While (owned / equipped / attuned) and is removed when the item isn’t active. A player’s choice is remembered.
- **Initiative** component (Components → Character Traits): a bonus to Initiative (fixed number, proficiency bonus, ability modifier, or both) and optional advantage, as a native Active Effect (D&D5e 5.3 and 6).
- Describe It reads backgrounds (“Background named Sellsword. Ability Scores: Strength, Dexterity, Constitution. Skill Proficiencies: …. Tool Proficiency: …. Origin Feat: …. … or 50 GP.”), granted feats (“you gain the Alert feat”, “an Origin feat of your choice”, “a feat of your choice: Alert, Lucky or Tough”), initiative (“+2 to initiative”, “add your proficiency bonus to initiative”), and “while attuned” / “while worn” for when a suggestion applies.

## v1.1.1 Describe It reads feats

- “Origin Feat named Martial Savant” (also General, Fighting Style and Epic Boon) sets the item to a Feat of that type and names it.
- “Prerequisite: level 4” and “Prerequisite: Strength 13” fill the feat’s requirements.
- Fighting Style choices read more wordings: “a player’s choice of a Fighting Style”, “grants a Fighting Style”, “the GM picks the Defense fighting style”, “choose one of the following fighting styles: Archery, Dueling or Defense” (only those are offered).
- “Increase one ability score of your choice by 1” and “Increase your Strength or Constitution by 1” become a 2024 Half-ASI on feats.

## v1.1.0 Describe It understands many more phrasings

- Reach given as a total (“extends reach to 10 feet”, “has a reach of 15 feet”) is turned into the right bonus, counting the base weapon’s own reach (a glaive is already 10 ft.).
- Extra damage without the word “extra”: “adds 2d8 radiant damage against undead”, “+1d6 fire damage”, “attacks with it deal 2d6 radiant damage to fiends”.
- Also: “AC +1”, “+1 to hit”, “+1 to hit and damage”, “you resist fire damage”, “fire resistance”, “fire immunity”, “resistance against cold”, “you can fly at 30 feet”, “10 ft. of extra speed”, “60 ft. darkvision”, “see in darkness out to 60 feet”, “Cure Wounds 2/day”, “sets Strength to 23”, “advantage on Wisdom saves”.
- Tested against 59 phrasings of common features and a set of flavor sentences that should produce nothing.

## v1.0.10 Describe It reads casual wording

- Describe It now understands shorthand such as “Greataxe named Sun Cleaver”, “+2 weapon”, “2d8 additional radiant damage on undead”, “Increases reach by 10 feet”, “Reach +5”, “Strength becomes 21”, “Speed +10 ft.”, “+1 to saves”, “gets +1 AC” and “Fireball 1/day”.
- A sentence that only says a weapon has reach (“this glaive has reach”) no longer suggests extra reach; only an actual increase does.

## v1.0.9 Describe It

- **Describe It** (Components tab, above the add buttons): write the item in plain English and click **Read Description**. Item Builder suggests the matching components and basic settings: name, base item, rarity, attunement, enhancement bonus, senses, speeds, ability scores, skills, Fighting Styles, spells with their uses or charges, light, reactions, resistances and immunities, AC/save/attack bonuses, extra damage (against a creature type), advantage and disadvantage, reach, cover, size, healing, and use requirements. Lines starting with a tier name (“Awakened:”) put what follows at that tier.
- You review the list and untick anything you don’t want before **Add Selected**; the components are then normal cards you can adjust. Sentences it can’t read are listed, and can go into the item’s Description.
- Runs offline inside the module; nothing is sent anywhere.
- Items with condition immunity (from Describe It or Utility → Apply Active Effect) list “You can’t be frightened” etc. in their Item Properties.
- Fighting Style lists merge duplicates such as “Fighting Style: Archery” and “Archery”.

## v1.0.8 Light sources, Fighting Styles

- **Light** (Components → Actions): makes the item a light source with bright and dim radius, color and animation. The item gets an activity that turns the light on or off (an action, a bonus action, or no action), and it can start lit. While lit and equipped, the owner’s tokens shed the light; their normal light returns when it goes out or the item is unequipped.
- **Fighting Style** (Components → Character Traits): grant a Fighting Style, either one the GM picks or the player’s choice (from the styles you tick, or from every Fighting Style found). On a tier-1 feat this is D&D5e advancement, so D&D5e adds the style or asks the player when the feat is dropped on a character; on other items or higher tiers, Item Builder adds it (asking the player when it’s their choice) and removes it with the item.
- Both appear in the item’s Item Properties description and in the guide.

## v1.0.7 Guide update

- The guide’s “Works With or Without Item Builder” section now lists Use Requirements and the tier changes (rarity and the Item Properties list) among the features that need Item Builder enabled.

## v1.0.6 Use requirements, Devil’s Sight

- **Use Requirement** (Components → Restrictions): choose who the item is meant for — a specific class (any of several), a minimum ability score, or a minimum character level — and what happens to anyone else:
  - they cannot attune to it (e.g. “Requires attunement by a wizard or sorcerer”), or cannot equip or wield it;
  - they take damage when they try to attune or equip it, optionally also failing;
  - disadvantage on attack rolls made with it, or on ability checks and saving throws (all or one ability);
  - their speed is reduced (e.g. heavy armor without Strength 15);
  - or rules text for the GM.
  Item Builder checks the character when they attune, equip or use the item, and again when their class, level or ability scores change. Each requirement is listed in the item’s description.
- **Devil’s Sight** in Senses: darkvision at the chosen range, noted as Devil’s Sight under the character’s special senses, and described as seeing normally in magical and nonmagical darkness.

## v1.0.5 Rarity grows with tiers

- On the Progression tab, every tier after the first has a **Rarity at this tier** choice. When the GM tiers the item up, its rarity changes to that value (for example Uncommon → Rare → Very Rare); **No change** keeps the rarity from the tier before. Lowering the tier sets the rarity back. The first tier uses the rarity from the Basics tab.
- The Unlock Summary shows each tier’s new rarity.

## v1.0.4 Item Properties in the description

- The item’s description now lists its **Item Properties** below your own text, in plain language for players: enhancement bonuses (“+1 bonus to attack and damage rolls made with this weapon”), speeds, senses, ability scores, skills, Half-ASI, granted spells with their uses, reactions, rules text, and every rule effect (“Resistance to poison damage”, “Deals an extra 2d6 radiant damage, only when the target is undead”).
- **Follows tiers.** Only properties the item has unlocked are listed, with the tier name. When you tier the item up, the new properties are added to the description automatically (and removed if you lower it).
- Chat cards still show only your text; the list is hidden there.
- Text you edit directly on the item sheet is kept when the list is rebuilt. Existing items get the list once, the next time the GM logs in; imported items get it on import.

## v1.0.3 Granted spells follow tiers

- Fixed: a granted spell from a higher tier stayed on the item after the tier was lowered. Spell components now behave like reactions: their Cast activity appears when the tier is reached and is removed when the tier drops (or the Spell component is deleted), keeping its spent uses rule as before.
- Tested in a live world (Foundry 14.369, D&D5e 6.0.6, Midi-QOL, DAE, AC5e): character traits, native and conditional rule effects, saves against spells and magic, damage application (resistance, immunity, vulnerability, ignore resistance, caused vulnerability, attack-name filters), cover, healing and temporary HP, Hit Dice, reactions, granted spells, uses, tiers, Half-ASI, Change Size with token resizing, attunement, re-saving, and a full Midi-QOL attack workflow.

## v1.0.2 Guide navigation fix

- Fixed: clicking a contents entry or an in-text link in the Item Builder Guide did nothing. The guide’s text now scrolls inside its own panel, and every link jumps straight to its section (checked in Foundry 14). Any section, including the last ones, can be brought to the top.

## v1.0.1 In-game guide

- New **Item Builder Guide** window with a linked table of contents. Every section says exactly where its feature is (for example “Components → Actions → Reaction”) and how it works: the Basics, Description, Components and Progression tabs, every component and rule effect, Uses & Recovery, tiers and GM notes, item sheet buttons, export and import, what works without Item Builder, and troubleshooting.
- Open it from the builder’s **Guide** button (it opens at the tab you’re on), the **book** icon in the Items sidebar, or Game Settings → Configure Settings → Item Builder 5e → **Open Guide**.

## v1.0.0 Change Size, attunement fix

### Change Size
- **Grow** or **shrink** by 1–3 size categories relative to the creature’s normal size (Enlarge-style: Medium → Large, Small → Medium), capped at Tiny and Gargantuan, or **become a set size**.
- Built into the item as an Active Effect on the creature’s size, so the sheet, carrying capacity and anything else that reads size update with or without Item Builder. It follows the item’s equipped/attuned state and tiers like other rules. (On D&D5e 6 growth is relative natively; on 5.3 Item Builder works out the resulting size from the owner’s normal size.)
- **Tokens are resized automatically** (needs Item Builder): when the size changes, every token of that creature on the map and its prototype token are set to the new size (Large = 2×2, Huge = 3×3…), and back again when the item is unequipped, removed, or the tier drops. Only creatures with a Change Size item are ever resized.

### Fixes
- **Fixed: attunement not sticking.** D&D5e ignores attunement on items that are not marked **Magical**, so an item set to “Attunement Required” showed no attunement once it was on a character. Items with attunement or a rarity are now marked Magical when saved. Existing Item Builder items that require attunement are fixed once, the next time the GM logs in, and imported items are fixed on import.
- Editing an item now reads its saved attunement, so saving it again no longer clears the setting.
- Change Size lists size names: “One size larger (Small → Medium, Medium → Large)” and so on.

Version numbering continues from 0.9.x to 1.0.x.

## v0.9.3 Search inside the dropdown

- The Base Item and Spell lists are now dropdowns with the search field **inside** the open list, replacing the separate search box from 0.9.2. Open the list (or just start typing on it), type part of a name, then click a result or use the arrow keys and Enter. Escape or clicking elsewhere closes it.
- The open list floats above the builder window, so it is never cut off at the bottom of a card or window.

## v0.9.2 Search boxes and GM progression notes

- **Search** above the Base Item list (weapons, armor, foci, equipment) and above the Spell list in Spell components. Type part of a name to narrow the list. Several words match in any order, and Enter picks the first match. The search is kept when the builder redraws.
- **GM-only progression notes.** On the Progression tab, each tier has a note for how the item reaches it (the first tier’s note describes its starting state), plus a general **Progression Notes** box. They show in the Unlock Summary and in the tier window on the item sheet, which only GMs can open, so you can check your plan before applying a new tier. Players never see them in the interface.

## v0.9.1 Uses as a selection, tidier component buttons

- **Uses** on Reactions and granted Spells is now a selection: Unlimited, Fixed number, Proficiency bonus, Ability modifier (minimum 1), or Proficiency bonus + ability modifier. Ability modes show an ability selection, and Recovery only appears for limited uses. The uses scale automatically as the character levels up or their ability scores change.
- Components saved with a typed uses value keep working and show the matching selection.
- Recovery for granted spells can also be Dawn or Day.
- The **Add component** buttons are grouped into labeled rows: Character Traits, Actions and Rule Effects, with even button sizes.

## v0.9.0 Reactions, and clearer rule cards

### Reactions
A new **Reaction** component adds something the item’s user can do with their reaction. Each reaction is written into the item as a D&D5e activity with Reaction activation, so it shows on the character sheet and works with or without Item Builder or Midi-QOL.

- **Trigger:** pick a common one (hit by an attack, targeted, taking damage, making a save, an ally being attacked, a creature leaving your reach) or type your own. It shows as the activity’s trigger.
- **What happens:**
  - Bonus to AC, resistance, or a saving throw bonus until the start of your next turn (applied as an effect when used).
  - Reduce the triggering damage: a fixed amount such as 5 or @prof is applied automatically; a rolled amount is rolled on the card.
  - Deal damage to the attacker, or have the attacker make a saving throw.
  - Regain hit points or gain temporary hit points.
  - Something else, as rules text.
- Optional limited uses with short rest, long rest, dawn or day recovery.
- Reactions follow tiers: they appear when their tier is reached and are removed if the tier drops. Spent uses are kept when the item is edited.

### Clearer rule cards
- **Effect first.** The effect and its settings are at the top. The creature and name filters are grouped under **Only when… (optional)**, which explains that leaving them blank makes the effect always apply.
- **“Activity Name Contains”** is now **“Attacker’s Attack or Ability Named”** on defensive effects (and “Attack or Ability Named” elsewhere), with “Any attack or ability” shown when blank.
- Filters for the side that is always the item’s user (for example “Defender / Item User” on a defensive effect) are hidden, since only the other creature can usefully be filtered. Rules that already use them still show them.
- Every rule card ends with a plain-English sentence of what it does, updated as you edit, e.g. “Resistance to poison damage when you are struck by an attack, only when the attack or ability is named “Bite”.”

## v0.8.1 Clean item descriptions

- Item descriptions, and the chat cards made from them, now contain only the description you write. Item Builder no longer adds an “Item Builder Features” list. The builder’s preview still shows what each feature does.
- Feat prerequisites go in D&D5e’s own **Requirements** field instead of the description.
- Existing items are cleaned up once, the next time the GM logs in. Imported items are cleaned on import. Only the generated list and prerequisite line are removed; anything you wrote stays.

## v0.8.0 Built into the item first

Every rule that D&D5e can represent in its own data is now written into the item itself, with no toggles and no extra activities. Those rules work the same with or without Midi-QOL, AC5e or other roll modules, and keep working if Item Builder is disabled.

### Built into the item (no Item Builder code needed)

| Rule | Where it goes |
|---|---|
| Extra damage on a weapon or spell | An extra damage part on the item’s own attack / damage / save activities, typed (e.g. 1d6 fire) |
| Attack bonus on a weapon | Added to the attack activity’s to-hit bonus |
| Bonus healing on a healing spell or item | Added to the heal activity’s healing bonus |
| Extra damage / attack bonus from a ring, cloak, etc. | Actor bonus (D&D5e 6: damage rule with typed formula and `system.rolls.attack.bonus`; 5.3: `system.bonuses.*`) |
| Bonus healing from a worn item (D&D5e 6) | D&D5e healing bonus rule |
| Advantage / disadvantage on attacks (D&D5e 6) | D&D5e advantage rule; on a weapon it applies only to that weapon’s attacks |
| Extra damage of the same type (D&D5e 6) | D&D5e damage rule limited to that damage type |
| Resistance, immunity, vulnerability, incl. “any” | Damage traits (`ALL` for any) |
| AC, save, check, skill, speed bonuses and advantage | Active Effects |
| 2024 Half-ASI on a feat | D&D5e **Ability Score Improvement advancement**: D&D5e asks for (or applies) the +1 when the feat is dropped on a character |

The builder shows **Built into item** on each of these.

### Still needs Item Builder (or Midi-QOL)

D&D5e’s own data has no way to say “only against fiends”, “only when a spell targets me” or “only when the attacker is undead”, so rules with a creature, activity, spell or magic condition still run from Item Builder’s code. For advantage/disadvantage the item also carries Midi-QOL conditions, so Midi applies them itself. The same goes for cover, ignoring resistance, healing received, temporary HP and Hit Die recovery bonuses, which have no D&D5e field. The builder marks these **Automated**.

### Details
- Rebuilds are clean. Item Builder records what it added to each activity, removes it before re-applying, and removes it when the tier drops. If you hand-edit an attack or healing bonus, your value becomes the new base.
- Half-ASI on a tier above 1 stays an Active Effect, because advancement cannot wait for a tier. The same applies when a feat reaches a character without D&D5e’s advancement flow (for example, created by a script); Item Builder then prompts or applies the +1 as before.
- Existing items are upgraded once when the GM logs in: rules are rebuilt and unowned feats get native advancement. Imported items are always rebuilt for the importing world’s D&D5e version.

## v0.7.3 Every save window shows Item Builder’s advantage

With several automation modules installed, one save can open more than one window. In a world running Midi-QOL and Ugmul’s 5.5e Automation, Ugmul’s save prompt is drawn with Midi’s dialog. Midi pre-fills that window’s advantage choice, mode and default button from its own calculation **before** dnd5e’s roll hooks run. That calculation has no caster information, so the window opened on Normal even though Item Builder had granted advantage.

Item Builder now updates those pre-filled window options too:
- the per-ability advantage choice, crediting Item Builder in the tracker, flags and default button;
- the window’s advantage mode;
- the window’s default button.

This applies to saving throws, attack rolls and ability/skill checks. Like the rest of the roll handling it works by shape, not by module, so real disadvantage still cancels and vanilla dnd5e windows are unaffected.

**Verified live on Player2’s client** (Foundry 14.369, dnd5e 6.0.6, Midi-QOL 14.6.2, AC5e, Ugmul’s 5.5e Automation): both save windows for Sea Fury’s Fear showed `1d20adv + 2` with Advantage selected.

## v0.7.2 Saves requested from another client

When a GM’s client asks a player’s client to roll a save, the request often arrives without a chat card or click event. Roll-automation modules attach their own request data instead. Item Builder now reads that data, recognised by shape rather than by module:

- a workflow object;
- save item, save activity or originating-card UUIDs;
- an “is magic save” hint.

This lets it identify the caster and spell on any client. Without this, a conditional rule such as “advantage against fey and fiends” could not see the caster on the player’s side.

The roll-automation conditions stored in items now also work on clients that don’t have the module’s workflow. In that case the condition data is built from the save item, so the caster’s type, a spell’s school, and an item’s Magical property are read from there. Unknown context still fails closed.

**New diagnostics:** turn on **Item Builder rule diagnostics** in the module settings, and every saving throw logs one console line on the client that rolls it. The line shows the creature saving, the ability, the caster and its type (or UNKNOWN), the source item, whether it counts as a spell or magical, and why each Item Builder rule applied or was skipped.

Tests: 104 condition checks are evaluated in a replica of Midi-QOL’s sandbox, covering both the GM (workflow) and player (no workflow) shapes. Further tests cover saves that arrive with only request data.

## v0.7.1 Midi-QOL automation conditions fixed

The automation-conditions effects added in 0.7.0 were rejected by Midi-QOL, so its save dialog still showed **Normal**. Midi evaluates conditions in a sandbox where only the condition data and `Math` are in scope, so JavaScript globals such as `String` don’t exist. Item Builder’s conditions used `String(...)`, which made Midi treat every one as an error.

Conditions are now written using only literals, operators and methods on values. Verified live in Foundry 14.369 / dnd5e 6.0.6 / Midi-QOL 14.6.2:

- **Fey caster** (Sea Fury’s Fear) → advantage.
- **Undead caster** → no advantage.
- **No caster** (rolled from the sheet) → no advantage.

The automated tests now evaluate every generated condition in an exact replica of Midi’s sandbox, and that replica rejects the 0.7.0 format.

Items are rebuilt automatically on the GM’s next load (item data version 8). Imports from older files are rebuilt when imported.

## v0.7.0 Rules built into items, saves against magic, and roll-automation modules

### Saves against magical effects
Saving Throw Bonus and Saving Throw Advantage now offer three triggers:
- **Any Saving Throw**
- **Only Saves Against Spells and Magical Effects** (new): spells, spells cast from items, and any item or feature marked **Magical**, such as magic items, wands, or a monster’s magical abilities.
- **Only Saves Against Spells**

### Built into the item, not dependent on Item Builder’s code
Each rule is stored in the most self-contained form the game supports:

| Kind of rule | Stored as | Works with Item Builder disabled? |
|---|---|---|
| Unconditional rules: AC, save and skill advantage, resistances, speed, conditions, Apply Active Effect | Native dnd5e Active Effects on the item | Yes, in every setup. Midi-QOL and similar modules read these too, including in their own roll dialogs. |
| **Conditional advantage / disadvantage** (for example “against fey and fiends”, “against magic”, “only with this weapon”) | Item Builder’s rule, **plus** an *automation conditions* Active Effect on the item, written in Midi-QOL’s own condition format | With Midi-QOL installed: yes, because Midi evaluates the conditions itself, before any roll hook and in the player’s dialog. Without Midi-QOL: needs Item Builder enabled. |
| Other conditional rules: extra damage, bonuses, conditional resistance, healing, ignoring cover | Item Builder’s rule | Needs Item Builder enabled |

Neither dnd5e 5.3 nor dnd5e 6.0 passes the caster, spell, or source of a saving throw to its own rules engine. So “against fey”, “against spells”, and “against magic” cannot be stored as pure dnd5e data in either version. The automation-conditions effect covers that gap for Midi-QOL, and Item Builder’s runtime covers it everywhere else.

### Why Midi-QOL’s player dialog showed Normal
Midi-QOL works out a save’s advantage **before** dnd5e starts the roll, and builds the player’s dialog from that. It reads only native roll data and its own condition flags, so an Item Builder rule applied during the roll arrived too late. The new automation-conditions effect puts the rule where Midi looks first. Item Builder still applies the same rule during the roll, which is harmless because advantage doesn’t stack.

### Damage applied by another client
Midi-QOL often applies damage on the GM’s client and passes no chat card (its `sourceActorUuid` option is actually the target). Conditional Ignore Resistance / Immunity, Cause Vulnerability, Healing Received and Temporary HP now find the attacker or healer from the most recent damage or healing card that targeted the creature. Chat is shared by every client, so this works whichever client applies the damage, with or without any module.

### Other fixes
- **Midi condition expressions** are quoted and parenthesised safely. The test matrix caught a precedence error that would have broken subtype filters.
- **Existing items** are rebuilt automatically on the GM’s first load (item data version 7). Items imported from older export files are rebuilt when they are imported.

### Tested combinations
- **Live, in a Foundry 14.369 / dnd5e 6.0.6 world with Midi-QOL 14.6.2 and AC5e 14.606.3 (GM client):** Item Builder’s advantage now survives both of Midi’s save passes and AC5e. The save rolled `2d20kh + 2`.
- **Automated test matrix (75 checks):**
  - Each save trigger (any / spells / spells and magic) against fey, fiend and undead casters, using a spell, a magical feature, a mundane feature and a wand.
  - Subtype and activity-name filters.
  - Attack scoping for weapons versus passive items.
  - Checks and skills.
  - Effect storage on Foundry 13 and 14.
  - Roll-mode handling for vanilla dnd5e, an automation module’s first and second passes, and real disadvantage.
  - The damage-card fallback.
- **Not yet verified live:** Midi-QOL’s player-dialog path with the new automation-conditions effect. Please test it as the player.

## v0.6.1 Advantage now holds up alongside roll-automation modules

**What went wrong:** a fey’s Fear spell targeted a character wearing a talisman that grants advantage on saves against fey and fiends. Item Builder applied the advantage, but the save still rolled normally. In a world running Midi-QOL and Automated Conditions 5e, Midi had already settled the save’s mode as “normal” before Item Builder’s rule ran, and AC5e then wrote that “normal” back over the advantage.

**The fix works with any combination of modules, including none.** When Item Builder grants advantage or disadvantage it now records it in three places:

1. **dnd5e’s own advantage flags.** This is all vanilla dnd5e needs, and unchanged from before.
2. **The roll’s resolved advantage mode and default dialog button.** These are standard dnd5e fields that automation modules read when they decide the mode early.
3. **Any per-ability advantage map attached to the roll.** Item Builder recognises these by their shape, not by module name. Where the map supports it, Item Builder is credited by rule name (Midi shows this in its tooltip).

Advantage and disadvantage from all sources still cancel each other as the rules say. This applies to saving throws, attack rolls, ability checks and skill checks. It was verified live on Foundry 14.369, D&D5e 6.0.6, Midi-QOL 14.6.2 and AC5e 14.606.3: the save rolled `2d20kh + 2`.

**Clearer builder labels:**
- **Saving throw rules:** the trigger is now **Any Saving Throw (spells and other effects)** or **Only Saves Against Spells**. Previously it showed damage-oriented choices like “When You Take Damage”.
- **AC Bonus:** the trigger is now Any / Melee / Ranged / Spell Attacks.
- **Creature-type columns:** these are labelled by role. Saves show **Creature Causing the Save** and **Item User (Making the Save)**, and Advantage/Disadvantage columns change with the roll they apply to.

## v0.6.0 Every rule effect now does something

Before 0.6.0, many Offensive, Defensive, Healing and Utility effects were saved and listed in the item description but never applied in play. Each rule card now has a colored banner that shows how it is applied:

- **Green: Active Effect on the item.** Rules with no creature or activity conditions become normal Active Effects that you can see on the item’s Effects tab. They work like any hand-made effect, even without this module’s code running.
- **Blue: Automated by Item Builder.** Conditional rules, and rules D&D5e has no field for, are applied by the module at the moment they matter.
- **Amber: Reference only.** These are shown in the description, for example Increase Reach on an item that isn’t a weapon.

| Effect | How it is applied |
|---|---|
| Extra / Same-Type Damage | Added to the damage card |
| Attack Bonus, Attack Advantage | Added to the attack roll |
| Ignore Half / Three-Quarters / All Cover | Cancels the target’s cover bonus on the attack roll. Total cover still blocks targeting. |
| Ignore Resistance / Immunity, Cause Vulnerability | Applied when damage is applied |
| Increase Reach | Changes the weapon’s reach, and follows tiers. Reference only on items that aren’t weapons. |
| Resistance / Immunity / Vulnerability | Active Effect on damage traits when there are no conditions and the type is specific. Otherwise automated, and only affects the matching damage type. |
| AC Bonus | Active Effect on AC when there are no conditions. A conditional AC bonus (for example only against undead) is applied as a penalty to matching attackers’ rolls. |
| Saving Throw Bonus / Advantage | Active Effect when there are no conditions. Otherwise automated, including “When Making a Save Against a Spell”. |
| Bonus Healing | Added to healing rolls |
| Healing Received Modifier | Applied when healing is applied to the item user. Dice are rolled once per card, so the preview matches the result. |
| Temporary HP | The creature the item user heals also gains this many temporary HP |
| Recovery Roll Bonus | Added to each Hit Die rolled |
| Movement / Control | Active Effect on the item user’s speed. Negative values reduce it. |
| Status / Condition | **New “Who Gets It” choice.** The item user has the condition while the item is active, or the target gets an Apply Effect button on the item’s attack, save and damage cards. |
| Advantage / Disadvantage | **New “Applies To Roll” choice:** attack rolls, saving throws, ability checks, skill checks (any or one skill), initiative, or concentration. |
| Apply Active Effect | Written to the item as an Active Effect |

**Items with no attacks of their own.** Offensive and healing rules on a ring, cloak or feat apply to all of the wearer’s attacks or healing. On a weapon or spell, they apply only to that item.

**Equipped and attuned items.** Automated rules on carried items respect equipped and attunement the same way D&D5e’s own item effects do.

**Existing items.** Items saved with older versions are rebuilt automatically the first time the GM loads the world. Items imported from older export files are rebuilt when they are imported. Effects keep following progression tiers.

**Exports between versions.** Exports convert the new save-bonus effect keys between D&D5e 5.3 and 6.0.

**Other fixes in this release:**
- **Damage type filters:** conditional resistance, immunity and vulnerability used to change every damage type on a hit. They now affect only the selected type.
- **Notification spam:** damage-tray previews no longer post notifications.
- **Melee / ranged / spell triggers:** defensive triggers now detect the attack type correctly, so these triggers work.
- **Duplicate save bonuses:** saving-throw rules could be applied twice. Fixed.

## v0.5.0 Foundry 14 / D&D5e 6.0 support and item export / import

### Supported versions
One build runs on all of these:

| Foundry VTT | D&D5e |
|---|---|
| 13 | 5.3.x |
| 14 | 5.3.x |
| 14 | 6.0.x (verified 6.0.6) |

The module detects the running versions and writes data in the format each one expects. Active Effects use Foundry 13’s numeric `mode` or Foundry 14’s `system.changes` with string `type`. Movement uses `movement.<type>` on 5.3 or `movement.speeds.<type>` on 6.0. Rarity uses `rarity` on 5.3 or `rarities` on 6.0.

### Export items to another world
- **Items sidebar →** the new export icon next to **Item Builder** opens a picker. Filter by name, tick items or whole folders, and click **Export**.
- **Item sheet →** the export icon in the header (GM only) downloads that one item.
- **Item Builder window →** **Export This Item** (while editing) or **Export Items**.

The `.ib5e.json` file contains the full item: native D&D5e data, activities, Active Effects, Item Builder components, tiers, and rules. It also records the folder each item was in, and includes a copy of every spell the items grant, so they still work in worlds that don’t have the same compendiums.

### Import items
**Items sidebar →** import icon (or **Import Items** in the builder). Choose the file, review the item list and version notes, then pick:
- **Destination:** the Items directory or any unlocked Item compendium.
- **Folders:** recreate the exported folders, put everything in one folder, or use no folders.
- **Duplicates:** import a new copy, skip, or replace an item with the same name and type. Replacing keeps the original item ID.
- **Granted spells:** link to this world’s matching spell (same compendium UUID first, then by name, preferring official 2024 packs), importing the bundled copy only when nothing matches. Or always import the bundled copies.

Imports convert between versions in both directions, for example a 5.3 / Foundry 13 export imported into a 6.0 / Foundry 14 world. Plain Foundry **Export Data** item JSON files can be imported too.

Macro API: `game.modules.get("item-builder-5e").api.exportItems([...items])`, `.openExport()`, `.openImport()`.

### Fixes
- **API never loaded:** the module API failed to register because of an undefined reference in the `ready` hook. Fixed.
- **Attunement:** D&D5e stores attunement as `""`, `"required"` or `"optional"`. The builder used `0`, `1` and `2`, so saving an edited item cleared its attunement. The control now offers Not Required, Required and Optional.
- **Rarity on 6.0:** rarity was silently dropped on 6.0. It is now saved correctly.
- **Status / Condition on 6.0:** this dropdown crashed the Components tab on 6.0, where `CONFIG.statusEffects` is a keyed object. Fixed.
- **Senses:** Senses components now use `senses.ranges.*`. The old key was deprecated in 5.3.
- **“Can This Damage Crit?” on 6.0:** turning it off didn’t stop crits on 6.0. D&D5e 6.0 applies critical scaling once, so non-crit extra damage is now rebuilt as a normal roll. The same code path works on 5.3.
- **Defensive damage rules:** these now read the attacker from the damage card being applied, with the short-lived cache only as a fallback. This makes them more reliable.
- **Save advantage vs. spells:** this rule never fired on 5.3, because saves rolled from a chat card carry no origin. It now resolves the spell from the clicked card on both versions.
- **Granted spells:** Casting Ability, Casting Level and Show in Item Spells are now applied to the Cast activity. Uses and Recovery now create real activity uses.
- **Spell and base-item selection:** a spell or base item that de-duplication hid (another pack, a world copy, or an imported spell) stays selected, so saving no longer clears it.
- **Half-ASI cap on 6.0:** uses D&D5e 6.0’s documented `1 <= 20` capped-add syntax.
- **Weapon damage:** when Weapon is chosen, Basics now has Damage Dice and Damage Type, plus Versatile Dice for versatile weapons. They are pre-filled from the base weapon and saved to its native damage data.
- **Effect migration:** existing Item Builder effects are migrated to the current movement and sense paths once per world, by the active GM.
- **Deprecation warnings:** removed uses of `CONST.ACTIVE_EFFECT_MODES`, which is deprecated in Foundry 14.

## v0.4.2 single-card extra damage

- Extra Damage and Additional Same-Type Damage are inserted into D&D5e 5.3’s native damage-roll configuration before rolling.
- Base and extra damage now appear on the same damage card and are applied together, eliminating the second chat roll and its delay.
- Extra parts inherit critical damage only when Can This Damage Crit? is enabled.
- Target conditions remain fail-closed. With multiple selected targets, conditional extra damage is included only when every selected target satisfies the rule, preventing the shared card from damaging an invalid target.
- Updated compatibility metadata for D&D5e 5.3.0–5.3.3 and Foundry VTT 13–14.

## v0.4.1 critical extra damage

- Extra Damage and Additional Same-Type Damage now include a Can This Damage Crit? checkbox.
- When enabled, the extra roll inherits the triggering attack’s critical state and is created as a D&D5e critical-capable DamageRoll, allowing the system’s configured critical-damage rules to apply.
- When disabled, extra damage remains normal even if the triggering attack was critical.

## v0.4.0

- Promoted the reliable-saving and item-translation build to the 0.4 release line.

## v0.3.31 reliable saving and item translation

- Saving from Basics, Progression, or Description no longer clears checkbox and toggle values that only exist on the Components tab.
- Creature-type restrictions, Half-ASI choices, and Show in Item Spells now survive tab changes and saves.
- Every component is translated into a readable Item Builder Features section on the resulting item’s description, in addition to its native Active Effect, activity, flag, or runtime automation where supported.
- Editing rebuilds that feature section from the current component definitions, so removed and changed rules do not leave stale text behind.

## v0.3.30 clearer rule participants

- Replaced the generic Source and Target labels with category-specific table language: Attacker / Item User, Defender / Item User, Healer / Item User, Creature Being Healed, Effect User, and Affected Creature.
- Internal rule and flag names remain unchanged for compatibility with existing items.

## v0.3.29 source and target subtypes

- Conditional rules now have separate Source Subtype and Target Subtype dropdowns.
- Target subtype checks use the target actor’s subtype, custom creature type, or actor-name fallback when metadata is blank.
- Extra-damage application repeats the target-subtype check as a strict safety gate.

## v0.3.28 additional same-type damage

- Offensive Effects now include Additional Same-Type Damage.
- Choose a triggering damage type and an extra-damage formula. When the item deals that type, the user may confirm the additional roll, which automatically uses the same damage type.

## v0.3.27 subtype fallback

- Conditional source subtype matching still uses the actor’s configured subtype first.
- When subtype metadata is blank, it can match the actor’s custom creature type or name, so actors such as Vampire and Vampire Spawn work without manually populated subtype metadata.

## v0.3.26 feat types and senses

- Feats can be classified as Origin, General, Fighting Style, or Epic Boon.
- Items and feats can grant or increase Darkvision, Blindsight, Tremorsense, and Truesight ranges.

## v0.3.25 reach, cover, rules text, and feat prerequisites

- Offensive Effects include increased reach and ignoring half, three-quarters, or all cover.
- Rules Text components record non-automated mechanics and add them to the native item description.
- Feats support an optional minimum ability-score prerequisite in addition to required level.

## v0.3.24 2024 feat Half-ASIs

Feat components now include a dedicated 2024 Half-ASI. The GM can assign a fixed +1 ability or allow the player to choose from a GM-defined set. Scores already at 20 are unavailable, and the resulting increase is capped at 20.

## v0.3.23 shield consolidation

Shield is now available only through Armor → Armor Type: Shield. The duplicate top-level Shield category has been removed, and older Item Builder shield items migrate to the consolidated selection when edited.

## v0.3.22 currency dropdown contrast

The integrated currency selector now requests a dark native popup and explicitly styles its options with contrasting text, preventing Windows from displaying light text on a white dropdown background.

## v0.3.21 catalog and category cleanup

- Armor now requires native light, medium, or heavy armor data; clothing and focuses are excluded.
- Other Equipment excludes armor, shields, and spellcasting focuses.
- Spellcasting Focus now supports Artificer, Bard, Cleric, Druid, Paladin, Ranger, Sorcerer, Warlock, and Wizard, including compatible tools and instruments where available.
- Feats show Required Level and no longer show rarity, attunement, or value controls.

## v0.3.20 unified value control

The amount and currency selector now render as one full-width Value control with a shared border and an integrated currency segment, matching the shape and alignment of neighboring Basics fields.

## v0.3.19 Basics row baselines

Basics fields now align by their bottom edge instead of the top of each label block. Exact control heights are enforced over theme defaults, keeping composite Value controls level with Attunement and all other neighboring fields.

## v0.3.18 form alignment

Text inputs, number inputs, and dropdowns in two-column form rows now use the same explicit height and box sizing. This fixes the visible misalignment in Basics and keeps the value amount/currency pair level with Attunement.

## v0.3.17 defensive spell saves and value layout

Defensive effects can now grant saving-throw advantage when making a save against a spell, optionally limited to one ability. The item-value amount and currency controls now share a consistent height and alignment with neighboring Basics fields.

## v0.3.16 subtype and defensive triggers

Creature subtype is now a dropdown combining common D&D subtypes with subtype values already present on actors in the world. Defensive effects now include incoming-event triggers for taking damage, being struck by any/melee/ranged attacks, spell attacks, and save-based damage.

## v0.3.15 item value

Item Basics now includes a value amount and currency dropdown. The selection is saved to D&D5e’s native item price data and restored when editing an existing item.

## v0.3.14 offensive damage overrides

Offensive effects can now ignore damage resistance, ignore damage immunity, ignore both, or cause vulnerability. Each can affect all resulting damage or one selected damage type, and participates in the same strict conditional matching as other rules.

## v0.3.13 condition selection

Utility / Control status effects now use a dropdown populated from Foundry’s available conditions instead of a free-text field.

## v0.3.12 rule categories

The generic **Conditional Rule** component has been replaced by four GM-facing choices: **Offensive Effect**, **Defensive Effect**, **Healing / Recovery Effect**, and **Utility / Control Effect**. Each category offers its own effect list and only displays fields relevant to the selected effect.

Existing v0.3.11 items remain editable. Their stored conditional-rule components are categorized automatically, while the compatible underlying rule flags and strict creature-type matching remain intact.

## Usability changes

- Spells are now selected by name from a dropdown populated from accessible D&D5e Item compendiums. No UUID entry is exposed to the GM.
- Weapon is a first-class item category with an explicit Weapon Type and native Base Item dropdown.
- Armor is a first-class item category with an explicit Armor Type and native Base Item dropdown.
- Shield is a separate first-class category.
- Spellcasting Focus is a separate first-class category with Arcane Focus, Druidic Focus, Holy Symbol, Component Pouch, and Other Focus families.
- Base items are copied from actual D&D5e compendium Items before Item Builder components are layered on top.
- Weapon / Armor / Shield / Focus creation requires a base item instead of silently creating an incomplete blank document.
- The Progression tab now includes step-by-step manual progression instructions.
- The item sheet tier button is labeled `Item Builder Tier: <current tier>` so it is discoverable.

## Manual progression

1. Create the item.
2. Open the created item’s sheet.
3. Click `Item Builder Tier: <current tier>` at the top.
4. Pick a new tier.
5. Click Apply.
6. Movement/ability effects, conditional rules, and spell unlocks for the newly reached tier activate.

## Existing functionality retained

- Movement speed increases and granted/set movement types
- Ability score increases and set-score effects
- Granted spells via native D&D5e Cast activities
- Conditional extra damage
- Conditional resistance / immunity / vulnerability
- Source creature type / subtype / activity matching
- Tier-based growing items


## v0.3.4 — dropdown de-duplication

The base-item and spell catalogs no longer show every copy from every installed Item compendium.

The loader now:
- de-duplicates entries by normalized item name and document type;
- prefers official `dnd5e` system compendiums over module-provided duplicates;
- prefers 2024 packs when both 2014/SRD and 2024 copies exist;
- ranks recognizable `spells24`, `items24`, and `equipment24` packs ahead of legacy/SRD copies.

The result is one Fireball, one Longsword, one Shield, etc. in normal cases instead of one entry per installed source pack.


## v0.3.5 — base-item cleanup

Base Item dropdowns now intentionally contain mundane/native base equipment rather than every weapon or armor document found in compendiums.

Changes:
- `Greataxe +1`, `Greataxe +2`, `Greataxe +3`, `Greataxe of Warning`, and similar magic variants are filtered out of the base selector.
- When D&D5e supplies `system.baseItem`, entries are de-duplicated by that canonical base key.
- Name-based fallback de-duplication now ignores punctuation differences such as `Greataxe +1` vs `Greataxe, +1`.
- The official D&D5e 2024/system copy remains preferred over module/SRD/legacy copies.
- Spell dropdown de-duplication remains name-based; spells are not filtered as mundane equipment.


## v0.3.6 — +1 / +2 / +3 enhancement variants

Base Item remains mundane-only. Weapons, armor, and shields now have a separate Enhancement Bonus selector:
- None
- +1
- +2
- +3

Native D&D5e fields are used:
- Weapons: `system.magicalBonus`
- Armor/Shields: `system.armor.magicalBonus`
- Magical property: `mgc`


## v0.3.7 — CSS isolation fix

Previous builds used generic selectors such as `.tabs`, `.body`, `.component`, `.meta`, and `footer`, which could match native D&D5e sheet elements.

All Item Builder application CSS is now scoped below `.item-builder-5e .ib33-root`.

The only selectors outside that scope are `.ib33-directory-button` and `.ib33-tier-button`, which are unique to this module.


## v0.3.8

### Strict target creature matching
A selected Target Creature Type is now a hard requirement. Blank or missing target creature metadata no longer counts as a match.

Optional world setting **Item Builder rule diagnostics** logs the actual source and target creature type/subtype plus the match result to the browser console.

### Editing existing Item Builder items
Items created by Item Builder now get an **Edit in Item Builder** button on their item sheet.

Opening it reloads:
- name, rarity, attunement;
- base item and enhancement;
- progression tiers/current tier;
- movement and ability components;
- spell components;
- conditional rules.

Click **Save Changes** to update the same Item instead of creating another copy.


## v0.3.9 — existing item editing / V2 sheet fix

The edit button now uses Foundry v13 ApplicationV2 render hooks instead of relying only on the legacy `renderItemSheet` hook.

A GM should now see **Edit in Item Builder** in the window header of any D&D5e Item sheet, including items not originally created by Item Builder.

Editing an existing item starts from that item’s current native document data. Item Builder preserves existing D&D5e activities, properties, damage configuration, armor data, uses, and other native fields while adding/updating Item Builder components and flags.

Builder-created progression items also retain the **Item Builder Tier** control.


## v0.3.10 — compact GM-only sheet controls

- `Edit in Item Builder` is now a small pencil icon in the item sheet header.
- The progression control is now a small trend/arrow icon with a tiny numeric tier badge.
- Hover text shows the full action and current tier name.
- Both controls are GM-only.
- If a non-GM sheet render encounters stale Item Builder controls, they are explicitly removed.


## v0.3.11

### Conditional rules
- Source/Target Creature Type selectors are now checkbox lists instead of Ctrl/Cmd multi-select boxes.
- Checked target creature types are hard, fail-closed requirements.
- Extra damage checks selected target types before it is inserted into the shared D&D5e damage card. With multiple targets, every selected target must match.
- Resistance, Immunity, and Vulnerability no longer show a Formula field.
- Defensive rules now use **Affected Damage Type** with **Any Resulting Damage** or one standard D&D damage type.

### Skill components
New **Skill** component:
- Grant Proficiency
- Grant Expertise
- Override the skill’s ability (for example, make Intimidation use Strength)

Active Effect paths:
- `system.skills.<skill>.value`
- `system.skills.<skill>.ability`
