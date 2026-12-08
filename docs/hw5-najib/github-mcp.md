# GitHub MCP for /report-bug

## Setup command

Run once in the repo folder:

```
claude mcp add --scope project --transport stdio github -e GITHUB_PERSONAL_ACCESS_TOKEN=${GITHUB_PERSONAL_ACCESS_TOKEN} -- npx -y @modelcontextprotocol/server-github
```

`--scope project` writes the `github` entry to `.mcp.json`, next to the existing Slack entry, so the whole team shares it.

## Token

The token comes from the `GITHUB_PERSONAL_ACCESS_TOKEN` environment variable on each person's computer. `.mcp.json` only holds the placeholder `${GITHUB_PERSONAL_ACCESS_TOKEN}`, which Claude Code fills in when it starts the server. The token itself is not stored in the repo.

## What it let /report-bug do

- **Search issues:** `search_issues` and `list_issues` read the open issues in `NHazelJ/closepath` before drafting anything.
- **Skip a duplicate:** reporting the home-page starter bug again matched [issue #29](https://github.com/NHazelJ/closepath/issues/29), so no second issue was created and the skill replied with #29's link.
- **Create with a label:** the README `npm run format` bug had no duplicate, so `create_issue` filed [issue #30](https://github.com/NHazelJ/closepath/issues/30) with the `bug` label after I confirmed the draft.

## How a teammate repeats it

1. Create your own classic personal access token on GitHub (Settings > Developer settings > Personal access tokens > Tokens (classic)) with the `repo` scope.
2. Set the variable in PowerShell (it must be set in the same window that starts Claude Code):

   ```powershell
   $env:GITHUB_PERSONAL_ACCESS_TOKEN = "<your token>"
   ```

3. Run the `claude mcp add` command above. If `.mcp.json` already has the `github` entry from git, this step can be skipped.
4. Start `claude` in this folder and approve the project MCP server when asked. `/mcp` should list `github` as connected.
