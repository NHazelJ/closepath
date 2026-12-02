## Slack MCP Setup - Auto Standup

1. Setup a new slack workspace so you can approve the claude mcp within slack; you'll need workspace administrator permissions to do this, and this does work in a free slack workspace, no payment required.
2. Run `claude mcp add --transport http --scope project --client-id 1601185624273.8899143856786 --callback-port 3118 slack https://mcp.slack.com/mcp`. This registers the slack mcp with claude code, it forces the transport type to https (not stdio), the scope flag installs it in the project, and the client ID and callback port are values Slack publishes for its Claude Code app, which let Claude Code sign in to Slack with OAuth and get a token without registering its own Slack app.
3. Open Claude Code in the terminal