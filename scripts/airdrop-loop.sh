#!/usr/bin/env bash
# Retries devnet airdrops until the wallet can afford the program deploy.
set -u
TARGET=${1:-3}
for i in $(seq 1 40); do
  out=$(solana airdrop 1 -u devnet 2>&1 | tail -1)
  echo "attempt $i: $out"
  bal=$(solana balance -u devnet 2>/dev/null | cut -d' ' -f1)
  echo "balance: $bal"
  whole=${bal%%.*}
  if [ -n "$whole" ] && [ "$whole" -ge "$TARGET" ]; then
    echo "FUNDED"
    exit 0
  fi
  sleep 60
done
echo "GAVE_UP"
exit 1
