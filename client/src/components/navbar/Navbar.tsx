import { useState, useEffect } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { User, LogOut, ChevronDown, BookOpen, Trophy, Volume2, VolumeX } from "lucide-react";
import { Link, NavLink, useMatch } from "react-router-dom";
import { useSound } from "@/components/sound/SoundContext";

import "./Navbar.css";

interface StoredDateInfo {
  formattedDate: string;
  serverTimestamp: string;
}

interface NavbarProps {
  isAuthenticated: boolean | null;
  onAuthStatus: (isAuthenticated: boolean) => void;
}

function Navbar({ isAuthenticated, onAuthStatus }: NavbarProps) {
  const isPlaying = useMatch("/play") !== null;
  const { soundEnabled, toggleSound, playSound } = useSound();
  const [currentDate, setCurrentDate] = useState(() => {
    const storedDateInfo = localStorage.getItem("dateInfo");
    return storedDateInfo ? JSON.parse(storedDateInfo).formattedDate : "";
  });

  const showAccount =
    isAuthenticated ?? (localStorage.getItem("isAuthenticated") === "true");

  const [displayName, setDisplayName] = useState<string>(() => {
    return localStorage.getItem("displayName") || "";
  });

  const [profilePicture, setProfilePicture] = useState<string>(() => {
    return localStorage.getItem("profilePicture") || "";
  });

  const checkAuthStatus = async () => {
    try {
      const response = await fetch(`/api/profile/navbar`, {
        credentials: "include",
      });

      const data = await response.json();
      setDisplayName(data.username);
      setProfilePicture(data.profilePicture);
      onAuthStatus(Boolean(data.isAuthenticated));

      localStorage.setItem(
        "isAuthenticated",
        data.isAuthenticated ? "true" : "false"
      );
      localStorage.setItem("displayName", data.username || "");
      localStorage.setItem("profilePicture", data.profilePicture || "");
    } catch (err) {
      console.error("Failed to fetch profile details: ", err);
      onAuthStatus(false);
      localStorage.removeItem("isAuthenticated");
      localStorage.removeItem("displayName");
      localStorage.removeItem("profilePicture");
    }
  };

  const redirectUser = (url: string) => {
    location.href = url;
  };

  useEffect(() => {
    checkAuthStatus();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const fetchAndUpdateDate = async () => {
      try {
        const response = await fetch("/api/game/datetime", {
          credentials: "include",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Failed to fetch the game date");
        const { currentDate: serverTimestamp } = await response.json();
        if (controller.signal.aborted) return;

        const formattedDate = new Date(serverTimestamp).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        });
        const dateInfo: StoredDateInfo = { formattedDate, serverTimestamp };
        setCurrentDate(formattedDate);
        localStorage.setItem("dateInfo", JSON.stringify(dateInfo));
      } catch (error) {
        if (!controller.signal.aborted) console.error("Error fetching date:", error);
      }
    };

    fetchAndUpdateDate();
    return () => controller.abort();
  }, [isPlaying]);

  return (
    <header className="navbar">
      <Link className="navbar-brand" to="/" aria-label="Guess the Word menu" onClick={() => playSound("select")}>
        <span className="navbar-mark" aria-hidden="true" />
        guess the word
      </Link>
      <p className="navbar-date">{currentDate}</p>
      <nav className="navbar-actions" aria-label="Main navigation">
        <NavLink className="navbar-link navbar-console-key" to="/how-to-play" onClick={() => playSound("select")}>
          <BookOpen size={15} aria-hidden="true" />
          How to play
        </NavLink>
        <NavLink className="navbar-link navbar-console-key" to="/stats" onClick={() => playSound("select")}>
          <Trophy size={15} aria-hidden="true" />
          Stats
        </NavLink>
        <button
          type="button"
          className="navbar-link navbar-console-key"
          aria-label="Game sounds"
          aria-pressed={soundEnabled}
          title={soundEnabled ? "Mute game sounds" : "Enable game sounds"}
          onClick={toggleSound}
        >
          {soundEnabled ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
        </button>
        {showAccount ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="navbar-account"
                aria-label="Account menu"
              >
                {profilePicture ? (
                  <img src={profilePicture} alt="" />
                ) : (
                  <User className="size-4" aria-hidden="true" />
                )}
                <ChevronDown className="size-4" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {displayName && (
                <p className="max-w-48 truncate px-2 py-1.5 text-sm text-muted-foreground">
                  {displayName}
                </p>
              )}
              <DropdownMenuGroup>
                <DropdownMenuItem
                  className="cursor-pointer"
                  asChild
                >
                  <Link to="/profile">
                    <User className="mr-2 h-4 w-4" />
                    <span>Profile</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() => redirectUser(`/auth/logout`)}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Link to="/login" className="navbar-link navbar-account">
            Log in
          </Link>
        )}
      </nav>
    </header>
  );
}

export default Navbar;
