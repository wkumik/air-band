"""Air Band: reads the XIAO over USB and feeds it to the page at http://127.0.0.1:8377"""
import json, os, queue, socket, sys, threading, time, webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import serial
from serial.tools import list_ports

PORT = 8377
HERE = os.path.dirname(os.path.abspath(__file__))
clients, lock = set(), threading.Lock()


def send(msg):
    with lock:
        for q in clients:
            try:
                q.put_nowait(msg)
            except queue.Full:
                pass                       # a frozen tab must not hold up the others


def read_board():
    while True:
        port = next((p.device for p in list_ports.comports() if p.vid == 0x2886), None)
        if not port:
            send({"error": "Baton not found. Plug in the XIAO."})
            time.sleep(1)
            continue
        try:
            with serial.Serial(port, 115200, timeout=1) as s:
                while True:
                    f = s.readline().decode("ascii", "ignore").strip().split(",")
                    if f[0] == "B" and len(f) == 9:
                        try:
                            send([float(x) for x in f[1:]])
                        except ValueError:
                            pass
                    elif f[0] == "B" and len(f) == 5:
                        send({"error": "Old firmware on the XIAO. Run firmware/flash.ps1."})
                    elif f[0] == "E":
                        send({"error": "The XIAO can't find its motion sensor."})
        except (serial.SerialException, OSError):
            send({"error": "The baton's port is busy or was unplugged. Close baton_accordion.py if it's running."})
            time.sleep(1)


class Page(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}   # some PCs call it text/plain, and then modules refuse to load

    def __init__(self, *a, **k):
        super().__init__(*a, directory=os.path.join(HERE, "web"), **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path != "/baton":
            return super().do_GET()
        self.connection.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        q = queue.Queue(maxsize=100)
        with lock:
            clients.add(q)
        try:
            while True:
                try:
                    msg = q.get(timeout=2)
                except queue.Empty:
                    msg = {"error": "No data from the baton."}
                self.wfile.write(f"data: {json.dumps(msg)}\n\n".encode())
                self.wfile.flush()
        except OSError:
            pass
        finally:
            with lock:
                clients.discard(q)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False            # so a second copy notices the first one


if __name__ == "__main__":
    url = f"http://127.0.0.1:{PORT}"
    show = "--no-browser" not in sys.argv
    try:
        server = Server(("127.0.0.1", PORT), Page)
    except OSError:
        print("Air Band is already running.")
        if show:
            webbrowser.open(url)
        sys.exit(0)
    threading.Thread(target=read_board, daemon=True).start()
    print(f"Air Band is at {url}\nClose this window to stop it.")
    if show:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
