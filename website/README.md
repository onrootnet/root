# onroot.net

Read-only Next.js viewer for the repository snapshot. Use Node 24.x in `website/`:

```sh
npm ci
npm test
npm run build
npm start
```

Tests, development and production builds use Git to fetch `ui/` from the latest `main` of [onrootnet/client](https://github.com/onrootnet/client). The generated `website/ui/` is ignored and replaced on each run. Edit the client source, not this directory. To test unpublished changes locally, set `ROOTNET_UI` to the client’s `ui/` directory, e.g. `ROOTNET_UI=../../client/ui npm run build`. Leave it unset on Vercel. No GitHub access is needed at runtime.

`npm run dev` and `npm run build` read `../@koopuluri` and generate the manifest and static stream pages. Restart or rebuild to pick up a new snapshot. No running agent, client or credentials are needed. The filtered view is for readability, not access control: all stream records in the snapshot are public.

On Vercel, set the project root to `website/`, enable access to files outside the root directory during builds, and use `npm run build`. To change the public media origin, set `NEXT_PUBLIC_R2_BASE_URL` before building. Object keys are repository-relative, e.g. `@koopuluri/stream/assets/beach.jpg`.
