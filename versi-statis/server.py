"""Server lokal untuk Studio Warna Truk. Pakai: python server.py [port]"""
import http.server
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 5173


class Handler(http.server.SimpleHTTPRequestHandler):
    # Windows kadang memetakan .js ke text/plain lewat registry, dan browser
    # menolak modul ES dengan tipe itu. Tetapkan tipe secara eksplisit.
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler) as httpd:
        print(f"Studio Warna Truk berjalan di http://localhost:{PORT}  (Ctrl+C untuk berhenti)")
        httpd.serve_forever()
