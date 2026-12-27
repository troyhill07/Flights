# KnowMyFlight

See your seat before you fly: https://troyhill07.github.io/Flights/

The site itself is on the `gh-pages` branch. This branch holds the two tools that keep it up to date:

- `tools/update.py` refreshes the list of trips. Run it when a flight is booked, moved or cancelled, and after a trip ends.
- `tools/build.py` rebuilds the whole site. Only needed when the tool itself changes.
- `tools/voice.py` records a new sentence in the site's voice, so the tours never fall back to the phone's own voice.
- `tools/check_site.py` looks for mistakes: every plane of every airline, the voice list, the checked cabins and the trips list on five dates. It changes nothing and ends with PASS or FAIL.

Each file starts with how to run it.
