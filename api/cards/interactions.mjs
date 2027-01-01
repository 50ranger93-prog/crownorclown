import crypto from "node:crypto";
import { makeToken } from "../../lib/cards-token.mjs";
import { OPENS as VOTE_OPENS, CLOSES as VOTE_CLOSES, PRIZE as VOTE_PRIZE } from "../../lib/cards-vote.mjs";
import { race } from "../../lib/crank-material.mjs";

function verify(pubHex, sigHex, ts, body) {
  try {
    const key = crypto.createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(pubHex, "hex").toString("base64url") }, format: "jwk" });
    return crypto.verify(null, Buffer.from(ts + body), key, Buffer.from(sigHex, "hex"));
  } catch { return false; }
}
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

export async function POST(request) {
  const body = await request.text();
  const sig = request.headers.get("x-signature-ed25519") || "";
  const ts = request.headers.get("x-signature-timestamp") || "";
  if (!verify(process.env.DISCORD_PUBLIC_KEY || "", sig, ts, body)) {
    return new Response("bad signature", { status: 401 });
  }
  const i = JSON.parse(body);
  if (i.type === 1) return json({ type: 1 });

  // This app serves exactly one server. post.js writes to a fixed webhook no matter where the
  // command came from, so without this an install anywhere else would drop that stranger's
  // card straight into our #meet-the-crew. Turning Public Bot off in the portal closes the
  // same hole, but the whole defence should not rest on one toggle nobody will check again.
  const GUILD = process.env.DISCORD_GUILD_ID || "1543364312028946432";
  if (i.guild_id && i.guild_id !== GUILD) {
    return json({ type: 4, data: { flags: 64, content: "This one's only for The Expansion League." } });
  }

  if (i.type === 2) {
    const asked = i.data?.name;
    const cmd = asked === "block" ? "block" : asked === "vote" ? "vote" : asked === "crown" ? "crown" : asked === "clown" ? "clown" : "intro";
    const user = i.member?.user || i.user || {};
    const name = user.global_name || user.username || "";
    // A card link only has to survive one sitting, so 45 minutes is right for it. A vote link has
    // to survive the whole 48 hours — somebody opening the one the bot sent them yesterday should
    // not be told it expired — so it is minted to last until voting closes, and a little past.
    const mins = cmd === "vote"
      ? Math.max(60, Math.ceil((VOTE_CLOSES + 60 * 60 * 1000 - Date.now()) / 60000))
      : 45;
    const t = makeToken({ u: user.id, n: name, c: cmd }, mins);
    const origin = process.env.PUBLIC_URL || new URL(request.url).origin;

    // /crown, /clown and /vote. From the first playoff week these read the live ESPN bracket the
    // same way the site does: /crown is who is still playing for the crown, /clown is who is still
    // in danger of the vest, /vote is both. Nothing is put to a vote while a board is still
    // playing, because the people on the ballot would change. Once every board has played its
    // final (for the crown) or its 11th/12th game (for the vest), the command posts the league's
    // actual poll: three names, 72 hours. Card of the year keeps /vote only inside its own window.
    const cardWindow = Date.now() >= VOTE_OPENS && Date.now() <= VOTE_CLOSES;
    if (cmd === "crown" || cmd === "clown" || (cmd === "vote" && !cardWindow)) {
      const want = cmd === "crown" ? ["crown"] : cmd === "clown" ? ["vest"] : ["crown", "vest"];
      let facts = [];
      try { facts = await race(); } catch { facts = []; }
      const pts = n => Number(n).toFixed(1);
      const boards = 3;
      const sides = want.map(side => {
        const games = facts.filter(f => f.side === side && f.a);
        const settled = games.length === boards && games.every(f => f.done && (side !== "crown" || f.round === "final"));
        const alive = games.reduce((n, f) => n + (f.done ? 1 : 2), 0);
        const named = games.map(f => side === "crown"
          ? { n: f.won || f.a, pf: f.wonPts != null ? f.wonPts : f.aPts, lg: f.league }
          : { n: f.lost || f.b, pf: f.lostPts != null ? f.lostPts : f.bPts, lg: f.league });
        return { side, games, settled, alive, named };
      });
      if (sides.every(x => !x.games.length)) {
        return json({ type: 4, data: { flags: 64, content:
          "Nothing here yet. The crown and the vest are decided in the playoffs: win your board or finish last on it to be eligible, then points settle it across the three boards. https://www.crownorclown.com/#results" } });
      }
      const line = f => {
        const st = f.done ? " · decided" : f.scoring ? " · scoring" : "";
        const what = f.side === "crown" ? (f.round === "final" ? "final" : "semifinal") : "11th/12th";
        return `${f.league} · ${what}${st}\n   ${f.a} (${pts(f.aPts)} PF) vs ${f.b} (${pts(f.bPts)} PF)`;
      };
      const head = x => x.side === "crown"
        ? `👑 **THE CROWN — ${x.settled ? "three champions" : x.alive + " still alive"}**`
        : `🦺 **THE VEST — ${x.settled ? "three cellars" : x.alive + " still in danger"}**`;
      const rule = x => x.side === "crown"
        ? "Win your board and you're one of three. Most regular-season points of the three champions takes the crown."
        : "Finish last on your board and you're one of three. Fewest regular-season points of the three cellars wears the vest.";
      // The poll is always on: whoever is still alive is on the ballot. Six names while the
      // finals are being played, three once they are decided. /crown and /clown each carry one
      // question; /vote carries both and you pick one of each.
      const ans = (emoji, text) => ({ poll_media: { text: text.length > 55 ? text.slice(0, 54).trimEnd() + "…" : text, emoji: { name: emoji } } });
      const body = [];
      const answers = [];
      for (const x of sides) {
        const emoji = x.side === "crown" ? "👑" : "🦺";
        body.push(head(x));
        if (x.settled) {
          body.push(...x.named.map(c => `   ${emoji} ${c.n} — ${pts(c.pf)} PF (${c.lg})`));
          for (const c of x.named) answers.push(ans(emoji, `${c.n} · ${pts(c.pf)} PF`));
        } else {
          body.push(...x.games.map(line));
          for (const f of x.games) {
            // A decided game leaves one name in; an undecided one leaves both.
            const keep = f.done ? [x.side === "crown" ? { n: f.won || f.a, pf: f.wonPts != null ? f.wonPts : f.aPts } : { n: f.lost || f.b, pf: f.lostPts != null ? f.lostPts : f.bPts }]
                                : [{ n: f.a, pf: f.aPts }, { n: f.b, pf: f.bPts }];
            for (const c of keep) answers.push(ans(emoji, `${c.n} · ${pts(c.pf)} PF`));
          }
        }
        body.push(rule(x));
        body.push("");
      }
      const allSettled = sides.every(x => x.settled);
      body.push(allSettled
        ? (sides.length === 2 ? "**All settled. Pick one 👑 and one 🦺 — 72 hours.**" : "**All settled. Cast your vote — 72 hours.**")
        : (sides.length === 2 ? "**Vote now — pick one 👑 and one 🦺.** Everyone still alive is on the ballot; it narrows as the games are decided. Live: https://www.crownorclown.com/#race"
                              : "**Vote now.** Everyone still alive is on the ballot; it narrows as the games are decided. Live: https://www.crownorclown.com/#race"));
      body.push("-# The site shows the points verdict. This is the league's say.");
      const data = { content: body.join("\n"), allowed_mentions: { parse: [] } };
      if (answers.length >= 2 && answers.length <= 10) {
        data.poll = {
          question: { text: sides.length === 2 ? "Who wears the crown, and who wears the vest? Pick one of each."
                              : sides[0].side === "crown" ? "Who wears the crown?" : "Who wears the vest?" },
          answers, duration: 72, allow_multiselect: sides.length === 2, layout_type: 1,
        };
      }
      return json({ type: 4, data });
    }
    if (cmd === "vote") {
      const link = `${origin}/cards/vote/?t=${encodeURIComponent(t)}`;
      const open = Date.now() >= VOTE_OPENS;
      return json({
        type: 4,
        data: {
          flags: 64,
          content: open
            ? `Card of the year${name ? ", " + name.split(" ")[0] : ""}. Every card in #meet-the-crew is on the ballot and the winner takes **${VOTE_PRIZE}**. One vote each, you can't vote for your own, and you can change your mind until it closes.\n-# Only you can see this. The link works until voting closes.`
            : `Voting opens on the 15th and runs 48 hours, and the winner takes **${VOTE_PRIZE}**. Every card in #meet-the-crew will be on the ballot — one vote each, and you can't vote for your own. Get yours in with \`/intro\` before the 15th.\n-# Only you can see this.`,
          ...(open ? { components: [{ type: 1, components: [{ type: 2, style: 5, label: "Open the ballot", url: link }] }] } : {}),
        },
      });
    }
    // The trailing slash matters. Served at /cards the browser resolves a relative
    // URL against the site root, so /cards/treat.js was fetched as /treat.js and
    // 404ed. Absolute srcs fix today's case; the slash fixes the next one too.
    const link = `${origin}/cards/?cmd=${cmd}&t=${encodeURIComponent(t)}`;
    const label = cmd === "intro" ? "Build your card" : "Build your trade block";
    // Lead with what they get, not with the mechanics. The old copy opened by explaining the
    // privacy of a message they were already reading.
    const content = cmd === "intro"
      ? `Let's get you in the pack${name ? ", " + name.split(" ")[0] : ""}. Tap below, fill it out, hit **Post it** — your card drops in #meet-the-crew and that's it.\n-# Only you can see this. Link's good for 45 minutes.`
      : `Your roster's already loaded — just tap whoever you're shopping. Hit **Post it** and it lands in #trade-block where all 36 can see it.\n-# Only you can see this. Link's good for 45 minutes.`;
    return json({
      type: 4,
      data: {
        flags: 64,
        content,
        components: [{ type: 1, components: [{ type: 2, style: 5, label, url: link }] }]
      }
    });
  }
  return json({ type: 4, data: { flags: 64, content: "That command isn't set up." } });
}
export function GET() { return new Response("Crown or Clown interactions endpoint is up."); }
