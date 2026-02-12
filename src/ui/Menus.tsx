import { formatTime } from './format';
import type { CarSkinId, CompletedRun, HandlingMode, PlayerProfile, Settings } from '../game/types';

interface MainMenuProps {
  onPlay: () => void;
  onSettings: () => void;
  onGarage: () => void;
  onHowToPlay: () => void;
}

export function MainMenu(props: MainMenuProps) {
  return (
    <MenuPanel title="Velocity Loop">
      <button className="menu-btn primary" onClick={props.onPlay}>
        Play
      </button>
      <button className="menu-btn" onClick={props.onGarage}>
        Garage
      </button>
      <button className="menu-btn" onClick={props.onSettings}>
        Settings
      </button>
      <button className="menu-btn" onClick={props.onHowToPlay}>
        How To Play
      </button>
    </MenuPanel>
  );
}

interface ModeSelectProps {
  onBack: () => void;
  onRace: () => void;
  onTimeTrial: () => void;
  raceBestMs: number | null;
  ttBestMs: number | null;
}

export function ModeSelect(props: ModeSelectProps) {
  return (
    <MenuPanel title="Select Mode">
      <div className="mode-card">
        <h3>Race</h3>
        <p>3 laps, checkpoint order enforced, final time + score.</p>
        <p className="muted">Best Race: {formatTime(props.raceBestMs)}</p>
        <button className="menu-btn primary" onClick={props.onRace}>
          Start Race
        </button>
      </div>
      <div className="mode-card">
        <h3>Time Trial</h3>
        <p>Infinite laps focused on best lap time.</p>
        <p className="muted">Best Lap: {formatTime(props.ttBestMs)}</p>
        <button className="menu-btn primary" onClick={props.onTimeTrial}>
          Start Time Trial
        </button>
      </div>
      <button className="menu-btn subtle" onClick={props.onBack}>
        Back
      </button>
    </MenuPanel>
  );
}

interface SettingsPanelProps {
  settings: Settings;
  onChange: (next: Settings) => void;
  onBack: () => void;
  onResetData: () => void;
}

export function SettingsPanel({ settings, onChange, onBack, onResetData }: SettingsPanelProps) {
  return (
    <MenuPanel title="Settings">
      <LabeledSlider
        label="Steering Sensitivity"
        value={settings.steeringSensitivity}
        min={0.7}
        max={2.4}
        step={0.05}
        onChange={(value) => onChange({ ...settings, steeringSensitivity: value })}
      />
      <LabeledSlider
        label="Camera Distance"
        value={settings.cameraDistance}
        min={6}
        max={15}
        step={0.2}
        onChange={(value) => onChange({ ...settings, cameraDistance: value })}
      />
      <LabeledSlider
        label="Volume"
        value={settings.volume}
        min={0}
        max={1}
        step={0.01}
        onChange={(value) => onChange({ ...settings, volume: value })}
      />

      <label className="field">
        <span>Graphics Quality</span>
        <select
          value={settings.graphicsQuality}
          onChange={(event) => onChange({ ...settings, graphicsQuality: event.target.value as Settings['graphicsQuality'] })}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </label>

      <label className="field">
        <span>Camera Mode</span>
        <select
          value={settings.cameraMode}
          onChange={(event) => onChange({ ...settings, cameraMode: event.target.value as Settings['cameraMode'] })}
        >
          <option value="chase">Chase</option>
          <option value="hood">Hood</option>
        </select>
      </label>

      <div className="menu-actions">
        <button className="menu-btn subtle" onClick={onBack}>
          Back
        </button>
        <button className="menu-btn danger" onClick={onResetData}>
          Reset Data
        </button>
      </div>
    </MenuPanel>
  );
}

interface GaragePanelProps {
  profile: PlayerProfile;
  onSkinChange: (skin: CarSkinId) => void;
  onHandlingChange: (mode: HandlingMode) => void;
  onBack: () => void;
}

