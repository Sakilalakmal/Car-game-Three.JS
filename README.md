# Velocity Loop - Web Car Game

<img width="600" height="600" alt="Gemini_Generated_Image_gfoy0egfoy0egfoy" src="https://github.com/user-attachments/assets/ab226039-e2f3-4835-a6ba-367c4f8be941" />

A lightweight arcade racing game built with **Vite + React + TypeScript + Three.js**.

## Run

```bash
npm install
npm run dev
npm run build
```

## Controls

- `W / ArrowUp`: Accelerate
- `S / ArrowDown`: Brake / Reverse
- `A,D / ArrowLeft,ArrowRight`: Steer
- `Space`: Handbrake
- `C`: Toggle camera (`Chase` / `Hood`)
- `Esc`: Pause
- Gamepad (optional): left stick steer, RT throttle, LT brake, A handbrake

## Features

- 3D-ish stylized track loop with barriers, checkpoints, and decorations
- Arcade driving model with two handling modes:
  - `Arcade` (default, more drift)
  - `Grip` (tighter traction)
- Modes:
  - `Race` (3 laps, scoring, final time)
  - `Time Trial` (infinite laps, best lap tracking)
- Sequential checkpoint validation to prevent lap cheating
- Off-road penalty: speed reduction + auto-respawn to last checkpoint
- HUD:
  - lap/timer/best records
  - speedometer + fake gear
  - checkpoint progress + direction arrow
- Menus:
  - Main Menu, Mode Select, Settings, Garage, How To Play, Pause, Results
- Persistence (`localStorage`):
  - best lap times (per mode)
  - best race time
  - settings (volume, sensitivity, camera, quality)
  - unlocks + selected skin + handling mode
- Unlockable car skins based on time goals
- Reset Data flow with confirmation modal
- Procedural audio:
  - engine loop pitch reacts to speed
  - UI click sounds

## Tweak Points

- Car handling constants: `src/game/config.ts` (`PHYSICS_CONFIG`)
- Track / checkpoint placement: `src/game/track/TrackLayout.ts`
- Track widths / lap rules: `src/game/config.ts` (`TRACK_CONFIG`)
- Collision behavior: `src/game/track/TrackSystem.ts`
- UI/HUD layout and styling:
  - `src/ui/HUD.tsx`
  - `src/ui/Menus.tsx`
  - `src/App.css`

## Architecture

- `src/game/core`: fixed timestep loop + game orchestration
- `src/game/input`: keyboard/gamepad input manager
- `src/game/physics`: car controller
- `src/game/track`: layout + collision/track queries
- `src/game/race`: checkpoint + lap progression
- `src/game/render`: Three.js scene/car/track visuals
- `src/game/audio`: lightweight WebAudio engine/ui sounds
- `src/storage`: localStorage wrappers and profile updates
- `src/ui`: HUD + menus
