set -eu
npm run build
if [ "${VERCEL_ENV:-}" = production ] && [ "${CAREPOINT_INITIALIZE_DEMO:-}" = 1 ]; then
    uv run --python 3.12 --with-requirements requirements.txt python backend/manage.py migrate --noinput
    uv run --python 3.12 --with-requirements requirements.txt python backend/manage.py seed_demo
fi
