import type { EngineSnapshot } from '../game/types';
import { formatTime } from './format';

interface HudProps {
  snapshot: EngineSnapshot;
}

export function HUD({ snapshot }: HudProps) {
  const speedNorm = Math.min(1, snapshot.speedKmh / 230);
  const arc = Math.round(speedNorm * 220);
  const needleAngle = -110 + speedNorm * 220;
  const checkpointCompletion = snapshot.checkpointIndex / snapshot.totalCheckpoints;

  return (
    <>
      <div className="speed-lines" style={{ opacity: speedNorm * 0.45 }} />

      <div className="hud-block hud-top-left panel-enter">
        <div className="hud-title">{snapshot.mode === 'race' ? 'Race' : 'Time Trial'}</div>
        <div className="hud-row">
          <span>Lap</span>
          <strong>{snapshot.totalLaps ? `${snapshot.lapDisplay}/${snapshot.totalLaps}` : snapshot.lapDisplay}</strong>
        </div>
        <div className="hud-row">
          <span>Race Time</span>
          <strong>{formatTime(snapshot.raceTimeMs)}</strong>
        </div>
        <div className="hud-row">
          <span>Lap Time</span>
          <strong>{formatTime(snapshot.currentLapTimeMs)}</strong>
        </div>
        <div className="hud-row">
          <span>Last Lap</span>
          <strong>{formatTime(snapshot.lastLapTimeMs)}</strong>
        </div>
        <div className="hud-row">
          <span>Best Lap</span>
          <strong>{formatTime(snapshot.bestLapMs)}</strong>
        </div>
        {snapshot.mode === 'race' ? (
          <div className="hud-row">
            <span>Best Race</span>
            <strong>{formatTime(snapshot.bestRaceTimeMs)}</strong>
          </div>
        ) : null}
      </div>

      <div className="hud-block hud-top-right panel-enter">
        <div className="hud-title">Checkpoint</div>
        <div className="checkpoint-progress">
          {snapshot.checkpointIndex + 1}/{snapshot.totalCheckpoints}
        </div>
        <div className="checkpoint-dots">
          {Array.from({ length: snapshot.totalCheckpoints }).map((_, index) => (
            <span
              key={index}
              className={`checkpoint-dot ${index < snapshot.checkpointIndex ? 'passed' : ''} ${
                index === snapshot.checkpointIndex ? 'active' : ''
              }`}
            />
          ))}
        </div>
        <div className="hud-row">
          <span>Progress</span>
          <strong>{Math.round(checkpointCompletion * 100)}%</strong>
        </div>
        <div className="hud-row">
          <span>Coins</span>
          <strong>
            {snapshot.coinsCollected}/{snapshot.coinsTotal}
          </strong>
        </div>
        <div className="arrow-wrap">
          <div className="arrow-indicator" style={{ transform: `rotate(${snapshot.nextCheckpointAngle}rad)` }}>
            ▲
          </div>
          <div className="arrow-label">Next Checkpoint</div>
        </div>
      </div>

      <div className="hud-block hud-bottom-right panel-enter">
        <div
          className="speedometer"
          style={{
            background: `conic-gradient(from 220deg, #38d3c8 0 ${arc}deg, rgba(255,255,255,0.12) ${arc}deg 220deg, transparent 220deg 360deg)`,
          }}
        >
          <div className="speed-needle-wrap">
            <div className="speed-needle" style={{ transform: `translateX(-50%) rotate(${needleAngle}deg)` }} />
          </div>
          <div className="speedometer-inner">
            <div className="speed-value">{Math.round(snapshot.speedKmh)}</div>
            <div className="speed-label">km/h</div>
            <div className="gear-indicator">G {snapshot.gearLabel}</div>
          </div>
        </div>
        <div className="hud-meta">
          <span>{snapshot.handlingMode === 'arcade' ? 'Arcade' : 'Grip'}</span>
          <span>{snapshot.cameraMode === 'chase' ? 'Chase Cam' : 'Hood Cam'}</span>
          <span>Sens {snapshot.steeringSensitivity.toFixed(2)}</span>
        </div>
        <div className="score-row">
          <span>Score</span>
          <strong>{snapshot.score}</strong>
        </div>
      </div>

      {snapshot.offTrack ? <div className="offtrack-banner">OFF TRACK - SPEED REDUCED</div> : null}
    </>
  );
}
