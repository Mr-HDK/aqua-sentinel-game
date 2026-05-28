# V2 Prompt: Character-Driven Water & Climate Awareness Game

Build **V2** as a new game direction for Aqua Sentinel: a character-driven exploration game about water awareness, climate change, and community action.

The game should no longer be only a flying purifier drone. It should become a grounded third-person or top-down game where the player controls a person moving through a small town/watershed area, meeting people, having conversations, making choices, and taking actions that affect the whole environment.

The player should feel that water and climate problems are connected to daily life: leaks, heat, pollution, drought, floods, food, energy use, public choices, and community cooperation. The message should be clear but not boring: awareness matters because better choices change the shared system.

## Core V2 Vision

- The player controls a human character who can move around a town, river area, farm edge, wetland, and neighborhood.
- NPCs have short conversations with choices.
- Player actions affect global meters such as `Water Health`, `Community Trust`, `Heat Risk`, `Pollution`, and `Preparedness`.
- The world visually changes when the player improves or damages the system.
- The game should remain playable in the browser and should still feel polished, creative, and atmospheric.
- Keep the educational message inside gameplay, dialogue, consequences, and world changes rather than long lectures.

## Step 1: Character Movement And World Layout

Create the new V2 foundation.

Implement:
- A controllable person character with smooth movement.
- A small explorable map with distinct zones:
  - Town square
  - Riverbank
  - Wetland
  - Residential street
  - Farm or garden area
  - Water treatment or reuse station
- Camera suitable for a character game, either top-down, isometric, or third-person.
- Basic collision or movement boundaries so the map feels like a place.
- HUD with V2 global meters:
  - Water Health
  - Heat Risk
  - Pollution
  - Community Trust
  - Preparedness
- Initial objective: talk to people and understand what is happening to the watershed.

Acceptance criteria:
- The player can move around the map smoothly.
- The world has readable zones, not just empty space.
- The HUD meters are visible and ready to be changed by future steps.

## Step 2: NPC Conversations And Awareness Choices

Add characters and dialogue.

Implement:
- At least 5 NPCs with different perspectives:
  - A resident dealing with water leaks
  - A farmer or gardener affected by drought
  - A scientist or water worker explaining the system
  - A young person worried about heat and the future
  - A local official or organizer balancing budget choices
- Dialogue boxes with 2 to 3 player response options.
- Choices that affect meters immediately or unlock later actions.
- Dialogue should be concise, human, and emotionally grounded.
- NPCs should not dump facts. Each one should show how climate and water issues affect their life.

Example choice pattern:
- Listen and ask what they need: increases Community Trust.
- Offer a quick but wasteful fix: short-term benefit, worse long-term meter.
- Choose a systems solution: costs more effort, improves Preparedness and Water Health.

Acceptance criteria:
- The player can interact with NPCs.
- Choices change at least one global meter.
- Conversations teach water/climate awareness through lived situations.

## Step 3: Actions, Consequences, And World Change

Make the player's choices affect the town.

Implement:
- Action points around the map:
  - Fix a leaking pipe
  - Plant shade trees
  - Clean trash before it reaches the river
  - Restore wetland plants
  - Install rain barrels or reuse systems
  - Help organize a community water meeting
- Each action should change meters and trigger visible feedback.
- Some actions should require prior conversation, trust, or enough preparedness.
- Add simple visual world-state changes:
  - River becomes clearer or dirtier
  - Heat haze decreases when trees are planted
  - More plants appear in restored wetland areas
  - Trash disappears after cleanup
  - NPC reactions change after helpful actions

Acceptance criteria:
- The game has meaningful actions beyond collecting items.
- At least 6 actions affect meters and visuals.
- The player understands that local actions connect to the whole watershed.

## Step 4: V2 Mission Structure, Ending, Polish, And Message

Turn the prototype into a complete V2 experience.

Implement:
- A mission arc with beginning, middle, and ending:
  - Beginning: discover the water/climate problems.
  - Middle: talk, choose priorities, and take action.
  - Ending: evaluate the town's resilience based on meters and choices.
- Multiple ending grades:
  - Crisis ignored
  - Short-term fixes only
  - Community improving
  - Resilient watershed
- Sound design:
  - No annoying constant drone.
  - Use short ambient cues, footsteps, water sounds, UI feedback, and action sounds.
- More polished UI:
  - Dialogue box
  - Interaction prompts
  - Objective tracker
  - End summary screen
- Make the final message clear:
  - Water awareness is climate awareness.
  - Individual actions help, but systems and community choices matter most.
  - Prevention, repair, reuse, shade, wetlands, and pollution control are connected.

Acceptance criteria:
- V2 feels like a complete playable short game.
- The player can finish a run and receive an ending based on choices.
- The game communicates the water/climate message through actions, NPCs, and consequences.

## Implementation Notes

- Preserve the existing project unless a clean V2 rewrite is easier.
- Reuse useful visual/audio ideas from V1.1 only if they support the new character-driven game.
- Avoid long tutorial text.
- Prefer simple but polished systems over complex unfinished ones.
- Keep performance smooth in-browser.
- Verify desktop and mobile layouts.
- Test movement, conversations, actions, meter changes, and endings before calling V2 complete.
