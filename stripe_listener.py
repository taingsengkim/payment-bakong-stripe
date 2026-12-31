"""Forward Stripe sandbox events to the payment service on port 8001, run with uv or Docker."""
import os
from pathlib import Path
import re
import subprocess
import time

from dotenv import dotenv_values

IMAGE = "stripe/stripe-cli:latest"
NAME = "bakong-stripe-listener"
FORWARD_TO = "http://host.docker.internal:8001/api/payments/webhooks/stripe"
EVENTS = ",".join([
    "checkout.session.completed", "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed", "checkout.session.expired",
])


def main():
    path = Path(".env")
    content = path.read_bytes()
    settings = dotenv_values(path)
    key = settings.get("STRIPE_SECRET_KEY", "")
    if not key.startswith(("sk_test_", "rk_test_")):
        raise SystemExit("Enter a sandbox key in .env first.")
    environment = {**os.environ, "STRIPE_API_KEY": key}

    def docker(*args):
        return subprocess.run(["docker", *args], env=environment, capture_output=True,
                              text=True, timeout=60)

    if docker("inspect", "--format", "{{.State.Running}}", NAME).stdout.strip() == "true":
        print("The Stripe listener is already running.")
        return
    result = docker("run", "--rm", "-e", "STRIPE_API_KEY", IMAGE, "listen", "--print-secret")
    match = re.search(r"\bwhsec_[A-Za-z0-9]+", result.stdout)
    if result.returncode or not match:
        raise SystemExit("Could not retrieve a sandbox signing secret.")
    secret = match[0].encode("ascii")
    if path.read_bytes() != content:
        raise SystemExit("The settings changed during startup. Run again.")
    if re.search(rb"(?m)^STRIPE_WEBHOOK_SECRET=", content):
        updated = re.sub(rb"(?m)^STRIPE_WEBHOOK_SECRET=[^\r\n]*", b"STRIPE_WEBHOOK_SECRET=" + secret, content)
    else:
        updated = content + b"\nSTRIPE_WEBHOOK_SECRET=" + secret + b"\n"
    if updated != content:
        path.write_bytes(updated)
        if docker("compose", "ps", "-q", "payment").stdout.strip():
            subprocess.run(["docker", "compose", "up", "-d", "--wait", "payment"], check=True)
        else:
            print("The signing secret changed. Restart run.py to load it.")
    result = docker("run", "-d", "--rm", "--name", NAME, "--log-driver", "none", "-e", "STRIPE_API_KEY",
                    IMAGE, "listen", "--events", EVENTS, "--forward-to", FORWARD_TO)
    time.sleep(2)
    if result.returncode or docker("inspect", "--format", "{{.State.Running}}", NAME).stdout.strip() != "true":
        raise SystemExit("The listener could not start.")
    print("Stripe webhook forwarding is running.")


if __name__ == "__main__":
    main()
