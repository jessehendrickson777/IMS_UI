import { useCallback, useEffect, useRef, useState } from "react";

// Shared behaviour for every "scan a barcode" field in the app.
//
// A keyboard-wedge scanner types the barcode as fast keystrokes and then sends a
// terminator keystroke (Enter). Three things make that unreliable on a handheld:
//
//   1. Keystrokes only reach an <input> that still has focus. Operators tap the
//      screen and focus goes missing, so scans vanish with no feedback. A
//      document-level listener is used as well, so a scan registers whether or
//      not the field happens to be focused.
//   2. Focusing a text input on a phone or tablet pops the soft keyboard over
//      the UI. inputMode="none" keeps it hidden while still accepting the
//      scanner's keystrokes; toggleSoftKeyboard turns it on to type by hand.
//   3. Reading the finished barcode from React state can lag behind a scanner
//      that types faster than a re-render, so it is read off the DOM node (or
//      the document-level buffer) instead.

// Scanners emit a whole barcode in well under this long, so an idle gap means
// whatever is buffered was stray keypresses rather than part of a scan.
const BUFFER_IDLE_MS = 300;

export default function useScannerInput({ onScan, emptyMessage }) {
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState("");
  const [softKeyboard, setSoftKeyboard] = useState(false);

  const inputRef = useRef(null);
  const bufferRef = useRef("");
  const idleTimerRef = useRef(null);

  // Props change identity on every parent render; keep them in a ref so the
  // document listener can stay mounted for the life of the screen.
  const optionsRef = useRef({ onScan, emptyMessage });
  useEffect(() => {
    optionsRef.current = { onScan, emptyMessage };
  }, [onScan, emptyMessage]);

  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    // Only drop the buffer, not the visible text: a scanner configured without
    // an Enter suffix leaves the barcode sitting in the field, and the operator
    // still needs to be able to see it and tap the button.
    idleTimerRef.current = setTimeout(() => {
      bufferRef.current = "";
    }, BUFFER_IDLE_MS);
  }, []);

  const submitValue = useCallback((raw) => {
    const trimmed = (raw ?? "").trim();
    bufferRef.current = "";

    if (!trimmed) {
      const { emptyMessage: message } = optionsRef.current;
      if (message) setError(message);
      inputRef.current?.focus();
      return;
    }

    setInputValue("");
    setError("");
    optionsRef.current.onScan(trimmed);
    // Ready for the next barcode without the operator touching the screen.
    inputRef.current?.focus();
  }, []);

  // Button tap, or Enter while the field is focused.
  const handleSubmit = useCallback(
    (e) => {
      e?.preventDefault();
      submitValue(inputRef.current?.value ?? "");
    },
    [submitValue],
  );

  const handleChange = useCallback((e) => {
    setInputValue(e.target.value);
    setError("");
  }, []);

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === "Enter") {
        // Also stops the form's implicit submit, so this fires exactly once.
        handleSubmit(e);
      }
    },
    [handleSubmit],
  );

  // Scans that arrive while the field is not focused.
  useEffect(() => {
    const handleDocumentKeyDown = (e) => {
      // Focused field handles its own keystrokes via handleChange/handleKeyDown.
      if (e.target === inputRef.current) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      if (e.key === "Enter") {
        // Fall back to whatever is in the field if the buffer already went idle.
        const raw = bufferRef.current || inputRef.current?.value || "";
        if (!raw) return;
        e.preventDefault();
        submitValue(raw);
        return;
      }

      // Printable characters only — skip Shift, Tab, arrows, F-keys.
      if (e.key.length !== 1) return;
      bufferRef.current += e.key;
      setInputValue(bufferRef.current);
      resetIdleTimer();
    };

    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => document.removeEventListener("keydown", handleDocumentKeyDown);
  }, [submitValue, resetIdleTimer]);

  // Focus on mount, and again when the app comes back to the foreground.
  useEffect(() => {
    const focusInput = () => inputRef.current?.focus();
    focusInput();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") focusInput();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", focusInput);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", focusInput);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, []);

  const toggleSoftKeyboard = useCallback(() => {
    setSoftKeyboard((on) => !on);
    inputRef.current?.focus();
  }, []);

  return {
    inputRef,
    error,
    softKeyboard,
    toggleSoftKeyboard,
    // Spread onto the <input>; ref is passed separately.
    inputProps: {
      value: inputValue,
      onChange: handleChange,
      onKeyDown: handleKeyDown,
      inputMode: softKeyboard ? "text" : "none",
      autoComplete: "off",
      autoCorrect: "off",
      autoCapitalize: "off",
      spellCheck: false,
    },
    handleSubmit,
  };
}
