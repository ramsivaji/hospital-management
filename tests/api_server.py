"""Run Django on a disposable PostgreSQL test database for the React workflow."""
import os
import sys
from pathlib import Path
from wsgiref.simple_server import make_server

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "settings")

import django
from django.core.management import call_command
from django.core.wsgi import get_wsgi_application
from django.db import connections
from django.test.utils import setup_databases, teardown_databases

django.setup()
connections["default"].settings_dict["TEST"]["NAME"] = f"carepoint_ui_test_{os.getpid()}"
config = setup_databases(verbosity=0, interactive=False)
try:
    call_command("seed_demo", verbosity=0)
    with make_server("127.0.0.1", 0, get_wsgi_application()) as server:
        print(f"READY {server.server_port}", flush=True)
        # The runner sends one shutdown request after all tests finish.
        app = server.get_app()

        def handler(environ, start_response):
            if environ["PATH_INFO"] == "/_stop":
                server.finished = True
                start_response("200 OK", [])
                return [b"ok"]
            return app(environ, start_response)

        server.set_app(handler)
        while not getattr(server, "finished", False):
            server.handle_request()
finally:
    teardown_databases(config, verbosity=0)
