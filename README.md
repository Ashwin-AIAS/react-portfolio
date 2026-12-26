# My portfolio

The source of [my portfolio site](https://react-portfolio-theta-steel.vercel.app/). It shows my projects and has an assistant that answers questions about them by text or voice.

Built with React, Vite, Tailwind CSS and Framer Motion. The assistant uses the Gemini API and runs on Vercel.

## How the assistant is protected

A public page with an AI key behind it is easy to abuse, so the key never reaches the browser:

- The browser sends only the chat messages and the name of a persona. The prompts stay on the server.
- Voice chat uses tokens that work once.
- Requests are limited per visitor through Upstash Redis. If the limiter is not available, the assistant stays off.
- The build fails if it finds something that looks like a secret.

[SECURITY.md](SECURITY.md) has the details.

## Run it

```bash
git clone https://github.com/Ashwin-AIAS/react-portfolio.git
cd react-portfolio
npm install
npm run dev
```

The assistant needs your own keys. The names are in `.env.example`.

## Where things are

| Path | Content |
| --- | --- |
| `src/data/portfolioData.js` | All texts about me and my projects |
| `src/components/sections/` | The sections of the page |
| `src/voice-guide/` | The voice guide |
| `api/` | Server functions for chat and voice |
| `shared/personaPrompts.js` | Prompts, used on the server only |
