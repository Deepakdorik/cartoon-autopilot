"""Calls the free Gemini text models and checks that the answer has the expected shape."""
import json
import os

from . import config, errors

API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
FALLBACK_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"


class BadAnswer(RuntimeError):
    """The model returned something unusable; try again."""


def _matches(value, schema: dict, path: str = "answer") -> None:
    kind = schema["type"]
    expected = {"object": dict, "array": list, "string": str, "boolean": bool}.get(kind)
    if kind == "integer":
        valid = isinstance(value, int) and not isinstance(value, bool)
    elif kind == "number":
        valid = isinstance(value, (int, float)) and not isinstance(value, bool)
    else:
        valid = isinstance(value, expected)
    if not valid:
        raise BadAnswer(f"{path} should be {kind}")
    if "enum" in schema and value not in schema["enum"]:
        raise BadAnswer(f"{path} has an unknown value")
    if kind == "object":
        for key in schema["required"]:
            if key not in value:
                raise BadAnswer(f"{path}.{key} is missing")
            _matches(value[key], schema["properties"][key], f"{path}.{key}")
    if kind == "array":
        for index, item in enumerate(value):
            _matches(item, schema["items"], f"{path}[{index}]")


def _text(data: dict) -> str:
    parts = []
    for step in data.get("steps", []):
        if step.get("type") == "model_output":
            parts.extend(part["text"] for part in step.get("content", []) if "text" in part)
    # Reply shape of the older generateContent endpoint
    for candidate in data.get("candidates", [])[:1]:
        parts.extend(part["text"] for part in candidate.get("content", {}).get("parts", []) if "text" in part)
    return "".join(parts).strip()


def ask(session, prompt: str, schema: dict, system: str) -> dict:
    key = os.environ["GEMINI_API_KEY"]
    headers = {"x-goog-api-key": key, "Content-Type": "application/json", "Api-Revision": "2026-05-20"}

    def post(model):
        response = session.post(API_URL, headers=headers, timeout=180, json={
            "model": model,
            "system_instruction": system,
            "input": prompt,
            "response_format": {"type": "text", "mime_type": "application/json", "schema": schema},
            "generation_config": {"max_output_tokens": 8000},
        })
        if response.status_code != 503:
            return response
        # Overloaded: the older generateContent endpoint is served separately and may still have room
        print(f"{model} busy on the interactions endpoint, trying generateContent")
        fallback = session.post(FALLBACK_URL.format(model=model), timeout=180,
                                headers={"x-goog-api-key": key, "Content-Type": "application/json"}, json={
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "responseJsonSchema": schema,
                                 "maxOutputTokens": 8000},
        })
        if fallback.status_code < 400:
            return fallback
        reason = errors.describe(fallback)
        print(f"generateContent also failed: {reason}")
        if fallback.status_code == 429 and "per day" in reason.lower():
            return fallback  # the model's free daily limit is used up: let call_models skip it for this run
        return response  # keep the original 503 so the model is retried later, never marked missing

    response = errors.call_models(post, config.TEXT_MODELS, "Gemini")
    try:
        answer = json.loads(_text(response.json()))
    except ValueError as error:
        raise BadAnswer("Gemini did not return valid JSON") from error
    _matches(answer, schema)
    return answer
