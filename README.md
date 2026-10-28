# Teamwork Toolkit

Web version of the TEAMWORK presentation and guide, styled after the guide (Tahoma, dark red bars, the guide's graphics).
Needs Node 22.5+ (no `npm install`).

    node server.js        # then open http://localhost:3000

Set `PORT` or `DB_FILE` to change the port or database location. Data lives in `teamwork.db`.

## Supervisor
- **Home**: learning dashboard (lessons finished, left, or "Finished"), plus who on the team has signed in and which assessments and lessons they have done.
- **Overview**: the three books and how they connect (first page of the guide).
- **Learn**: 13 lessons and 2 exercises from the guide. Assessments and exercises unlock once all lessons are done (can be turned off in Settings).
- **Assessments**: the supervisor's own.
- **My team**: one combined report per assessment (combined scores, high and low points, appreciation-language summary), plus each person's full results.
- **Build agenda**: choose lessons and exercises to go over with the team; suggestions come from the team results.
- **Settings**: team name, invite code, allow/deny sign-up with the code, lesson gate on/off, create accounts (any valid email, no verification), reset passwords, remove people.

## Team member
Signs in and lands on **Overview**. **Home** shows the three assessments and when each is finished; selecting one takes the quiz, then shows the results. Finished assessments go to the supervisor. **Class** gives access to all the same lessons and exercises, with nothing required; the supervisor's agenda picks are shown as "Recommended".

Accounts created or reset by the supervisor have a temporary password; the person must choose their own at first sign-in.

## Tests
    AUTH_ATTEMPTS=1000 DB_FILE=%TEMP%\t.db PORT=3113 node server.js
    BASE=http://localhost:3113 node test/v3.mjs

## Files
- `assessments.js` questions, scoring, focus-area advice
- `content.js` lessons, exercises, book overview
- `server.js` API, auth (scrypt passwords, cookie sessions), SQLite
- `public/` front end and `public/img/` graphics copied from the guide
