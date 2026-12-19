# Configure the TaskFlow AI Assistant with Groq

TaskFlow's AI assistant uses Groq's hosted inference API. The project uses the OpenAI JavaScript SDK in OpenAI-compatible mode, pointed at Groq's API endpoint. This does **not** use an OpenAI API key or ChatGPT subscription/API credits.

## 1. Create a Groq API key

1. Visit https://console.groq.com/keys.
2. Sign in and create an API key.
3. Copy it once and keep it private.

## 2. Configure the backend

Open `server/.env` (not `client/.env`) and add:

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=openai/gpt-oss-20b
```

Keep the existing `PORT`, `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` values. Do not commit `.env` or paste the key into chat, source files, screenshots, or GitHub.

## 3. Install and restart the backend

From Windows CMD:

```cmd
cd /d path\to\TaskFlow\server
npm install
npm run dev
```

Restart the server whenever `.env` changes. No new frontend environment variable is required.

## 4. Test the assistant

1. Start the frontend and sign in to TaskFlow.
2. Open **AI Assistant**.
3. Enter a project description and select **Generate project plan**.
4. Confirm the response includes a summary and tasks with title, description, priority, and estimated hours.

The endpoint is `POST /api/assistant/plan` and requires a valid TaskFlow login token.

## Troubleshooting

- **AI assistant is not configured**: `GROQ_API_KEY` is missing or the backend was not restarted after adding it.
- **Groq rejected the API key**: check that the key is copied correctly and is active in the Groq console.
- **Rate limit or quota reached (429)**: wait for the Groq limit window to reset or review the limits shown in your Groq account. Free-tier limits can change and vary by model.
- **Selected model/request rejected**: verify the model ID is currently available to your Groq account. The default in this project is `openai/gpt-oss-20b`; change `GROQ_MODEL` if necessary.
- **AI service temporarily unavailable**: check backend CMD logs and Groq service status, then retry.

## Security notes

- The Groq key is read only by the Express backend.
- Never use `VITE_GROQ_API_KEY` or expose the key in React code.
- The assistant returns suggested plans only. It does not automatically create tasks in the database; users must review suggestions.
- Groq API access is separate from a ChatGPT subscription and subject to Groq's own terms, model availability, and rate limits.
