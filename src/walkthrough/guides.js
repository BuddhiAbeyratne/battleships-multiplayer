export const guides = {
  captain: [
    [
      "#permissions",
      "Authorize the crew",
      "Each turn has four actions. Allow a load or a shot from an individual tube. The weapons operator chooses the target and fires.",
      "permissions",
    ],
    [
      "#command",
      "Move one convoy ship",
      "Select a friendly ship and a legal destination. For submarine movement, request a move and let the Pilot choose its direction.",
      "command",
    ],
    [
      "#turn",
      "Review and commit",
      "Review the orders before committing. In spy mode, arrest hearings become available in round two.",
      "turn",
    ],
  ],
  sonar: [
    [
      "#console",
      "Read the water",
      "Choose a depth. A passive sound reports a 4 × 4 area and its depth. Red rings mark confirmed damage.",
    ],
    [
      "#sonar",
      "Use the pinger",
      "Get permission to load the dedicated tube and to release it. Each order costs one action. Both can resolve on the same turn.",
    ],
    [
      "#plot",
      "Search for the submarine",
      "Pick a full patch at one depth. Search 2 × 2 on a 7 × 7 board or 3 × 3 on a 12 × 12 board. Green means contact somewhere inside. Grey means no contact.",
    ],
  ],
  pilot: [
    [
      "#console",
      "Read your hull",
      "Your submarine occupies three squares. At periscope depth you can see the undersides of convoy ships. Dive to travel beneath them. All three submarine squares must be clear before you return to periscope depth.",
    ],
    [
      "#directions",
      "Plot one square",
      "After the captain requests movement, choose ahead, astern or a diagonal. The submarine moves when orders resolve.",
    ],
    [
      "#depth-heading",
      "Choose your depth",
      "Hold depth for free. With a separate depth-change permission, dive or return to periscope depth.",
    ],
  ],
  torpedoes: [
    [
      "#bays",
      "Check both tubes",
      "One authorized load fills all empty torpedo tubes. Loaded rounds carry over between turns.",
    ],
    [
      "#plot",
      "Choose square and depth",
      "Select a tube, choose a depth, and mark one enemy square. Red rings track wounded squares as the ship moves.",
    ],
    [
      "#weps",
      "Arm and queue",
      "Arm the tube, then queue its authorized shot. Loading and firing both tubes takes three actions.",
    ],
  ],
  missiles: [
    [
      "#bays",
      "Check the missile tube",
      "You have one missile tube. Load or fire once per crew turn. A loaded round can stay in the tube.",
    ],
    [
      "#plot",
      "Choose a patch",
      "Select a 2 × 2 patch. The missile can hit targets at periscope depth. A dived submarine takes zero damage.",
    ],
    [
      "#weps",
      "Queue the shot",
      "With permission to fire, arm the loaded tube and queue the shot. Its result appears when the crew commits.",
    ],
  ],
  spectator: [
    [
      "#public-screen .public-team:first-child",
      "Read the left chart",
      "HMS Petrel sees these enemy waters. Only shared observations show through the fog.",
    ],
    [
      "#public-screen .public-team:last-child",
      "Read the right chart",
      "KMS Grebe has a separate view. A confirmed wound follows its ship. A sunk ship becomes a visible wreck.",
    ],
    [
      "#public-screen .public-line",
      "Follow the turn",
      "The header shows the round and remaining actions. Phones up signals resolution for everyone.",
    ],
  ],
}
