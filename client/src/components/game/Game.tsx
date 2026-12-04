import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from "react";
import { CornerDownLeft, Keyboard, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSound } from "@/components/sound/SoundContext";
import "./Game.css";

type QuestionTurn = {
  question: string;
  reply: string;
  failed: boolean;
};

const questionError = "Couldn't get a reply. Try asking again.";
const guessFeedbackMessages = {
  incorrect: "Incorrect guess. Try another word.",
  error: "Couldn't check your guess. Try again.",
};

function TerminalOutput({ reply, startedAt }: { reply: string; startedAt?: number }) {
  const characters = useMemo(() => Array.from(reply), [reply]);
  const characterCount = characters.length;
  const [printed, setPrinted] = useState(characterCount);

  useLayoutEffect(() => {
    if (startedAt === undefined) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const duration = Math.min(720, 120 + characterCount * 20);
    let frame = 0;

    const print = (now: number) => {
      const progress = motion.matches ? 1 : Math.max(0, Math.min(1, (now - startedAt) / duration));
      setPrinted(Math.floor(characterCount * progress));
      if (progress < 1) frame = requestAnimationFrame(print);
    };

    print(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [characterCount, startedAt]);

  const isPrinting = startedAt !== undefined && printed < characterCount;

  return (
    <span>
      <span className="sr-only">{reply}</span>
      <span aria-hidden="true">
        {isPrinting ? (
          <>
            <span className="terminal-print-head">{characters.slice(0, printed).join("")}</span>
            <span className="terminal-unprinted">{characters.slice(printed).join("")}</span>
          </>
        ) : reply}
      </span>
    </span>
  );
}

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
  const { playSound } = useSound();
  const [question, setQuestion] = useState("");
  const [questionTurns, setQuestionTurns] = useState<QuestionTurn[]>([]);
  const [latestOutput, setLatestOutput] = useState<{ turn: QuestionTurn; startedAt: number }>();
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [guess, setGuess] = useState("");
  const [guessCaretPosition, setGuessCaretPosition] = useState<number | null>(0);
  const [guessScrollLeft, setGuessScrollLeft] = useState(0);
  const [guessFeedback, setGuessFeedback] = useState<keyof typeof guessFeedbackMessages>();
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
  const guessInput = useRef<HTMLInputElement>(null);
  const questionRequest = useRef<AbortController | null>(null);
  const guessRequest = useRef<AbortController | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const questionSession = useRef<HTMLDivElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const followTranscript = useRef(true);
  const loadedDate = useRef("");
  const activePuzzle = useRef(isPlaying);
  const questionLocked = isLoading || isGameOver;
  const canUsePrompt = !questionLocked && !pendingQuestion;
  const canAsk = canUsePrompt && !guessMode && question.trim().length > 0;
  const canGuess = canUsePrompt && guessMode && !isGuessPending && guess.trim().length > 0;
  const showResult = isGameOver && !showClues;
  const displayedTurns = pendingQuestion
    ? [...questionTurns, { question: pendingQuestion, reply: "Thinking…", failed: false }]
    : questionTurns;

  const leaveGuessMode = useCallback(() => {
    guessRequest.current?.abort();
    guessRequest.current = null;
    setGuessMode(false);
    setIsGuessPending(false);
    setGuessFeedback(undefined);
  }, []);

  const resetGame = useCallback(() => {
    leaveGuessMode();
    setQuestion("");
    setQuestionTurns([]);
    setLatestOutput(undefined);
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
  }, [isPlaying, pendingQuestion, questionTurns, showResult]);

  useLayoutEffect(() => {
    if (questionSession.current) questionSession.current.inert = guessMode;
  }, [guessMode, showResult]);

  useLayoutEffect(() => {
    activePuzzle.current = isPlaying;
    if (!isPlaying) return;
    if (showResult && animateReveal) {
      resultHeading.current?.focus({ preventScroll: true });
    } else if (guessMode) {
      guessInput.current?.focus({ preventScroll: true });
    } else if (!questionLocked) {
      promptInput.current?.focus({ preventScroll: true });
    }
  }, [isPlaying, showResult, animateReveal, guessMode, questionLocked]);

  const switchPrompt = () => {
    if (guessMode) {
      playSound("leaveGuess");
      leaveGuessMode();
    } else {
      playSound("enterGuess");
      setGuessMode(true);
    }
  };

  const switchAnswerModel = (gemini: boolean) => {
    playSound("select");
    setIsGemini(gemini);
  };

  const updateGuessCaret = (event: React.SyntheticEvent<HTMLInputElement>) => {
    const { selectionStart, selectionEnd, scrollLeft } = event.currentTarget;
    setGuessCaretPosition(selectionStart === selectionEnd ? selectionStart : null);
    setGuessScrollLeft(scrollLeft);
  };

  const handleQuestionSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canAsk || questionRequest.current) return;

    playSound("ask");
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
    if (activePuzzle.current) playSound(answered ? "reply" : "error");
    questionRequest.current = null;
    const turn = { question: submittedQuestion, reply, failed: !answered };
    setPendingQuestion("");
    setQuestionTurns((turns) => [...turns, turn]);
    setLatestOutput({ turn, startedAt: performance.now() });
    if (answered) {
      setGuesses((prevGuesses) => prevGuesses + 1);
    } else {
      setQuestion((draft) => draft || submittedQuestion);
    }
  };

  const handleGuessSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submittedGuess = guess.trim();
    if (!canGuess || guessRequest.current || questionRequest.current) return;

    playSound("submitGuess");
    const request = new AbortController();
    guessRequest.current = request;
    setIsGuessPending(true);
    setGuessFeedback(undefined);
    guessInput.current?.focus({ preventScroll: true });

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

      if (activePuzzle.current) playSound(data.correct ? "solved" : "incorrect");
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
        setGuess("");
        setGuessFeedback("incorrect");
        guessInput.current?.focus({ preventScroll: true });
      }
    } catch (error) {
      if (!request.signal.aborted) {
        if (activePuzzle.current) playSound("error");
        console.error("Error checking a guess:", error);
        setGuessFeedback("error");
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

      <section
        className="terminal-frame game-terminal"
        aria-labelledby="game-terminal-title"
        onKeyDown={(event) => {
          if (guessMode && event.key === "Escape" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            switchPrompt();
          }
        }}
      >
        <header className="terminal-bar game-terminal-bar">
          <h2 id="game-terminal-title" className="terminal-bar-label">
            <Terminal size={17} aria-hidden="true" />
            Puzzle terminal
          </h2>
          {!isGameOver && (
            <div className="question-model-control">
              <span aria-hidden="true">Answer model</span>
              <fieldset className="question-models" disabled={!canUsePrompt || guessMode}>
                <legend className="sr-only">Answering model</legend>
                <label>
                  <input
                    className="sr-only"
                    type="radio"
                    name="answering-model"
                    checked={!isGemini}
                    onChange={() => switchAnswerModel(false)}
                  />
                  <span>Groq</span>
                </label>
                <label>
                  <input
                    className="sr-only"
                    type="radio"
                    name="answering-model"
                    checked={isGemini}
                    onChange={() => switchAnswerModel(true)}
                  />
                  <span>Gemini</span>
                </label>
              </fieldset>
            </div>
          )}
        </header>

        <div
          className="crt-display game-screen"
          data-guessing={guessMode}
          data-incorrect={guessFeedback === "incorrect"}
          data-revealing={showResult && animateReveal}
          onClick={(event) => {
            if (!guessMode && !questionLocked && window.getSelection()?.isCollapsed !== false && (
              event.target === event.currentTarget || event.target === transcript.current
            )) {
              promptInput.current?.focus({ preventScroll: true });
            }
          }}
        >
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
            <div className="question-session" ref={questionSession}>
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
                    {displayedTurns.map((turn, index) => {
                      const isPending = !!pendingQuestion && index === questionTurns.length;

                      return (
                        <li className="question-turn" key={index}>
                          <p className="question-line">
                            <span className="question-prompt" aria-hidden="true">&gt;</span>
                            <span><span className="sr-only">You: </span>{turn.question}</span>
                          </p>
                          <p className="question-line question-answer" data-pending={isPending} data-failed={turn.failed}>
                            {turn.failed ? (
                              <span className="question-prompt">
                                <span aria-hidden="true">!</span><span className="sr-only">Error: </span>
                              </span>
                            ) : <span className="question-prompt">AI</span>}
                            {isPending ? (
                              <span className="terminal-thinking">{turn.reply}</span>
                            ) : (
                              <TerminalOutput
                                reply={turn.reply}
                                startedAt={latestOutput?.turn === turn ? latestOutput.startedAt : undefined}
                              />
                            )}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>

              {displayedTurns.length === 0 && (
                <div className="question-starter">
                  <label htmlFor="game-question" className="mystery-mark" aria-hidden="true">?</label>
                  {isLoading ? (
                    <p role="status">Loading puzzle…</p>
                  ) : (
                    <p>Replies will appear here.</p>
                  )}
                </div>
              )}

              {!isGameOver && (
                <form className="game-prompt" onSubmit={handleQuestionSubmit}>
                  <label htmlFor="game-question" className="question-prompt" aria-hidden="true">&gt;</label>
                  <div className="question-field">
                    <input
                      id="game-question"
                      ref={promptInput}
                      type="text"
                      aria-label="Yes or no question"
                      value={question}
                      onChange={(event) => setQuestion(event.target.value)}
                      placeholder="Your question"
                      className="terminal-input question-input"
                      disabled={questionLocked}
                      enterKeyHint="send"
                      maxLength={64}
                      autoComplete="off"
                    />
                  </div>
                  <Button type="submit" variant="ghost" className="terminal-action h-11 gap-2" disabled={!canAsk}>
                    Ask
                    <CornerDownLeft size={16} aria-hidden="true" />
                  </Button>
                </form>
              )}
            </div>
          )}

          {guessMode && (
            <form className="guess-entry" onSubmit={handleGuessSubmit}>
              <label className="guess-label" htmlFor="game-guess">Mystery word</label>
              <div
                className="guess-field"
                data-empty={!guess}
                style={{
                  "--word-length": guess.length || 1,
                  "--guess-scroll": `${guess ? guessScrollLeft : 0}px`,
                } as React.CSSProperties}
              >
                <input
                  id="game-guess"
                  ref={guessInput}
                  type="text"
                  className="terminal-input guess-input"
                  aria-describedby="guess-feedback"
                  placeholder="?"
                  value={guess}
                  onChange={(event) => {
                    setGuess(event.target.value);
                    setGuessFeedback(undefined);
                    updateGuessCaret(event);
                  }}
                  onFocus={updateGuessCaret}
                  onScroll={updateGuessCaret}
                  onSelect={updateGuessCaret}
                  readOnly={isGuessPending}
                  enterKeyHint="done"
                  maxLength={16}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                {(!guess || guessCaretPosition !== null) && (
                  <div className="guess-caret" aria-hidden="true">
                    {guess.slice(0, guessCaretPosition ?? 0)}
                    <span />
                    {guess ? guess.slice(guessCaretPosition ?? 0) : "?"}
                  </div>
                )}
              </div>
              <div className="guess-actions">
                <Button type="submit" variant="ghost" className="terminal-action h-11 gap-2" disabled={!canGuess}>
                  Submit guess
                  <CornerDownLeft size={16} aria-hidden="true" />
                </Button>
                <p id="guess-feedback" className="guess-feedback" role="status" data-error={!!guessFeedback}>
                  {isGuessPending ? "Checking guess…" : guessFeedback && guessFeedbackMessages[guessFeedback]}
                </p>
              </div>
            </form>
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
                playSound("select");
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
              variant={guessMode ? "outline" : "default"}
              className={guessMode ? "prompt-switch h-11 gap-2" : "guess-cta h-11 gap-2"}
              disabled={!canUsePrompt}
              onClick={switchPrompt}
              aria-keyshortcuts={guessMode ? "Escape" : undefined}
            >
              {guessMode ? <kbd aria-hidden="true">Esc</kbd> : <Keyboard size={17} aria-hidden="true" />}
              {guessMode ? "Ask instead" : "Make your guess"}
            </Button>
          )}
        </footer>
      </section>
    </div>
  );
};

export default Game;
