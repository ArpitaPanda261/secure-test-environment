import React, { useEffect, useState } from "react";
import "./App.css";

const ATTEMPT_ID = "ATTEMPT_001";
const MAX_VIOLATIONS = 3;

function App() {
  const [testStarted, setTestStarted] = useState(false);
  const [violations, setViolations] = useState(0);
  const [warning, setWarning] = useState("");
  const [timeLeft, setTimeLeft] = useState(600);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [focusLost, setFocusLost] = useState(false);

  // ---------------- Logger ----------------
  const logEvent = (type, metadata = {}) => {
    if (localStorage.getItem("logsLocked") === "true") return;

    const event = {
      eventType: type,
      timestamp: new Date().toISOString(),
      attemptId: ATTEMPT_ID,
      questionId: metadata.questionId || null,
      metadata: {
        userAgent: navigator.userAgent,
        visibilityState: document.visibilityState,
        fullscreen: !!document.fullscreenElement,
        ...metadata,
      },
    };

    const logs = JSON.parse(localStorage.getItem("logs")) || [];
    logs.push(event);
    localStorage.setItem("logs", JSON.stringify(logs));

    console.log("Log:", event);
  };

  // ---------------- Start Test ----------------
  const startTest = () => {
    // Clear old attempt
    localStorage.removeItem("logs");
    localStorage.removeItem("logsLocked");

    setTestStarted(true);
    logEvent("TEST_STARTED");

    document.documentElement
      .requestFullscreen()
      .then(() => logEvent("FULLSCREEN_ENTER"))
      .catch(() => {});
  };

  // ---------------- Submit Test ----------------
  const submitTest = (reason = "MANUAL_SUBMIT") => {
    if (isSubmitted) return;

    logEvent("TEST_SUBMITTED", { reason });
    localStorage.setItem("logsLocked", "true");
    setIsSubmitted(true);

    alert("Test submitted!");
  };

  // ---------------- Violations ----------------
  const handleViolation = (message, type) => {
    setViolations((prev) => {
      const newCount = prev + 1;

      if (newCount >= MAX_VIOLATIONS) {
        logEvent("MAX_VIOLATIONS_REACHED");
        setWarning("Maximum violations reached!");
      }

      return newCount;
    });

    setWarning(message);
    logEvent(type);

    setTimeout(() => setWarning(""), 3000);
  };

  // ---------------- Tab / Focus Monitoring ----------------

  useEffect(() => {
    if (!testStarted || isSubmitted) return;

    const handleVisibility = () => {
      if (document.hidden) {
        if (!focusLost) {
          setFocusLost(true);
          handleViolation("Tab switch detected!", "TAB_SWITCH");
        }
      } else {
        setFocusLost(false);
        logEvent("FOCUS_RESTORED");
      }
    };

    const handleBlur = () => {
      if (!focusLost) {
        setFocusLost(true);
        handleViolation("Window focus lost!", "WINDOW_BLUR");
      }
    };

    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibility);
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testStarted, focusLost, isSubmitted]);

  // ---------------- Fullscreen Exit ----------------
  useEffect(() => {
    if (!testStarted || isSubmitted) return;

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        handleViolation("Exited fullscreen!", "FULLSCREEN_EXIT");
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testStarted, isSubmitted]);

  // ---------------- Timer ----------------
  useEffect(() => {
    if (!testStarted || isSubmitted) return;

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timer);
          logEvent("TEST_TIME_COMPLETED");
          submitTest("TIME_UP");
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearInterval(timer);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testStarted, isSubmitted]);

  // ---------------- Batch Logs ----------------
  useEffect(() => {
    const interval = setInterval(() => {
      const logs = JSON.parse(localStorage.getItem("logs")) || [];
      if (logs.length > 0) {
        console.log("Batch sending logs to backend:", logs);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // ---------------- Copy / Paste ----------------
  const blockCopyPaste = (e, questionId, type) => {
    e.preventDefault();
    handleViolation(`${type} not allowed`, type);
    logEvent(type, { questionId });
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  // ---------------- Start Screen ----------------
  if (!testStarted) {
    return (
      <div className="container">
        <h2>Secure Online Test</h2>
        <button className="submit-btn" onClick={startTest}>
          Start Test
        </button>
      </div>
    );
  }

  // ---------------- Test UI ----------------
  return (
    <div className="container">
      <header className="header">
        <h2>Secure Online Test</h2>
        <div className="info">
          <span>Violations: {violations}</span>
          <span>
            Time Left: {minutes}:{seconds.toString().padStart(2, "0")}
          </span>
        </div>
      </header>

      {warning && <div className="warning">{warning}</div>}

      <div className="question">
        <h4>Question 1</h4>
        <p>Explain the difference between React state and props.</p>
        <textarea
          disabled={isSubmitted}
          placeholder="Type your answer..."
          onCopy={(e) => blockCopyPaste(e, 1, "COPY_ATTEMPT")}
          onPaste={(e) => blockCopyPaste(e, 1, "PASTE_ATTEMPT")}
        />
      </div>

      <div className="question">
        <h4>Question 2</h4>
        <p>Create a function to reverse a string.</p>
        <textarea
          disabled={isSubmitted}
          placeholder="Type your answer..."
          onCopy={(e) => blockCopyPaste(e, 2, "COPY_ATTEMPT")}
          onPaste={(e) => blockCopyPaste(e, 2, "PASTE_ATTEMPT")}
        />
      </div>

      {!isSubmitted && (
        <button className="submit-btn" onClick={() => submitTest()}>
          Submit Test
        </button>
      )}
    </div>
  );
}

export default App;
