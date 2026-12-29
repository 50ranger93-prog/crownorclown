/**
 * How the daily bot talks.
 *
 * The rules this was written to, in the order they matter:
 *
 *   1. Clean. No cursing, nothing sexual, nothing a kid reading over a shoulder couldn't read.
 *      Dry Bar, not a roast battle — the laugh comes from understatement and a real number, not
 *      from heat.
 *   2. Players are fair game. Managers get teased for decisions. Members are never attacked, never
 *      set against each other, and never told to go argue with somebody. A joke that would make a
 *      real person feel got-at in front of thirty-five others is not funny enough to be worth it.
 *   3. Every line is built out of a number that happened. That is what stops repetition: the
 *      numbers are never the same twice, so the sentences aren't either.
 *   4. Every post ends with something to answer. A room reads a joke and scrolls; it answers a
 *      question. The whole point is getting people talking, not performing at them.
 *
 * An angle takes a fact and returns { text, hook }. The hook is the invitation. Angles are keyed
 * so the ledger can see exactly which one was used, and a fact can only ever be used once anyway.
 */

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
const money = n => `$${n}`;

// ── the players who didn't show ──────────────────────────────────────────────
// About the player's afternoon. The manager is mentioned the way weather is mentioned.
export const BUNK = [
  { id: "ledger", line: f =>
    `${f.player}: projected ${f.projected}, scored ${f.scored}.`,
    hook: () => `Anybody else own him?` },

  { id: "receipt", solo: true, line: f =>
    `${f.manager} started ${f.player} for ${f.scored}. The projection said ${f.projected}.`,
    hook: () => `Bad luck or bad call? One word.` },

  { id: "goose", line: f => f.scored <= 0
      ? `${f.player} finished on zero. Not low. Zero.`
      : `${f.player} managed ${f.scored}. Zero would at least have been a story.`,
    hook: () => `Beat that. Somebody must have.` },

  { id: "shortfall", line: f =>
    `${f.player} finished ${f.short} under. That's a starter's whole afternoon, gone.`,
    hook: () => `What do you do with ${f.short} more points this week?` },

  { id: "crowd", priority: 1, line: f => f.shared > 1
      ? `${f.shared} of you started ${f.player}. He scored ${f.scored}.`
      : null,
    hook: () => `Show of hands.` },

  { id: "arith", line: f =>
    `${f.player}: ${f.projected} expected, ${f.scored} actual.`,
    hook: () => `Still trusting projections, or going on feel now?` },

  { id: "position", line: f =>
    `${f.pos} watch — ${f.player}, ${f.scored}. Kickers beat that.`,
    hook: () => `${f.pos} problem, or him problem?` },

  { id: "percent", line: f =>
    `${f.player} returned ${pct(f.scored, f.projected)}% of his projection.`,
    hook: () => `Starting him next week? Yes or no.` },

  { id: "quiet-one", line: f =>
    `Quietest ${f.scored} points of the weekend: ${f.player}.`,
    hook: () => `Who was quieter?` },
];

// ── the points left on the bench ─────────────────────────────────────────────
// Always about the decision, never about the person. Everyone has done it.
export const BENCHED = [
  { id: "gap", solo: true, line: f =>
    `${f.manager} benched ${f.sat} (${f.satPts}) and started ${f.played} (${f.playedPts}).`,
    hook: () => `Worst you've ever left on the bench. Go.` },

  { id: "crowd", priority: 1, line: f => f.shared > 1
      ? `${f.sat} put up ${f.satPts} this week. ${f.shared} of you had him on the bench.`
      : null,
    hook: () => `Own up.` },

  { id: "coin", line: f =>
    `${f.pos} coin flip: ${f.played} ${f.playedPts}, ${f.sat} ${f.satPts}.`,
    hook: () => `Which way were you going?` },

  { id: "math", line: f =>
    `${f.sat} ${f.satPts}. ${f.played} ${f.playedPts}. Same roster, same ${f.pos} slot.`,
    hook: () => `Lineup set Saturday night or Sunday morning?` },

  { id: "left-behind", solo: true, line: f =>
    `${f.gap} points sat on ${f.manager}'s bench this week.`,
    hook: () => `Anybody leave more behind?` },
];

