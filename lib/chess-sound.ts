// Browser-only sound effects. Nothing is sent to the server.
type Cue = "move" | "capture" | "castle";
type GameSound = Cue | "check" | "promotion" | "win" | "loss" | "draw";

let context: AudioContext | undefined;
let output: GainNode | undefined;
let loading: Promise<void> | undefined;
let enabled = true;
const clips: Partial<Record<Cue, AudioBuffer>> = {};

export function setChessSoundEnabled(value: boolean) {
  enabled = value;
  if (output && context) {
    output.gain.setValueAtTime(value ? 0.8 : 0, context.currentTime);
  }
  if (value) unlockChessSound();
}

// Call directly from a click, touch or keypress to comply with autoplay rules.
export function unlockChessSound() {
  if (!enabled || typeof window === "undefined" || !window.AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      output = context.createGain();
      output.gain.value = enabled ? 0.8 : 0;
      output.connect(context.destination);
    }
    const ctx = context;
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    if (!loading) {
      loading = Promise.all(
        (["move", "capture", "castle"] as const).map(async (cue) => {
          const response = await fetch("/sounds/" + cue + ".wav");
          if (!response.ok) throw new Error("Sound asset unavailable");
          clips[cue] = await ctx.decodeAudioData(await response.arrayBuffer());
        })
      ).then(() => {}).catch(() => { loading = undefined; });
    }
  } catch {
    // Sound is optional and must never interrupt gameplay.
  }
}

export function playChessSound(sound: GameSound) {
  const ctx = context;
  const gain = output;
  if (!enabled || !ctx || !gain || ctx.state !== "running") return;

  function play(cue: Cue, time: number, rate = 1, volume = 1) {
    const clip = clips[cue];
    if (!clip || !ctx || !gain) return;
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    source.buffer = clip;
    source.playbackRate.value = rate;
    level.gain.value = volume;
    source.connect(level);
    level.connect(gain);
    source.start(time);
    source.onended = () => { source.disconnect(); level.disconnect(); };
  }

  void (loading ?? Promise.resolve()).then(() => {
    if (!enabled || ctx.state !== "running") return;
    const t = ctx.currentTime + 0.005;
    switch (sound) {
      case "check":
        play("move", t, 1.4);
        play("move", t + 0.14, 1.65, 0.75);
        break;
      case "promotion":
        play("castle", t, 1.2);
        break;
      case "win":
        play("move", t, 1.15);
        play("castle", t + 0.16, 1.3);
        break;
      case "loss":
        play("capture", t, 0.72);
        break;
      case "draw":
        play("castle", t, 0.8, 0.75);
        break;
      default:
        play(sound, t);
    }
  }).catch(() => {});
}
