# bluffr.party

A social bluffing word game. Everyone sees a topic grid and a secret word, except the Bluffr.

- `index.html`, `style.css`, `app.js`: the website (GitHub Pages, from `main`).
- `shared/`: game rules, word packs and computer players, used by both the server and the offline mode.
- `server/`: Cloudflare Worker (`api.bluffr.party`) with one Durable Object per room and one for quick play.
- Add `?local` to the site's address to play against computer players without the server.
