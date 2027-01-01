#!/usr/bin/env bash
# Each suite gets its own port and account, so three can run side by side.
DIR="$(cd "$(dirname "$0")" && pwd)"
i=0; for t in ${T:-newer fb39 fb38 fb37 fb36 fb35 fb34 fb33 fb32 fb30 fb31 fb27 fb28 fb29 fb26 fb25 fb24 fb23 fb22 fb21 fb20 fb19 fb18 fb17 fb16 fb15 fb14 fb13 fb12 fb11 fb10 fb9 fb8 fb7 fb6 fb5 fb4 fb fb2 fb3}; do i=$((i+1)); echo "$t $((3100 + i))"; done | xargs -P${J:-3} -L1 sh -c 'PORT=$1 timeout 95 node "'"$DIR"'/$0.test.js" > /tmp/$0.log 2>&1; echo "== $0 exit $?"'
