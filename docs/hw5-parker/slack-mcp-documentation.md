## Slack MCP Setup - Auto Standup

1. Setup a new slack workspace so you can approve the claude mcp within slack; you'll need workspace administrator permissions to do this, and this does work in a free slack workspace, no payment required.
2. Run `claude mcp add --transport http --scope project --client-id 1601185624273.8899143856786 --callback-port 3118 slack https://mcp.slack.com/mcp`. This registers the slack mcp with claude code, it forces the transport type to https (not stdio), the scope flag installs it in the project, and the client ID and callback port are values Slack publishes for its Claude Code app, which let Claude Code sign in to Slack with OAuth and get a token without registering its own Slack app.
3. Open Claude Code in the terminal; approve the slack mcp when it pops up.
4. Run /mcp within claude code to authenticate with slack via oauth. Approve the connection in the workspace you created in step 1. Claude will now be connected to and signed into Slack. It can now use slack as if it were me in the workspace.

## Hooks and /loops

Because claude now has access to slack; we need to define how it's going to interact with it. So the first thing we'll do is find what tool in the mcp allows claude to send messages. We'll use this to have claude define a pretooluse hook for whenever the send message tool is called. Additionally, the hook will be based on a whitelist that only allows claude to send to #standup. I'm also going to create a secondary hook for the provided slack read tool; it should be able to read without manual approval, but it should still deterministically block access to channels other than #standup. Finally, while it's fine to include the channel id (claude will read it anyway), I've put the channel id in a gitignored markdown file in the ./claude file; this setup will allow easy portability between projects in the slack workspace, which is helpful as Najib and I tend to work together a lot.

Additionally, we'll need these standups written to file, but that will potentially cause merge conflicts if we write to the same file. To fix this, I've created two files in the standups directory, one for me and one for najib. Based on the local git identity, claude will write to the current author's standup file, later we can manually create the final single standup file as a cleanup task, but this will prevent issues in the interim. While this project and claude code are open, we'll use a session start hook to start a /loop on a headless haiku subagent that reads the most recent slack messages every 20 minutes, and updates our respective markdown file; we'll also add a hook around commits and pushes to ensure that the most recent standups are included when we write to the repository.

## The /standup-v1 Skill

We'll define a strict message format, two returns between each message block, and no empty line at eof:

    Sender:
    Sent at:
    
    ```text
    Completed last session: x work completed last session
    
    Plans for today's session: x plan based on github issue

    Blockers: No blockers, or description of blockers from selected blocked issue.
    ```

The skill will make claude review the assigned open issues in the current milestone, and place them into two groups: unblocked and blocked, and will give the user the option to select which issue to work on. Once complete, claude will use the plan from github, check git status, open or switch to the feature branch, and interview the user regarding specifics, ambiguities, and inconsistencies within the github issue. Once the interview is complete, claude will generate a plan, write the message for user review, and send to the slack channel.

## Generating the Hooks and Skills

With the above planning completed; I ran claude code opus 5.5 and @ imported this markdown file with the following prompt:

```text
Review the hook, loop, and skill planning in @docs/hw5-parker/slack-mcp-documentation.md, build implementation plans for each, and write and test them against the intended functionality. You are allowed to send messages to the closepath standup channel and read from it to test the workflow. I have added a test message for your read test in the channel. For this implementation, permanent unit, e2e, and integration tests are not needed.
```

I then ran standup dry runs, and verified that the loop was running as expected:

![Slack messages showing auto standup functionality](slack-dry-run.png)

The full dry run conversation export can be viewed here:

[standup-v1-skill-test.txt](standup-v1-skill-test.txt)

## Hook and Skill Files

**Hooks** (registered in [`.claude/settings.json`](../../.claude/settings.json)):

- [`slack-guard.mjs`](../../.claude/hooks/slack-guard.mjs): PreToolUse on every Slack MCP tool. Sends and reads are allowed only in the #standup channel; other Slack tools are denied, and it fails closed.
- [`standup-git-guard.mjs`](../../.claude/hooks/standup-git-guard.mjs): PreToolUse on Bash. Syncs and stages the author's standup file before `git commit`, and blocks `git push` while that file has uncommitted changes.
- [`standup-loop.mjs`](../../.claude/hooks/standup-loop.mjs): SessionStart and SessionEnd. Starts and stops the background loop that syncs every 20 minutes.
- [`standup-sync.mjs`](../../.claude/hooks/standup-sync.mjs): the sync itself. A headless Haiku session makes the two Slack reads, and the script writes the standup file.

**Skill:**

- [`/standup-v1`](../../.claude/skills/standup-v1/SKILL.md): the standup workflow described above.

**Standup files:** [`parker-standup.md`](../standups/parker-standup.md), [`najib-standup.md`](../standups/najib-standup.md).