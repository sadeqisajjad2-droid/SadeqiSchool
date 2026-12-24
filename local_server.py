# ClassPulse local folder helper. Opens the selected classes folder in Windows Explorer.
# The helper listens only on loopback. GitHub Pages origins are allowed for the
# explicit browser-to-local-helper request; no files are served to the remote page.
import http.server
import json
import os
import socketserver
from pathlib import Path
from urllib.parse import urlparse

HOST = "127.0.0.1"
PORT = 8798
ROOT = Path(__file__).resolve().parent
CONFIG = ROOT / ".shadschool_classes_folder.json"


def load_saved_folder():
    try:
        value = json.loads(CONFIG.read_text(encoding="utf-8"))
        path = Path(value.get("path", ""))
        if path.is_dir() and path.name == "کلاس ها":
            return path
    except Exception:
        pass
    return None


def choose_folder():
    # Native Windows folder dialog via Python's Tk bindings; PowerShell is not used.
    try:
        import tkinter as tk
        from tkinter import filedialog
    except Exception as exc:
        raise RuntimeError("پنجره انتخاب پوشه در Python این ویندوز در دسترس نیست. نسخه کامل Python را نصب کنید.") from exc

    window = tk.Tk()
    window.withdraw()
    try:
        window.attributes("-topmost", True)
        selected = filedialog.askdirectory(
            parent=window,
            title="پوشه «کلاس ها» را انتخاب کنید",
            mustexist=True,
        )
    finally:
        window.destroy()
    if not selected:
        return None
    path = Path(selected).resolve()
    if not path.is_dir() or path.name != "کلاس ها":
        raise ValueError("لطفاً خود پوشه‌ای را انتخاب کنید که نام آن دقیقاً «کلاس ها» است.")
    CONFIG.write_text(json.dumps({"path": str(path)}, ensure_ascii=False, indent=2), encoding="utf-8")
    return path


def allowed_origin(origin):
    if not origin:
        return True
    try:
        parsed = urlparse(origin)
        host = (parsed.hostname or "").lower()
        if parsed.scheme == "http" and host in ("127.0.0.1", "localhost"):
            return True
        # GitHub Pages project and user sites.
        if parsed.scheme == "https" and (host == "github.io" or host.endswith(".github.io")):
            return True
    except Exception:
        pass
    return False


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _cors(self):
        origin = self.headers.get("Origin", "")
        if origin and allowed_origin(origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "X-ShadSchool-Local, Content-Type")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Access-Control-Max-Age", "600")

    def do_OPTIONS(self):
        if self.path != "/__open_classes_folder" or not allowed_origin(self.headers.get("Origin", "")):
            self.send_error(403)
            return
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        if self.path != "/__open_classes_folder":
            self.send_error(404)
            return
        if self.client_address[0] not in ("127.0.0.1", "::1"):
            self.send_error(403)
            return
        if self.headers.get("X-ShadSchool-Local") != "1":
            self.send_error(403)
            return
        if not allowed_origin(self.headers.get("Origin", "")):
            self.send_error(403)
            return
        try:
            folder = load_saved_folder()
            selected = False
            if folder is None:
                folder = choose_folder()
                selected = True
            if folder is None:
                self._json(400, {"ok": False, "message": "انتخاب پوشه لغو شد."})
                return
            if not folder.is_dir() or folder.name != "کلاس ها":
                CONFIG.unlink(missing_ok=True)
                self._json(400, {"ok": False, "message": "مسیر ذخیره‌شده دیگر معتبر نیست؛ دوباره انتخاب کنید."})
                return
            if os.name != "nt":
                self._json(501, {"ok": False, "message": "باز کردن مستقیم پوشه فقط در ویندوز فعال است."})
                return
            os.startfile(str(folder))
            self._json(200, {"ok": True, "selected": selected, "message": "پوشه در File Explorer باز شد."})
        except Exception as exc:
            self._json(500, {"ok": False, "message": str(exc)})

    def _json(self, status, payload):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, fmt, *args):
        print("[ClassPulse] " + (fmt % args))


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    print("ClassPulse local helper: http://127.0.0.1:%d/" % PORT)
    print("Keep this window open while using the GitHub-hosted manager.")
    Server((HOST, PORT), Handler).serve_forever()
