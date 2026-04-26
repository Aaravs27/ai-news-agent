import json
import os
import re
import logging

import requests
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "phi3")
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")

PROMPT_TEMPLATE = """You are a financial news editor. Analyze this news and respond with JSON only.

Title: {title}
Content: {content}

Respond with this exact JSON structure, no other text:
{{"summary":"3 to 4 sentence summary with key details and context","category":"analysis","caption":"short caption under 150 chars","hashtags":["tag1","tag2","tag3"],"confidence":0.8}}

Rules:
- category must be exactly one of: breaking, trending, analysis
- hashtags must be a list of exactly 3 strings without the # symbol
- confidence must be a number between 0 and 1
- Do not include newlines inside string values"""


def _extract_json(text: str) -> dict:
    """Extract and clean JSON from model output, tolerating small-model quirks."""
    text = re.sub(r"```(?:json)?", "", text).strip()
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", " ", text)
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if not match:
        raise ValueError("No JSON object found in response")
    raw = match.group()
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        raw = re.sub(r'(?<=": ")([^"]*)\n([^"]*)"', r'\1 \2"', raw)
        return json.loads(raw)


def _validate_result(data: dict) -> dict:
    """Ensure required fields exist and values are in range."""
    valid_categories = {"breaking", "trending", "analysis"}
    data["summary"] = str(data.get("summary", "No summary available."))
    data["category"] = data.get("category", "analysis")
    if data["category"] not in valid_categories:
        data["category"] = "analysis"
    data["caption"] = str(data.get("caption", ""))[:150]
    hashtags = data.get("hashtags", [])
    if not isinstance(hashtags, list):
        hashtags = []
    data["hashtags"] = [str(h).lstrip("#") for h in hashtags[:3]]
    try:
        conf = float(data.get("confidence", 0.5))
        data["confidence"] = max(0.0, min(1.0, conf))
    except (TypeError, ValueError):
        data["confidence"] = 0.5
    return data


def _fallback_result(title: str) -> dict:
    """Static fallback when all AI methods fail."""
    logger.warning("Using static fallback for: %s", title)
    return {
        "summary": title,
        "category": "analysis",
        "caption": title[:150],
        "hashtags": ["finance", "news", "markets"],
        "confidence": 0.1,
    }


def _run_anthropic(title: str, content: str) -> dict:
    if not ANTHROPIC_API_KEY:
        raise EnvironmentError("ANTHROPIC_API_KEY not set")
    prompt = PROMPT_TEMPLATE.format(title=title, content=content[:1500])
    payload = {
        "model": "claude-sonnet-4-20250514",
        "max_tokens": 512,
        "messages": [{"role": "user", "content": prompt}],
    }
    headers = {
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    }
    resp = requests.post(
        "https://api.anthropic.com/v1/messages",
        json=payload,
        headers=headers,
        timeout=30,
    )
    resp.raise_for_status()
    text = resp.json()["content"][0]["text"]
    return _validate_result(_extract_json(text))


def _run_ollama(title: str, content: str) -> dict:
    """Use Ollama REST API with format=json for reliable structured output."""
    prompt = PROMPT_TEMPLATE.format(title=title, content=content[:800])
    resp = requests.post(
        f"{OLLAMA_URL}/api/generate",
        json={
            "model": OLLAMA_MODEL,
            "prompt": prompt,
            "format": "json",
            "stream": False,
            "options": {
                "temperature": 0.1,
                "num_predict": 300,
            },
        },
        timeout=120,
    )
    resp.raise_for_status()
    text = resp.json().get("response", "")
    if not text:
        raise ValueError("Empty response from Ollama")
    return _validate_result(_extract_json(text))


def process_item(title: str, content: str) -> dict:
    """
    Process a news item through AI and return structured metadata.
    Tries Anthropic -> Ollama -> static fallback.
    """
    for name, fn in [("Anthropic", _run_anthropic), ("Ollama", _run_ollama)]:
        try:
            result = fn(title, content)
            logger.info("Processed via %s: %s", name, title[:60])
            return result
        except Exception as exc:
            logger.warning("%s failed (%s): %s", name, type(exc).__name__, exc)

    return _fallback_result(title)