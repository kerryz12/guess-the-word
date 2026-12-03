import { useState, useEffect } from "react";
import { Trophy } from "lucide-react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import Loader from "../loader/Loader";
import "./Leaderboard.css";

interface CompletionTime {
  hours?: number;
  minutes?: number;
  seconds?: number;
}

interface LeaderboardEntry {
  username: string;
  profile_picture: string | null;
  guesses: number;
  time: CompletionTime | null;
}

function formatTime(time: CompletionTime | null) {
  const hours = time?.hours ?? 0;
  const minutes = String(time?.minutes ?? 0).padStart(2, "0");
  const seconds = String(time?.seconds ?? 0).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

const Leaderboard = () => {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const fetchLeaderboard = async () => {
      try {
        const response = await fetch("/api/stats/leaderboard", {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Failed to fetch leaderboard data");
        const data = await response.json();
        if (!controller.signal.aborted) setEntries(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };

    fetchLeaderboard();
    return () => controller.abort();
  }, []);

  return (
    <section className="terminal-frame leaderboard-container" aria-labelledby="leaderboard-title">
      <header className="terminal-bar">
        <h2 id="leaderboard-title" className="terminal-bar-label">
          <Trophy size={16} aria-hidden="true" />
          Today's leaderboard
        </h2>
      </header>
      <div className="crt-display leaderboard-rows-container">
        {failed ? (
          <p className="leaderboard-message" role="alert">Couldn't load the leaderboard.</p>
        ) : !entries ? (
          <div role="status"><Loader /></div>
        ) : entries.length === 0 ? (
          <p className="leaderboard-message">No one has solved today's puzzle yet.</p>
        ) : (
          <Table aria-labelledby="leaderboard-title">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Rank</TableHead>
                <TableHead scope="col">Player</TableHead>
                <TableHead scope="col">Guesses</TableHead>
                <TableHead scope="col">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry, index) => (
                <TableRow key={index}>
                  <TableCell>{index + 1}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {entry.profile_picture && (
                        <img
                          src={entry.profile_picture}
                          alt=""
                          className="size-6 shrink-0"
                        />
                      )}
                      {entry.username}
                    </div>
                  </TableCell>
                  <TableCell>{entry.guesses}</TableCell>
                  <TableCell>{formatTime(entry.time)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </section>
  );
};

export default Leaderboard;
