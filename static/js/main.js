/**
 * CodeAlpha Language Translation Tool - Frontend Interactivity
 * Handles translation requests, language swapping, character counting,
 * clipboard copy, clearing, and Web Speech API text-to-speech.
 */

(() => {
  "use strict";

  // DOM element references
  const form = document.getElementById("translator-form");
  const sourceLangSelect = document.getElementById("source-lang");
  const targetLangSelect = document.getElementById("target-lang");
  const swapBtn = document.getElementById("swap-btn");
  const sourceTextArea = document.getElementById("source-text");
  const translatedTextArea = document.getElementById("translated-text");
  const charCountEl = document.getElementById("char-count");
  const translateBtn = document.getElementById("translate-btn");
  const translateBtnLabel = translateBtn.querySelector(".btn-label");
  const copyBtn = document.getElementById("copy-btn");
  const copyBtnLabel = copyBtn.querySelector("span");
  const clearBtn = document.getElementById("clear-btn");
  const speakSourceBtn = document.getElementById("speak-source-btn");
  const speakTargetBtn = document.getElementById("speak-target-btn");
  const loadingIndicator = document.getElementById("loading-indicator");
  const errorBanner = document.getElementById("error-message");
  const errorBannerText = errorBanner.querySelector(".status-text");
  const successBanner = document.getElementById("success-message");
  const successBannerText = successBanner.querySelector(".status-text");

  const MAX_CHARACTERS = Number(sourceTextArea.getAttribute("maxlength")) || 500;
  const NEAR_LIMIT_THRESHOLD = Math.floor(MAX_CHARACTERS * 0.9);

  // Map backend language codes to BCP-47 tags for Web Speech API
  const SPEECH_LANG_MAP = {
    en: "en-US",
    hi: "hi-IN",
    es: "es-ES",
    fr: "fr-FR",
    de: "de-DE",
    it: "it-IT",
    pt: "pt-PT",
    ru: "ru-RU",
    ja: "ja-JP",
    ko: "ko-KR",
    "zh-CN": "zh-CN",
    ar: "ar-SA",
    ta: "ta-IN",
    te: "te-IN",
    bn: "bn-IN",
    nl: "nl-NL",
    tr: "tr-TR",
  };

  const isSpeechSupported =
    "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

  let isTranslating = false;
  let copyResetTimer = null;
  let activeSpeechTarget = null; // "source" | "target" | null
  let activeUtterance = null;

  /**
   * Hide both status banners.
   */
  function clearMessages() {
    errorBanner.hidden = true;
    errorBannerText.textContent = "";
    successBanner.hidden = true;
    successBannerText.textContent = "";
  }

  /**
   * Display an error message to the user.
   */
  function showError(message) {
    successBanner.hidden = true;
    successBannerText.textContent = "";
    errorBannerText.textContent = message;
    errorBanner.hidden = false;
  }

  /**
   * Display a success message to the user.
   */
  function showSuccess(message) {
    errorBanner.hidden = true;
    errorBannerText.textContent = "";
    successBannerText.textContent = message;
    successBanner.hidden = false;
  }

  /**
   * Update character count display and enforce the 500-character maximum.
   */
  function updateCharCounter() {
    if (sourceTextArea.value.length > MAX_CHARACTERS) {
      sourceTextArea.value = sourceTextArea.value.slice(0, MAX_CHARACTERS);
    }

    const length = sourceTextArea.value.length;
    charCountEl.textContent = `${length} / ${MAX_CHARACTERS}`;

    charCountEl.classList.toggle(
      "is-near-limit",
      length >= NEAR_LIMIT_THRESHOLD && length < MAX_CHARACTERS
    );
    charCountEl.classList.toggle("is-at-limit", length >= MAX_CHARACTERS);
  }

  /**
   * Synchronize button disabled states with current text and speech support.
   */
  function updateButtonStates() {
    const hasSourceText = sourceTextArea.value.trim().length > 0;
    const hasTranslatedText = translatedTextArea.value.trim().length > 0;

    clearBtn.disabled = isTranslating || sourceTextArea.value.length === 0;
    copyBtn.disabled = isTranslating || !hasTranslatedText;

    if (!isSpeechSupported) {
      speakSourceBtn.disabled = true;
      speakTargetBtn.disabled = true;
      speakSourceBtn.title = "Text-to-speech is not supported in this browser";
      speakTargetBtn.title = "Text-to-speech is not supported in this browser";
    } else {
      speakSourceBtn.disabled = isTranslating || !hasSourceText;
      speakTargetBtn.disabled = isTranslating || !hasTranslatedText;
    }
  }

  /**
   * Toggle loading UI and prevent concurrent translation requests.
   */
  function setLoadingState(loading) {
    isTranslating = loading;
    loadingIndicator.hidden = !loading;
    translateBtn.disabled = loading;
    swapBtn.disabled = loading;
    sourceLangSelect.disabled = loading;
    targetLangSelect.disabled = loading;

    translateBtn.classList.toggle("is-loading", loading);
    translateBtnLabel.textContent = loading ? "Translating..." : "Translate";

    updateButtonStates();
  }

  /**
   * Reset speech button labels back to "Listen".
   */
  function resetSpeechButtons() {
    activeSpeechTarget = null;
    activeUtterance = null;
    speakSourceBtn.querySelector("span").textContent = "Listen";
    speakTargetBtn.querySelector("span").textContent = "Listen";
    speakSourceBtn.setAttribute("aria-pressed", "false");
    speakTargetBtn.setAttribute("aria-pressed", "false");
  }

  /**
   * Stop any ongoing Web Speech synthesis playback.
   */
  function stopSpeech() {
    const hasActiveSpeech =
      isSpeechSupported &&
      (window.speechSynthesis.speaking || window.speechSynthesis.pending);
    resetSpeechButtons();
    if (hasActiveSpeech) {
      window.speechSynthesis.cancel();
    }
  }

  /**
   * Speak text aloud using the browser's Web Speech API.
   */
  function handleSpeak(targetType) {
    if (!isSpeechSupported) {
      showError("Text-to-speech is not supported in your browser.");
      return;
    }

    // Clicking the active Listen button again stops ongoing playback
    if (
      activeSpeechTarget === targetType &&
      (window.speechSynthesis.speaking || window.speechSynthesis.pending)
    ) {
      stopSpeech();
      return;
    }

    const isSource = targetType === "source";
    const text = (isSource ? sourceTextArea.value : translatedTextArea.value).trim();
    const langCode = isSource ? sourceLangSelect.value : targetLangSelect.value;

    if (!text) {
      return;
    }

    stopSpeech();

    const utterance = new SpeechSynthesisUtterance(text);
    const bcpLang = SPEECH_LANG_MAP[langCode] || langCode;
    utterance.lang = bcpLang;

    // Pick a matching voice if the browser already loaded voices
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice =
      voices.find((v) => v.lang.toLowerCase() === bcpLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langCode.toLowerCase()));
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    const activeBtn = isSource ? speakSourceBtn : speakTargetBtn;
    activeSpeechTarget = targetType;
    activeUtterance = utterance;
    activeBtn.querySelector("span").textContent = "Stop";
    activeBtn.setAttribute("aria-pressed", "true");

    utterance.onend = () => {
      if (activeUtterance !== utterance) {
        return;
      }
      resetSpeechButtons();
    };

    utterance.onerror = (event) => {
      if (activeUtterance !== utterance) {
        return;
      }
      resetSpeechButtons();
      // Ignore user-initiated cancellation events
      if (event.error !== "canceled" && event.error !== "interrupted") {
        showError("Unable to play speech audio for the selected language.");
      }
    };

    window.speechSynthesis.speak(utterance);
  }

  /**
   * Submit text to the Flask /api/translate endpoint and render the real result.
   */
  async function handleTranslate(event) {
    event.preventDefault();

    if (isTranslating) {
      return;
    }

    clearMessages();
    stopSpeech();

    const text = sourceTextArea.value.trim();
    const sourceLang = sourceLangSelect.value;
    const targetLang = targetLangSelect.value;

    if (!text) {
      showError("Please enter text to translate.");
      sourceTextArea.focus();
      return;
    }

    if (text.length > MAX_CHARACTERS) {
      showError(`Text cannot exceed ${MAX_CHARACTERS} characters.`);
      return;
    }

    if (sourceLang === targetLang) {
      showError("Source language and target language must be different.");
      return;
    }

    setLoadingState(true);

    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text,
          source_lang: sourceLang,
          target_lang: targetLang,
        }),
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok || !data || data.success !== true) {
        const errorMsg =
          (data && data.error) ||
          "Translation request failed. Please try again later.";
        translatedTextArea.value = "";
        showError(errorMsg);
        return;
      }

      if (typeof data.translated_text !== "string" || !data.translated_text.trim()) {
        translatedTextArea.value = "";
        showError("Translation service returned an empty result.");
        return;
      }

      translatedTextArea.value = data.translated_text;
      showSuccess("Translation completed successfully.");
    } catch {
      translatedTextArea.value = "";
      showError(
        "Network error: Unable to reach the server. Please check your connection."
      );
    } finally {
      setLoadingState(false);
    }
  }

  /**
   * Swap source and target languages, and swap text when a translation exists.
   */
  function handleSwapLanguages() {
    if (isTranslating) {
      return;
    }

    stopSpeech();
    clearMessages();

    const previousSourceLang = sourceLangSelect.value;
    sourceLangSelect.value = targetLangSelect.value;
    targetLangSelect.value = previousSourceLang;

    const currentTranslated = translatedTextArea.value.trim();
    if (currentTranslated) {
      const previousSourceText = sourceTextArea.value;
      sourceTextArea.value = currentTranslated.slice(0, MAX_CHARACTERS);
      translatedTextArea.value = previousSourceText;
      updateCharCounter();
    }

    updateButtonStates();
  }

  /**
   * Copy translated text to clipboard and show temporary confirmation.
   */
  async function handleCopy() {
    const textToCopy = translatedTextArea.value.trim();
    if (!textToCopy) {
      showError("There is no translated text to copy.");
      return;
    }

    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
      showError("Clipboard copying is not supported in this browser.");
      return;
    }

    try {
      await navigator.clipboard.writeText(textToCopy);
      clearMessages();
      copyBtnLabel.textContent = "Copied!";
      if (copyResetTimer) {
        clearTimeout(copyResetTimer);
      }
      copyResetTimer = setTimeout(() => {
        copyBtnLabel.textContent = "Copy";
        copyResetTimer = null;
      }, 2000);
    } catch {
      showError("Clipboard permission denied. Please copy the text manually.");
    }
  }

  /**
   * Reset both text areas, character counter, messages, and speech state.
   */
  function handleClear() {
    if (isTranslating) {
      return;
    }

    stopSpeech();
    clearMessages();

    sourceTextArea.value = "";
    translatedTextArea.value = "";
    copyBtnLabel.textContent = "Copy";

    if (copyResetTimer) {
      clearTimeout(copyResetTimer);
      copyResetTimer = null;
    }

    updateCharCounter();
    updateButtonStates();
    sourceTextArea.focus();
  }

  // Event listeners
  form.addEventListener("submit", handleTranslate);
  swapBtn.addEventListener("click", handleSwapLanguages);
  copyBtn.addEventListener("click", handleCopy);
  clearBtn.addEventListener("click", handleClear);
  speakSourceBtn.addEventListener("click", () => handleSpeak("source"));
  speakTargetBtn.addEventListener("click", () => handleSpeak("target"));

  sourceTextArea.addEventListener("input", () => {
    clearMessages();
    updateCharCounter();
    updateButtonStates();
  });

  sourceLangSelect.addEventListener("change", () => {
    clearMessages();
    stopSpeech();
  });

  targetLangSelect.addEventListener("change", () => {
    clearMessages();
    stopSpeech();
  });

  // Initial UI synchronization on page load
  updateCharCounter();
  updateButtonStates();
})();
