# Spy mode and playtest decisions

In spy mode, randomly assign exactly one spy per crew from its non-captain players. Each spy keeps their regular station. Track the two spies separately.

## How the spy wins

A spy shares their own crew’s victory. If their crew loses, they win with the enemy only when **both** conditions hold.

1. **Hit on the next enemy turn.** Record the spy’s deliberate sabotage when it resolves. If the enemy damages the spy’s own three-square submarine on its immediately following turn, mark the hit condition for this spy. A convoy hit, a random malfunction, or a submarine hit first made on a later turn earns no credit for that sabotage.
2. **Enemy victory by submarine sinking.** The enemy must win by sinking that same submarine. A win on convoy score alone does not qualify.

One attack can satisfy both conditions if the next-turn hit sinks the submarine. Otherwise keep the qualifying hit on record until the match ends. For example, if Blue’s spy sabotages on Blue’s third turn, Red hits Blue’s submarine on its next turn, and Red sinks it two turns later, Blue’s spy wins with Red. If Red hits only a convoy ship on that reply, Blue’s spy can try again on a later eligible turn. Each use gives Red one turn to score the qualifying submarine hit.

## Opening round

Round one lasts until both crews have taken a turn. The spy works their normal station. Deliberate spy noise and sabotage unlock at the start of round two. Ordinary orders, passive sonar and random equipment malfunctions still work during round one. Give both crews this opening round to observe their stations before the first accusation.

