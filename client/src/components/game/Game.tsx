import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { Clock, Hash, Keyboard, Terminal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Confetti from "react-confetti";
import "./Game.css";

type QuestionTurn = {
  question: string;
  reply: string;
  failed: boolean;
};

const starterQuestion = "Is it alive?";
const questionError = "Couldn't get a reply. Try asking again.";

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
  const [questionTurns, setQuestionTurns] = useState<QuestionTurn[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [guess, setGuess] = useState("");
  const [guessFeedback, setGuessFeedback] = useState("");
  const [guesses, setGuesses] = useState(0);
  const [time, setTime] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [solvedWord, setSolvedWord] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  const [shake, setShake] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [serverDate, setServerDate] = useState("");
  const [isGemini, setIsGemini] = useState(true);
  const [showGuessInput, setShowGuessInput] = useState(false);
  const questionInput = useRef<HTMLInputElement>(null);
  const questionRequest = useRef<AbortController | null>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const followTranscript = useRef(true);
  const makeGuessButton = useRef<HTMLButtonElement>(null);
  const loadedDate = useRef("");
  const questionLocked = isLoading || isGameOver;
  const canAsk = !questionLocked && !pendingQuestion && question.trim().length > 0;
  const displayedTurns = pendingQuestion
    ? [...questionTurns, { question: pendingQuestion, reply: "Thinking…", failed: false }]
    : questionTurns;

  const resetGame = useCallback(() => {
    setQuestion("");
    setQuestionTurns([]);
    setGuess("");
    setGuesses(0);
    setTime(0);
    setIsGameOver(false);
    setSolvedWord("");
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
      questionTurns,
    };
    localStorage.setItem("gameState", JSON.stringify(gameState));
  }, [guesses, time, isGameOver, solvedWord, serverDate, showGuessInput, questionTurns]);

  useEffect(() => {
    if (!isPlaying) return;
    const controller = new AbortController();
    setIsLoading(true);

    const loadGameState = async () => {
      const currentDate = await fetchGameDate(controller.signal);
      if (controller.signal.aborted) return;

      if (loadedDate.current !== currentDate) {
        questionRequest.current?.abort();
        questionRequest.current = null;
        setPendingQuestion("");
        followTranscript.current = true;
        loadedDate.current = currentDate;
        setServerDate(currentDate);

        try {
          const saved = JSON.parse(localStorage.getItem("gameState") ?? "null");
          if (
            saved &&
            new Date(saved.savedDate).toDateString() === new Date(currentDate).toDateString()
          ) {
            const savedTurns: unknown = saved.questionTurns;
            setGuesses(saved.guesses);
            setTime(saved.time);
            setIsGameOver(saved.isGameOver);
            setSolvedWord(saved.solvedWord);
            setShowGuessInput(saved.showGuessInput ?? false);
            setQuestionTurns(
              Array.isArray(savedTurns)
                ? savedTurns.filter((turn): turn is QuestionTurn =>
                    typeof turn?.question === "string" &&
                    typeof turn.reply === "string" &&
                    typeof turn.failed === "boolean"
                  )
                : []
            );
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

  useEffect(() => () => questionRequest.current?.abort(), []);

  useLayoutEffect(() => {
    const log = transcript.current;
    if (isPlaying && log && followTranscript.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [isPlaying, pendingQuestion, questionTurns]);

  const handleQuestionSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canAsk || questionRequest.current) return;

    const submittedQuestion = question.trim();
    const request = new AbortController();
    questionRequest.current = request;
    followTranscript.current = true;
    setPendingQuestion(submittedQuestion);
    setQuestion("");
    questionInput.current?.focus({ preventScroll: true });
    const endpoint = isGemini ? "/api/game/askGemini" : "/api/game/ask";
    let reply = questionError;
    let answered = false;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ question: submittedQuestion }),
        credentials: "include",
        signal: request.signal,
      });
      const data = await response.json();
      if (response.ok && typeof data?.answer === "string" && data.answer.trim()) {
        reply = data.answer;
        answered = true;
      } else if (!response.ok && typeof data?.error === "string" && data.error.trim()) {
        reply = data.error;
      }
    } catch (error) {
      if (!request.signal.aborted) console.error("Error asking a question:", error);
    }

    if (request.signal.aborted) return;
    questionRequest.current = null;
    setPendingQuestion("");
    setQuestionTurns((turns) => [
      ...turns,
      { question: submittedQuestion, reply, failed: !answered },
    ]);
    if (answered) {
      setGuesses((prevGuesses) => prevGuesses + 1);
    } else {
      setQuestion((draft) => draft || submittedQuestion);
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
            <h2 id="question-title">
              <Terminal size={17} aria-hidden="true" />
              Ask a question
            </h2>
            <fieldset className="question-models" disabled={questionLocked || !!pendingQuestion}>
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

          <div className="question-console crt-display">
            <div
              ref={transcript}
              className="question-transcript"
              role="log"
              aria-label="Questions and replies"
              aria-relevant="additions text"
              tabIndex={displayedTurns.length > 0 ? 0 : undefined}
              onScroll={(e) => {
                const log = e.currentTarget;
                followTranscript.current = log.scrollHeight - log.scrollTop - log.clientHeight <= 8;
              }}
            >
              {displayedTurns.length > 0 && (
                <ol className="question-turns">
                  {displayedTurns.map((turn, index) => (
                    <li className="question-turn" key={index}>
                      <p className="question-line">
                        <span className="question-prompt" aria-hidden="true">&gt;</span>
                        <span><span className="sr-only">You: </span>{turn.question}</span>
                      </p>
                      <p
                        className="question-line question-answer"
                        data-pending={!!pendingQuestion && index === questionTurns.length}
                      >
                        {turn.failed ? (
                          <span className="question-prompt">
                            <span aria-hidden="true">!</span><span className="sr-only">Error: </span>
                          </span>
                        ) : <span className="question-prompt">AI</span>}
                        <span>{turn.reply}</span>
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {!questionLocked && displayedTurns.length === 0 && (
              <div className="question-starter">
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto min-h-11 whitespace-normal"
                  onClick={() => {
                    setQuestion(starterQuestion);
                    questionInput.current?.focus({ preventScroll: true });
                  }}
                >
                  Try “{starterQuestion}”
                </Button>
              </div>
            )}

            <form onSubmit={handleQuestionSubmit} className="question-form">
              <span className="question-prompt" aria-hidden="true">&gt;</span>
              <Input
                ref={questionInput}
                type="text"
                aria-label="Yes or no question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={isGameOver ? "Puzzle solved" : "Ask a question…"}
                className="h-11 min-w-0 border-transparent bg-transparent px-0 text-base"
                disabled={questionLocked}
                enterKeyHint="send"
                maxLength={64}
                autoComplete="off"
              />
              <Button type="submit" className="h-11" disabled={!canAsk}>
                Ask
              </Button>
            </form>
          </div>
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
