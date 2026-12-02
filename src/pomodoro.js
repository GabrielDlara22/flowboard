// Timer Pomodoro baseado em timestamp (não "atrasa" quando a aba fica em segundo plano).

export const MODES = Object.freeze({
  focus: { label: 'Foco', minutes: 25 },
  short: { label: 'Pausa curta', minutes: 5 },
  long: { label: 'Pausa longa', minutes: 15 },
});

export function formatTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export class Pomodoro {
  constructor({ onTick = () => {}, onFinish = () => {}, now = () => Date.now() } = {}) {
    this.onTick = onTick;
    this.onFinish = onFinish;
    this.now = now;
    this.mode = 'focus';
    this.remaining = MODES.focus.minutes * 60_000;
    this.endsAt = null;
    this.cardId = null;
    this._interval = null;
  }

  get running() {
    return this.endsAt !== null;
  }

  setMode(mode) {
    if (!MODES[mode]) return;
    this.pause();
    this.mode = mode;
    this.remaining = MODES[mode].minutes * 60_000;
    this.onTick(this);
  }

  start(cardId = this.cardId) {
    if (this.running) return;
    this.cardId = cardId;
    this.endsAt = this.now() + this.remaining;
    this._interval = setInterval(() => this.tick(), 250);
    this.onTick(this);
  }

  pause() {
    if (!this.running) return;
    this.remaining = Math.max(0, this.endsAt - this.now());
    this.endsAt = null;
    clearInterval(this._interval);
    this.onTick(this);
  }

  reset() {
    this.setMode(this.mode);
  }

  timeLeft() {
    return this.running ? Math.max(0, this.endsAt - this.now()) : this.remaining;
  }

  tick() {
    if (this.running && this.timeLeft() <= 0) {
      clearInterval(this._interval);
      this.endsAt = null;
      const finished = { mode: this.mode, cardId: this.cardId };
      this.remaining = MODES[this.mode].minutes * 60_000;
      this.onFinish(finished);
    }
    this.onTick(this);
  }
}
