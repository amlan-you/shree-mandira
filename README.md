# Shree Mandira, Puri

A walk through the Shree Mandira at Puri, built in three.js, ending in darshan at the Ratnavedi.

- `index.html`: the darshan journey (intro, flight down, the walk along the Bada Danda and through the temple, knock at the Kala Hata dwara, free roam; VR on headsets)
- `explore.html`: free walk at eye level
- `blockout.html`: the whole complex from above, with times of day

The large data (the temple model, carvings and the sanctum set) is split into files under `data/` and `darshan/`, and each page's loader puts it back together in the browser. `src/` holds the source the pages were built from.

By Amlan Mishra.
