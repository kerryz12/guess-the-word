import "./App.css";

import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  useMatch,
} from "react-router-dom";
import { Navbar, Footer, Game, HowToPlay, PrivacyPolicy, Stats } from "./components";
import { DarkModeProvider } from "./components/darkmodetoggle/DarkModeContext";
import { SoundProvider } from "./components/sound/SoundContext";

import HomePage from "./pages/home/HomePage";
import LoginPage from "./pages/loginpage/LoginPage";
import SignupPage from "./pages/signuppage/SignupPage";
import ProfilePage from "./pages/profilepage/ProfilePage";

function GameRoutes({ isAuthenticated }: { isAuthenticated: boolean | null }) {
  const isPlaying = useMatch("/play") !== null;
  const [hasPlayed, setHasPlayed] = useState(isPlaying);
  const { pathname } = useLocation();
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isPlaying) setHasPlayed(true);
  }, [isPlaying]);

  useEffect(() => {
    content.current
      ?.querySelector<HTMLElement>("main:not([hidden]) h1[tabindex]")
      ?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="site-content" ref={content}>
      {(hasPlayed || isPlaying) && (
        <main hidden={!isPlaying}>
          <Game isPlaying={isPlaying} />
        </main>
      )}
      <Routes>
        <Route path="/" element={<HomePage hasPlayed={hasPlayed} />} />
        <Route path="/play" element={null} />
        <Route path="/how-to-play" element={<HowToPlay returnToGame={hasPlayed} />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy returnToGame={hasPlayed} />} />
        <Route
          path="/stats"
          element={<Stats isAuthenticated={isAuthenticated} returnToGame={hasPlayed} />}
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Routes>
    </div>
  );
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  return (
    <div className="site-shell">
      <DarkModeProvider>
        <SoundProvider>
          <Router>
            <Navbar
              isAuthenticated={isAuthenticated}
              onAuthStatus={setIsAuthenticated}
            />
            <GameRoutes isAuthenticated={isAuthenticated} />
            <Footer />
          </Router>
        </SoundProvider>
      </DarkModeProvider>
    </div>
  );
}

export default App;
