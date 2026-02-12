#!/bin/bash
fail=0
check() {
  url=$1
  name=$2
  code=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000$url)
  if [ "$code" == "200" ]; then
    echo "✅ $name: PASS"
  else
    echo "❌ $name: FAIL ($code)"
    fail=1
  fi
}

echo "Starting System Diagnostics..."
check "/api/users" "Users API (New Module)"
check "/api/stats/summary" "Stats API (Controller)"
check "/api/cub/leads" "CUB Leads API"
check "/api/leads" "Generic Leads API"
check "/api/batches" "Batches API"

if [ $fail -eq 0 ]; then
  echo "🎉 ALL SYSTEMS OPERATIONAL (V2.0)"
else
  echo "⚠️ CRITICAL SYSTEM FAILURES DETECTED"
fi
