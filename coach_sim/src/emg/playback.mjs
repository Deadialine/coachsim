/** One source-time clock; IO completion never advances time. No interpolation. */
export class RecordingClock {
  constructor(duration) {
    if (!Number.isFinite(duration) || duration < 0)
      throw Error("Invalid duration");
    this.duration = duration;
    this.time = 0;
    this.speed = 1;
    this.loop = false;
    this.playing = false;
    this.anchor = 0;
  }
  tick(now) {
    if (!Number.isFinite(now)) throw Error("Invalid clock time");
    if (this.playing) {
      this.time += (Math.max(0, now - this.anchor) * this.speed) / 1000;
      if (this.time >= this.duration) {
        if (this.loop && this.duration > 0) this.time %= this.duration;
        else {
          this.time = this.duration;
          this.playing = false;
        }
      }
    }
    this.anchor = now;
    return this.time;
  }
  seek(time, now) {
    if (!Number.isFinite(time)) throw Error("Invalid seek");
    this.time = Math.max(0, Math.min(this.duration, time));
    this.anchor = now;
  }
  play(now) {
    if (this.time >= this.duration) this.time = 0;
    this.anchor = now;
    this.playing = this.duration > 0;
  }
  pause(now) {
    this.tick(now);
    this.playing = false;
  }
  setSpeed(speed, now) {
    if (![0.25, 0.5, 1, 2, 4].includes(speed)) throw Error("Unsupported speed");
    this.tick(now);
    this.speed = speed;
  }
}