Fantasy Flight Games uses a similar opening in *Mafia*. The Mafia members identify each other on the first night and choose their first victim on a later night. Its daytime decision uses a group vote. In BattleShips the accused gets a defense and the captain makes the decision. [Published Mafia rules, “The First Night” and “Day”](https://images-cdn.fantasyflightgames.com/filer_public/83/7a/837a5b73-ea6d-4aaa-b723-cbc1a201ce21/va95_mafia_rules_eng_v5compressed.pdf)

## What causes a sound

Starting in round two, each spy may sabotage once on each of their own crew’s turns. The spy chooses one station action the captain approved and the spy actually carries out that turn. Skipping a turn does not bank an extra use. The station action pays its usual cost. Sabotage costs zero additional crew actions. Passive listening alone does not qualify.

Only when the active crew’s spy did not sabotage may the GM roll for an accidental malfunction on an eligible noncombat order, such as loading a bay. A malfunction is random and earns no sabotage credit. Either source produces the same anonymous sound for the captain and the same area-and-depth report for the entire opposing crew.

### What can give the spy away at the table?

- **Hands and timing.** Use the [private confirmation](crew-rules.md#private-confirmation-in-spy-mode) for everyone on the active crew. Taps and holds have identical, silent feedback. The shared display shows the crew timer during confirmation. On resolution both crews get the same **Phones up** cue, whether anyone sabotaged, passed, or timed out. In both Local and Remote play, only the active captain’s phone chimes and every player phone vibrates once. Any anonymous game sound is released at resolution.
- **Accidental or repeated input.** Accept a fresh gesture on Confirm. Apply the first valid choice once, even if the player double-taps, goes back, or reconnects. Resolve sabotage only for an eligible spy carrying out their captain-approved order that turn.
- **Pressure to prove innocence.** Checking a neighbor’s screen or demanding a visible hold would let the captain prevent sabotage altogether. Treat private confirmation as part of play for the whole table.
- **Only one plausible suspect.** If just one non-captain carried out an approved order, the captain can narrow the source of deliberate sabotage from the orders alone. Keep accidental malfunctions and deliberate sabotage indistinguishable in the sound, sonar report, and public turn history. In playtesting, record whether accusations cite a game clue or an observed gesture.

## What the opposing crew sees

At resolution every opposing crew member, including the captain and Sonar operator, sees the same 4 × 4 area on their phone. The report gives the depth where the sound occurred. The depth is either periscope depth or dive depth.

In this example, the sound came from one of the 16 marked squares at dive depth.

```text
Dive depth
    B C D E
3   X X X X
4   X X X X
5   X X X X
6   X X X X
```

Clear the marker when the receiving crew registers its first action, or when it passes its whole turn. The [pinger reading](crew-rules.md#what-each-crew-sees) has its own audience and timing. The GM still checks all attacks resolved on that enemy turn for sabotage credit.

## Eject a player

Starting in round two, the active captain may name one member of their own crew and reserve one of the four actions for an ejection. Lock any other approved orders before the hearing. They can cost up to three actions in total. Keep the suspect’s role hidden and give any accused player the same chance to answer.

| Judgment clock | Speaker and decision |
| --- | --- |
| First 30 seconds | The captain names the suspect, cites the order or sound that raised suspicion, and explains the accusation. |
| Next 30 seconds | The accused explains their actions. At the bell the captain signals **eject** or **retain**. Silence means retain. |

The GM runs this separate 60-second clock only when the captain calls a hearing. Then resolve the committed orders together. A confirmed ejection spends one action and one of the captain’s two ejections. Reveal whether the ejected player was a spy or loyal crew. Play continues in either case. An ejected player takes no new station or spy actions. On retention the reserved action passes and the captain keeps the ejection. A player’s locked order still resolves if they are ejected. Apply station changes for the crew’s next turn. Each captain can call at most one hearing on their turn and loses the option once both ejections are spent.

| Ejection | Change to the crew |
| --- | --- |
| First, with two Weps operators | One Weps operator takes control of both bays. If the captain ejects the pilot or sonar operator, the other Weps operator takes that station. |
| Second | The captain keeps command and takes the station of the ejected player. |

For example, the captain commits one action to eject Weps 2. The crew commits three other actions. All four take effect together. Weps 1 now controls both bays. On a later turn, the captain can eject the pilot and take that station.

## Rules to settle before play

Use these questions to prepare a playtest. Record one answer for both teams before the first turn.

### How does a ship move?

| Movement option | Path on one depth layer |
| --- | --- |
| King | Move one square in any of the eight directions. |
| Rook | Move along one row or column. Set a maximum distance. |
| Queen | Move along a row, column, or diagonal. Set a maximum distance. |

Can the pilot turn during a move? Set the depth limit and the cost of a depth change. Decide whether convoy ships use the same movement rules.

### Which orders need a roll or an action?

Do any actions need a die roll? What counts as success? Does a failed roll or malfunction spend the action? Set costs for approvals, submarine moves, convoy moves, missile fire, and pinger release.

### Which orders can take effect together?

Can the crew load and fire the same bay in one turn?

### What changes with the map or crew size?

The timed presets specify grid sizes, convoy lengths and missile supply. Decide how to deploy the submarine relative to convoy ships at the two depths. Choose the pinger settings below, torpedo depth selection, and map-edge effects.

Set the team size that enables Weps 2. Decide how to break a captain vote tie and how two operators confirm a joint load.

### Pinger and noise playtest options

The following settings are proposed for the first test. The audience and [display timing](crew-rules.md#what-each-crew-sees) are settled.

| Board | Proposed pinger search at one chosen depth | Existing noise area at the actual depth |
| --- | --- | --- |
| 5 × 5 | 2 × 2 (4 of 25 squares) | 4 × 4 (16 of 25) |
| 6 × 6 | 2 × 2 (4 of 36 squares) | 4 × 4 (16 of 36) |
| 10 × 10 | 3 × 3 (9 of 100 squares) | 4 × 4 (16 of 100) |

For the test, let Sonar spend one action to release a loaded pinger with captain approval. Allow a load and release from the same bay in one turn for two actions. Before committing, choose periscope or dive depth and a full patch anywhere inside the enemy grid. At resolution, return **Contact** if any enemy submarine hull square occupies that patch at the selected depth, including a damaged square. Otherwise return **Clear**. The pinger deals zero damage. Try submarine-only returns first and decide after testing whether a convoy should also produce a contact.

For noise, try drawing one of the noisy submarine’s three hull squares at random after movement, then drawing a random full 4 × 4 area containing it. Use the same procedure for sabotage and malfunctions, including at edges and corners. The rest of the hull may extend outside the area.

On 5 × 5, all four possible noise areas include the middle nine squares. Ask whether the actual depth changed the crew’s shot and whether the area changed its aim. A positive pinger puts at least one hull square in a patch of four. A clear reading rules out only that patch at the chosen depth.

### How does spy mode stay fair?

Choose the probability of a random malfunction on an eligible noncombat order. Decide whether both captains get a chance to respond to a spy clue in the final round of the five-minute game.

If a crew starts with one Weps operator and its Pilot is ejected, who enters movement orders next turn? The existing first-ejection handoff uses a second Weps operator, who is available only in larger crews.
