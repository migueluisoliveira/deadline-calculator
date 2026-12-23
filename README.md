# deadline-calculator

**Not legal advice.** I'm not a lawyer. The rules are my reading of the law as it stood on 23 December 2026. Have a real deadline checked by one.

Works out the last day of a Portuguese legal deadline and shows every step with its article. Portugal only. Plain date code, no language model.

What I built it around: **a date that's too early costs a few days, a date that's too late costs the case.** So:

- If a missing fact could make the end earlier, there's no date, only the question.
- If it could only make it later, there's a date and a note.
- If the law or the courts leave two dates open, the earlier one is the answer and the later one is named, with the reason.
- If it doesn't know the rule, it says so.

## An example

```console
$ deadline-calculator last-day defence --event 2026-07-10 --special-case no
Last day: Friday 25 September 2026
With a fine, still possible on: Monday 28 September 2026, Tuesday 29 September 2026, Wednesday 30 September 2026 (CPC 139(5))

Steps
  1. The period is 30 days. [CPC 569(1)]
  2. Friday 10 July 2026: the day it happened doesn't count. Day 1 is the next day that counts. [CC 279(b)]
  3. Day 1 is Saturday 11 July 2026. [CC 279(b)]
  4. Court holidays from Thursday 16 July 2026 to Monday 31 August 2026, after day 5: these days don't count. [CPC 138(1); Lei 62/2013, art. 28]
  5. Day 30 is Friday 25 September 2026. Weekends and public holidays on the way count. [CPC 138(1)]

Not counted, and can only make it later or leave it as it is
  - Service in another court district adds 5 days, between the mainland and the islands or between islands 15, abroad 30 (CPC 245(3)).
  - If somebody else accepted the papers for the defendant, there are 5 more days (CPC 245(1)).
  - With several defendants, each may answer until the last one's deadline ends (CPC 569(2)).
  - If the courts are closed on the last day for a local reason, or the government gives the day off, the end moves later (CPC 138(2) and (3)). Enter such days as closed.
  - In the storm areas of 2026, court-holiday rules applied from 28 January, for as long as the government's decisions say (Lei 9-C/2026, art. 19). That isn't counted.

Law as read on Wednesday 23 December 2026. Not legal advice.
```

Without the facts that could make it earlier, there's no date (exit code 2):

```console
$ deadline-calculator last-day labour-appeal --event 2026-03-02
Can't say. The answer can make the last day earlier, so there's no date without it.
  --urgent  Is it one of the urgent cases in CPT 26(1)? Dismissal and accidents at work are. [CPT 26(1)]
  --listed-decision  Is it one of the decisions listed in CPT 79-A(2) or (5), or in CPC 671(2) or (4)? [CPT 80(2)]
```

## Use

Node 22.18 or newer, no packages needed to run it.

```
npm link
deadline-calculator rules
deadline-calculator last-day <rule> --event 2026-07-10 [--<fact> <answer>]... [--closed 2026-06-24]... [--json]
```

Exit code 0 with a date, 2 for "can't say", 1 for wrong input. A day that doesn't exist, like 31 April, is an error.

As a function: `lastDay("civil-general", { event: "2026-04-20", urgent: "no" })` from `src/last-day.ts`. That part touches no files and no network.

## The rules

| Rule | Period | Article |
|---|---|---|
| `defence` | 30 days, plus extra days for service | CPC 569(1) |
| `civil-appeal` | 30 days, sometimes 15 | CPC 638 |
| `enforcement-opposition` | 20 days | CPC 728(1) |
| `payment-order-opposition` | 15 days | DL 269/98, annex art. 12(1) |
| `civil-general`, `criminal-general` | 10 days | CPC 149(1), CPP 105(1) |
| `criminal-appeal` | 30 days, doubled in very complex cases | CPP 411(1), 107(6) |
| `labour-appeal` | 30 days, sometimes 15 | CPT 80 |
| `administrative-appeal` | 30 days, urgent 15 | CPTA 144, 147 |
| `dismissal`, `collective-dismissal` | 60 days, 6 months | CT 387(2), 388(2) |
| `administrative-act`, `tender` | 3 months, 1 month | CPTA 58, 101 |
| `labour-claims` | 1 year | CT 337(1) |
| `damages` | 3 years, and 20 from the harm | CC 498(1) |
| `limitation-general`, `limitation-periodic` | 20 years, 5 years | CC 309, 310 |
| `defect-goods`, `defect-building` | 30 days and 6 months, 1 year and 5 years | CC 916 |

## Where the law leaves two dates open

I read the rulings behind these points: [what they say](docs/rulings.md). Short version: whether a Saturday or the court holidays move the end isn't settled for every kind of period. The three late days with a fine go on during the court holidays, according to the one ruling I found on it.

## How it's checked

- Every start day from 2016 to 2035, for every rule, against a second program that shares no code with the first. That rules out slips in the counting. It doesn't rule out that I misread the law in both.
- Every quote is looked up in the saved text of its article.
- Nine invented cases with dates worked out by hand. LEXpert's page (below) got eight of them wrong.
- A closed day never makes the end earlier, and neither does any fact that's only a note.
- CI runs everything in the time zones of Lisbon, the Azores and Tokyo.

## What it doesn't do

- No limitation of crimes, notice periods, consumer purchases or tax: "can't say", with what to read.
- It doesn't work out what interrupts or suspends a limitation period, the pandemic laws of 2020 and 2021, or the storm law of 2026. All of them are noted.
- Municipal holidays and days off given by the government aren't in it. Enter them with `--closed`.
- It doesn't notice when the law changes.

## Decisions

[Look at the direction](docs/adr/001-look-at-the-direction.md) · [Three ways of counting](docs/adr/002-three-ways-of-counting.md) · [Rules are data](docs/adr/003-rules-are-data.md) · [A day is a number](docs/adr/004-a-day-is-a-number.md) · [The earlier date](docs/adr/005-the-earlier-date.md) · [Known years only](docs/adr/006-known-years-only.md)

## Where it comes from

LEXpert, a research assistant for Portuguese law that I built to learn, has a deadlines page. When I tried it with nine invented cases, eight dates were wrong and three of them too late. This is a new start with invented examples only; no code was taken over.

MIT
