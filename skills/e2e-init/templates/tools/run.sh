#!/usr/bin/env bash
# Single entrypoint for the e2e-tester agent.
#   tools/run.sh setup                 install Playwright tooling (once; PROFILE=http has nothing to install)
#   tools/run.sh start | stop | status manage the app server started by this script
#   tools/run.sh doctor                is the app of this checkout up, with data? (run first)
#   tools/run.sh drive <command>       drive the app step by step (drive help lists commands; browser for PROFILE=ui, HTTP/GraphQL for PROFILE=http)
#   tools/run.sh run [ID ... | all]    run cases ('all' = every case not tagged @draft; PROFILE=ui only)
# Exit codes for `run`: 0 all pass, 1 some case failed, 2 environment/setup problem or no case selected.

TOOLS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
E2E_DIR="$(cd "$TOOLS_DIR/.." && pwd)"
# shellcheck source=config.sh
source "$TOOLS_DIR/config.sh"
REQUIRES="${E2E_REQUIRES-${REQUIRES:-}}"   # env var E2E_REQUIRES overrides config.sh (used to test the preflight)
PROFILE="${PROFILE:-ui}"                   # ui = browser (Playwright), http = HTTP/GraphQL API (Node fetch, no dependencies)
DATA_MATCH="${DATA_MATCH:-}"; [ -n "$DATA_MATCH" ] || DATA_MATCH='"data":\[{'   # grep pattern (BRE) the DATA_URL body must match
APP_ROOT="$(cd "$E2E_DIR/$APP_DIR" && pwd)"
RUN_DIR="$E2E_DIR/.run"
PID_FILE="$RUN_DIR/server.pid"
mkdir -p "$RUN_DIR"

use_node() {
  # nvm is not safe under `set -u`, so this script does not use it.
  # shellcheck disable=SC1091
  source "$HOME/.nvm/nvm.sh" >/dev/null 2>&1
  nvm use "$1" >/dev/null 2>&1 || { echo "node $1 is not installed in nvm" >&2; exit 2; }
}

