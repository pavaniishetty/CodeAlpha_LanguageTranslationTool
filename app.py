"""Flask backend and MyMemory translation service for CodeAlpha Language Translation Tool."""

from flask import Flask, jsonify, render_template, request
import requests

app = Flask(__name__)

# MyMemory Translation API configuration
MYMEMORY_API_URL = "https://api.mymemory.translated.net/get"
MAX_TEXT_LENGTH = 500
REQUEST_TIMEOUT_SECONDS = 10

# Supported ISO language codes and human-readable names
SUPPORTED_LANGUAGES = {
    "en": "English",
    "hi": "Hindi",
    "es": "Spanish",
    "fr": "French",
    "de": "German",
    "it": "Italian",
    "pt": "Portuguese",
    "ru": "Russian",
    "ja": "Japanese",
    "ko": "Korean",
    "zh-CN": "Chinese (Simplified)",
    "ar": "Arabic",
    "ta": "Tamil",
    "te": "Telugu",
    "bn": "Bengali",
    "nl": "Dutch",
    "tr": "Turkish",
}


class TranslationError(Exception):
    """Custom exception carrying a safe client-facing message and HTTP status code."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def validate_translation_payload(payload: object) -> tuple[str, str, str]:
    """Validate incoming JSON payload for translation requests.

    Returns a tuple of (cleaned_text, source_lang, target_lang).
    Raises TranslationError on invalid input.
    """
    if not isinstance(payload, dict):
        raise TranslationError("Request body must be a JSON object.", 400)

    raw_text = payload.get("text")
    source_lang = payload.get("source_lang")
    target_lang = payload.get("target_lang")

    if not isinstance(raw_text, str):
        raise TranslationError("Field 'text' is required and must be a string.", 400)

    cleaned_text = raw_text.strip()
    if not cleaned_text:
        raise TranslationError("Text to translate cannot be empty.", 400)

    if len(cleaned_text) > MAX_TEXT_LENGTH:
        raise TranslationError(
            f"Text exceeds the maximum limit of {MAX_TEXT_LENGTH} characters.",
            400,
        )

    if not isinstance(source_lang, str) or not isinstance(target_lang, str):
        raise TranslationError(
            "Fields 'source_lang' and 'target_lang' are required and must be strings.",
            400,
        )

    source_lang = source_lang.strip()
    target_lang = target_lang.strip()

    if source_lang not in SUPPORTED_LANGUAGES:
        raise TranslationError(f"Unsupported source language: '{source_lang}'.", 400)

    if target_lang not in SUPPORTED_LANGUAGES:
        raise TranslationError(f"Unsupported target language: '{target_lang}'.", 400)

    if source_lang == target_lang:
        raise TranslationError(
            "Source language and target language must be different.",
            400,
        )

    return cleaned_text, source_lang, target_lang


def call_mymemory_api(text: str, source_lang: str, target_lang: str) -> dict:
    """Send a translation request to the MyMemory API and validate the response."""
    params = {
        "q": text,
        "langpair": f"{source_lang}|{target_lang}",
    }

    try:
        response = requests.get(
            MYMEMORY_API_URL,
            params=params,
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
    except requests.Timeout as exc:
        raise TranslationError(
            "Translation request timed out. Please try again.",
            504,
        ) from exc
    except requests.RequestException as exc:
        raise TranslationError(
            "Unable to connect to the translation service. Please try again later.",
            502,
        ) from exc

    if response.status_code == 429:
        raise TranslationError(
            "Daily translation quota limit reached. Please try again later.",
            429,
        )

    if response.status_code != 200:
        raise TranslationError(
            "Translation service returned an unsuccessful response.",
            502,
        )

    try:
        data = response.json()
    except ValueError as exc:
        raise TranslationError(
            "Received an invalid response from the translation service.",
            502,
        ) from exc

    if not isinstance(data, dict):
        raise TranslationError(
            "Unexpected response format from the translation service.",
            502,
        )

    if data.get("quotaFinished") is True:
        raise TranslationError(
            "Daily translation quota limit reached. Please try again later.",
            429,
        )

    try:
        api_status = int(data.get("responseStatus", 0))
    except (TypeError, ValueError):
        api_status = 0

    if api_status == 429:
        raise TranslationError(
            "Daily translation quota limit reached. Please try again later.",
            429,
        )

    if api_status != 200:
        raise TranslationError(
            "Translation service could not complete the request.",
            502,
        )

    response_data = data.get("responseData")
    if not isinstance(response_data, dict):
        raise TranslationError(
            "Translation data was missing from the service response.",
            502,
        )

    translated_text = response_data.get("translatedText")
    if not isinstance(translated_text, str) or not translated_text.strip():
        raise TranslationError(
            "Translation service returned an empty translation.",
            502,
        )

    # Guard against MyMemory returning warning strings inside translatedText
    upper_text = translated_text.upper()
    if "MYMEMORY WARNING" in upper_text:
        raise TranslationError(
            "Daily translation quota limit reached. Please try again later.",
            429,
        )
    if "QUERY LENGTH LIMIT EXCEEDED" in upper_text:
        raise TranslationError(
            f"Text exceeds the translation service limit of {MAX_TEXT_LENGTH} characters.",
            400,
        )

    return {
        "translated_text": translated_text,
        "source_lang": source_lang,
        "target_lang": target_lang,
        "match": response_data.get("match"),
    }


@app.route("/", methods=["GET"])
def index():
    """Render the main translation web interface."""
    return render_template(
        "index.html",
        languages=SUPPORTED_LANGUAGES,
        max_characters=MAX_TEXT_LENGTH,
    )


@app.route("/api/translate", methods=["POST"])
def translate():
    """Accept JSON translation requests and return translated text or an error."""
    payload = request.get_json(silent=True)
    if payload is None:
        return (
            jsonify(
                {
                    "success": False,
                    "error": "Request body must contain valid JSON.",
                }
            ),
            400,
        )

    try:
        text, source_lang, target_lang = validate_translation_payload(payload)
        result = call_mymemory_api(text, source_lang, target_lang)
    except TranslationError as exc:
        return jsonify({"success": False, "error": exc.message}), exc.status_code

    return jsonify({"success": True, **result}), 200


@app.errorhandler(404)
def handle_not_found(_error):
    """Return a clean JSON response for unknown routes."""
    return jsonify({"success": False, "error": "Requested resource not found."}), 404


@app.errorhandler(405)
def handle_method_not_allowed(_error):
    """Return a clean JSON response for unsupported HTTP methods."""
    return jsonify({"success": False, "error": "HTTP method not allowed."}), 405


@app.errorhandler(500)
def handle_internal_error(_error):
    """Prevent internal server details from leaking to clients."""
    return jsonify({"success": False, "error": "An internal server error occurred."}), 500


if __name__ == "__main__":
    app.run(debug=True)
