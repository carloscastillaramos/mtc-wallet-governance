#!/bin/sh
set -eu
p="$1"; shift
[ "$#" -gt 0 ]
get() { awk -F= -v k="$1" '$1==k { if (++n>1) exit 2; print substr($0,index($0,"=")+1) } END { if(n!=1) exit 2 }' "$p"; }
component=$(get component); status=$(get status); revision=$(get revision); release=$(get release); version=$(get version); built=$(get builtAt)
[ "$component" = mtc-wallet-governance ] && [ "$status" = COMMITTED ]
printf '%s' "$revision" | grep -Eq '^[0-9a-f]{40}$'
printf '%s' "$release" | grep -Eq '^RC[0-9]+([.-][A-Za-z0-9]+)*$'
printf '%s' "$version" | grep -Eq '^[0-9A-Za-z.+-]{1,60}$'
printf '%s' "$built" | grep -Eq '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$'
case "${MTC_DEPLOYMENT_PROFILE:-}" in QA|PRD) ;; *) exit 2;; esac
printf 'MTC_BUILD_IDENTITY component=%s status=%s revision=%s release=%s version=%s builtAt=%s profile=%s\n' "$component" "$status" "$revision" "$release" "$version" "$built" "$MTC_DEPLOYMENT_PROFILE"
exec "$@"
