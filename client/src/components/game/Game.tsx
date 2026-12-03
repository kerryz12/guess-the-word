import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { CornerDownLeft, Keyboard, Terminal } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  const [animateReveal, setAnimateReveal] = useState(false);
  const [showClues, setShowClues] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [serverDate, setServerDate] = useState("");
  const [isGemini, setIsGemini] = useState(true);
  const [guessDialogOpen, setGuessDialogOpen] = useState(false);
  const [isGuessPending, setIsGuessPending] = useState(false);
  const questionInput = useRef<HTMLInputElement>(null);
  const questionRequest = useRef<AbortController | null>(null);
  const guessInput = useRef<HTMLInputElement>(null);
  const guessRequest = useRef<AbortController | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const followTranscript = useRef(true);
  const loadedDate = useRef("");
  const questionLocked = isLoading || isGameOver;
  const canGuess = !questionLocked && !pendingQuestion;
  const canAsk = canGuess && !guessDialogOpen && question.trim().length > 0;
  const showResult = isGameOver && !showClues;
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
    setGuessDialogOpen(false);
    setAnimateReveal(false);
    setShowClues(false);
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
      questionTurns,
    };
    localStorage.setItem("gameState", JSON.stringify(gameState));
  }, [guesses, time, isGameOver, solvedWord, serverDate, questionTurns]);

  const changeGuessDialog = useCallback((open: boolean) => {
    setGuessDialogOpen(open);
    if (!open) {
      guessRequest.current?.abort();
      guessRequest.current = null;
      setIsGuessPending(false);
      setGuessFeedback("");
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      changeGuessDialog(false);
      setAnimateReveal(false);
    }
  }, [isPlaying, changeGuessDialog]);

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
  }, [isPlaying, pendingQuestion, questionTurns, showResult]);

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

  const handleGuessSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submittedGuess = guess.trim();
    if (!canGuess || !submittedGuess || guessRequest.current || questionRequest.current) return;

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
        setGuessDialogOpen(false);
        setGuess("");
        updateUserStats(guesses + 1);
      } else {
        setGuessFeedback("Incorrect guess. Try another word or return to your questions.");
        guessInput.current?.focus({ preventScroll: true });
        guessInput.current?.select();
      }
    } catch (error) {
      if (!request.signal.aborted) {
        console.error("Error checking a guess:", error);
        setGuessFeedback("Couldn't check your guess. Try again.");
        guessInput.current?.focus({ preventScroll: true });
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

      <Dialog open={isPlaying && guessDialogOpen} onOpenChange={changeGuessDialog}>
        <section className="terminal-frame game-terminal" aria-labelledby="game-terminal-title">
          <header className="terminal-bar game-terminal-bar">
            <h2 id="game-terminal-title" className="terminal-bar-label">
              <Terminal size={17} aria-hidden="true" />
              Puzzle terminal
            </h2>
            {!isGameOver && (
              <div className="question-model-control">
                <span aria-hidden="true">Answer model</span>
                <fieldset className="question-models" disabled={!canGuess}>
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
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-auto min-h-11 whitespace-normal"
                        onClick={() => {
                          setQuestion(starterQuestion);
                          questionInput.current?.focus({ preventScroll: true });
                        }}
                      >
                        Try “{starterQuestion}”
                      </Button>
                    )}
                  </div>
                )}

                {!isGameOver && (
                  <form onSubmit={handleQuestionSubmit} className="question-form">
                    <span className="question-prompt" aria-hidden="true">&gt;</span>
                    <Input
                      ref={questionInput}
                      type="text"
                      aria-label="Yes or no question"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Ask a question…"
                      className="h-11 min-w-0 border-transparent bg-transparent px-1 text-base"
                      disabled={questionLocked}
                      enterKeyHint="send"
                      maxLength={64}
                      autoComplete="off"
                    />
                    <Button type="submit" className="h-11 gap-2" disabled={!canAsk}>
                      Ask <CornerDownLeft size={16} aria-hidden="true" />
                    </Button>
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
              <DialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="guess-trigger h-11 gap-2"
                  disabled={!canGuess}
                >
                  <Keyboard size={17} aria-hidden="true" />
                  Guess word
                </Button>
              </DialogTrigger>
            )}
          </footer>
        </section>

        <DialogContent
          className="terminal-frame game-terminal guess-dialog gap-0 p-0 sm:p-0"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            guessInput.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            if (!isPlaying || isGameOver) {
              event.preventDefault();
              if (isPlaying) resultHeading.current?.focus({ preventScroll: true });
            }
          }}
        >
          <div className="terminal-bar">
            <DialogTitle className="guess-dialog-title terminal-bar-label">
              <Keyboard size={17} aria-hidden="true" />
              Guess the word
            </DialogTitle>
          </div>
          <div className="crt-display guess-screen">
            <DialogDescription className="guess-description">
              Each submitted guess counts toward your score.
            </DialogDescription>
            <form className="guess-form" onSubmit={handleGuessSubmit}>
              <Input
                ref={guessInput}
                type="text"
                aria-label="Your guess"
                value={guess}
                onChange={(e) => {
                  setGuess(e.target.value);
                  setGuessFeedback("");
                }}
                placeholder="Enter the mystery word"
                className="h-11 min-w-0 text-base"
                maxLength={16}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                readOnly={isGuessPending}
              />
              <Button type="submit" className="h-11" disabled={!guess.trim() || isGuessPending}>
                Submit guess
              </Button>
            </form>
            <p className="guess-feedback" role="status">
              {isGuessPending ? "Checking guess…" : guessFeedback}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Game;
