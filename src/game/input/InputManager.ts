import { PHYSICS_CONFIG } from '../config';

export interface InputFrame {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
}

export interface InputActions {
  pausePressed: boolean;
  cameraTogglePressed: boolean;
}

export class InputManager {
  private pressed = new Set<string>();
  private pausePressed = false;
  private cameraTogglePressed = false;
  private steerValue = 0;
  private throttleValue = 0;
  private brakeValue = 0;

  private readonly downHandler = (event: KeyboardEvent): void => {
    const key = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(key)) {
      event.preventDefault();
    }

    if (key === 'Escape' && !event.repeat) {
      this.pausePressed = true;
    }
    if (key === 'KeyC' && !event.repeat) {
      this.cameraTogglePressed = true;
    }

    this.pressed.add(key);
  };

  private readonly upHandler = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  attach(): void {
    window.addEventListener('keydown', this.downHandler);
    window.addEventListener('keyup', this.upHandler);
  }

  detach(): void {
    window.removeEventListener('keydown', this.downHandler);
    window.removeEventListener('keyup', this.upHandler);
    this.pressed.clear();
    this.resetFilters();
  }

  resetFilters(): void {
    this.steerValue = 0;
    this.throttleValue = 0;
    this.brakeValue = 0;
  }

  getFrame(sensitivity: number, dt = 1 / 60): InputFrame {
    const up = this.isDown('KeyW') || this.isDown('ArrowUp');
    const down = this.isDown('KeyS') || this.isDown('ArrowDown');
    const left = this.isDown('KeyA') || this.isDown('ArrowLeft');
    const right = this.isDown('KeyD') || this.isDown('ArrowRight');

    let steer = 0;
    if (left) {
      steer += 1;
    }
    if (right) {
      steer -= 1;
    }

    const gamepad = this.readGamepad();
    if (gamepad) {
      steer = Math.abs(gamepad.steer) > Math.abs(steer) ? gamepad.steer : steer;
    }

    const targetSteer = steer * sensitivity;
    const targetThrottle = Math.max(up ? 1 : 0, gamepad?.throttle ?? 0);
    const targetBrake = Math.max(down ? 1 : 0, gamepad?.brake ?? 0);

    const steerRate =
      Math.abs(targetSteer) > Math.abs(this.steerValue)
        ? PHYSICS_CONFIG.inputSmoothing.steerRise
        : PHYSICS_CONFIG.inputSmoothing.steerFall;

    this.steerValue = this.smooth(this.steerValue, targetSteer, steerRate, dt);
    this.throttleValue = this.smooth(this.throttleValue, targetThrottle, PHYSICS_CONFIG.inputSmoothing.throttle, dt);
    this.brakeValue = this.smooth(this.brakeValue, targetBrake, PHYSICS_CONFIG.inputSmoothing.brake, dt);

    if (Math.abs(this.steerValue) < 0.001) {
      this.steerValue = 0;
    }
    if (this.throttleValue < 0.001) {
      this.throttleValue = 0;
    }
    if (this.brakeValue < 0.001) {
      this.brakeValue = 0;
    }

    const handbrake = this.isDown('Space') || (gamepad?.handbrake ?? false);

    return {
      throttle: this.throttleValue,
      brake: this.brakeValue,
      steer: this.steerValue,
      handbrake,
    };
  }

  consumeActions(): InputActions {
    const actions = {
      pausePressed: this.pausePressed,
      cameraTogglePressed: this.cameraTogglePressed,
    };
    this.pausePressed = false;
    this.cameraTogglePressed = false;
    return actions;
  }

  private isDown(code: string): boolean {
    return this.pressed.has(code);
  }

  private readGamepad(): { throttle: number; brake: number; steer: number; handbrake: boolean } | null {
    if (!navigator.getGamepads) {
      return null;
    }
    const gamepads = navigator.getGamepads();
    const active = Array.from(gamepads).find((pad) => Boolean(pad));
    if (!active) {
      return null;
    }

    const steer = -this.applyDeadzone(active.axes[0] ?? 0, 0.15);
    const triggerRight = this.normalizeTrigger(active.buttons[7]?.value ?? 0);
    const triggerLeft = this.normalizeTrigger(active.buttons[6]?.value ?? 0);

    return {
      throttle: triggerRight,
      brake: triggerLeft,
      steer,
      handbrake: Boolean(active.buttons[0]?.pressed),
    };
  }

  private applyDeadzone(value: number, deadzone: number): number {
    if (Math.abs(value) < deadzone) {
      return 0;
    }
    const sign = Math.sign(value);
    return sign * ((Math.abs(value) - deadzone) / (1 - deadzone));
  }

  private normalizeTrigger(value: number): number {
    return Math.min(1, Math.max(0, value));
  }

  private smooth(current: number, target: number, rate: number, dt: number): number {
    const blend = Math.min(1, dt * rate);
    return current + (target - current) * blend;
  }
}
