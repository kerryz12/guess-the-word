type Note = [frequency: number, offset: number, duration: number];

type Cue = {
  waveform: OscillatorType;
  volume: number;
  notes: Note[];
};

const cues = {
  select: { waveform: "square", volume: 0.035, notes: [[659, 0, 0.045]] },
  start: {
    waveform: "square",
    volume: 0.045,
    notes: [[262, 0, 0.07], [392, 0.07, 0.07], [523, 0.14, 0.15]],
  },
  enterGuess: {
    waveform: "triangle",
    volume: 0.08,
    notes: [[440, 0, 0.05], [587, 0.05, 0.075]],
  },
  leaveGuess: {
    waveform: "triangle",
    volume: 0.08,
    notes: [[587, 0, 0.05], [440, 0.05, 0.075]],
  },
  ask: {
    waveform: "square",
    volume: 0.04,
    notes: [[523, 0, 0.04], [784, 0.04, 0.06]],
  },
  reply: {
    waveform: "triangle",
    volume: 0.08,
    notes: [[784, 0, 0.065], [1047, 0.065, 0.12]],
  },
  submitGuess: {
    waveform: "square",
    volume: 0.045,
    notes: [[330, 0, 0.05], [494, 0.05, 0.08]],
  },
  incorrect: {
    waveform: "triangle",
    volume: 0.11,
    notes: [[349, 0, 0.09], [247, 0.09, 0.14]],
  },
  error: {
    waveform: "square",
    volume: 0.04,
    notes: [[196, 0, 0.065], [196, 0.1, 0.065]],
  },
  solved: {
    waveform: "square",
    volume: 0.05,
    notes: [[523, 0, 0.09], [659, 0.09, 0.09], [784, 0.18, 0.09], [1047, 0.27, 0.3]],
  },
} satisfies Record<string, Cue>;

export type GameSound = keyof typeof cues;

export function playGameSound(context: AudioContext, sound: GameSound, after = 0) {
  const { waveform, volume, notes } = cues[sound];
  const startTime = Math.max(context.currentTime, after);
  let endTime = startTime;

  for (const [frequency, offset, duration] of notes) {
    const start = startTime + offset;
    const end = start + duration;
    endTime = Math.max(endTime, end);
    const oscillator = context.createOscillator();
    const envelope = context.createGain();

    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + 0.005);
    envelope.gain.exponentialRampToValueAtTime(0.001, end - 0.005);
    envelope.gain.linearRampToValueAtTime(0, end);

    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(end);
  }

  return endTime;
}
