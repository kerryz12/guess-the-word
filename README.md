# Guess the Word

Ask yes or no questions to guess the mystery word!

## Enable Gemini

Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey).
For local development, add it to `server/.env` and run `npm start` from the
`server` directory.

```dotenv
GEMINI_API_KEY=your_key_here
```

For Docker Compose, put the same setting in the repository root `.env` or set
it in the environment where you run Compose. Restart the server or recreate
the Compose container after updating the key, then switch on **Asking Gemini**
in the game.

FEATURES TO IMPLEMENT:

- Add user profiles
