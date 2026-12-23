#!/usr/bin/env bash
# Netlify runs this before every build (netlify.toml): exit code 0 = skip, anything else = build.
# Previews are free and always built. Updating the main address costs credits, so that only
# happens when the pull request title, which ends up in the merge commit, has [release] in it.
if [ "$CONTEXT" != "production" ]; then exit 1; fi
message=$(git log -1 --pretty=%B) || exit 1
case "$message" in
  *"[release]"*) exit 1 ;;
  *) echo "No [release] in the merge: the main address stays as it is."; exit 0 ;;
esac
