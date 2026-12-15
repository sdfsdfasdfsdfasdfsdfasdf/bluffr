// The computer players. They work from the clue lists in words.js, and if the server gives
// them a language model (`ai`), they also use it to judge words that aren't in any list.
const rand = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rand(a.length)];

export const norm = (w) => String(w).toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "");
const stem = (w) => norm(w).replace(/(ing|ers|er|es|ed|s|y)$/, "");

export const same = (a, b) => norm(a) === norm(b) || (stem(a).length > 2 && stem(a) === stem(b));

export function tooClose(clue, secret) {
  const c = norm(clue), s = norm(secret);
  if (!c) return false;
  if (same(clue, secret)) return true;
  if (c.length >= 4 && s.includes(c)) return true;
  if (s.length >= 3 && c.includes(s)) return true;
  return secret.split(/[\s-]+/).some((part) => part.length >= 4 && same(clue, part));
}

// close enough to count as the same clue: "swimming" for "swim", "spotty" for "spots", "fire truck" for "truck"
const near = (a, b) => {
  if (same(a, b)) return true;
  const x = norm(a), y = norm(b);
  return Math.min(x.length, y.length) >= 4 && Math.abs(x.length - y.length) <= 3 && (x.startsWith(y) || y.startsWith(x));
};
const parts = (clue) => { const t = String(clue).split(/[\s-]+/).filter((p) => norm(p).length >= 3); return t.length > 1 ? [clue, ...t] : [clue]; };
const fits = (clue, w) => tooClose(clue, w.word) || parts(clue).some((p) => w.clues.some((k) => near(k, p)));

