import "./HomePage.css";
import { Play, Terminal } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useSound } from "@/components/sound/SoundContext";

function Home({ hasPlayed }: { hasPlayed: boolean }) {
  const { playSound } = useSound();

  return (
    <main className="terminal-page menu-page">
      <section className="terminal-frame" aria-labelledby="menu-title">
        <header className="terminal-bar">
          <p className="terminal-bar-label">
            <Terminal size={16} aria-hidden="true" />
            Game
          </p>
          <span className="menu-vents" aria-hidden="true" />
        </header>
        <div className="crt-display crt-boot menu-display">
          <div className="menu-copy">
            <h1 id="menu-title" tabIndex={-1}>
              Guess the word
            </h1>
            <p>Ask yes/no questions to uncover the mystery word of the day.</p>
          </div>
          <div className="menu-illustration" aria-hidden="true">
            <span>?</span>
          </div>
        </div>
        <div className="menu-controls">
          <Button asChild size="lg" className="h-12 gap-2 text-base">
            <Link to="/play" onClick={() => playSound("start")}>
              <Play size={17} fill="currentColor" aria-hidden="true" />
              {hasPlayed ? "Return to puzzle" : "Start game"}
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}

export default Home;
