/**
 * Plays a precomputed list of frames: play, pause, step forward and back,
 * jump to start or end, and change speed while running.
 *
 * The player knows nothing about rendering; it calls `onFrame(frame, index, total)`.
 * A scheduler can be injected so the class is testable without timers.
 */
export class Player {
  constructor({ onFrame, onStateChange = () => {}, scheduler } = {}) {
    this.onFrame = onFrame;
    this.onStateChange = onStateChange;
    this.scheduler = scheduler ?? {
      set: (fn, ms) => setTimeout(fn, ms),
      clear: (id) => clearTimeout(id),
    };
    this.frames = [];
    this.index = 0;
    this.playing = false;
    this.speed = 5; // 1 (slow) .. 10 (fast)
    this.timer = null;
  }

  load(frames) {
    this.pause();
    this.frames = frames;
    this.index = 0;
    this.#emit();
  }

  get total() {
    return this.frames.length;
  }

  get atEnd() {
    return this.index >= this.frames.length - 1;
  }

  /** Delay between frames in ms for the current speed (exponential scale). */
  get delay() {
    return Math.round(1000 * Math.pow(0.55, this.speed - 1));
  }

  setSpeed(speed) {
    this.speed = Math.min(10, Math.max(1, Number(speed)));
    if (this.playing) {
      this.scheduler.clear(this.timer);
      this.#schedule();
    }
  }

  play() {
    if (this.frames.length === 0) return;
    if (this.atEnd) this.index = 0;
    this.playing = true;
    this.onStateChange(this.state());
    this.#emit();
    this.#schedule();
  }

  pause() {
    if (this.timer !== null) this.scheduler.clear(this.timer);
    this.timer = null;
    if (this.playing) {
      this.playing = false;
      this.onStateChange(this.state());
    }
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  stepForward() {
    this.pause();
    this.seek(this.index + 1);
  }

  stepBack() {
    this.pause();
    this.seek(this.index - 1);
  }

  toStart() {
    this.pause();
    this.seek(0);
  }

  toEnd() {
    this.pause();
    this.seek(this.frames.length - 1);
  }

  seek(index) {
    if (this.frames.length === 0) return;
    this.index = Math.min(this.frames.length - 1, Math.max(0, index));
    this.#emit();
  }

  state() {
    return { playing: this.playing, index: this.index, total: this.total, atEnd: this.atEnd };
  }

  #schedule() {
    this.timer = this.scheduler.set(() => this.#tick(), this.delay);
  }

  #tick() {
    this.timer = null;
    if (!this.playing) return;
    if (this.atEnd) {
      this.pause();
      return;
    }
    // At very high speeds skip frames so long runs still finish quickly.
    const jump = this.speed >= 10 ? 4 : this.speed >= 9 ? 2 : 1;
    this.index = Math.min(this.frames.length - 1, this.index + jump);
    this.#emit();
    if (this.atEnd) this.pause();
    else this.#schedule();
  }

  #emit() {
    if (this.frames.length === 0) return;
    this.onFrame(this.frames[this.index], this.index, this.frames.length);
    this.onStateChange(this.state());
  }
}
