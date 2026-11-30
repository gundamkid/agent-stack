# Machine-readable settings for tools/run.sh. Keep in sync with ../project.md.
PROFILE="http"                   # http = API driven with Node fetch (tools/drive-http.js), no browser
E2E_NODE="20"                    # nvm version used for drive-http.js (Node 18+ needed for global fetch)
APP_DIR=".."                     # API root, relative to the e2e-test/ folder
APP_NODE="20"                    # nvm version used to run the API
START_CMD="npm start"            # started inside APP_DIR by `run.sh start`; empty is not allowed, point it at a wrapper if the API starts another way
BASE_URL="http://localhost:4000"
READY_URL="http://localhost:4000/health"   # any HTTP answer counts as ready; pick a cheap endpoint
READY_TIMEOUT=120                # seconds to wait for READY_URL after start
GQL_PATH="/graphql"              # GraphQL endpoint path for `drive gql`; unused for REST-only APIs
AUTH_ENV=""                      # NAME of an env var that holds the full Authorization header value (e.g. "Bearer abc"); empty = no auth. Never put the value here.
PREP_CMD=""                      # run inside APP_DIR (with APP_NODE) by `run.sh setup`, e.g. migrations/seed on a disposable DB; empty = none
PREREQ_FILES=""                  # space-separated paths relative to APP_DIR that must exist before `run.sh start`; missing = env problem
REQUIRES=""                      # space-separated URLs of dependencies that must already run (DB proxy, auth service); run.sh never starts them
DATA_URL=""                      # doctor: GET URL whose body must match DATA_MATCH; empty = skip (GraphQL needs POST, so leave empty and let the map's first request prove data)
DATA_MATCH=""                    # grep (BRE) pattern for DATA_URL; empty = '"data":\[{'
ALLOW_WRITES=0                   # 1 lets drive send mutations and non-GET methods (local or staging only; see project.md)
