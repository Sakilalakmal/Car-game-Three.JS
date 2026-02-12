interface LoopHandlers {
  update: (dt: number) => void;
  render: (alpha: number) => void;
}

export class FixedStepLoop {
  private accumulator = 0;
  private lastTime = 0;
  private frameHandle = 0;
  private running = false;
  private readonly fixedDt: number;
  private readonly maxSubSteps: number;
  private readonly handlers: LoopHandlers;

  constructor(fixedDt: number, maxSubSteps: number, handlers: LoopHandlers) {
    this.fixedDt = fixedDt;
    this.maxSubSteps = maxSubSteps;
    this.handlers = handlers;
  }

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.accumulator = 0;
    this.lastTime = performance.now();
    this.frameHandle = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameHandle);
  }

  private readonly tick = (now: number): void => {
    if (!this.running) {
      return;
    }

    let frameTime = (now - this.lastTime) / 1000;
    if (frameTime > 0.25) {
      frameTime = 0.25;
    }
    this.lastTime = now;
    this.accumulator += frameTime;

    let steps = 0;
    while (this.accumulator >= this.fixedDt && steps < this.maxSubSteps) {
      this.handlers.update(this.fixedDt);
      this.accumulator -= this.fixedDt;
      steps += 1;
    }

    const alpha = this.accumulator / this.fixedDt;
    this.handlers.render(alpha);
    this.frameHandle = requestAnimationFrame(this.tick);
  };
}
