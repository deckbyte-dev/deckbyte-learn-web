"""Serve dist/ like Cloudflare Pages does: /course/<slug> shows course.html and
a missing page shows 404.html.

    python3 build/serve.py [port]
"""

import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DIST = Path(__file__).resolve().parent.parent / "dist"


class Handler(SimpleHTTPRequestHandler):
    def send_head(self):
        path = self.path.split("?")[0].split("#")[0]
        if path.startswith("/course/"):
            self.path = "/course.html"
        elif not Path(self.translate_path(path)).exists():
            self.path = "/404.html"
        return super().send_head()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
    server = ThreadingHTTPServer(("", port), partial(Handler, directory=str(DIST)))
    print(f"http://localhost:{port}")
    server.serve_forever()