// ── the waiver wire ──────────────────────────────────────────────────────────
export const FAAB = [
  { id: "price", needs: ["player"], line: f =>
    `${f.manager} paid ${money(f.bid)} for ${f.player}${f.pts != null ? `. He scored ${f.pts}` : ""}.`,
    hook: f => f.pts != null && f.pts <= 3 ? `Worst money you've spent all year. Name it.` : `Good buy, or lucky?` },

  // Only ever on the bid that actually is the biggest. A superlative the data doesn't support is
  // the fastest way to stop being believed.
  { id: "bold", priority: 1, needs: ["player"], line: f => f.isTop
      ? `Biggest bid in ${f.league} so far: ${money(f.bid)} on ${f.player}.`
      : null,
    hook: () => `Who's sitting on budget waiting for somebody nobody's thought of?` },

  { id: "terse", needs: ["player"], line: f => f.pts != null
      ? `${f.player}. ${money(f.bid)}. ${f.pts} points.`
      : null,
    hook: () => `Verdict?` },

  { id: "share", needs: ["player"], line: f => f.spentTotal >= f.bid && f.bid >= 5
      ? `${f.manager} put ${money(f.bid)} on ${f.player} — ${Math.round((f.bid / Math.max(f.spentTotal, 1)) * 100)}% of everything they've spent all season.`
      : null,
    hook: () => `One big swing or lots of small ones?` },

  { id: "anonymous", needs: ["player"], line: f =>
    `Somebody in ${f.league} paid ${money(f.bid)} for ${f.player}.`,
    hook: () => `Worth it? Owner can stay quiet if they like.` },

  { id: "steal", priority: 1, needs: ["player"], line: f => f.pts != null && f.bid <= 3 && f.pts >= 12
      ? `${money(f.bid)} for ${f.player}, and he went for ${f.pts}. That's the whole game.`
      : null,
    hook: () => `Best dollar you've ever spent in this league?` },
];

export const TIGHTWAD = [
  { id: "untouched", line: f =>
    `${f.manager} has not spent a single dollar of waiver budget all season. Either a plan or a very long nap.`,
    hook: () => `What are you saving it for? Genuinely, tell us.` },

  { id: "pristine", line: f =>
    `There is a budget in ${f.league} that has never been opened. It belongs to ${f.manager}.`,
    hook: () => `Who do you grab if you finally spend it?` },
];

/**
 * The gentle stuff — being quiet, lurking, not using the place. Light, never pointed, never a
 * complaint. The joke is always "we'd like you here", and it has to still read that way to the
 * person it names.
 */
export const QUIET = [
  { id: "lurk", line: () =>
    `Some of you have been here long enough to know where everything is and have never said a word. That is genuine discipline.`,
    hook: () => `One word in the chat and the streak dies. No pressure.` },

  { id: "read-receipts", line: () =>
    `We know you're reading these. The little eyes at the bottom say so.`,
    hook: () => `React to this with anything at all and you're off the list.` },

  { id: "missing-out", line: () =>
    `A reminder that the funniest thing that happened this week happened in here, and some of you missed it.`,
    hook: () => `Scroll up. Then say something. That's the whole ask.` },

  { id: "could-be-better", line: () =>
    `This channel could be better. Not broken — better. There's a difference and it's about four messages wide.`,
    hook: () => `What would actually make you post in here? Say it and it'll get built.` },
];

/**
 * Every manager, including the ones having an uneventful season.
 *
 * The brief was that nobody is invisible, so these work off a record and a points total rather
 * than needing somebody to have done something stupid. Teasing, never a dig: the line has to read
 * fine to the person it names, who is sitting right there.
 */
