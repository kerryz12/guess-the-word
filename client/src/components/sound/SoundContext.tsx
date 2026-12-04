import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { playGameSound, type GameSound } from "@/lib/gameSounds";

const soundPreferenceKey = "gameSoundEnabled";
const feedbackSounds = new Set<GameSound>(["reply", "incorrect", "solved", "error"]);

type SoundSettings = {
  soundEnabled: boolean;
  toggleSound: () => void;
  playSound: (sound: GameSound) => void;
};

const SoundContext = createContext<SoundSettings | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return window.localStorage.getItem(soundPreferenceKey) !== "false";
    } catch {
      return true;
    }
  });
  const enabled = useRef(soundEnabled);
  const audio = useRef<{ context: AudioContext; submissionEndsAt: number } | null>(null);

  const stopSound = useCallback(() => {
    const player = audio.current;
    audio.current = null;
    if (player) void player.context.close().catch(() => {});
  }, []);

  useEffect(() => stopSound, [stopSound]);

  const playSound = useCallback((sound: GameSound) => {
    if (!enabled.current || typeof window.AudioContext !== "function") return;

    try {
      const player = audio.current ??= { context: new window.AudioContext(), submissionEndsAt: 0 };
      const { context } = player;
      const play = () => {
        if (audio.current !== player) return;
        const after = feedbackSounds.has(sound) ? player.submissionEndsAt : 0;
        const end = playGameSound(context, sound, after);
        if (sound === "ask" || sound === "submitGuess") player.submissionEndsAt = end;
      };

      if (context.state === "running") {
        play();
      } else {
        void context.resume().then(play).catch(() => {});
      }
    } catch {
      return;
    }
  }, []);

  const toggleSound = () => {
    const nextEnabled = !enabled.current;
    enabled.current = nextEnabled;
    setSoundEnabled(nextEnabled);

    if (nextEnabled) {
      playSound("select");
    } else {
      stopSound();
    }

    try {
      window.localStorage.setItem(soundPreferenceKey, String(nextEnabled));
    } catch {
      return;
    }
  };

  return (
    <SoundContext.Provider value={{ soundEnabled, toggleSound, playSound }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound() {
  const settings = useContext(SoundContext);
  if (!settings) throw new Error("useSound must be used within a SoundProvider");
  return settings;
}
