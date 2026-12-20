import json
import math
import threading
from pathlib import Path
from typing import Any

from PIL import Image

MODEL_NAME = "openai/clip-vit-base-patch32"
_model: Any = None
_processor: Any = None
_model_lock = threading.Lock()


def _load_model() -> tuple[Any, Any]:
    global _model, _processor
    if _model is None or _processor is None:
        with _model_lock:
            if _model is None or _processor is None:
                from transformers import CLIPModel, CLIPProcessor

                _processor = CLIPProcessor.from_pretrained(MODEL_NAME)
                _model = CLIPModel.from_pretrained(MODEL_NAME)
                _model.eval()
    return _model, _processor


def embed_image(path: Path) -> list[float]:
    import torch

    model, processor = _load_model()
    with Image.open(path) as source:
        image = source.convert("RGB")
    inputs = processor(images=image, return_tensors="pt")
    with torch.inference_mode():
        features = model.get_image_features(**inputs)
        features = torch.nn.functional.normalize(features, p=2, dim=-1)
    return features[0].tolist()


def cosine_similarity(left: list[float], right: list[float]) -> float:
    if len(left) != len(right) or not left:
        return 0.0
    numerator = sum(a * b for a, b in zip(left, right))
    left_norm = math.sqrt(sum(value * value for value in left))
    right_norm = math.sqrt(sum(value * value for value in right))
    return numerator / (left_norm * right_norm + 1e-12)


def encode_vector(vector: list[float]) -> str:
    return json.dumps(vector, separators=(",", ":"))


def decode_vector(value: str) -> list[float]:
    parsed: Any = json.loads(value)
    if not isinstance(parsed, list) or not all(isinstance(x, (int, float)) for x in parsed):
        raise ValueError("Stored image embedding is malformed")
    return [float(x) for x in parsed]


def lexical_overlap(left: str, right: str) -> float:
    a = {word.casefold() for word in left.split() if len(word) > 2}
    b = {word.casefold() for word in right.split() if len(word) > 2}
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)
