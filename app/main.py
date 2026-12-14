import random
import threading
import time
from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from huggingface_hub import hf_hub_download
from llama_cpp import Llama
from pydantic import BaseModel, Field, field_validator

from app.config import GGUF_FILENAME, HF_REPO_ID, SYSTEM_PROMPT

BASE_MODEL = "unsloth/Llama-3.2-3B-Instruct"
QUANTIZATION = "Q4_K_M"
FIXED_DATE = "26 Jul 2024"  # same date as in training

llm = None
llm_lock = threading.Lock()  # the model can only answer one request at a time


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load the model once, when the app starts
    global llm
    path = hf_hub_download(repo_id=HF_REPO_ID, filename=GGUF_FILENAME)
    llm = Llama(model_path=path, n_ctx=4096, n_threads=2, verbose=False)
    yield


app = FastAPI(title="Talk Like Elon", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    max_new_tokens: int = Field(default=256, ge=1, le=512)
    temperature: float = Field(default=0.7, ge=0, le=1.5)
    seed: Optional[int] = None

    @field_validator("question")
    @classmethod
    def not_blank(cls, value):
        if not value.strip():
            raise ValueError("question must not be empty")
        return value


class ChatResponse(BaseModel):
    answer: str
    latency_ms: int


def build_prompt(question: str) -> str:
    # Built by hand so it matches the training template exactly
    return (
        "<|start_header_id|>system<|end_header_id|>\n\n"
        f"Cutting Knowledge Date: December 2023\nToday Date: {FIXED_DATE}\n\n{SYSTEM_PROMPT}<|eot_id|>"
        "<|start_header_id|>user<|end_header_id|>\n\n" + question + "<|eot_id|>"
        "<|start_header_id|>assistant<|end_header_id|>\n\n"
    )


@app.get("/health")
def health():
    return {
        "status": "ok",
        "model": HF_REPO_ID,
        "base_model": BASE_MODEL,
        "quantization": QUANTIZATION,
    }


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    seed = request.seed if request.seed is not None else random.randrange(2**31)
    with llm_lock:
        start = time.perf_counter()
        tokens = llm.tokenize(build_prompt(request.question).encode("utf-8"), add_bos=True, special=True)
        llm.reset()  # no conversation history between requests
        output = llm(
            tokens,
            max_tokens=request.max_new_tokens,
            temperature=request.temperature,
            seed=seed % 2**32,
            repeat_penalty=1.1,
            stop=["<|eot_id|>"],
        )
        latency_ms = int((time.perf_counter() - start) * 1000)
    return ChatResponse(answer=output["choices"][0]["text"].strip(), latency_ms=latency_ms)