export function GaragePanel({ profile, onSkinChange, onHandlingChange, onBack }: GaragePanelProps) {
  const { skins } = profile.unlocks;

  return (
    <MenuPanel title="Garage">
      <div className="skin-grid">
        <SkinCard
          name="Stock"
          skin="stock"
          unlocked={skins.stock}
          selected={profile.selectedSkin === 'stock'}
          note="Default"
          onSelect={onSkinChange}
        />
        <SkinCard
          name="Neon"
          skin="neon"
          unlocked={skins.neon}
          selected={profile.selectedSkin === 'neon'}
          note="Unlock: Race under 02:50.000"
          onSelect={onSkinChange}
        />
        <SkinCard
          name="Carbon"
          skin="carbon"
          unlocked={skins.carbon}
          selected={profile.selectedSkin === 'carbon'}
          note="Unlock: Time Trial lap under 00:43.000"
          onSelect={onSkinChange}
        />
      </div>

      <div className="handling-row">
        <button
          className={`menu-btn ${profile.handlingMode === 'arcade' ? 'primary' : ''}`}
          onClick={() => onHandlingChange('arcade')}
        >
          Arcade
        </button>
        <button
          className={`menu-btn ${profile.handlingMode === 'grip' ? 'primary' : ''}`}
          onClick={() => onHandlingChange('grip')}
        >
          Grip
        </button>
      </div>

      <p className="muted">Arcade drifts more at speed. Grip keeps tighter cornering with less slide.</p>

      <button className="menu-btn subtle" onClick={onBack}>
        Back
      </button>
    </MenuPanel>
  );
}

interface HowToPlayProps {
  onBack: () => void;
}

export function HowToPlay({ onBack }: HowToPlayProps) {
  return (
    <MenuPanel title="How To Play">
      <div className="help-grid">
        <p>
          <strong>Drive:</strong> WASD or Arrow keys
        </p>
        <p>
          <strong>Brake / Reverse:</strong> S / Down
        </p>
        <p>
          <strong>Handbrake:</strong> Space
        </p>
        <p>
          <strong>Pause:</strong> Esc
        </p>
        <p>
          <strong>Toggle Camera:</strong> C
        </p>
      </div>
      <p className="muted">Hit checkpoints in order. Going off-road slows you down; staying off-road respawns at last checkpoint.</p>
      <button className="menu-btn subtle" onClick={onBack}>
        Back
      </button>
    </MenuPanel>
  );
}

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onQuit: () => void;
}

export function PauseMenu({ onResume, onRestart, onSettings, onQuit }: PauseMenuProps) {
  return (
    <MenuPanel title="Paused">
      <button className="menu-btn primary" onClick={onResume}>
        Resume
      </button>
      <button className="menu-btn" onClick={onRestart}>
        Restart
      </button>
      <button className="menu-btn" onClick={onSettings}>
        Settings
      </button>
      <button className="menu-btn danger" onClick={onQuit}>
        Quit to Menu
      </button>
    </MenuPanel>
  );
}

interface ResultPanelProps {
  result: CompletedRun;
  bestRaceTime: number | null;
  onRestart: () => void;
  onQuit: () => void;
}

export function ResultPanel({ result, bestRaceTime, onRestart, onQuit }: ResultPanelProps) {
  return (
    <MenuPanel title="Finish">
      <p>Mode: {result.mode === 'race' ? 'Race' : 'Time Trial'}</p>
      <p>Time: {formatTime(result.raceTimeMs)}</p>
      <p>Best Lap: {formatTime(result.bestLapMs)}</p>
      {result.mode === 'race' ? <p>Best Race: {formatTime(bestRaceTime)}</p> : null}
      <p>Score: {result.score}</p>
      <div className="menu-actions">
        <button className="menu-btn primary" onClick={onRestart}>
          Restart
        </button>
        <button className="menu-btn subtle" onClick={onQuit}>
          Quit
        </button>
      </div>
    </MenuPanel>
  );
}

interface ConfirmModalProps {
  title: string;
  description: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({ title, description, onConfirm, onCancel }: ConfirmModalProps) {
  return (
    <div className="modal-backdrop">
      <div className="modal-card panel-enter">
        <h3>{title}</h3>
        <p>{description}</p>
        <div className="menu-actions">
          <button className="menu-btn danger" onClick={onConfirm}>
            Confirm
          </button>
          <button className="menu-btn subtle" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function MenuPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="menu-panel panel-enter">
      <h2>{title}</h2>
      <div className="menu-stack">{children}</div>
    </div>
  );
}

function LabeledSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="field">
      <div className="field-head">
        <span>{label}</span>
        <strong>{value.toFixed(2)}</strong>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function SkinCard({
  name,
  skin,
  unlocked,
  selected,
  note,
  onSelect,
}: {
  name: string;
  skin: CarSkinId;
  unlocked: boolean;
  selected: boolean;
  note: string;
  onSelect: (skin: CarSkinId) => void;
}) {
  return (
    <button className={`skin-card ${selected ? 'selected' : ''}`} disabled={!unlocked} onClick={() => onSelect(skin)}>
      <h4>{name}</h4>
      <p>{note}</p>
      <span>{unlocked ? (selected ? 'Selected' : 'Unlocked') : 'Locked'}</span>
    </button>
  );
}
