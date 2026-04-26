"""
image_gen.py — Generate images via Hugging Face InferenceClient.
Model: black-forest-labs/FLUX.1-schnell
"""

import io
import os
import base64
import logging

from dotenv import load_dotenv
from huggingface_hub import InferenceClient

load_dotenv()
logger = logging.getLogger(__name__)

HF_TOKEN = os.getenv("HF_TOKEN", "")
MODEL_ID = "black-forest-labs/FLUX.1-schnell"


def build_prompt(item: dict) -> str:
    base = item.get("caption") or item.get("summary") or item.get("title", "")
    return (
        f"{base}, financial news editorial photography, "
        "cinematic lighting, professional, high quality, 4k"
    )


def generate_image(item: dict) -> str | None:
    """
    Generate an image for a news item using HF InferenceClient.
    Returns a base64 data URI string, or None if generation fails.
    """
    if not HF_TOKEN:
        logger.warning("HF_TOKEN not set, skipping image generation")
        return None

    client = InferenceClient(token=HF_TOKEN)
    prompt = build_prompt(item)

    try:
        image = client.text_to_image(prompt, model=MODEL_ID)

        buffered = io.BytesIO()
        image.save(buffered, format="JPEG")
        img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")

        logger.info("Image generated for: %s", item.get("title", "")[:50])
        return f"data:image/jpeg;base64,{img_str}"

    except Exception as exc:
        logger.warning("Image generation failed (%s): %s", type(exc).__name__, exc)
        return None