export function makeBrain(ai = null) {
  // asks the model, but a slow or broken answer never holds up the game
  async function ask(prompt) {
    if (!ai) return null;
    try {
      return await Promise.race([ai(prompt), new Promise((r) => setTimeout(() => r(null), 4000))]);
    } catch {
      return null;
    }
  }

  // which words in the grid best explain these clues. Only the Bluffr uses this, and like a person
  // it only knows each word's obvious links (the first few on its list), so subtle clues can lose it
  const KNOWS = 8;
  function rank(topic, clues) {
    return topic.words
      .map((w, i) => ({ i, n: clues.filter((c) => fits(c.text, { word: w.word, clues: w.clues.slice(0, KNOWS) })).length + Math.random() * 0.5 }))
      .sort((a, b) => b.n - a.n);
  }

  async function aiRank(topic, clues) {
    const words = clues.map((c) => c.text).filter((t) => t !== "…");
    if (!words.length) return null;
    const out = await ask(`Word list: ${topic.words.map((w) => w.word).join(", ")}.\nPlayers gave these one-word clues about ONE word in the list: ${words.join(", ")}.\nReply with only that word.`);
    if (!out) return null;
    const i = topic.words.findIndex((w) => norm(out).includes(norm(w.word)));
    return i < 0 ? null : i;
  }

  // how well each clue fits the secret, 0 to 10, only for clues the lists don't settle
  async function aiRate(word, clues) {
    if (!clues.length) return {};
    const out = await ask(`Secret word: ${word}.\nIn a party game, players give one-word clues about the secret word. Clues are meant to be vague, so be generous: anything people link with it (what it looks like, where it is, what it does, how it feels, famous examples, related things) is related.\nA real player who knows the word would happily say any of these. Only a clue with no sensible link at all, or one that clearly points at a different thing, is a 0 to 2.\nRate each clue from 0 (no link at all) to 10 (clearly linked).\nClues: ${clues.join(", ")}\nReply with only lines like clue=number.`);
    const res = {};
    for (const m of String(out || "").matchAll(/^[\s\-*\d.)]*["“]?([^="”:\n]+?)["”]?\s*[=:]\s*(\d+)/gmu)) res[norm(m[1])] = Math.min(10, +m[2]);
    return res;
  }

  return {
    async clue(ctx) {
      const { topic, clues } = ctx;
      const used = (t) => clues.some((c) => same(c.text, t));
      const everything = topic.words.flatMap((w) => w.clues);
      if (!ctx.isBluffr) {
        const mine = topic.words[ctx.secret].clues.filter((c) => !used(c));
        // lists start with the most obvious clue, which would hand the Bluffr the word; lean later
        const subtle = mine.slice(Math.min(2, Math.max(0, mine.length - 2)));
        if (!mine.length) {
          // the list is used up in a long game: ask the model, or stay vague like a real player would
          const word = topic.words[ctx.secret].word;
          const out = await ask(`Give one single word clue related to "${word}". Do not use: ${[word, ...clues.map((c) => c.text)].join(", ")}. Reply with only the word.`);
          const w = String(out || "").trim().replace(/[."!]/g, "");
          if (/^[\p{L}-]{2,20}$/u.test(w) && !used(w) && !tooClose(w, word)) return w.toLowerCase();
          return pick(topic.vague.filter((c) => !used(c))) || pick(["familiar", "classic", "popular"]);
        }
        // now and then a plain vague word, like people often say
        const vagueOk = topic.vague.filter((c) => !used(c));
        if (vagueOk.length && Math.random() < 0.2) return pick(vagueOk);
        return pick(Math.random() < 0.75 && subtle.length ? subtle : mine);
      }
      // only this round's clues are about the word in play
      const said = clues.filter((c) => c.text !== "…" && c.cycle === ctx.cycle);
      // the model knows every link, so it only helps the Bluffr some of the time, or it would never slip
      const guessed = Math.random() < 0.45 ? await aiRank(topic, said) : null;
      const best = rank(topic, said)[0];
      const target = guessed ?? (best.n >= 1 ? best.i : null);
      if (target !== null && (guessed !== null || best.n >= 2 || Math.random() < 0.5)) {
        const opts = topic.words[target].clues.filter((c) => !used(c));
        if (opts.length) return pick(opts);
      }
      // not sure yet: often stay vague, which is much harder to catch than a wrong guess
      const vague = topic.vague.filter((c) => !used(c));
      if (vague.length && (best.n < 2 || !said.length) && Math.random() < 0.65) return pick(vague);
      // nothing to go on: say something that suits several words in the topic
      const shared = everything.filter((c, i) => everything.indexOf(c) !== i && !used(c));
      return pick(shared.length ? shared : everything.filter((c) => !used(c)));
    },

    async vote(ctx, nameOf) {
      const { topic, clues, me, alive } = ctx;
      const others = alive.filter((id) => id !== me);
      let judge, ratings = {};
      if (ctx.isBluffr) {
        const best = rank(topic, clues.filter((c) => c.pid !== me && c.cycle === ctx.cycle))[0];
        judge = topic.words[best.i];
      } else {
        judge = topic.words[ctx.secret];
        const unknown = clues.filter((c) => c.text !== "…" && c.pid !== me && c.cycle === ctx.cycle && !fits(c.text, judge)).map((c) => c.text);
        ratings = await aiRate(judge.word, unknown);
      }
      const scored = others.map((id) => {
        const mine = clues.filter((c) => c.pid === id);
        let total = 0, worst = null, worstScore = -Infinity;
        for (const c of mine) {
          let s;
          // the crew checks each clue against the word of its own round; the Bluffr only has a guess for this one
          if (c.cycle !== ctx.cycle && c.w == null) continue;
          const w = c.w != null ? topic.words[c.w] : judge;
          if (c.text === "…") s = 1.8;
          else if (fits(c.text, w)) s = -1;
          else if (c.cycle === ctx.cycle && norm(c.text) in ratings) { const r = ratings[norm(c.text)]; s = r >= 4 ? -0.8 : r >= 2 ? 0.2 : 1.2; }
          // a word that clearly belongs to another word on the board is suspicious;
          // a word the bots just don't know gets the benefit of the doubt, as a person would give it
          else if (topic.vague.some((k) => same(k, c.text))) s = 0.4;
          else s = topic.words.some((w2) => w2 !== w && fits(c.text, w2)) ? 1.2 : 0;
          total += s;
          if (s > worstScore) { worstScore = s; worst = c.text; }
        }
        return { id, worst, sus: total / Math.max(1, mine.length) + Math.random() * 0.9 };
      }).sort((a, b) => b.sus - a.sus);
      const [top, next] = scored;
      const unsure = !top || top.sus < 0.95 || (next && top.sus - next.sus < 0.2);
      if (unsure && !ctx.lastCycle) {
        return { target: "skip", line: pick(["not sure yet…", "let's hear one more round", "no clear suspect for me", "hmm, keep going"]) };
      }
      let chosen = top;
      if (unsure) {
        const weights = scored.map((x) => Math.exp(2 * x.sus));
        let r = Math.random() * weights.reduce((a, b) => a + b, 0);
        chosen = scored.find((x, i) => (r -= weights[i]) <= 0) || top;
      }
      const who = nameOf(chosen.id);
      const line = chosen.worst === "…" ? `${who} said nothing at all` : (unsure ? pick([`gut feeling: ${who}`, `I'll go with ${who}, I guess`, `no idea… ${who}?`]) : pick([`"${chosen.worst}"? really, ${who}?`, `${who} is bluffing, I can feel it`, `"${chosen.worst}" was weird`, `my vote's on ${who}`]));
      return { target: chosen.id, line };
    },

    async guess(ctx) {
      const said = ctx.clues.filter((c) => c.pid !== ctx.me && c.cycle === ctx.cycle);
      const smart = await aiRank(ctx.topic, said);
      if (smart !== null && Math.random() < 0.7) return smart;
      const ranked = rank(ctx.topic, said);
      // not always the best match, so catching a computer Bluffr usually pays off
      return Math.random() < 0.5 ? ranked[0].i : ranked[1 + rand(3)].i;
    },
  };
}
