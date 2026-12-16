# Roundlog

A local placement tracker for students managing several hiring processes. Each application has a stage, a dated next action and one company/role pair. The dashboard surfaces the earliest open action in the current search so that a deadline does not get lost in a long list.

![Roundlog dashboard with four fictional applications](docs/dashboard.png)

The screenshot uses the production React bundle with a sample response. A fresh database starts empty.

## Try the workflow

1. Add a company, role, next action and due date. The default stage is Applied.
2. Add a second application with an earlier deadline and check Up next.
3. Search by role or company. Filter by Applied, Interview, Offer or Closed. Counts reflect the full collection.
4. Edit the first entry after an interview invitation. Reload to check persistence. Closed records stay searchable and drop out of Up next.
5. Delete a record after confirming the prompt. Try a duplicate company and role to see the inline error.

## Run locally

Use Node.js 22.13+ on the 22.x line, npm, and a running MongoDB 8 server. The application binds to localhost. Start MongoDB first.

```sh
git clone https://github.com/omushani/Roundlog.git
cd Roundlog
npm install
npm run build
npm start
```

Open http://127.0.0.1:3000. Express serves the Vite build and API from the same origin. Rebuild after editing React. Set PORT or MONGODB_URI in your shell before startup to override the defaults. The default URI is mongodb://127.0.0.1:27017/roundlog. Include a database name in a custom URI. Keep credentials out of Git. The database account needs permission to create the uniqueness index.

## Implementation

- **React 19** in src/main.jsx owns the application list, selected stage and search text. The editor uses a native modal form. The list changes after the server confirms a write.
- **Shared validation** in shared.js checks the stage, trimmed text and calendar date on both sides. Dates are day-only ISO strings, so ordering does not depend on a UTC conversion.
- **Node.js and Express 5** in server/app.js parse JSON with an 8 KB limit, validate IDs and allowlist fields. server/index.js connects the database before starting HTTP.
- **MongoDB** stores one document per application. A unique compound index with English strength-2 collation prevents case-only duplicates even when two clients submit concurrently. A preliminary lookup alone would leave a race.

| Method | Endpoint | Successful response |
| --- | --- | --- |
| GET | /api/applications | 200, list ordered by date and ID |
| POST | /api/applications | 201, created document |
| PUT | /api/applications/:id | 200, updated document |
| DELETE | /api/applications/:id | 204, empty body |

Example POST or PUT body

```json
{
  "company": "Orbit Labs",
  "role": "Software Developer Intern",
  "stage": "Interview",
  "action": "Practice the API walkthrough",
  "date": "2027-01-07"
}
```

Errors return an error string in JSON. Invalid data returns 400, missing records 404, duplicates 409, oversized requests 413 and database unavailability 503.

## Verification

Run these from the project root after building. The browser test requires Google Chrome. Both suites start their own HTTP listener and use randomly named disposable databases. Use a local MongoDB instance with create/drop permissions. TEST_MONGODB_URI overrides the default test server at mongodb://127.0.0.1:27017.

```sh
npm test
npm run test:browser
```

The API test checks empty state, malformed fields, simultaneous duplicate writes, ordering, persistence, invalid IDs, deletion and missing records. The Playwright test drives create, reload, edit, filter, search and delete, including a narrow viewport check. See [GitHub Actions](https://github.com/omushani/Roundlog/actions) for execution results.

## Development with Code0

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) during local review. Git Tree and Diff supplied the code context. The local Copilot CLI was unavailable, so these activities used Code0's inspection tools. ChatGPT/Codex assisted with implementation and testing.

| Activity | How Code0 helped | Independent check and outcome |
| --- | --- | --- |
| Review shared input validation | Opened shared.js in the backend commit diff to inspect the stage list, whitespace checks and ISO date comparison. | Sent an impossible February date, unknown stage, blank company and numeric role through the integration test. Each returned 400. |
| Check API behaviour | Followed server/app.js in Diff from ID validation to the update and delete handlers. | Exercised malformed and missing IDs. The tests distinguished a 400 for an invalid ID from a 404 after deletion. |
| Check duplicate handling | Compared the compound index definition with the duplicate-key error mapping in the same diff. | Submitted two case variants concurrently against MongoDB. One returned 201 and the other 409. |
| Verify project structure | Used Git Tree to distinguish the backend change from the dashboard and test change. | Compared the local commit list and file statistics with Git and ran the production build. The local review commits were consolidated for publication. |

## Limitations

Roundlog is intended for a single user on a trusted local machine. It has no account isolation or authentication. Concurrent edits use the last successful write. One company/role pair can appear only once, even across hiring cycles. Search runs in memory over the full list. Dates are reminders on the dashboard without background notifications.

