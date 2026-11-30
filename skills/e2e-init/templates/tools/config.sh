# Machine-readable settings for tools/run.sh. Keep in sync with ../project.md.
PROFILE="ui"                     # ui = browser (Playwright); http = API (see templates/http/)
E2E_NODE="20"                    # nvm version used for the Playwright tooling
APP_DIR=".."                     # app root, relative to the e2e-test/ folder
APP_NODE="14"                    # nvm version used to run the app
START_CMD="npm run dev"          # started inside APP_DIR by `run.sh start`
BASE_URL="http://localhost:3000"
READY_URL="http://localhost:3000/"
READY_TIMEOUT=240                # seconds to wait for READY_URL after start
PREP_CMD=""                      # run inside APP_DIR (with APP_NODE) by `run.sh setup`, e.g. a command that generates files the app needs; empty = none
PREREQ_FILES=""                  # space-separated paths relative to APP_DIR that must exist before `run.sh start`; missing = env problem
REQUIRES=""                   # space-separated URLs of dependencies that must already run (e.g. a backend); run.sh never starts them
DATA_URL=""                      # doctor: URL whose body must match DATA_MATCH; empty = skip the data check
DATA_MATCH=""                    # grep (BRE) pattern for DATA_URL; empty = '"data":\[{'
ALLOW_WRITES=0                   # 1 lets drive and specs send writes: any non-GET request except a GraphQL query (local or staging only; see project.md)
