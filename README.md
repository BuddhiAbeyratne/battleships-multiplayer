<img src="assets/icon.svg" width="64" height="64" alt="">

# BattleShips

BattleShips is an online game for two crews. Each fleet has several surface ships and one submarine. **Win by sinking all enemy surface ships or by sinking the enemy submarine.** Each player uses a phone to operate a crew station. The game master starts the match and can watch it from the web view. Spectators watch the match there.

**[Open the one-page game brief (PDF)](docs/game-brief.pdf)** for the roles, an example turn, and a diagram of what the opposing crew can hear.

## Run a room

On Android, turn your phone sideways and tap the full-screen icon in the game header to hide the browser toolbar. Tap it again to leave full screen.

On iPhone, add BattleShips to the Home Screen before joining a room to play without Safari’s toolbar. In Safari, tap **Share → Add to Home Screen**, enable **Open as Web App** if shown, and tap **Add**. Open the icon and turn the phone sideways.

Run `pnpm install` and `pnpm dev --host 0.0.0.0`. Open the displayed network address on phones sharing the network. The game master selects **Create room** and shares the six-character code or invite link. Guests enter a display name and join as a player or spectator. Players wait together until the game master assigns balanced random teams or opens team selection. Each crew votes for its captain. Both captains must be elected before anyone can claim a station. Flip a station card to read its abilities, then use the claim button to take it. Players and spectators can open a short walkthrough of their own view. It uses a practice board and returns to the same lobby.

The game master chooses a 7 × 7 or 12 × 12 board. Existing rooms keep their original board dimensions. Each captain opens **Deploy fleet**, chooses a ship and orientation, and taps its starting square. Only that captain receives the crew’s positions. Both captains lock their fleets before the game master starts the match.

Before selecting **Start match**, the game master chooses the first crew and can enter a turn timer in seconds. Leave it blank for untimed play. During a turn, operators can add their station’s orders to a private crew plan. The active captain can add orders, undo the last one, and submit up to four together or pass. The room validates orders, applies them immediately on submission, and opens the next turn. At the deadline, any unsubmitted plan expires and the crew passes. The game master can select **Spectate** from room creation onward and **Adjust turn timer** during play. Local comms play on the game master’s device. Remote comms play on every connected device. The action replay and transcript run while the next crew plans. Everyone can watch confirmed hits, wrecks, and recent misses. The room publishes the result after a decisive sinking or the final round (four rounds on 7 × 7, nine on 12 × 12).

During play, any seated player who confirms leaving gives the opposing crew an immediate victory. Captains select **Scuttle and leave**, which sinks their submarine. Other crew members select **Forfeit and leave**. If a player loses their connection, they have 60 seconds to reconnect in the same tab before their crew loses. The final result and charts appear immediately for everyone still in the room. Select **Skip playback** to skip the radio exchanges queued on your device.

Each match lives in a SQLite-backed Cloudflare Durable Object. A stateless Worker routes requests by the six-character room code. Browsers send commands over HTTP and subscribe to room changes over a hibernatable WebSocket. TanStack Query refreshes each tab’s private view when another tab changes the room or its socket reconnects. Refreshing the same tab restores its seat. Rooms expire after 12 hours of inactivity, and closing a room as game master ends it immediately.

`pnpm dev` runs the Worker and its bindings locally. State survives restarts in `.wrangler/state`. Run `pnpm test` for the room integration suite, or `pnpm build` followed by `pnpm preview` to exercise the production bundle locally. To publish that bundle to your Cloudflare account, run `pnpm exec wrangler deploy` after the build. The first deployment creates the Durable Object namespaces. Rooms from a running version of the old in-memory server end when that process stops.

To try both crews on one device, select **Test devices** in the game master's lobby. Start a test session and open HMS and KMS in separate tabs to check their signal lamps. [Test both crews in one browser](docs/game-master-guide.md#test-both-crews-in-one-browser).

## How a match works

1. The game master selects the map, a 7 × 7 or 12 × 12 grid, and the number of players per team. The game master also selects the team assignment method and sets spy mode.
2. Each team elects its captain by majority vote. Three-player crews share Pilot, Sonar, and Weapons duties among all three players, including the captain, with spy mode off. Four-player crews have a dedicated captain and one operator for each of those three stations. Five-player crews split Weapons into Torpedoes and Missiles.
3. Each captain names the submarine. One team gets the HMS prefix at random. The other team gets KMS.
4. Each team deploys its surface ships and submarine. The game master selects the first team.
5. The active team has four actions to share. The captain allows loads and individual tube shots. The weapon operator chooses the target and fires. One action loads all empty tubes at Torpedoes or Missiles, up to supply. Each shot costs one action. Torpedoes may fire on their loading turn. The single missile tube may load or fire once per turn. The captain can request a submarine move. Pilot chooses the submarine’s direction. In moving-convoy play the captain may move one friendly convoy ship per action. In spy mode the captain may enter arrest mode from round two.
6. The captain may commit zero to four actions, including a full pass. Orders resolve together and unused actions expire. Each side receives its results. Then the other team takes its turn.

Each crew has a three-square submarine that stays underwater at periscope or dive depth. At dive depth the submarine and convoy can pass over the same squares. Move the whole submarine clear before returning to periscope depth. A torpedo can damage one square. A missile can damage a 2 × 2 area at periscope depth. At dive depth, a missile does zero damage. An undersea torpedo can still hit there. Passive sonar stays on during both turns. Only the launching Sonar operator sees a pinger reading. It changes to **Last known** when the enemy turn resolves and clears when the launching crew’s next turn resolves.

The game master can enable spy mode for crews of four or five. At match start, one randomly selected non-captain on each crew receives a private spy assignment. A spy wins with their own victorious crew. To win with the enemy, the enemy must hit the spy’s submarine on its very next turn after deliberate sabotage and win by sinking that submarine. Everyone on the opposing crew sees the same 4 × 4 noise area and the depth where the sound occurred. The captain can hear a sound without knowing which player caused it.

During round one the spy serves their station and both crews take a normal turn. From round two, each spy may sabotage one approved station action they carry out per own crew turn. Captains may begin making accusations that round. If the captain names a suspect, pause for one minute of judgment. The captain gets 30 seconds to accuse and the accused gets 30 seconds to answer before the captain decides whether to eject. Only the captain can eject a suspect. Each captain can eject up to two players per match. The captain can use one ejection per team turn. Each ejection costs one team action and reveals the player’s role. Play continues. For a crew with two Weps operators, the first ejection leaves one operator in control of both weapon stations. After the second ejection, the captain also operates the vacant station.

## Read the guides

| Guide | Use it to |
| --- | --- |
| [Game master guide](docs/game-master-guide.md) | Set up the match and start the first turn. |
| [Crew rules](docs/crew-rules.md) | Check station duties, tube loading and firing, action costs, and damage at each depth. |
| [Spy mode and playtest decisions](docs/spy-mode-and-playtest.md) | Resolve a noise report and review rules that still need a decision. |

## Decisions before the first playtest

Choose the submarine movement pattern and distance, malfunction probability, and who covers an ejected player’s station on a small crew. The playtest guide lists the other open rules, including action rolls and the cost of a depth change.
