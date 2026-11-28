import { useEffect, useState } from "react";
import { ArrowLeft, Flame, Target, Trophy, User } from "lucide-react";
import { Link } from "react-router-dom";
import Loader from "@/components/loader/Loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import "./ProfilePage.css";

interface Completion {
  id: number;
  date: string | null;
  guesses: number | null;
  timeSeconds: number | null;
}

interface Profile {
  displayName: string;
  username: string | null;
  profilePicture: string | null;
  stats: {
    wins: number;
    streak: number;
    bestStreak: number;
  };
  completions: Completion[];
  nextCursor: number | null;
}

const completionDate = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function formatCompletionTime(time: number) {
  const seconds = Math.floor(time);
  const hours = Math.floor(seconds / 3600);
  const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const remainingSeconds = String(seconds % 60).padStart(2, "0");

  return `${hours}:${minutes}:${remainingSeconds}`;
}

function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [request, setRequest] = useState<{ before: number | null }>({
    before: null,
  });
  const [status, setStatus] = useState<
    "loading" | "ready" | "signedOut" | "error"
  >("loading");
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { before } = request;

    async function fetchProfile() {
      try {
        const response = await fetch(
          before === null ? "/api/profile" : `/api/profile?before=${before}`,
          { credentials: "include", signal: controller.signal }
        );

        if (controller.signal.aborted) return;

        if (response.status === 401) {
          setProfile(null);
          setStatus("signedOut");
          return;
        }
        if (!response.ok) throw new Error("Failed to load profile");

        const data: Profile = await response.json();
        if (controller.signal.aborted) return;

        setProfile((previous) => ({
          ...data,
          completions:
            before !== null && previous
              ? [...previous.completions, ...data.completions]
              : data.completions,
        }));
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }

    fetchProfile();
    return () => controller.abort();
  }, [request]);

  const loadPage = (before: number | null) => {
    setStatus("loading");
    setRequest({ before });
  };

  const errorMessage = (
    <div className="flex flex-wrap items-center gap-3">
      <p role="alert" className="text-sm text-muted-foreground">
        {profile
          ? "Couldn’t load more completions."
          : "Couldn’t load your profile."}
      </p>
      <Button variant="outline" onClick={() => loadPage(request.before)}>
        Try again
      </Button>
    </div>
  );

  if (!profile) {
    return (
      <main className="ProfilePage">
        <Card className="space-y-3 p-6">
          <h1 className="text-xl font-semibold">Profile</h1>
          {status === "signedOut" ? (
            <>
              <p className="text-sm text-muted-foreground">
                Log in to see your completion history.
              </p>
              <Button asChild>
                <Link to="/login">Log in</Link>
              </Button>
            </>
          ) : status === "error" ? (
            errorMessage
          ) : (
            <div role="status">
              <Loader />
            </div>
          )}
        </Card>
      </main>
    );
  }

  const stats = [
    { label: "Wins", value: profile.stats.wins, Icon: Trophy },
    { label: "Streak", value: profile.stats.streak, Icon: Flame },
    { label: "Best streak", value: profile.stats.bestStreak, Icon: Target },
  ];

  return (
    <main className="ProfilePage">
      <Link
        to="/"
        className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to game
      </Link>

      <header className="profile-heading">
        <div className="profile-avatar bg-muted text-muted-foreground">
          {profile.profilePicture && !avatarFailed ? (
            <img
              src={profile.profilePicture}
              alt=""
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <User className="h-6 w-6" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 break-words">
          <h1 className="text-2xl font-bold tracking-tight">
            {profile.displayName || profile.username || "Profile"}
          </h1>
          {profile.username && profile.username !== profile.displayName && (
            <p className="mt-1 text-sm text-muted-foreground">
              @{profile.username}
            </p>
          )}
        </div>
      </header>

      <dl className="profile-stats">
        {stats.map(({ label, value, Icon }) => (
          <Card key={label} className="min-w-0 p-3 sm:p-4">
            <dt className="flex items-center justify-between gap-1 text-xs font-medium sm:text-sm">
              {label}
              <Icon
                className="hidden h-4 w-4 text-muted-foreground sm:block"
                aria-hidden="true"
              />
            </dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
          </Card>
        ))}
      </dl>

      <section aria-labelledby="completion-history">
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <h2 id="completion-history" className="text-lg font-semibold">
              Completion history
            </h2>
          </CardHeader>
          <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
            {profile.completions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Your completed puzzles will appear here.
              </p>
            ) : (
              <Table
                aria-labelledby="completion-history"
                className="text-card-foreground [&_tr]:border-border"
              >
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Date</TableHead>
                    <TableHead scope="col" className="text-right">
                      Guesses
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Time
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {profile.completions.map(
                    ({ id, date, guesses, timeSeconds }) => (
                      <TableRow key={id} className="tabular-nums">
                        <TableCell className="whitespace-nowrap">
                          {date ? (
                            <time dateTime={date}>
                              {completionDate.format(new Date(date))}
                            </time>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {guesses ?? "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {timeSeconds === null
                            ? "—"
                            : formatCompletionTime(timeSeconds)}
                        </TableCell>
                      </TableRow>
                    )
                  )}
                </TableBody>
              </Table>
            )}
            {profile.nextCursor !== null && (
              <div className="mt-4">
                {status === "error" ? (
                  errorMessage
                ) : (
                  <Button
                    variant="outline"
                    disabled={status === "loading"}
                    onClick={() => loadPage(profile.nextCursor)}
                  >
                    {status === "loading" ? "Loading…" : "Show older completions"}
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}

export default ProfilePage;