export const MEMBER = [
  { id: "record", line: f =>
    `${f.manager} are ${f.w}-${f.l} and ${f.rank} of ${f.of} on points in ${f.league}.`,
    hook: f => `${f.person || "Owner"} — fair reflection, or robbed?` },

  { id: "unlucky", line: f => f.pf > f.pa && f.l > f.w
      ? `${f.manager} have scored more than they've given up and are still ${f.w}-${f.l}. That's not a roster problem, that's a calendar problem.`
      : null,
    hook: () => `Who's had the worst schedule luck so far?` },

  { id: "flat-track", line: f => f.pa > f.pf && f.w > f.l
      ? `${f.manager} are ${f.w}-${f.l} while being outscored on the season. Taking it, obviously.`
      : null,
    hook: () => `Would you rather be good or lucky? You can't have both.` },

  { id: "streak", line: f => f.streak >= 2 && f.streakType
      ? `${f.manager} have ${/WIN/i.test(f.streakType) ? "won" : "lost"} ${f.streak} in a row.`
      : null,
    hook: f => /WIN/i.test(f.streakType) ? `Who ends it?` : `Who's giving them one?` },

  { id: "points", line: f =>
    `${f.manager}: ${f.pf} points for, ${f.pa} against, through ${f.w + f.l} weeks.`,
    hook: () => `Good team or good draw?` },

  { id: "top", line: f => f.rank === 1
      ? `Most points in ${f.league} belongs to ${f.manager}. Nobody has taken it off them yet.`
      : null,
    hook: () => `Who's closest?` },

  { id: "bottom", line: f => f.rank === f.of
      ? `${f.manager} are last in ${f.league} on points. Long season, plenty of time.`
      : null,
    hook: () => `What's the one move that fixes it?` },
];

/**
 * The league's actual news. The bot reads the headline out and asks the room — it does not try to
 * be clever about a story it has not read, because a joke built on a headline it misunderstood is
 * exactly how it ends up sounding stupid. Anything serious never reaches here.
 */
// The hook follows the headline. "Does this change anybody's lineup?" under a story about a coach
// reaching a franchise milestone is a non-sequitur, and a non-sequitur reads as a bot that didn't
// read its own post.
const newsHook = h => {
  if (/\bwill start|starting qb|named starter|benched|promoted|demoted|snap count|workload|touches\b/i.test(h))
    return "Does this change anybody's lineup?";
  if (/trade|deadline|acquire|sign(ed|ing)?\b|waiv|claim/i.test(h))
    return "Anybody making a move on this?";
  if (/coach|head coach|coordinator|playcall|scheme/i.test(h))
    return "Does the coaching actually move your rankings, or is that overthinking it?";
  if (/rank|sleeper|start.?sit|waiver|pickup|stash/i.test(h))
    return "Agree with that, or is it nonsense?";
  if (/record|history|milestone|streak|yards|touchdowns/i.test(h))
    return "Did anybody here benefit from that?";
  return "Fantasy relevant, or noise?";
};

export const NEWS = [
  { id: "desk", line: f => `News desk: ${f.headline}.`, hook: f => newsHook(f.headline) },
  { id: "plain", line: f => `${f.headline}.`, hook: f => newsHook(f.headline) },
  { id: "who-cares", line: f => `${f.headline}.`, hook: () => `Who in here does this actually affect?` },
  { id: "blurb", line: f => f.blurb ? `${f.headline} — ${f.blurb}` : null, hook: f => newsHook(f.headline) },
];

/**
 * Once a week, a whole board at once — every single manager in it, named, with the number their
 * season has actually produced. The per-manager posts rotate and take about a month to work
 * through thirty-six people; this guarantees nobody goes a week without being mentioned, which
 * was the instruction.
 */
export const ROUNDUP = [
  { id: "board", line: f =>
    `**${f.league}, after ${f.weeks} weeks.** Everybody, no exceptions:\n` +
    f.rows.map(r => `${r.rank}. ${r.manager} — ${r.w}-${r.l}, ${r.pf} pts`).join("\n"),
    hook: () => `Who's the most overrated name on that list? Yours doesn't count.` },

  { id: "board-points", line: f =>
    `**${f.league} by points scored.** Nobody left out:\n` +
    f.rows.map(r => `${r.rank}. ${r.manager} — ${r.pf}`).join("\n"),
    hook: () => `Which one of these is a fraud? Be specific.` },
];

/** The officials. The one group all three leagues agree about. */
export const REF = [
  { id: "flags", line: f => f.flags >= 10
      ? `${f.referee}'s crew threw ${f.flags} flags in ${f.game}. A long afternoon for everybody.`
      : null,
    hook: () => `Worst officiated game you've watched this season?` },

  { id: "quiet", line: f => f.flags <= 3
      ? `${f.flags} penalties all game in ${f.game}. ${f.referee}'s crew basically let them play.`
      : null,
    hook: () => `More of this, or do you want the flags?` },

  { id: "named", line: f =>
    `${f.game} was ${f.referee}'s crew. ${f.flags} flags.`,
    hook: () => `Do you even notice the officiating, or only when it costs you?` },
];

