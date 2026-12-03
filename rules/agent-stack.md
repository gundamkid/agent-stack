# agent-stack location

`$AGENT_STACK_DIR` in skills, agents and rules is the agent-stack checkout (templates, `bin/`
scripts, `registry/`). Resolve it with `echo "$AGENT_STACK_DIR"` before reading a file under it.
Unset => say so in one line and ask; never guess a path.

# runlog

Never read the runlog file raw (`cat`, `head`, Read): it grows without bound and fills the context.
Use `$AGENT_STACK_DIR/bin/runlog show <run>` and `$AGENT_STACK_DIR/bin/runlog stats`, or `grep` for
one specific string.
