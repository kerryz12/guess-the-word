import React, { useState, useEffect, useCallback, useRef } from "react";
import { Clock, Hash, Keyboard, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Confetti from "react-confetti";
import "./Game.css";

const Game = () => {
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
  const [jump, setJump] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingReply, setLoadingReply] = useState(false);
  const [serverDate, setServerDate] = useState("");
  const [isGemini, setIsGemini] = useState(false);
  const [showGuessInput, setShowGuessInput] = useState(false);
  const makeGuessButton = useRef<HTMLButtonElement>(null);

  const fetchServerDateTime = async () => {
    try {
      const response = await fetch("/api/game/datetime", {
        credentials: "include",
      });
      const data = await response.json();
      return {
        currentDate: data.currentDate,
        serverTime: data.serverTime,
      };
    } catch (error) {
      console.error("Error fetching server date/time:", error);
      return {
        currentDate: new Date().toDateString(),
        serverTime: Math.floor(Date.now() / 1000),
      };
    }
  };

  const resetGame = useCallback(() => {
    setGuesses(0);
    setTime(0);
    setIsGameOver(false);
    setSolvedWord("");
    setAnswer("");
    setGuessFeedback("");
    setShowGuessInput(false);
    localStorage.removeItem("gameState");
  }, []);

  const saveGameState = useCallback(async () => {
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
  }, [guesses, time, isGameOver, solvedWord, showGuessInput]);

  const loadGameState = useCallback(async () => {
    const gameState = localStorage.getItem("gameState");
    const { currentDate } = await fetchServerDateTime();
    setServerDate(currentDate);

    if (gameState) {
      const {
        guesses,
        time,
        isGameOver,
        solvedWord,
        savedDate,
        showGuessInput,
      } = JSON.parse(gameState);

      const today = new Date(currentDate);
      const yesterday = new Date(currentDate);
      yesterday.setDate(yesterday.getDate() - 1);

      const lastPlayed = new Date(savedDate);

      if (today.toDateString() !== lastPlayed.toDateString()) {
        resetGame();
      } else {
        setGuesses(guesses);
        setTime(time);
        setIsGameOver(isGameOver);
        setSolvedWord(solvedWord);
        setShowGuessInput(showGuessInput || false);
      }
    }

    setIsLoading(false);
  }, [resetGame]);

  useEffect(() => {
    loadGameState();
  }, [loadGameState]);

  useEffect(() => {
    if (!isLoading) {
      saveGameState();
    }
  }, [isLoading, saveGameState]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (!isGameOver && !isLoading) {
      timer = setInterval(() => {
        setTime((prevTime) => {
          const newTime = prevTime + 1;
          return newTime;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isGameOver, isLoading]);

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
        setJump(true);
        setGuess("");
        setTimeout(() => setShowConfetti(false), 10000);
        setTimeout(() => setJump(false), 2000);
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
    <div className="game-container">
      {showConfetti && (
        <Confetti
          className="game-confetti"
          colors={["#8c8c8c", "#b3b3b3", "#d9d9d9", "#ffffff"]}
          style={{ position: "fixed" }}
        />
      )}

      <header className="game-header">
        <div>
          <h1>Daily puzzle</h1>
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

      <section className="mystery-panel" aria-labelledby="mystery-title">
        <header className="mystery-header">
          <h2 id="mystery-title">Mystery word</h2>
          <p className="mystery-status" data-solved={isGameOver}>
            {isGameOver ? "Solved" : "Unsolved"}
          </p>
        </header>

        <div className="mystery-screen">
          <div className="mystery-screen-content">
            <p
              className={`mystery-word ${shake ? "shake" : ""} ${jump ? "jump" : ""}`}
              data-solved={isGameOver}
              aria-hidden={!isGameOver}
            >
              {isGameOver ? solvedWord : "?"}
            </p>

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
                  <Button type="submit" className="h-11">
                    Guess
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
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
                  className="h-11 gap-2"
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
        </div>
      </section>

      <section className="question-panel" aria-labelledby="question-title">
        <header className="question-header">
          <h2 id="question-title">Ask a question</h2>
          <fieldset className="question-models">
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

        <div className="question-reply" data-empty={!answer || loadingReply}>
          <span aria-hidden="true">&gt;</span>
          <p role="status">
            {loadingReply
              ? "Waiting for a reply…"
              : answer || "Replies will appear here."}
          </p>
        </div>

        <form onSubmit={handleQuestionSubmit} className="question-form">
          <Input
            type="text"
            aria-label="Yes or no question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Can you hold it?"
            className="h-11 min-w-0 text-base"
            disabled={isGameOver}
            maxLength={64}
          />
          <Button type="submit" className="h-11 px-6" disabled={isGameOver}>
            Ask
          </Button>
        </form>
      </section>
    </div>
  );
};

export default Game;