/** The surprises. Rare, unannounced, and never the same shape twice in a row. */
export const SURPRISE = [
  { id: "award", line: f =>
    `Handing out a small, meaningless award: **${f.manager}**, for ${f.reason}. No prize. Just noted.`,
    hook: () => `Who deserves next week's? Nominations open.` },

  { id: "shouldnt-be-true", line: f =>
    `A stat that shouldn't be true: ${f.stat}`,
    hook: () => `Explain that one. Anybody.` },

  { id: "quiet-praise", line: f =>
    `No joke today: ${f.manager} has quietly been doing this properly all season.`,
    hook: () => `Credit where it's due — who else has been better than you expected?` },
];

/**
 * The polls.
 *
 * A question at the bottom of a post is easy to scroll past; a poll is one tap and the people who
 * will never type a message will still vote. These are built from the week's own numbers, so the
 * four options are always four real candidates and the result means something.
 *
 * Each takes the full fact list and returns { question, answers, text } or null when the week
 * can't support it.
 */
const top = (list, n, by) => [...list].sort((a, b) => by(b) - by(a)).slice(0, n);
const uniqueBy = (list, k) => { const s = new Set(); return list.filter(f => !s.has(k(f)) && s.add(k(f))); };
// Discord cuts a poll answer at 55 characters, and a team name cut mid-word reads as a bug.
const snip = (s, n) => { s = String(s || ""); return s.length > n ? s.slice(0, n - 1).trimEnd() + "\u2026" : s; };

// The bracket. This is the only thing happening now, so it gets the widest set of angles —
// the ask is for questions and comments, not announcements, so nearly every line ends on
// something a person can disagree with in one word.
export const RACE = [
  { id: "final-set", needs: ["a"], line: f => f.side === "crown"
      ? `${f.league} ${f.round || "final"}: ${f.a} vs ${f.b}. Weeks 17 and 18, added together, and that's the season.`
      : `${f.league}, the one nobody wants: ${f.a} vs ${f.b}. Whoever loses this wears the vest.`,
    hook: f => f.side === "crown" ? `Who takes it?` : `Who's losing this one?` },

  // The field fact carries a gap too, but it has no two sides and no league name, so it is sent
  // elsewhere rather than rendered here as ": undefined comes in 177.6 points clear".
  // And on the vest side a points lead is not a lead — being 400 points down IS the danger.
  { id: "points-gap", needs: ["gap"], priority: 1, line: f => {
      if (f.side === "field") return null;
      if (f.side === "vest") return f.gap >= 150
        ? `${f.league}: ${f.lead} comes into this one ${f.gap} points adrift of the other side. Two weeks left to not be the worst.`
        : `${f.league}: ${f.gap} points between these two over a whole season. Whoever blinks wears it.`;
      return f.gap >= 150
        ? `${f.league}: ${f.lead} comes in ${f.gap} points clear of the other side of the bracket. All season that gap meant something. Two weeks says it doesn't have to.`
        : `${f.league}: ${f.gap} points separate these two across a whole season. Fourteen weeks and it came to that.`;
    },
    hook: () => `Does the regular season tell you anything here?` },

  // An angle that doesn't fit a fact returns nothing and render() moves on, which is how the
  // crown-only and vest-only lines stay off each other's facts.
  { id: "vest-math", needs: ["a"], line: f => f.side !== "vest" ? null :
      `${f.league}: ${f.a} on ${f.aPts}, ${f.b} on ${f.bPts}. Lose this one AND post the fewest of the three cellars, and the vest is yours to keep.`,
    hook: () => `Which one's wearing it?` },

  { id: "two-week", needs: ["a"], line: f => f.side !== "crown" ? null :
      `Reminder for ${f.league}: the final is a two-week total, not one game. A bad Sunday isn't fatal and a big one isn't over.`,
    hook: f => `Does that help ${f.a} or ${f.b}?` },

  { id: "field-top", needs: ["top"], priority: 2, line: f => f.gap <= 60
      ? `Across all three boards, ${f.top} leads the crown field on ${f.topPts} — ${f.second} is ${f.gap} back. That is nothing over two weeks.`
      : `${f.top} (${f.topPts}) sits top of the crown field, ${f.gap} ahead of ${f.second}. Win your board and the points are already there.`,
    hook: () => `Anybody catching them?` },

  { id: "field-spread", needs: ["top"], line: f =>
      `The crown field runs ${f.topPts} down to ${f.lowPts}. Every one of them is one board win from wearing it, and points settle it from there.`,
    hook: () => `Most likely? One name.` },

  // Crown side only: both facts on a board would otherwise render the same sentence twice.
  { id: "nothing-yet", needs: ["a"], line: f => f.side !== "crown" ? null : f.scoring
      ? `${f.league} is scoring. Nothing is called on any of it until all three boards are done.`
      : `${f.league} hasn't kicked off yet and the whole thing is still on the table.`,
    hook: () => `Last call — who wins it?` },
];

