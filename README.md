# CodeAlpha Language Translation Tool

A modern, responsive Language Translation Web Application built for the **CodeAlpha Artificial Intelligence Internship**. Translations are provided by the **MyMemory Translation API** through a secure Python/Flask backend.

---

## Project Overview

The **CodeAlpha Language Translation Tool** enables users to translate text across 17 languages in a clean, accessible web interface. All translation requests are validated and proxied by a Flask backend so input limits, error states, and API responses are handled safely without exposing translation logic in the browser.

---

## Features

- **17 Supported Languages:** English, Hindi, Spanish, French, German, Italian, Portuguese, Russian, Japanese, Korean, Chinese (Simplified), Arabic, Tamil, Telugu, Bengali, Dutch, and Turkish.
- **Live Translation:** Translates user input in real time via the MyMemory Translation API (`POST /api/translate`).
- **Language Swapping:** Swaps source and target languages with one click—and swaps source/translated text when a translation is present.
- **Character Counter & Limit Enforcement:** Live character counter with a `500`-character maximum aligned with MyMemory's query limit.
- **Copy to Clipboard:** One-click copy with temporary `"Copied!"` confirmation and graceful permission error handling.
- **Text-to-Speech (TTS):** Built-in browser speech synthesis for both original and translated text, with language-appropriate voice matching and Play/Stop controls.
- **Clear & Reset:** Clears both text areas, resets the counter, stops active speech, and clears status messages.
- **Responsive UI & Clear Feedback:** Deep navy, white, and electric blue theme with a two-column desktop layout, stacked mobile layout, loading indicator, and accessible error/success banners.

---

## Technologies Used

- **Backend:** Python 3.11+, Flask, Requests
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+, Fetch API, Clipboard API, Web Speech API)
- **Translation Provider:** [MyMemory Translation API](https://api.mymemory.translated.net/get)

---

## Project Folder Structure

```text
CodeAlpha_LanguageTranslationTool/
├── app.py                  # Flask application, validation, and MyMemory API service
├── requirements.txt        # Minimal Python dependencies (Flask, requests)
├── .gitignore              # Excludes .venv, __pycache__, .env, and editor files
├── README.md               # Project documentation
├── templates/
│   └── index.html          # Semantic HTML5 translation interface
└── static/
    ├── css/
    │   └── style.css       # Responsive navy/white/blue stylesheet
    └── js/
        └── main.js         # Frontend interactivity (translate, swap, copy, clear, TTS)
```

---

## Installation & Virtual Environment Setup

### 1. Clone the repository

```bash
git clone https://github.com/pavaniishetty/CodeAlpha_LanguageTranslationTool.git
```

### 2. Navigate to the project directory

```bash
cd CodeAlpha_LanguageTranslationTool
```

### 3. Create a Python virtual environment

```bash
python -m venv .venv
```

### 4. Activate the virtual environment

**Windows (PowerShell):**

```powershell
.\.venv\Scripts\Activate.ps1
```

**Windows (Command Prompt):**

```cmd
.venv\Scripts\activate.bat
```

**macOS / Linux:**

```bash
source .venv/bin/activate
```

### 5. Install dependencies

```bash
pip install -r requirements.txt
```

---

## How to Run the Application

1. Ensure your virtual environment is activated.
2. Start the Flask server:

```bash
python app.py
```

3. Open your browser and navigate to:

```text
http://127.0.0.1:5000/
```

**Note:** If PowerShell blocks virtual environment activation due to its execution policy, you can run the application directly using:

```powershell
.\.venv\Scripts\python.exe app.py
```

---

## API Information & MyMemory Limitations

Translations are provided by the **[MyMemory Translation API](https://mymemory.translated.net/doc/spec.php)** via `https://api.mymemory.translated.net/get`.

### Internal Backend Endpoint: `POST /api/translate`

**Request (`application/json`):**

```json
{
  "text": "Hello, how are you?",
  "source_lang": "en",
  "target_lang": "es"
}
```

**Success Response (`200 OK`):**

```json
{
  "success": true,
  "translated_text": "¡Hola como están!",
  "source_lang": "en",
  "target_lang": "es",
  "match": 0.99
}
```

**Error Response (`400`, `429`, `502`, `504`):**

```json
{
  "success": false,
  "error": "Text to translate cannot be empty."
}
```

### Known MyMemory Limitations

- **No API Key Required:** Works out of the box for basic anonymous usage.
- **500-Character Per-Request Limit:** Anonymous `GET` queries are limited to 500 characters per translation request.
- **Daily Quota Limit:** Anonymous usage is subject to a shared daily character quota (typically ~5,000 characters/day per IP). When reached, the backend returns HTTP `429`.
- **No Auto-Detection in `langpair`:** Both source and target language codes must be selected explicitly.
- **Translation Memory Variability:** MyMemory combines community translation memory with machine translation, so phrasing can vary slightly across inputs.

---

## Screenshots

### Desktop View

The application provides a clean and intuitive interface for translating text across 17 languages.

![Language Translation Tool - Desktop View](docs/screenshots/desktop.png)

### Mobile View

The application features a responsive layout optimized for mobile devices.

![Language Translation Tool - Mobile View](docs/screenshots/mobile.png)

---

## Future Improvements

- Optional support for an email parameter (`de`) or paid MyMemory key via environment variables to raise daily quota limits.
- Translation history stored locally in `localStorage` for quick reuse.
- Support for additional languages and dialect variants.
- Automated CI workflow running backend unit tests on pull requests.

---

## Acknowledgements

- **[CodeAlpha](https://www.codealpha.tech/)** — Artificial Intelligence Internship program.
- **[MyMemory](https://mymemory.translated.net/)** — Free translation memory and machine translation API powering all translations in this application.
- **Flask & Requests** — Python web framework and HTTP client library.