server_alive() { [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; }
app_reachable() { curl -s -o /dev/null --max-time 5 "$READY_URL"; }

# True when something already listens on the port of READY_URL. HTTP reachability alone is not
# enough: a dev server that is busy compiling may not answer in time, and starting a second one
# fails with EADDRINUSE while tests silently hit the first.
port_in_use() {
  local port
  port="$(echo "$READY_URL" | sed -nE 's#^[a-z]+://[^:/]+:([0-9]+).*#\1#p')"
  [ -n "$port" ] && ss -ltn 2>/dev/null | awk '{print $4}' | grep -qE "[:.]${port}\$"
}

descendants() {
  local c
  for c in $(pgrep -P "$1" 2>/dev/null); do echo "$c"; descendants "$c"; done
}

# Generated files the app needs but git does not track (e.g. built CSS). Missing = env problem, not a test failure:
# without them the app answers 500 and every case fails for a reason unrelated to the feature under test.
check_prereq() {
  local f
  for f in ${PREREQ_FILES:-}; do
    if [ ! -e "$APP_ROOT/$f" ]; then
      echo "run.sh: ENV PROBLEM (exit 2): missing $f in $APP_ROOT. Run 'tools/run.sh setup' (PREP_CMD in config.sh generates it). This is not a test failure." >&2
      exit 2
    fi
  done
}

# Dependencies that must already be running (e.g. a backend API); run.sh never starts them.
# Any HTTP answer counts (a 404 on the root is fine); no answer is an environment problem, not a test failure.
check_requires() {
  local url code
  for url in $REQUIRES; do
    code="$(curl -s -o /dev/null --max-time 5 -w '%{http_code}' "$url")"
    if [ "$code" = "000" ]; then
      echo "run.sh: ENV PROBLEM (exit 2): required dependency not reachable: $url. See project.md, 'Dependencies outside this suite'. This is not a test failure." >&2
      exit 2
    fi
  done
}

cmd_status() {
  local url code
  for url in $REQUIRES; do
    code="$(curl -s -o /dev/null --max-time 5 -w '%{http_code}' "$url")"
    if [ "$code" = "000" ]; then echo "dependency DOWN: $url"; else echo "dependency up: $url (HTTP $code)"; fi
  done
  if server_alive; then echo "server started by run.sh is running (pid $(cat "$PID_FILE"))"; return 0; fi
  if app_reachable; then echo "app reachable at $READY_URL but NOT started by run.sh"; return 0; fi
  echo "app not running"; return 1
}

cmd_start() {
  if server_alive; then echo "server already running"; return 0; fi
  check_requires
  check_prereq
  if port_in_use || app_reachable; then
    echo "port/app at $READY_URL is already in use by a process not started by run.sh; refusing to start another (and not touching it)" >&2
    exit 2
  fi
  use_node "$APP_NODE"
  cd "$APP_ROOT" || exit 2
  # setsid makes the server its own process group, so `stop` can kill exactly this group.
  setsid bash -c "exec $START_CMD" >"$RUN_DIR/server.log" 2>&1 </dev/null &
  echo $! >"$PID_FILE"
  echo "waiting up to ${READY_TIMEOUT}s for $READY_URL ..."
  for _ in $(seq 1 "$READY_TIMEOUT"); do
    if ! server_alive; then echo "server exited early, see $RUN_DIR/server.log" >&2; exit 2; fi
    app_reachable && { echo "ready"; return 0; }
    sleep 1
  done
  echo "timeout waiting for $READY_URL, see $RUN_DIR/server.log" >&2
  exit 2
}

cmd_stop() {
  # Also stop a drive browser left open (only the one drive.js started, by its pid file).
  if [ -f "$RUN_DIR/browser.pid" ]; then
    kill -TERM -- "-$(cat "$RUN_DIR/browser.pid")" 2>/dev/null || kill -TERM "$(cat "$RUN_DIR/browser.pid")" 2>/dev/null
    rm -f "$RUN_DIR/browser.pid"
    echo "drive browser stopped"
  fi
  [ -f "$PID_FILE" ] || { echo "no server started by run.sh"; return 0; }
  pid="$(cat "$PID_FILE")"
  kids="$(descendants "$pid")"   # workers can leave the process group, so collect the tree first
  kill -TERM -- "-$pid" 2>/dev/null
  [ -n "$kids" ] && kill -TERM $kids 2>/dev/null
  sleep 2
  kill -KILL -- "-$pid" 2>/dev/null
  [ -n "$kids" ] && kill -KILL $kids 2>/dev/null
  rm -f "$PID_FILE"
  echo "stopped"
}

cmd_setup() {
  if [ "$PROFILE" = "ui" ]; then
    use_node "$E2E_NODE"
    cd "$TOOLS_DIR" || exit 2
    npm install --no-audit --no-fund || exit 2
    npx playwright install chromium || exit 2
  fi
  if [ -n "${PREP_CMD:-}" ]; then
    use_node "$APP_NODE"
    ( cd "$APP_ROOT" && eval "$PREP_CMD" ) || { echo "run.sh: PREP_CMD failed (exit 2)" >&2; exit 2; }
  fi
  echo "setup done"
}

# Answers "is what I am about to drive the app of THIS checkout, with data, and fresh?".
# Run it before any drive session or case run. Exit 0 ready, 2 not ready (each problem printed).
cmd_doctor() {
  local problems=0 url code body
  echo "checkout: $(git -C "$APP_ROOT" rev-parse --abbrev-ref HEAD 2>/dev/null) @ $(git -C "$APP_ROOT" rev-parse --short HEAD 2>/dev/null)$( [ -n "$(git -C "$APP_ROOT" status --short 2>/dev/null)" ] && echo ' (uncommitted changes)')"
  for url in $REQUIRES; do
    code="$(curl -s -o /dev/null --max-time 5 -w '%{http_code}' "$url")"
    # Same rule as check_requires: any HTTP answer counts, 000 (no answer) does not.
    if [ "$code" != "000" ]; then echo "ok   dependency $url (HTTP $code)"; else echo "FAIL dependency $url (no answer). Start it (see project.md, requires)"; problems=1; fi
  done
  if [ -n "${DATA_URL:-}" ]; then
    body="$(curl -s --max-time 10 "$DATA_URL")"
    if echo "$body" | grep -q -- "$DATA_MATCH"; then echo "ok   data: $DATA_URL returns rows"; else echo "FAIL data: $DATA_URL returns no rows (pattern: $DATA_MATCH); evidence from an empty dataset is not evidence"; problems=1; fi
  fi
  if server_alive; then
    echo "ok   app started by run.sh from $APP_ROOT (pid $(cat "$PID_FILE"))"
  elif app_reachable; then
    echo "WARN app reachable at $READY_URL but NOT started by run.sh: it may serve another checkout or a built image. Stop it, then run.sh start"
    problems=1
  else
    echo "FAIL app not running. run.sh start"; problems=1
  fi
  if [ "$PROFILE" = "ui" ]; then
    if [ -d "$TOOLS_DIR/node_modules/@playwright/test" ]; then echo "ok   playwright tooling installed"; else echo "FAIL playwright tooling missing. run.sh setup"; problems=1; fi
  fi
  [ "$problems" -eq 0 ] && { echo "run.sh: doctor READY (exit 0)"; return 0; }
  echo "run.sh: doctor NOT READY (exit 2)"; exit 2
}

cmd_drive() {
  use_node "$E2E_NODE"
  if [ "$PROFILE" = "http" ]; then
    E2E_BASE_URL="$BASE_URL" E2E_ALLOW_WRITES="$ALLOW_WRITES" E2E_AUTH_ENV="${AUTH_ENV:-}" E2E_GQL_PATH="${GQL_PATH:-/graphql}" \
      node "$TOOLS_DIR/drive-http.js" "$@"
    return
  fi
  [ -d "$TOOLS_DIR/node_modules" ] || { echo "run 'tools/run.sh setup' first" >&2; exit 2; }
  E2E_BASE_URL="$BASE_URL" E2E_ALLOW_WRITES="$ALLOW_WRITES" DRIVE_CDP_PORT="${DRIVE_CDP_PORT:-9333}" node "$TOOLS_DIR/drive.js" "$@"
}

cmd_run() {
  if [ "$PROFILE" = "http" ]; then
    echo "run.sh: regression cases are not supported by PROFILE=http (exit 2). Use a feature-map sweep: run each 'Driving it' block with 'tools/run.sh drive'." >&2
    exit 2
  fi
  use_node "$E2E_NODE"
  cd "$TOOLS_DIR" || exit 2
  [ -d node_modules ] || { echo "run 'tools/run.sh setup' first" >&2; exit 2; }
  if ! server_alive && [ "${E2E_USE_EXISTING:-0}" != "1" ]; then
    echo "no server started by run.sh. Run 'tools/run.sh start'. (E2E_USE_EXISTING=1 tests an app that is already running; results then describe THAT app, not this checkout.)" >&2
    exit 2
  fi
  check_requires
  app_reachable || { echo "app not reachable at $READY_URL; run 'tools/run.sh start'" >&2; exit 2; }
  local ts out args=()
  ts="$(date +%Y%m%d-%H%M%S)"
  out="$E2E_DIR/reports/$ts"
  mkdir -p "$out"
  if [ "$#" -eq 0 ] || [ "$1" = "all" ]; then
    args+=(--grep-invert "@draft")
  else
    local pat
    pat="$(printf '%s|' "$@")"
    args+=(--grep "\\[(${pat%|})\\]")
  fi
  E2E_BASE_URL="$BASE_URL" E2E_OUT="$out" E2E_ALLOW_WRITES="$ALLOW_WRITES" npx playwright test "${args[@]}"
  local code=$?
  if [ ! -f "$out/results.json" ]; then echo "no results.json: environment or config problem" >&2; exit 2; fi
  node summarize.js "$out/results.json" >"$out/summary.json"
  if grep -q '"total": *0[,}]' "$out/summary.json"; then
    echo "run.sh: NO CASES selected, nothing ran (exit 2). This is not a pass and not a failure."
    exit 2
  fi
  ln -sfn "$out" "$E2E_DIR/reports/latest"
  cat "$out/summary.json"
  # Last line carries the verdict, so it survives `| tail` where $? / PIPESTATUS are easy to lose.
  if [ "$code" -eq 0 ]; then echo "run.sh: PASS (exit 0)"; exit 0; fi
  echo "run.sh: FAIL, see $out/summary.json (exit 1)"
  exit 1
}

case "${1:-}" in
  setup) cmd_setup ;;
  start) cmd_start ;;
  stop) cmd_stop ;;
  status) cmd_status ;;
  doctor) cmd_doctor ;;
  drive) shift; cmd_drive "$@" ;;
  run) shift; cmd_run "$@" ;;
  *) echo "usage: run.sh setup|start|stop|status|doctor|drive <command>|run [ID ...|all]" >&2; exit 2 ;;
esac
