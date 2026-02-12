import { useSyncExternalStore } from 'react';
import type { EngineSnapshot } from '../types';

interface GameState {
  snapshot: EngineSnapshot;
}

type Listener = () => void;

export class GameStateStore {
  private state: GameState;
  private readonly listeners = new Set<Listener>();

  constructor(initialSnapshot: EngineSnapshot) {
    this.state = { snapshot: initialSnapshot };
  }

  getSnapshot = (): EngineSnapshot => this.state.snapshot;

  setSnapshot(snapshot: EngineSnapshot): void {
    this.state = { snapshot };
    this.listeners.forEach((listener) => listener());
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}

export function createGameStateStore(initialSnapshot: EngineSnapshot): GameStateStore {
  return new GameStateStore(initialSnapshot);
}

export function useGameSnapshot(store: GameStateStore): EngineSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

