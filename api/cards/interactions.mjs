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
    const cmd = asked === "block" ? "block" : asked === "vote" ? "vote" : "intro";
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

    // /vote. From the first playoff week this is the crown and the vest: who is still playing for
    // each, read live off the ESPN bracket the same way the site reads it, and — once all three
    // boards have played their final and their 11th/12th game — the league's actual vote, as one
    // Discord poll with the three champions and the three cellars on it. Nothing is put to a vote
    // while a board is still playing, because the people on the ballot would change. Card of the
    // year keeps the command only inside its own October window.
    if (cmd === "vote") {
      const cardWindow = Date.now() >= VOTE_OPENS && Date.now() <= VOTE_CLOSES;
      if (!cardWindow) {
        let facts = [];
        try { facts = await race(); } catch { facts = []; }
        const crown = facts.filter(f => f.side === "crown" && f.a);
        const vest  = facts.filter(f => f.side === "vest"  && f.a);
        if (!crown.length && !vest.length) {
          return json({ type: 4, data: { flags: 64, content:
            "Nothing to vote on yet. The crown and the vest are decided in the playoffs — win your board or finish last on it to be eligible, then points settle it across the three. Standings: https://www.crownorclown.com/#results" } });
        }
        const pts = n => Number(n).toFixed(1);
        const tie = f => f.side === "crown"
          ? `${f.league} · ${f.round === "final" ? "final" : "semifinal"}${f.done ? " · decided" : f.scoring ? " · scoring" : ""}\n` +
            `   ${f.a} (${pts(f.aPts)} PF) vs ${f.b} (${pts(f.bPts)} PF)`
          : `${f.league} · 11th/12th${f.done ? " · decided" : f.scoring ? " · scoring" : ""}\n` +
            `   ${f.a} (${pts(f.aPts)} PF) vs ${f.b} (${pts(f.bPts)} PF)`;
        // Settled means every board's final AND every board's cellar game is in. Three boards,
        // six games, all decided — not a point before, however lopsided a game looks.
        const boards = 3;
        const settled = crown.length === boards && vest.length === boards &&
                        crown.every(f => f.done && f.round === "final") && vest.every(f => f.done);
        if (!settled) {
          const nC = crown.reduce((n, f) => n + (f.done ? 1 : 2), 0);
          const nV = vest.reduce((n, f) => n + (f.done ? 1 : 2), 0);
          return json({ type: 4, data: { content: [
            `👑 **The crown — ${nC} still alive**`,
            ...crown.map(tie),
            "",
            `🦺 **The vest — ${nV} still in danger**`,
            ...vest.map(tie),
            "",
            "Win your board and you're one of three for the crown; finish last and you're one of three for the vest. Nobody else is eligible. " +
            "Nothing is called, and nothing goes to a vote, until all three boards are settled — then `/vote` opens the ballot. Live: https://www.crownorclown.com/#race",
          ].join("\n"), allowed_mentions: { parse: [] } } });
        }
        // All in. One poll, six answers, pick one 👑 and one 🦺 — one message, no second step.
        const ans = (emoji, text) => ({ poll_media: { text: text.length > 55 ? text.slice(0, 54).trimEnd() + "…" : text, emoji: { name: emoji } } });
        const champs = crown.map(f => ({ n: f.won || f.a, pf: f.wonPts != null ? f.wonPts : f.aPts, lg: f.league }));
        const cellars = vest.map(f => ({ n: f.lost || f.b, pf: f.lostPts != null ? f.lostPts : f.bPts, lg: f.league }));
        return json({ type: 4, data: {
          content: [
            "**All three boards are settled.** Three champions, three cellars. Pick **one 👑 and one 🦺** — the poll runs 72 hours.",
            "",
            "👑 " + champs.map(c => `${c.n} (${pts(c.pf)} PF, ${c.lg})`).join(" · "),
            "🦺 " + cellars.map(c => `${c.n} (${pts(c.pf)} PF, ${c.lg})`).join(" · "),
            "",
            "-# By the points rule the crown is the most PF of the three and the vest the fewest. The site shows that verdict; this is the league's say.",
          ].join("\n"),
          allowed_mentions: { parse: [] },
          poll: {
            question: { text: "Who wears the crown, and who wears the vest? Pick one of each." },
            answers: [
              ...champs.map(c => ans("👑", `${c.n} · ${pts(c.pf)} PF`)),
              ...cellars.map(c => ans("🦺", `${c.n} · ${pts(c.pf)} PF`)),
            ],
            duration: 72, allow_multiselect: true, layout_type: 1,
          },
        } });
      }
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
