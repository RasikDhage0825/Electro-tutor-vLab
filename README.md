# Electro-Tutor Virtual Lab

## Run locally

Use Node.js 20 or later. Run `npm ci` and `npm start`, then open [Electro-Tutor](http://127.0.0.1:3000). Build a circuit in Free Work or choose a First Year or Second Year – First Sem experiment from the header. The second-year DC and AC practicals include step-by-step wiring guidance from Lab Partner. Startup builds the Tailwind CSS for the guided labs locally.

The circuit simulations work without an AI key. To enable the assistant, add `GROQ_API_KEY` to a local `.env` file. Existing deployments can continue using `GROQ_API_KEY_1`, `GROQ_API_KEY_2`, and `GROQ_API_KEY_3`.

## Host the app

Serve the frontend and assistant from the same Express server. Set `HOST=0.0.0.0` if your hosting platform requires it and terminates HTTPS in front of the Node process. On Render, the app binds to that address automatically. Set `LAB_ACCESS_PASSWORD` in the hosting environment and sign in as `lab` with that password. The assistant is disabled on hosted or production configurations without a password. Use `npm start` as the start command.

## Run tests

`npm test` runs the circuit and API checks with a simulated Groq response.

Free Work supports DC, digital logic, sampled signals, and transient analysis for selected analog components. Free Work's function generator and oscilloscope can test supported analog circuits, such as the included 2N7000 amplifier. Component models are simplified and cover a subset of Multisim experiments.
