// HOW TO RUN: 1) In the repo root run: uvicorn app.main:app --host 0.0.0.0 --port 8000
// 2) In the Ports tab set ports 8000 and 5500 to Public. 3) Open ui/index.html with Live Server (port 5500).
// The API address is detected automatically in Codespaces; set API_URL_OVERRIDE below to force one.
const API_URL_OVERRIDE = "";
const API_URL = API_URL_OVERRIDE || (
  location.hostname.endsWith(".app.github.dev")
    ? location.origin.replace(/-\d+\.app\.github\.dev$/, "-8000.app.github.dev")
    : "http://localhost:8000"
);
// Use "mock", "mock422", "mockError", or "live".
const MODE = "live";
const TIMEOUT = 300000;

const form = document.getElementById("chatForm");
const question = document.getElementById("question");
const tokens = document.getElementById("tokens");
const temperature = document.getElementById("temperature");
const button = document.getElementById("submitButton");
const status = document.getElementById("status");
const errorBox = document.getElementById("error");
const result = document.getElementById("result");
const empty = document.getElementById("empty");
const copyButton = document.getElementById("copyButton");
const clearButton = document.getElementById("clearButton");
const suggestions = document.querySelectorAll(".suggestion");
document.getElementById("modeLabel").textContent = MODE === "live" ? "Live API mode" : "Mock testing mode";

function updateCount() {
  document.getElementById("count").textContent = question.value.length + " / 2000";
}
question.addEventListener("input", updateCount);
suggestions.forEach(item => {
  item.onclick = () => { question.value = item.textContent; updateCount(); question.focus(); };
});
clearButton.onclick = () => {
  question.value = "";
  updateCount();
  result.hidden = true;
  copyButton.hidden = true;
  errorBox.hidden = true;
  empty.hidden = false;
  empty.textContent = "Your answer will appear here.";
};
copyButton.onclick = async () => {
  try {
    await navigator.clipboard.writeText(document.getElementById("answer").textContent);
    copyButton.textContent = "Copied!";
  } catch {
    copyButton.textContent = "Select text to copy";
  }
};

tokens.oninput = () => document.getElementById("tokenValue").textContent = tokens.value;
temperature.oninput = () => document.getElementById("tempValue").textContent = temperature.value;

// Mock responses allow testing without the model server.
async function sendQuestion(data, signal) {
  if (MODE !== "live") {
    await new Promise(resolve => setTimeout(resolve, 600));
    if (MODE === "mockError") throw new Error("Mock: API is unreachable.");
    if (MODE === "mock422") {
      return new Response(JSON.stringify({detail: [{loc: ["body", "question"], msg: "Example validation error"}]}), {status: 422});
    }
    return new Response(JSON.stringify({answer: "Mock answer for: " + data.question, latency_ms: 600}), {status: 200});
  }
  return fetch(API_URL + "/chat", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(data),
    signal: signal
  });
}

form.addEventListener("submit", async function(event) {
  event.preventDefault();
  errorBox.hidden = true;
  result.hidden = true;
  copyButton.hidden = true;
  empty.hidden = false;
  empty.textContent = "Your answer will appear here.";
  const data = {
    question: question.value.trim(),
    max_new_tokens: Number(tokens.value),
    temperature: Number(temperature.value)
  };
  if (!data.question || data.question.length > 2000) {
    errorBox.textContent = "Enter a question between 1 and 2000 characters.";
    errorBox.hidden = false;
    return;
  }
  button.disabled = true;
  clearButton.disabled = true;
  question.readOnly = true;
  tokens.disabled = true;
  temperature.disabled = true;
  suggestions.forEach(item => item.disabled = true);
  empty.textContent = "Waiting for the response…";
  status.textContent = "Generating answer... Please wait.";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const response = await sendQuestion(data, controller.signal);
    const body = await response.json().catch(() => null);
    if (response.status === 422) {
      const details = Array.isArray(body?.detail)
        ? body.detail.map(item => (Array.isArray(item.loc) ? item.loc.join(".") : "Input") + ": " + item.msg).join("; ")
        : "Check your question and generation settings.";
      throw new Error("Validation error (422): " + details);
    }
    if (!response.ok) throw new Error("API error (" + response.status + "). Please try again.");
    if (!body || typeof body.answer !== "string" || typeof body.latency_ms !== "number") {
      throw new Error("The API returned an unexpected response.");
    }
    document.getElementById("answer").textContent = body.answer;
    document.getElementById("latency").textContent = "Response time: " + body.latency_ms + " ms (" + (body.latency_ms / 1000).toFixed(2) + " s)" + (MODE !== "live" ? " (mock)" : "");
    result.hidden = false;
    empty.hidden = true;
    copyButton.hidden = false;
    copyButton.textContent = "Copy";
  } catch (error) {
    if (error.name === "AbortError") errorBox.textContent = "Request timed out after 5 minutes. Please try again.";
    else if (error instanceof TypeError) errorBox.textContent = "Cannot reach the API. Check your connection and ask P6 to check Codespaces and CORS.";
    else errorBox.textContent = error.message;
    errorBox.hidden = false;
    empty.textContent = "No answer received. Please try again.";
  } finally {
    clearTimeout(timer);
    button.disabled = false;
    clearButton.disabled = false;
    question.readOnly = false;
    tokens.disabled = false;
    temperature.disabled = false;
    suggestions.forEach(item => item.disabled = false);
    status.textContent = "";
  }
});
