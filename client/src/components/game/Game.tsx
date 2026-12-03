import React, { useState, useEffect, useCallback, useRef } from "react";
import { Clock, Hash, Keyboard, Terminal, X } from "lucide-react";
import capybara from "@/assets/capybara.png";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Confetti from "react-confetti";
import "./Game.css";

async function fetchGameDate(signal: AbortSignal) {
  try {
    const response = await fetch("/api/game/datetime", {
      credentials: "include",
      signal,
    });
    if (!response.ok) throw new Error("Failed to fetch the game date");
    const { currentDate } = await response.json();
    if (typeof currentDate !== "string" || Number.isNaN(Date.parse(currentDate))) {
      throw new Error("Invalid game date");
    }
    return currentDate;
  } catch (error) {
    if (!signal.aborted) console.error("Error fetching server date/time:", error);
    return new Date().toDateString();
  }
}

const Game = ({ isPlaying }: { isPlaying: boolean }) => {
  const [question, setQuestion] = useState("");
  const [guess, setGuess] = useState("");
  const [answer, setAnswer] = useState("");
  const [guessFeedback, setGuessFeedback] = useState("");
  const [guesses, setGuesses] = useState(0);
  const [time, setTime] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [solvedWord, setSolvedWord] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  const [shake, setShake] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingReply, setLoadingReply] = useState(false);
  const [serverDate, setServerDate] = useState("");
  const [isGemini, setIsGemini] = useState(true);
  const [showGuessInput, setShowGuessInput] = useState(false);
  const questionInput = useRef<HTMLInputElement>(null);
  const questionPending = useRef(false);
  const restoreQuestionFocus = useRef(false);
  const makeGuessButton = useRef<HTMLButtonElement>(null);
  const loadedDate = useRef("");
  const questionLocked = isLoading || isGameOver || loadingReply;

  const resetGame = useCallback(() => {
    setQuestion("");
    setGuess("");
    setGuesses(0);
    setTime(0);
    setIsGameOver(false);
    setSolvedWord("");
    setAnswer("");
    setGuessFeedback("");
    setShowGuessInput(false);
    localStorage.removeItem("gameState");
  }, []);

  const saveGameState = useCallback(() => {
    const gameState = {
      guesses,
      time,
      isGameOver,
      solvedWord,
      savedDate: serverDate,
      lastSolvedDate: serverDate,
      showGuessInput,
    };
    localStorage.setItem("gameState", JSON.stringify(gameState));
  }, [guesses, time, isGameOver, solvedWord, serverDate, showGuessInput]);

  useEffect(() => {
    if (!isPlaying) return;
    const controller = new AbortController();
    setIsLoading(true);

    const loadGameState = async () => {
      const currentDate = await fetchGameDate(controller.signal);
      if (controller.signal.aborted) return;

      if (loadedDate.current !== currentDate) {
        loadedDate.current = currentDate;
        setServerDate(currentDate);

        try {
          const saved = JSON.parse(localStorage.getItem("gameState") ?? "null");
          if (
            saved &&
            new Date(saved.savedDate).toDateString() === new Date(currentDate).toDateString()
          ) {
            setGuesses(saved.guesses);
            setTime(saved.time);
            setIsGameOver(saved.isGameOver);
            setSolvedWord(saved.solvedWord);
            setShowGuessInput(saved.showGuessInput ?? false);
          } else {
            resetGame();
          }
        } catch {
          resetGame();
        }
      }

      setIsLoading(false);
    };

    loadGameState();
    return () => controller.abort();
  }, [isPlaying, resetGame]);

  useEffect(() => {
    if (!isLoading) {
      saveGameState();
    }
  }, [isLoading, saveGameState]);

  useEffect(() => {
    if (!isPlaying || isGameOver || isLoading) return;
    const timer = window.setInterval(() => setTime((prevTime) => prevTime + 1), 1000);
    return () => clearInterval(timer);
  }, [isPlaying, isGameOver, isLoading]);

  useEffect(() => {
    if (loadingReply || !restoreQuestionFocus.current) return;
    restoreQuestionFocus.current = false;
    if (isPlaying && !questionLocked && document.activeElement === document.body) {
      questionInput.current?.focus({ preventScroll: true });
    }
  }, [isPlaying, loadingReply, questionLocked]);

  const handleQuestionSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (questionLocked || questionPending.current) return;

    questionPending.current = true;
    restoreQuestionFocus.current = e.currentTarget.contains(document.activeElement);
    setLoadingReply(true);
    const endpoint = isGemini ? "/api/game/askGemini" : "/api/game/ask";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question }),
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) {
        setAnswer(
          data.error || "An error occurred while processing your request"
        );
        return;
      }
      setAnswer(data.answer);
      setGuesses((prevGuesses) => prevGuesses + 1);
      setQuestion("");
    } catch (error) {
      console.error("Error:", error);
      setAnswer("An error occurred while processing your request");
    } finally {
      questionPending.current = false;
      setLoadingReply(false);
    }
  };

  const handleGuessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/game/guess", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ guess }),
        credentials: "include",
      });
      const data = await response.json();
      if (data.correct) {
        setGuessFeedback("You guessed the word correctly!");
        setIsGameOver(true);
        setSolvedWord(guess);
        setShowConfetti(
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        );
        setGuess("");
        setTimeout(() => setShowConfetti(false), 10000);
        updateUserStats(guesses + 1);
      } else {
        setGuessFeedback("That's not the correct word. Keep guessing!");
        triggerShake();
      }
      setGuesses((prevGuesses) => prevGuesses + 1);
    } catch (error) {
      console.error("Error:", error);
      setGuessFeedback("An error occurred while processing your guess.");
    }
  };

  const updateUserStats = async (guesses: number) => {
    try {
      const response = await fetch("/api/stats/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          guesses,
          time,
        }),
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to update user stats");
      }
    } catch (error) {
      console.error("Error updating user stats:", error);
    }
  };

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => {
      setShake(false);
      setGuess("");
    }, 600);
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds < 10 ? "0" : ""}${remainingSeconds}`;
  };

  const closeGuessInput = () => {
    setShowGuessInput(false);
    requestAnimationFrame(() => makeGuessButton.current?.focus());
  };

  return (
    <div className="terminal-page game-container">
      {showConfetti && (
        <Confetti
          className="game-confetti"
          colors={["#8c8c8c", "#b3b3b3", "#d9d9d9", "#ffffff"]}
          style={{ position: "fixed" }}
        />
      )}

      <header className="game-header">
        <div>
          <h1 tabIndex={-1}>Daily puzzle</h1>
          <p>Ask yes/no questions to find the mystery word.</p>
        </div>
        <dl className="game-metrics">
          <div className="game-metric">
            <dt>
              Guesses <Hash size={15} aria-hidden="true" />
            </dt>
            <dd>{guesses}</dd>
          </div>
          <div className="game-metric">
            <dt>
              Time <Clock size={15} aria-hidden="true" />
            </dt>
            <dd>{formatTime(time)}</dd>
          </div>
        </dl>
      </header>

      <div className="game-workspace">
        <section className="question-panel" aria-labelledby="question-title">
          <header className="question-header">
            <h2 id="question-title">Ask a question</h2>
            <fieldset className="question-models" disabled={questionLocked}>
              <legend className="sr-only">Answering model</legend>
              <label>
                <input
                  className="sr-only"
                  type="radio"
                  name="answering-model"
                  checked={!isGemini}
                  onChange={() => setIsGemini(false)}
                />
                <span>Groq</span>
              </label>
              <label>
                <input
                  className="sr-only"
                  type="radio"
                  name="answering-model"
                  checked={isGemini}
                  onChange={() => setIsGemini(true)}
                />
                <span>Gemini</span>
              </label>
            </fieldset>
          </header>

          <form onSubmit={handleQuestionSubmit} className="question-form">
            <Input
              ref={questionInput}
              type="text"
              aria-label="Yes or no question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Is it alive?"
              className="h-11 min-w-0 text-base"
              disabled={questionLocked}
              maxLength={64}
            />
            <Button
              type="submit"
              className="h-11"
              disabled={questionLocked}
            >
              {loadingReply ? "Waiting" : "Ask"}
            </Button>
          </form>

          <section className="question-reply crt-display" aria-labelledby="reply-title">
            <h3 id="reply-title" className="question-reply-title">
              <Terminal size={15} aria-hidden="true" />
              Reply
            </h3>
            <div className="question-reply-body">
              <div className="question-reply-mascot" aria-hidden="true">
                <img src={capybara} alt="" width={60} height={48} />
              </div>
              <p className="question-reply-message" data-empty={!answer && !loadingReply} role="status">
                {loadingReply && (
                  <span className="question-reply-loader" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                )}
                <span>
                  {loadingReply ? "Waiting for a reply…" : answer || "Replies will appear here."}
                </span>
              </p>
            </div>
          </section>
        </section>

        <section className="terminal-frame mystery-panel" aria-labelledby="mystery-title">
          <header className="terminal-bar">
            <h2 id="mystery-title">Mystery word</h2>
            <p className="mystery-status" data-solved={isGameOver}>
              {isGameOver ? "Solved" : "Unsolved"}
            </p>
          </header>

          <div className="crt-display crt-boot mystery-screen">
            <p
              key={isGameOver ? "solved" : "unsolved"}
              className={`mystery-word ${shake ? "shake" : ""}`}
              data-solved={isGameOver}
              aria-hidden={!isGameOver}
            >
              <span>{isGameOver ? solvedWord : "?"}</span>
            </p>
          </div>

          <div className="mystery-controls">
            {!isGameOver && (
              showGuessInput ? (
                <form onSubmit={handleGuessSubmit} className="guess-form">
                  <Input
                    type="text"
                    aria-label="Your guess"
                    value={guess}
                    onChange={(e) => setGuess(e.target.value)}
                    placeholder="Enter your guess"
                    className="h-11 min-w-0 text-base"
                    maxLength={16}
                    autoFocus
                  />
                  <Button type="submit" className="h-11" disabled={isLoading}>
                    Guess
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-11"
                    aria-label="Close guess input"
                    onClick={closeGuessInput}
                  >
                    <X size={18} aria-hidden="true" />
                  </Button>
                </form>
              ) : (
                <Button
                  ref={makeGuessButton}
                  type="button"
                  variant="outline"
                  className="h-11 w-full gap-2"
                  disabled={isLoading}
                  onClick={() => setShowGuessInput(true)}
                >
                  <Keyboard size={17} aria-hidden="true" />
                  Make a guess
                </Button>
              )
            )}

            <p className="guess-feedback" role="status">
              {guessFeedback}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Game;
