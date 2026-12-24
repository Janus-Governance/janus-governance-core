#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd -P)
cd "$root"
: "${JANUS_EXPECTED_COMMIT:?provide the exact candidate commit}"
: "${JANUS_EXPECTED_TREE:?provide the exact candidate tree}"
: "${JANUS_EVIDENCE_DIR:?provide an existing empty evidence directory}"
output=$(cd "$JANUS_EVIDENCE_DIR" && pwd -P)
case "$output" in
  /|"$root"|"$root/"*) echo 'Evidence directory must be outside the checkout' >&2; exit 2 ;;
esac
test -z "$(find "$output" -mindepth 1 -maxdepth 1 -print -quit)"
test "$(git rev-parse HEAD)" = "$JANUS_EXPECTED_COMMIT"
test "$(git rev-parse 'HEAD^{tree}')" = "$JANUS_EXPECTED_TREE"
test "$(node --version)" = v24.13.1
test "$(npm --version)" = 11.8.0

git_state() {
  GIT_OPTIONAL_LOCKS=0 git status --porcelain=v1 --untracked-files=all -- . \
    ':(exclude)tools/html-site/node_modules/**' \
    ':(exclude)tools/core-conformance/node_modules/**'
}
git_state >"$output/git-before.txt"
test ! -s "$output/git-before.txt"
git ls-tree -r --full-tree HEAD >"$output/tree.txt"
printf 'commit=%s\ntree=%s\nnode=%s\nnpm=%s\n' \
  "$JANUS_EXPECTED_COMMIT" "$JANUS_EXPECTED_TREE" "$(node --version)" "$(npm --version)" >"$output/identity.txt"

scratch=$(mktemp -d "${TMPDIR:-/tmp}/janus-delivery-ci.XXXXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
touch "$scratch/.janus-task-root"
run() {
  local label=$1 expected=$2 status=0
  shift 2
  printf '%q ' "$@" >"$output/$label.cmd"
  printf '\n' >>"$output/$label.cmd"
  "$@" >"$output/$label.stdout" 2>"$output/$label.stderr" || status=$?
  printf '%s\n' "$status" >"$output/$label.exit"
  if [[ $status != "$expected" || -s "$output/$label.stderr" ]]; then
    cat "$output/$label.stderr" >&2
    printf 'Unexpected result from %s (exit %s)\n' "$label" "$status" >&2
    exit 1
  fi
}
run core-tests 0 npm --prefix tools/core-conformance test --silent
run schemas 0 node tools/core-conformance/check-schemas.mjs
run stateful 0 node tools/core-conformance/check-stateful.mjs
run baseline 1 node tools/core-conformance/run.mjs
run controller 0 node tools/core-conformance/gate-2-status.mjs --format json
run html-generate 0 node tools/html-site/generate.mjs --repo-root "$root" --output-dir "$scratch/site"
run html-check 0 node tools/html-site/check.mjs --repo-root "$root" --output-dir "$scratch/site"
export JANUS_REPO_ROOT="$root"
export JANUS_TEST_TMP_ROOT="$scratch/janus-html-test.delivery"
run html-tests 0 node --test tools/html-site/test/site.test.mjs
if [[ -n ${JANUS_PROFILE_REPLAY:-} ]]; then
  run profile-replay 0 node "$JANUS_PROFILE_REPLAY"
fi
run candidate-checks 0 node tools/core-conformance/ci-delivery-checks.mjs "$output" "$scratch/site"
run mount-checks 0 node tools/html-site/check-mounts.mjs "$scratch/site"
git_state >"$output/git-after.txt"
cmp "$output/git-before.txt" "$output/git-after.txt"
test "$(git rev-parse HEAD)" = "$JANUS_EXPECTED_COMMIT"
test "$(git rev-parse 'HEAD^{tree}')" = "$JANUS_EXPECTED_TREE"
printf '%s\n' PASS_NOT_CONFORMANCE
