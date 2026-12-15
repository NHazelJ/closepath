## AI Coding Project 3 Reflection

While working on closepath, I ran into a few valuable stumbles that while frustrating changed the way that I'll be working with AI in the future; these ranged in effect from small annoyances, to poor code and actual breaking changes.

### Sandbox

The smallest annoyance was the sandbox. In my usual dev environment, I run a container on an external host that I SSH into. Because of some issues with moving and my ISP, I couldn't log in to my router to port forward the dev server, and was stuck working directly on my laptop. The container is empty except for copies of projects that I've worked on, and credentials are blocked from the harness by global hooks. Because of this setup, and because my personal and private information are inaccessible from the container,  I never really bother with the sandbox; I even quit using codex because of the auto sandboxing and the annoyances it caused. This project was my first encounter with claude's sandbox, and like codex, it made testing a pain, as my local postgres copy wasn't reachable from within the sandbox, I had to manually run tests outside of it because claude couldn't trigger them. Calls to github were also blocked. although this was easy enough to get around, eventually claude stopped trying to use gh commands, it would fail every time, and eventually switched to explicit commands \(git commit, git fetch, etc.\) which worked without issue. In the future, I would fix blocked gh commands by adding them to the allow list, and block explicit commands via hook, but I do feel a fully empty or throwaway container is much more comfortable for personal projects.

### Worktrees

The bigger issue I ran into was with my first attempt to use worktrees when building the front and backend auth features. I initially prompted claude to build the front and backend with subagents on different branches concurrently, but before handing the task off to the sub agents, it should define the interfacing between the front and back end so requests would flow without issue. Instead, claude made a seperate module that allowed translation between the front and backend so the requests flowed. This works, but it was hacky and I wasn't happy with it, so I re-ran, further specifying what I meant. This worked, but I don't really think I felt the advantage of using worktrees here as instead of splitting run time with concurrency, I had to do it twice, so I really saved no time. That being said, I do think this is something that will save me time going forward, provided my prompting is much narrower.

### Automating Standup

The slack mcp setup where I automated standup messaging over slack was a huge help. While we work well together, Najib and I are often scattered in our communication, using both slack and discord to talk to each other. This integreation was extremely helpful as it allowed me to copy paste our messages in discord, and keep our non-personal standup chat up to date with specific context from the project and the repository. This allowed slack to stay organized without tangents, and allowed us to use our main communication format without straying from the requirements of the project. I will absolutely be reusing this idea for future projects, as my time save on context switching was massive.

Overall, this project went smoothly, I'm a fan of working with Najib. If I had to do it again, I would start by re-scoping some of the features that we didn't include in our MVP from the beginning.

Thank you for a great semester!

