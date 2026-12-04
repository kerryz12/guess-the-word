import { BookOpen, Keyboard, MessageSquare, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useSound } from "@/components/sound/SoundContext";
import "./HowToPlay.css";

const HowToPlay = ({ returnToGame }: { returnToGame: boolean }) => {
  const { playSound } = useSound();

  return (
    <main className="terminal-page">
      <header className="terminal-page-heading">
        <h1 tabIndex={-1}>How to play</h1>
        <Button asChild variant="outline">
          <Link to={returnToGame ? "/play" : "/"} onClick={() => playSound("select")}>
            {returnToGame ? "Back to puzzle" : "Back to menu"}
          </Link>
        </Button>
      </header>

      <section className="terminal-frame" aria-labelledby="manual-title">
        <header className="terminal-bar">
          <h2 id="manual-title" className="terminal-bar-label">
            <BookOpen size={16} aria-hidden="true" />
            Game manual
          </h2>
        </header>

        <div className="terminal-page-body">
          <div className="manual-step">
            <h3><MessageSquare size={18} aria-hidden="true" /> Ask a yes/no question</h3>
            <p>Type one yes/no question at a time and press <strong>Ask</strong>. Use the replies to narrow down the mystery word.</p>
            <div className="crt-display manual-example">
              <p><span aria-hidden="true">&gt;</span> Can you hold it?</p>
              <p><span aria-hidden="true">&lt;</span> Yes.</p>
            </div>
          </div>

          <div className="manual-step">
            <h3><Keyboard size={18} aria-hidden="true" /> Guess the mystery word</h3>
            <p>
              Choose <strong>Make your guess</strong>, type the word, then press <strong>Submit guess</strong>.
              A wrong guess clears the field so you can try again. Choose <strong>Ask instead</strong> to return to your clues.
            </p>
          </div>

          <div className="manual-footer">
            <p>A new word unlocks every day at 00:00 UTC.</p>
            {!returnToGame && (
              <Button asChild className="h-11 gap-2">
                <Link to="/play" onClick={() => playSound("start")}>
                  <Play size={16} fill="currentColor" aria-hidden="true" />
                  Play daily puzzle
                </Link>
              </Button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
};

export default HowToPlay;
