import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { CornerDownLeft, Keyboard, MessageSquare, Terminal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import "./Game.css";

type QuestionTurn = {
  question: string;
  reply: string;
  failed: boolean;
};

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
  const [animateReveal, setAnimateReveal] = useState(false);
  const [showClues, setShowClues] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [serverDate, setServerDate] = useState("");
  const [isGemini, setIsGemini] = useState(true);
  const [guessMode, setGuessMode] = useState(false);
  const [isGuessPending, setIsGuessPending] = useState(false);
  const promptInput = useRef<HTMLInputElement>(null);
  const shouldFocusPrompt = useRef(false);
  const questionRequest = useRef<AbortController | null>(null);
  const guessRequest = useRef<AbortController | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const followTranscript = useRef(true);
  const loadedDate = useRef("");
  const questionLocked = isLoading || isGameOver;
  const canUsePrompt = !questionLocked && !pendingQuestion;
  const canSubmit = canUsePrompt && (guessMode
    ? !isGuessPending && guess.trim().length > 0
    : question.trim().length > 0);
  const showResult = isGameOver && !showClues;
  const displayedTurns = pendingQuestion
    ? [...questionTurns, { question: pendingQuestion, reply: "Thinking…", failed: false }]
    : questionTurns;

  const leaveGuessMode = useCallback(() => {
    guessRequest.current?.abort();
    guessRequest.current = null;
    setGuessMode(false);
    setIsGuessPending(false);
    setGuessFeedback("");
  }, []);

  const resetGame = useCallback(() => {
    leaveGuessMode();
    setQuestion("");
    setQuestionTurns([]);
    setGuess("");
    setGuesses(0);
    setTime(0);
    setIsGameOver(false);
    setSolvedWord("");
    setAnimateReveal(false);
    setShowClues(false);
    localStorage.removeItem("gameState");
  }, [leaveGuessMode]);

  const saveGameState = useCallback(() => {
    const gameState = {
      guesses,
      time,
      isGameOver,
      solvedWord,
      savedDate: serverDate,
      lastSolvedDate: serverDate,
      questionTurns,
    };
    localStorage.setItem("gameState", JSON.stringify(gameState));
  }, [guesses, time, isGameOver, solvedWord, serverDate, questionTurns]);

  useEffect(() => {
    if (!isPlaying) {
      leaveGuessMode();
      setAnimateReveal(false);
    }
  }, [isPlaying, leaveGuessMode]);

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
            setSolvedWord(typeof saved.solvedWord === "string" ? saved.solvedWord : "");
            setShowClues(false);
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

  useEffect(() => () => {
    questionRequest.current?.abort();
    guessRequest.current?.abort();
  }, []);

  useLayoutEffect(() => {
    const log = transcript.current;
    if (isPlaying && log && followTranscript.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [isPlaying, pendingQuestion, questionTurns, showResult, guessMode, guessFeedback, isGuessPending]);

  useLayoutEffect(() => {
    if (!isPlaying) return;
    if (showResult && animateReveal) {
      resultHeading.current?.focus({ preventScroll: true });
    } else if (shouldFocusPrompt.current) {
      shouldFocusPrompt.current = false;
      promptInput.current?.focus();
    }
  }, [isPlaying, showResult, animateReveal, guessMode]);

  const switchPrompt = () => {
    shouldFocusPrompt.current = true;
    if (guessMode) {
      leaveGuessMode();
    } else {
      setGuessMode(true);
    }
  };

  const handleQuestionSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSubmit || questionRequest.current) return;

    const submittedQuestion = question.trim();
    const request = new AbortController();
    questionRequest.current = request;
    followTranscript.current = true;
    setPendingQuestion(submittedQuestion);
    setQuestion("");
    promptInput.current?.focus({ preventScroll: true });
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

  const handleGuessSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submittedGuess = guess.trim();
    if (!canSubmit || guessRequest.current || questionRequest.current) return;

    const request = new AbortController();
    guessRequest.current = request;
    setIsGuessPending(true);
    setGuessFeedback("");

    try {
      const response = await fetch("/api/game/guess", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ guess: submittedGuess }),
        credentials: "include",
        signal: request.signal,
      });
      if (!response.ok) throw new Error("Failed to check the guess");
      const data = await response.json();
      if (request.signal.aborted) return;
      if (typeof data?.correct !== "boolean") throw new Error("Invalid guess response");

      setGuesses((prevGuesses) => prevGuesses + 1);
      if (data.correct) {
        setIsGameOver(true);
        setSolvedWord(submittedGuess);
        setTime(time);
        setAnimateReveal(true);
        setGuessMode(false);
        setGuess("");
        updateUserStats(guesses + 1);
      } else {
        setGuessFeedback("Incorrect guess. Try another word.");
        promptInput.current?.focus({ preventScroll: true });
        promptInput.current?.select();
      }
    } catch (error) {
      if (!request.signal.aborted) {
        console.error("Error checking a guess:", error);
        setGuessFeedback("Couldn't check your guess. Try again.");
        promptInput.current?.focus({ preventScroll: true });
      }
    } finally {
      if (guessRequest.current === request) {
        guessRequest.current = null;
        setIsGuessPending(false);
      }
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

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds < 10 ? "0" : ""}${remainingSeconds}`;
  };

  return (
    <div className="terminal-page game-container">
      <header className="game-header">
        <h1 tabIndex={-1}>Daily puzzle</h1>
        <p>Ask yes/no questions to find the mystery word.</p>
      </header>

      <section className="terminal-frame game-terminal" aria-labelledby="game-terminal-title">
        <header className="terminal-bar game-terminal-bar">
          <h2 id="game-terminal-title" className="terminal-bar-label">
            <Terminal size={17} aria-hidden="true" />
            Puzzle terminal
          </h2>
          {!isGameOver && (
            <div className="question-model-control">
              <span aria-hidden="true">Answer model</span>
              <fieldset className="question-models" disabled={!canUsePrompt}>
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
            </div>
          )}
        </header>

        <div className="crt-display game-screen" data-revealing={showResult && animateReveal}>
          {showResult ? (
            <h3 className="game-result" ref={resultHeading} tabIndex={-1}>
              <span>Puzzle solved</span>
              <strong
                className="solved-word"
                style={{ "--word-length": solvedWord.length || 1 } as React.CSSProperties}
              >
                {solvedWord}
              </strong>
            </h3>
          ) : (
            <div className="question-session">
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

              {displayedTurns.length === 0 && (
                <div className="question-starter">
                  <span className="mystery-mark" aria-hidden="true">?</span>
                  {isLoading ? (
                    <p role="status">Loading puzzle…</p>
                  ) : (
                    <p>Replies will appear here.</p>
                  )}
                </div>
              )}

              {!isGameOver && (
                <form
                  className="game-prompt"
                  onSubmit={guessMode ? handleGuessSubmit : handleQuestionSubmit}
                  onKeyDown={(event) => {
                    if (guessMode && event.key === "Escape" && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      switchPrompt();
                    }
                  }}
                >
                  <span className="question-prompt" aria-hidden="true">{guessMode ? "?" : ">"}</span>
                  <Input
                    ref={promptInput}
                    type="text"
                    aria-label={guessMode ? "Mystery word guess" : "Yes or no question"}
                    value={guessMode ? guess : question}
                    onChange={(event) => {
                      if (guessMode) {
                        setGuess(event.target.value);
                        setGuessFeedback("");
                      } else {
                        setQuestion(event.target.value);
                      }
                    }}
                    placeholder={guessMode ? "Mystery word…" : "Ask a yes/no question..."}
                    className="h-11 min-w-0 border-transparent bg-transparent px-1 text-base"
                    disabled={questionLocked}
                    readOnly={guessMode && isGuessPending}
                    enterKeyHint={guessMode ? "done" : "send"}
                    maxLength={guessMode ? 16 : 64}
                    autoComplete="off"
                    autoCapitalize={guessMode ? "none" : undefined}
                    spellCheck={guessMode ? false : undefined}
                  />
                  <Button type="submit" className="h-11 gap-2" disabled={!canSubmit}>
                    {guessMode ? "Guess" : "Ask"}
                    <CornerDownLeft size={16} aria-hidden="true" />
                  </Button>
                  <p className="guess-feedback" role="status">
                    {guessMode && (isGuessPending ? "Checking guess…" : guessFeedback)}
                  </p>
                </form>
              )}
            </div>
          )}
        </div>

        <footer className="game-terminal-controls">
          <dl className="game-metrics">
            <div className="game-metric">
              <dt>Guesses</dt>
              <dd>{guesses}</dd>
            </div>
            <div className="game-metric">
              <dt>Time</dt>
              <dd>{formatTime(time)}</dd>
            </div>
          </dl>
          {isGameOver ? questionTurns.length > 0 && (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => {
                followTranscript.current = true;
                setAnimateReveal(false);
                setShowClues(!showClues);
              }}
            >
              {showClues ? "Show word" : "Review clues"}
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="prompt-switch h-11 gap-2"
              disabled={!canUsePrompt}
              onClick={switchPrompt}
            >
              {guessMode ? <MessageSquare size={17} aria-hidden="true" /> : <Keyboard size={17} aria-hidden="true" />}
              {guessMode ? "Ask instead" : "Guess word"}
            </Button>
          )}
        </footer>
      </section>
    </div>
  );
};

export default Game;