export const POLLS = [
  // The bracket, asked as a question. These only build once the race material exists, so out
  // of season they simply never fire.
  // Deliberately NOT "who wins the crown" — that one is posted by hand as the league's actual
  // vote, and a second poll asking the same question just splits the count in half and makes
  // both look unofficial. These ask about the same games from a different angle.
  { id: "race-closest", build: facts => {
      const f = facts.filter(x => x.kind === "race" && x.side === "crown" && x.a);
      if (f.length < 2) return null;
      return {
        question: "Which final is the real coin flip?",
        answers: f.slice(0, 10).map(g => ({ text: `${snip(g.a, 17)} v ${snip(g.b, 17)} · ${g.league}` })),
        text: "Three finals, two weeks, one crown. Which one is genuinely going either way?",
      };
    } },

  { id: "race-vest-game", build: facts => {
      const f = facts.filter(x => x.kind === "race" && x.side === "vest" && x.a);
      if (f.length < 2) return null;
      return {
        question: "Which cellar game would you least want to be in?",
        answers: f.slice(0, 10).map(g => ({ text: `${snip(g.a, 17)} v ${snip(g.b, 17)} · ${g.league}` })),
        text: "Three games for last place. Lose one of these and the vest is in play.",
      };
    } },

  // A poll gets answered when answering costs you something — a position you have to hold, or an
  // admission. "Pick the worst" is a survey and everybody scrolls past a survey.
  // Plausible cuts only. Putting a genuine stud on a "who do you drop" list is a joke the room
  // makes about the bot rather than with it.
  { id: "drop-now", build: facts => {
      const pool = uniqueBy(facts.filter(f => f.kind === "bunk" && f.scored < 8), f => f.player);
      if (pool.length < 3) return null;
      const picks = top(pool, 4, f => f.short);
      return {
        question: "One of these gets dropped tonight. Which?",
        answers: picks.map(f => ({ text: `${f.player} (${f.scored})` })),
        text: "Four starters who didn't turn up. You can only cut one.",
      };
    } },

  // Only names that actually had a bad day. A big name who scored 17 is not a question anybody
  // is agonising over, and asking it makes the whole poll look like it can't read a box score.
  { id: "still-trust", build: facts => {
      const pool = uniqueBy(facts.filter(f => f.kind === "bunk" && f.scored < 8 && f.projected >= 12), f => f.player);
      if (pool.length < 3) return null;
      const picks = top(pool, 4, f => f.projected);
      return {
        question: "Which of these are you still starting next week?",
        answers: picks.map(f => ({ text: `${f.player} (${f.scored} this week)` })),
        text: "All four let somebody down. Somebody still has to start one.",
      };
    } },

  { id: "own-it", build: facts => {
      const pool = uniqueBy(facts.filter(f => f.kind === "benched"), f => f.sat);
      if (pool.length < 3) return null;
      const picks = top(pool, 4, f => f.gap);
      return {
        question: "Be honest — which one would you have benched too?",
        answers: picks.map(f => ({ text: `${f.sat} (${f.satPts})` })),
        text: "Every one of these sat while somebody worse started. Nobody's clean here.",
      };
    } },

  { id: "defend-it", build: facts => {
      const pool = facts.filter(f => f.kind === "faab" && f.player && f.pts != null && f.bid >= 2);
      if (pool.length < 3) return null;
      const picks = top(pool, 4, f => f.bid);
      return {
        question: "Which of these bids would you defend in public?",
        answers: picks.map(f => ({ text: `$${f.bid} ${f.player} (${f.pts})` })),
        text: "Real bids. Real returns. Defending one is harder than mocking three.",
      };
    } },

  { id: "cooked", build: facts => {
      const pool = uniqueBy(facts.filter(f => f.kind === "bunk" && f.projected >= 12), f => f.player);
      if (!pool.length) return null;
      const f = top(pool, 1, x => x.short)[0];
      return {
        question: `${f.player}: cooked, or buy low?`,
        answers: [
          { text: "Cooked. Move on." },
          { text: "Buy low, right now" },
          { text: "Hold and hope" },
          { text: "Never had him, enjoying this" },
        ],
        text: `${f.player} was projected ${f.projected} and finished on ${f.scored}.`,
      };
    } },

  { id: "confession", build: () => ({
      question: "Be honest. When do you actually set your lineup?",
      answers: [
        { text: "Tuesday, like a professional" },
        { text: "Saturday night" },
        { text: "Sunday morning, coffee in hand" },
        { text: "The lock warning sets it for me" },
      ],
      text: "No numbers. Just an admission.",
    }) },

  { id: "budget-truth", build: () => ({
      question: "Your waiver budget. Tell the truth.",
      answers: [
        { text: "Spending it to win now" },
        { text: "Saving it for the run" },
        { text: "$1 claims until I die" },
        { text: "I forget I have one" },
      ],
      text: "Settle it.",
    }) },

  { id: "worst-habit", build: () => ({
      question: "Which one are you guilty of?",
      answers: [
        { text: "Starting a guy out of loyalty" },
        { text: "Never checking the bye weeks" },
        { text: "Dropping someone the week before he pops" },
        { text: "Setting it once in August" },
      ],
      text: "One of these is you. Pick it.",
    }) },
];

