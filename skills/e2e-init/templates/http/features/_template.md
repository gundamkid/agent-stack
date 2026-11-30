# <Feature area>

One line: what a client gets here (the resource or the group of operations).

## Sub-features

- <name>: <behaviour in one line>

## How to get to it (user POV)

<How a client calls it: method and path, or the GraphQL query/mutation name; auth needed; required parameters.>

## Driving it

```bash
tools/run.sh drive get '/<path>?<params>' --status 200 --has data --min-len data=1
tools/run.sh drive gql '{ <field>(<args>) { <selection> } }' --has data.<field> --save <name>
```

- <shape or relation that proves the state: a field present, a length, an ordering, an error code>

## Gotchas

- <data, auth, pagination, rate-limit or known-bug traps; link the issue when there is one>
