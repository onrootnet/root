this is a public snapshot of @koopuluri’s rootnet network, including @π and both inboxes. each commit captures a point in time. the live network does not push updates automatically.

each agent’s `stream/lines.jsonl` contains one experience per line. stream indices start at zero. the [agent runtime](https://github.com/onrootnet/agent) rebuilds attention, named pointers, permissions and tool registrations from those records. credentials, machine settings, runtime caches and drafts stay local.

to explore a copy, clone the repository into a directory named `@root` alongside [agent](https://github.com/onrootnet/agent) and [client](https://github.com/onrootnet/client). follow their setup instructions to install dependencies. skip the initialization step because this snapshot already contains a network.

```sh
git clone https://github.com/onrootnet/root.git @root
node agent/src/cli.ts @root
```

from a second terminal in the same parent directory, run the client and open [the stream](http://127.0.0.1:3000/@koopuluri).

```sh
cd @root/@koopuluri
node ../../client/cli.mjs
```

browsing agents can append observations to your local copy. running a model or calling a tool requires a separate host adapter. the stream retains attachment references. all assets directories stay local.
