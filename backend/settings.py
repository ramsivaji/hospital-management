import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv
from psycopg.conninfo import conninfo_to_dict

ROOT = Path(__file__).resolve().parent.parent
HOSTED = os.getenv("VERCEL") == "1" and os.getenv("VERCEL_ENV") != "development"
if not HOSTED:
    load_dotenv(ROOT / ".env")
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
if not SECRET_KEY:
    raise ImproperlyConfigured("Set DJANGO_SECRET_KEY to a random, persistent secret.")

ALLOWED_HOSTS = [host.strip() for host in os.getenv("DJANGO_ALLOWED_HOSTS", "").split(",") if host.strip()]
if HOSTED:
    for key in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
        if os.getenv(key):
            ALLOWED_HOSTS.append(os.environ[key])
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
else:
    ALLOWED_HOSTS += ["localhost", "127.0.0.1"]
    CSRF_TRUSTED_ORIGINS = ["http://127.0.0.1:5173", "http://localhost:5173"]
ROOT_URLCONF = "clinic.urls"
INSTALLED_APPS = ["django.contrib.auth", "django.contrib.contenttypes", "django.contrib.sessions", "clinic"]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
]
database_url = os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL")
if database_url:
    params = conninfo_to_dict(database_url)
    connection = {
        "NAME": params.pop("dbname", "postgres"),
        "USER": params.pop("user", ""),
        "PASSWORD": params.pop("password", ""),
        "HOST": params.pop("host", ""),
        "PORT": params.pop("port", ""),
        "OPTIONS": params,
        # A transaction pooler can assign another server connection between queries.
        "DISABLE_SERVER_SIDE_CURSORS": True,
    }
    params["prepare_threshold"] = None
    if HOSTED:
        params.setdefault("sslmode", "require")
    params.setdefault("connect_timeout", 8)
else:
    if HOSTED:
        raise ImproperlyConfigured("Configure a hosted PostgreSQL DATABASE_URL in Vercel.")
    connection = {
        "NAME": os.getenv("PGDATABASE", "carepoint"),
        "USER": os.getenv("PGUSER", "carepoint"),
        "PASSWORD": os.getenv("PGPASSWORD", ""),
        "HOST": os.getenv("PGHOST", "127.0.0.1"),
        "PORT": os.getenv("PGPORT", "5432"),
    }
DATABASES = {"default": {"ENGINE": "django.db.backends.postgresql", **connection}}
USE_TZ = True
TIME_ZONE = "Asia/Kolkata"
