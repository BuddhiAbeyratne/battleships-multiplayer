# Game master guide

Use the web view to set up the match. Each crew member uses a phone. Spectators follow the match in the web view.

## Test both crews in one browser

From your room lobby, select **Test devices**, then **Start test session**. Select **Open HMS crew** and **Open KMS crew** to launch one tab per team. Toggle the signal lamp in either crew tab and watch that team's status update in the Test devices tab. You can refresh or reopen a crew tab during the same session.

Use **End test session** when finished. The open crew tabs become inactive, and the next session starts with both lamps off.

## Set up the match

1. Select **Create room** and enter your name. Creating the room makes you its game master.
2. Choose a 7 × 7 or 12 × 12 grid and issue the corresponding missile supply to each crew.
3. Choose three, four, or five players per crew. The game master and spectators do not occupy crew seats.
4. Select a team assignment method. Share the room code. Guests join as players or spectators. When ready, assign waiting players to balanced random teams or open team selection. Late players follow the same policy. Spectators stay outside the crews.
5. Set spy mode during room creation. Three-player crews play with it off. Four- and five-player crews can enable it. In spy mode, use the [spy victory conditions](spy-mode-and-playtest.md#how-the-spy-wins).

## Timed convoy presets

Choose a slot before deployment. Have both crews connected, briefed and in their stations before starting the clock. Setup covers both crews deploying in parallel. Each round gives each crew one turn, and the turn clock includes orders, resolution and handoff.

| Total slot | Grid per crew | Convoy lengths per crew | Missiles per crew | Setup | Rounds without hearings | Seconds per crew turn |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 15 min | 7 × 7 | 3, 3, 4, 4, 5 | 3 | 3 min | 4 | 90 |
| 30 min | 12 × 12 | 2, 3, 3, 4, 5 | 5 | 3 min | 9 | 90 |

The timed estimates use stationary convoys and unlimited torpedoes. Each crew also operates a submarine. It occupies three squares and stays underwater at periscope or dive depth. Track its damage separately from convoy points.

Start each submarine with two empty torpedo tubes, one empty missile tube, and one empty pinger tube. Keep the missile supply in reserve until loaded. The missile station can load or fire once per crew turn, so the earliest launches are on the crew’s turns 2, 4, 6, and 8.

| Grid | Maximum launches per crew without hearings | Maximum distinct squares covered by missiles |
| --- | --- | --- |
| 7 × 7 | 2 in 4 turns | 8 of 49 (16.3%) |
| 12 × 12 | 4 in 9 turns | 16 of 144 (11.1%) |

These limits assume the match reaches its round limit and all missile footprints are disjoint. With a longer clock, firing the entire supply would take six crew turns on 7 × 7 (up to 12 of 49 squares) or ten on 12 × 12 (up to 20 of 144 squares).

In spy mode, lock spy actions and accusations through both turns of round one. From round two, allow the active crew’s spy one sabotage attached to an approved station action they carry out. Add one minute whenever a captain calls a hearing. Before starting another round, budget both crew turns and a minute for each captain who can still call judgment. If time is tight, captains may privately waive their hearing for that round. Start only if the complete round fits. Unused hearing time stays on the match clock.

In the 15-minute slot, one hearing leaves room for three complete rounds (13 minutes total). In the 30-minute slot it leaves room for eight (28 minutes total).

The turn clock is a deadline. Resolve the committed orders after confirmation or after the verdict at a hearing. Unused actions expire. Sinking the enemy submarine or its last surface ship wins immediately when orders resolve. At the round limit, compare the scores. Most enemy ships sunk wins, then most distinct enemy hull squares damaged. Equal scores after both comparisons are a draw. See the [crew rules for weapon action costs and damage](crew-rules.md#action-costs).

## Prepare the crews

1. Each player votes for a member of their own crew in the lobby. A majority of the configured crew size elects the captain. Players can change their votes to break a tie.
2. Once both captains are elected, flip station cards to inspect their abilities, then claim a station. A three-player captain also takes a card. Larger crews have a dedicated captain.
3. Assign Torpedoes and Missiles to separate operators when team size permits. Otherwise one Weps operator covers both.
4. At match start, spy mode privately assigns one randomly selected non-captain on each crew. Players can reveal their own assignment in the room.
5. Ask each captain to name the submarine. Assign HMS to one team at random. Assign KMS to the other team.
6. Have each team deploy its submarine and convoy on separate squares. Both submarines start at periscope depth.

## Start play

After both fleets lock, choose **First turn** and optionally enter a **Turn timer** in seconds (1–3600). Leave it blank to let each captain take as long as needed. Select **Start match**. You can watch the shared charts from this point through the final score.

In the live room, crew members add station orders to their team’s plan. The active captain reviews the plan, then selects **Submit turn** or **Pass turn**. A submission immediately resolves the legal orders and passes play to the other crew. If time expires, the room discards unsubmitted orders and passes automatically. The room also keeps score and publishes the winner.

During play, captains can select **Scuttle and leave** and other seated players can select **Forfeit and leave**. Confirming either action gives the opposing crew an immediate victory. A departing captain also scuttles their submarine. If a seated player loses their connection, they have 60 seconds to reconnect in the same tab. If the deadline expires, the match ends just as if they had confirmed leaving. Spectators can leave at any time.

Everyone still in the room can see the final result and both damage charts as soon as the match ends, even during radio playback. In **Actions**, select **Skip playback** to skip all radio exchanges currently queued on your device. Other listeners keep their place.

### Tabletop and walkthrough playtest rules

1. Give the active team four actions. The captain may allow a station load, authorize shots by tube, and request a move. Pilot chooses the submarine’s direction. In moving-convoy play the captain commands convoy ships directly. From round two in spy mode the captain may reserve one action for an arrest hearing.
2. Lock the approved orders when the captain commits or the deadline arrives. Use the usual private confirmation in spy mode, including on a full pass. In spy mode, a captain who reserved an ejection action and named a suspect now opens the [one-minute judgment](spy-mode-and-playtest.md#eject-a-player).
3. Resolve the committed orders together. On resolution, send one short vibration to every player phone on both crews and one chime from the active captain’s phone only. In Local mode show **Phones up** on the shared display. In Remote mode show it on each player’s phone so players can follow the cue even with vibration unavailable. Keep the chime identical on every turn and distinct from any wrench or sonar sound. Give this cue once per executed turn, including turns with passes. If judgment was called, the cue follows the verdict.
4. Give each side its results together. For sabotage or a malfunction, play the anonymous sound for the active captain. Show the 4 × 4 area and depth to every opposing crew member. Keep the exact square and player hidden. Among player seats, only the launching Sonar operator receives the pinger reading. Apply the [display timing for each clue](crew-rules.md#what-each-crew-sees), including on a full pass.
5. Record a qualifying submarine hit privately if this was the enemy’s first turn after deliberate sabotage. If the match is still live, give the other team its turn.

In spy mode, give each captain two ejections for the match. When a captain ejects a player, subtract one team action and one ejection. Allow at most one ejection on that team’s turn. Reveal the ejected player’s role and continue the match. Carry the remaining ejection count into the next turn. Apply the [station changes](spy-mode-and-playtest.md#eject-a-player) after each ejection.

## Spectator view

Show both crews’ fog-of-war charts side by side. Label each chart with the observing crew and the opposing waters. Show confirmed damage that follows a moving hull, the full wreck after sinking, and the crew’s latest misses. The remaining squares stay under fog. Show each resolved pinger reading with the launching crew and its Current or Last known status. Keep queued targets, intact hull positions, private sound clues, and spy identities on the crew screens. The shared header shows the active crew, round, and actions remaining. Give the same **Phones up** cue after every resolved turn.

### Watching and recording a live room

Select **Spectate** as soon as you create the room to follow the boarding queue, teams, and station portraits. **Back to game controls** returns you to setup. Spectator guests enter this view automatically. Once the match starts, **Adjust turn timer** changes the current and future turns while preserving elapsed time.

Choose **Local** for a shared screen or **Remote** for personal devices. Local plays voice and effects on the game master’s device only. Remote plays them for both crews, the game master, and spectators. Use **Enable audio** before recording if the browser needs a gesture. The synchronized transcript works with sound muted.

Playback follows the order approved by the captain while the next crew plans. Each station has three radio exchanges voiced by Grok, with a consistent cast for the match. Loading a tube has a mechanical latch sound. Firing either torpedo tube has a separate launch sound and a caption identifying the tube. An executed sabotage or random wrench drop produces a single anonymous metallic clank after all orders. The live playtest uses a 10% drop chance per submitted turn containing a noncombat order, including a pinger launch. Unsubmitted orders expire silently.

A shot that deals new damage plays an underwater explosion and a weapons hit report. A shot that sinks a vessel also plays the sound of its hull breaking up and a sinking confirmation. When a pinger finds a submarine or the opposing crew makes an anonymous clank, the detecting crew’s sonar operator opens that crew’s next playback with a short report. Everyone listening to comms hears the generic call. Every player on the opposing crew sees the clank’s 4 × 4 area and depth on their chart until they register their first action or pass. Only the launching crew’s Sonar operator, spectators, and the game master see the written pinger reading. Pinger launches keep their place in the captain’s orders.
