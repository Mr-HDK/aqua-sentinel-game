# Aqua Sentinel

A browser-based 3D climate and water awareness game. The current working version is **V2**, a complete short run where the player explores a watershed town, talks with residents, takes visible action, and receives an ending based on choices.

## Play

Start a local server from this folder:

```powershell
py -m http.server 4173
```

Then open `http://localhost:4173`.

## Goal

Walk through the town square, residential street, farm garden, riverbank, wetland, and reuse station. The goal is to meet people, unlock action leads, complete actions that affect Water Health, Heat Risk, Pollution, Community Trust, and Preparedness, then review the watershed for an ending grade.

Actions include fixing a leak, planting shade, cleaning and sampling the riverbank, restoring wetland plants, installing reuse barrels, and holding a community water meeting.

Endings include Crisis Ignored, Short-Term Fixes Only, Community Improving, and Resilient Watershed.

## Controls

- `WASD` or arrow keys: move
- `Shift`: jog
- `E` or click the scene: talk to a nearby person, complete a nearby action marker, or inspect the current zone
