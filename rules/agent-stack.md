# agent-stack location

`$AGENT_STACK_DIR` in skills, agents and rules is the agent-stack checkout (templates, `bin/`
scripts, `registry/`). Resolve it with `echo "$AGENT_STACK_DIR"` before reading a file under it.
Unset => say so in one line and ask; never guess a path.
