import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Flame, Trophy, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSound } from "@/components/sound/SoundContext";
import Loader from "../loader/Loader";
import Leaderboard from "../leaderboard/Leaderboard";
import "./Stats.css";

interface UserStats {
  wins: number;
  streak: number;
  max_streak: number;
}

interface StatsProps {
  isAuthenticated: boolean | null;
  returnToGame: boolean;
}

const Stats = ({ isAuthenticated, returnToGame }: StatsProps) => {
  const { playSound } = useSound();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    const controller = new AbortController();

    const fetchStats = async () => {
      try {
        const response = await fetch("/api/stats/user", {
          credentials: "include",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Failed to fetch user stats");
        const data = await response.json();
        if (!controller.signal.aborted) setStats(data.stats);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };

    fetchStats();
    return () => controller.abort();
  }, [isAuthenticated]);

  return (
    <main className="terminal-page stats-page">
      <header className="terminal-page-heading">
        <h1 tabIndex={-1}>Stats</h1>
        <Button asChild variant="outline">
          <Link to={returnToGame ? "/play" : "/"} onClick={() => playSound("select")}>
            {returnToGame ? "Back to puzzle" : "Back to menu"}
          </Link>
        </Button>
      </header>

      <section className="terminal-frame" aria-labelledby="records-title">
        <header className="terminal-bar">
          <h2 id="records-title" className="terminal-bar-label">
            <Trophy size={16} aria-hidden="true" />
            Your record
          </h2>
        </header>

        {isAuthenticated === false ? (
          <div className="stats-message">
            <p>Log in to see your stats and today's leaderboard.</p>
            <Button asChild className="h-11">
              <Link to="/login">Log in</Link>
            </Button>
          </div>
        ) : failed ? (
          <p className="stats-message" role="alert">Couldn't load your stats.</p>
        ) : stats ? (
          <dl className="stats-record">
            <div>
              <dt><Trophy size={16} aria-hidden="true" /> Wins</dt>
              <dd>{stats.wins}</dd>
            </div>
            <div>
              <dt><Flame size={16} aria-hidden="true" /> Streak</dt>
              <dd>{stats.streak}</dd>
            </div>
            <div>
              <dt><Target size={16} aria-hidden="true" /> Best streak</dt>
              <dd>{stats.max_streak}</dd>
            </div>
          </dl>
        ) : (
          <div className="stats-message" role="status"><Loader /></div>
        )}
      </section>

      {isAuthenticated && <Leaderboard />}
    </main>
  );
};

export default Stats;
