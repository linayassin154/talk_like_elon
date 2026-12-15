# Talk Like Elon — User Interface

## How to Run

Open a terminal inside the `ui/` folder and run:

`python -m http.server 5500`

Then open http://localhost:5500 in your browser.

Alternatively, use the VS Code Live Server extension. No additional frontend libraries are required.

## API Configuration

Open `script.js` and configure the following settings:

- `API_URL`: P6's current public Codespaces URL, without a trailing slash.
- `MODE`: Set to `"live"` for normal operation and final submission.
- `TIMEOUT`: 300,000 milliseconds (5 minutes).

Ensure that the backend is running, port 8000 is public, and CORS is enabled.

## Interface Features

- Question input with a 2,000-character limit.
- Suggested questions.
- Adjustable maximum new tokens (1–512).
- Adjustable temperature (0–1.5).
- Generated answer display.
- API response latency in milliseconds and seconds.
- Copy and clear buttons.
- Input validation and error handling.

## Testing Modes

| Mode | Purpose |
|---|---|
| `live` | Connect to the actual backend API. |
| `mock` | Simulate a successful response. |
| `mock422` | Simulate an HTTP 422 validation error. |
| `mockError` | Simulate an unreachable API. |

Refresh the browser after changing the mode. Always restore live mode before submission.

Mock responses and errors are simulated and do not represent actual model outputs or live API failures.

## API Verification

- Check the `/health` endpoint.
- Check the `/docs` endpoint.
- Test suggested and custom questions.
- Verify generation parameters, answers, and response latency.
- Test the placeholder API if available.
- Capture successful responses and error states for the project report.

## Disclaimer

This project is an educational simulation. Generated answers are not actual statements made by Elon Musk.

## Image Attribution

The portrait is stored locally as `elon.webp`. Its original source, attribution, and license must be confirmed before public publication.