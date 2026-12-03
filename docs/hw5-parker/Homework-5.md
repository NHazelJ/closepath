## Slack MCP Setup - Auto Standup Planning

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

## Standup-v1 runs
I then ran standup dry runs, and verified that the loop was running as expected:

![Slack messages showing auto standup functionality](slack-dry-run.png)

The full test and production use conversation export can be viewed here:

[standup-v1-skill-test.txt](standup-v1-skill-test.txt)

## Standup-v2 and runs

During testing and my first actual run included above; I immediately noticed a couple of issues. The first being the assumption that a single issue is completed in one run; we need a way to update our standup if we continue an issue on a new day, or run into a fresh blocker - this is specific to github and the issue, and doesn't accept manual input. Additionally, the other user's most recent standup post needs to be read before planning the standup run; this should help coordinate work on blocking issues, and prevent both of us from grabbing the same issue if unassigned. Finally, if I have an additional note to add after the standup message, I don't want to have to go open slack itself, so I'll add a flag to the standup skill to allow me to directly send addendums via the terminal.

This gives me a behavioral change and two flags that I want to create. The flags /standup -u that updates the chat with the issue that's being worked on, and reports on works based on the diffs available since the initial send, and /standup -c that accepts text after the flag and fires it to the chat. Before planning next steps, claude will read the most recent stand up messages to ensure no overlap, or to point out blocking or intertwined features between stand up plans. Finally, in line with the custom write, we should be able to trigger a read to update our local copies of the standup chat that we're keeping in markdown; the sync also only covers standup messages, to capture addendums, I changed the instructions to include them in our synced files as well.

![Slack message stand up test - pr changes](v2-testing-prod.png)
![Slack standup -c test, custom message](custom-message.png)
![Slack manual read/sync test](read-sync.png)
![Slack standup update test](update.png)

Chat logs can be viewed here: [Standup v2 Runs](standup-v2-work.txt)

## Retrospective

I am someone who struggles with focus, and a big motivation in setting this workflow up was to create a primitive slack client that allows me to send, read, update standup, and communicate with my team without leaving my IDE. I tend to lose focus during context shifts, and switching between apps, and minimizing my IDE are a pain point for me. Even if I only lose a few minutes to messing around, that time stacks up, and tasks take me longer than they should. This setup lets me reference the chat and send messages without ever even encountering the pain point, and will save me a lot of time. Additionally, it saves the time used to cross reference between the standup message and the git issue, which also saves me another context switch when opening github. Outside of context switch minimization, mcp access allows us to share code snippets in chat quickly and easily, and if a constructive suggestion is given, it can be implemented by directly referencing the message.

There are still some improvements to make here, and that's what I'd tackle next. First, I think spinning up a haiku agent on 20m polling loop is overkill, it'd be pretty simple to do this deterministically and without the token cost I could increase the polling rate. I also think now that I have both git and slack in the loop, being able to create issues from slack would be valuable as issues crop up during development. 

Outside of the slack integration, there are some additional hooks I'll define, while I have them globally, I'll also create push protection alongside secret protection hooks. I also plan to define a skill that works as a bridge between pi and claude code; I'll use the local inkling 2 mini setup I have to manage secrets without providing them back to the caller, all that's needed here is a skill in pi, alongside a skill that allows claude to run pi and the model via mtplx.

## Hook and Skill Files

**Hooks** (registered in [`.claude/settings.json`](../../.claude/settings.json)):

- [`slack-guard.mjs`](../../.claude/hooks/slack-guard.mjs): PreToolUse on every Slack MCP tool. Sends and reads are allowed only in the #standup channel; other Slack tools are denied, and it fails closed.
- [`standup-git-guard.mjs`](../../.claude/hooks/standup-git-guard.mjs): PreToolUse on Bash. Syncs and stages the author's standup file before `git commit`, and blocks `git push` while that file has uncommitted changes.
- [`standup-loop.mjs`](../../.claude/hooks/standup-loop.mjs): SessionStart and SessionEnd. Starts and stops the background loop that syncs every 20 minutes.
- [`standup-sync.mjs`](../../.claude/hooks/standup-sync.mjs): the sync itself. A headless Haiku session makes the two Slack reads, and the script writes the standup file.

**Skills:**

- [`/standup-v1`](../../.claude/skills/standup-v1/SKILL.md): the standup workflow described above.
- [`/standup-v2`](../../.claude/skills/standup/SKILL.md): the v2 workflow described above. It reads the partner's latest standup before planning, and adds `-u` (update), `-c <text>` (addendum) and `-r` (sync now).

**Standup files:** [`parker-standup.md`](../standups/parker-standup.md), [`najib-standup.md`](../standups/najib-standup.md).