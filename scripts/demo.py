#!/usr/bin/env python3
"""Read-only demo of the traffic monitoring API.

Start the backend first:
    cd backend
    ./venv/bin/python -m uvicorn app.main:app --port 8000

Then run:
    python3 scripts/demo.py
    python3 scripts/demo.py --image path/to/traffic.jpg
"""
import argparse
import base64
import json
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def call(base_url, method, path, payload=None, timeout=30):
    url = base_url.rstrip("/") + path
    data = json.dumps(payload).encode() if payload is not None else None
    request = Request(
        url,
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=timeout) as response:
            raw = response.read().decode()
            return response.status, json.loads(raw) if raw else None
    except HTTPError as exc:
        raw = exc.read().decode()
        try:
            body = json.loads(raw)
        except json.JSONDecodeError:
            body = raw
        return exc.code, body
    except URLError as exc:
        print(f"\nCannot reach {url}: {exc.reason}", file=sys.stderr)
        print("Start the backend first:", file=sys.stderr)
        print(
            "  cd backend && ./venv/bin/python -m uvicorn app.main:app --port 8000",
            file=sys.stderr,
        )
        sys.exit(1)


def show(title, result):
    status, body = result
    print(f"\n=== {title} (HTTP {status}) ===")
    print(json.dumps(body, indent=2, default=str))


def main():
    parser = argparse.ArgumentParser(description="Demo the traffic monitoring API")
    parser.add_argument("--base-url", default="http://localhost:8000")
    parser.add_argument("--junction", default="1")
    parser.add_argument("--hours", type=int, default=48)
    parser.add_argument("--image", help="Optional traffic image for vehicle detection")
    args = parser.parse_args()

    junction = args.junction
    query = urlencode({"junction": junction, "hours": args.hours, "limit": 5})

    health = call(args.base_url, "GET", "/health")
    show("Health", health)
    if health[0] != 200 or health[1].get("status") != "healthy":
        print("\nBackend is not healthy. Fix that before continuing.", file=sys.stderr)
        sys.exit(1)

    show(f"Recent logs (junction {junction})", call(
        args.base_url, "GET", f"/api/v1/traffic/logs?{query}"))
    show(f"Stats (last {args.hours}h)", call(
        args.base_url, "GET",
        f"/api/v1/traffic/stats/{junction}?hours={args.hours}"))
    show(f"Current congestion (junction {junction})", call(
        args.base_url, "GET", f"/api/v1/traffic/congestion/{junction}"))

    for horizon in (1, 6):
        show(f"Prediction (+{horizon}h)", call(
            args.base_url, "POST", "/api/v1/traffic/predict",
            {"junction": junction, "hours_ahead": horizon}))

    show("Prediction history", call(
        args.base_url, "GET",
        f"/api/v1/traffic/predictions/{junction}?limit=5"))

    if args.image:
        image_path = Path(args.image)
        if not image_path.is_file():
            print(f"\nImage not found: {image_path}", file=sys.stderr)
            sys.exit(1)
        encoded = base64.b64encode(image_path.read_bytes()).decode()
        show("Vehicle detection", call(
            args.base_url, "POST", "/api/v1/traffic/detect",
            {"image_base64": encoded}, timeout=120))
    else:
        print("\n(Skipping detection: pass --image path/to/image.jpg to test it.)")

    print("\nDemo complete.")


if __name__ == "__main__":
    main()
