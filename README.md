# Aqua Sentinel VR

A browser-based 3D climate and water awareness game.

## Play

Start a local server from this folder:

```powershell
py -m http.server 4173
```

Then open `http://localhost:4173`.

## Goal

Collect blue water cores, avoid smog clouds, repair all five watershed beacons, and find data buoys that reveal the story behind water resilience. The game uses WebGL graphics and Web Audio sound effects, so click **Start Mission** before playing.

The audio is event-driven: short water, sonar, pulse, repair, and warning sounds play around the mission instead of a constant background drone.

## Controls

- `WASD` or arrow keys: move
- Mouse: look around after clicking the canvas
- `Space`: purifier pulse
- `Shift`: move faster
- `Q` / `E`: descend / ascend
