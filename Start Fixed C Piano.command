#!/bin/zsh -l
cd "${0:A:h}" || exit 1
url='http://127.0.0.1:4173'
if curl -fsS --max-time 2 "$url" 2>/dev/null | grep -q '<title>Fixed C Piano</title>'; then
  open "$url"
  exit 0
fi
print 'Keep this window open while playing. Press Control-C here to stop.'
exec npm start -- --open
