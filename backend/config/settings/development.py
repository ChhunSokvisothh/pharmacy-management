from .base import *

SECRET_KEY = SECRET_KEY or "local-development-only-key"

DEBUG = os.getenv("DJANGO_DEBUG", "true").lower() == "true"
ALLOWED_HOSTS = ["localhost", "127.0.0.1", *ALLOWED_HOSTS]