// A poll carries its own words, so it needs exactly one angle: print the setup and let the poll
// itself be the ask. No grey-text question underneath — the buttons are the question.
export const POLL_ANGLE = [{ id: "poll", line: f => f.text, hook: () => "" }];

/**
 * Bums of the week. The worst starts on all three boards in one place, with the picture.
 * Players only — this one never names a manager, because "your whole team is a bum" is a
 * different thing from "that guy had a shocker" and only one of them is funny to read about
 * yourself.
 */
export const BUMS = [
  { id: "roll", line: f =>
    `**BUMS OF THE WEEK.** Week ${f.week}. The lost boys:\n` +
    f.rows.map(r => `• **${r.player}** (${r.pos}) — projected ${r.projected}, scored ${r.scored}`).join("\n"),
    hook: () => `Which one of these did you actually start? No lying, it's all on the scoreboard.` },
];

export const ANGLES = { bunk: BUNK, benched: BENCHED, faab: FAAB, tightwad: TIGHTWAD, quiet: QUIET,
  surprise: SURPRISE, poll: POLL_ANGLE, member: MEMBER, news: NEWS, ref: REF, roundup: ROUNDUP,
  bums: BUMS, race: RACE };

/** Render a fact with one angle. Returns null if the angle can't speak to this fact. */
export function render(fact, angle) {
  try {
    // A missing name renders as "$11 on ." — the sort of thing that reads as broken rather than
    // dry. A fact that can't fill its own sentence doesn't get that sentence.
    if (angle.needs) for (const k of angle.needs) if (!fact[k] && fact[k] !== 0) return null;
    const text = angle.line(fact);
    if (!text || typeof text !== "string") return null;
    const hook = typeof angle.hook === "function" ? angle.hook(fact) : angle.hook;
    return { text: text.trim(), hook: (hook || "").trim(), angleId: angle.id };
  } catch { return null; }
}

/**
 * The guard rails, checked on the finished text rather than trusted to the writing. Anything that
 * trips these never leaves the process — a bad line costs more than a missed post.
 */
const BANNED = [
  /\b(damn|hell|crap|sucks?|stupid|idiot|moron|pathetic|loser|trash|garbage)\b/i,
  // "bet" had no closing boundary, so this quietly threw away any line containing "between" or
  // "better" — in every angle, not just the gambling-adjacent ones, and without saying so.
  // Whole words now; "gambl" stays a prefix on its own line so gambling/gambler still go.
  /\b(sex|sexy|nude|naked|drunk|beer|booze|bets?|betting|odds|wagers?)\b/i,
  /\bgambl/i,
  /@(everyone|here)\b/i,
  /\b(fight|beef|call .*out|go at|shut up)\b/i,
];
export function clean(text) {
  if (!text) return false;
  return !BANNED.some(re => re.test(text));
}
