# onroot.net

Read-only Next.js viewer for the repository snapshot. Use Node 24.x in `website/`:

```sh
npm ci
npm test
npm run build
npm start
```

`npm run dev` and `npm run build` read `../@koopuluri` and generate the manifest and static stream pages. Restart or rebuild to pick up a new snapshot. No running agent, client or credentials are needed. The filtered view is for readability, not access control: all stream records in the snapshot are public.

On Vercel, set the project root to `website/`, enable access to files outside the root directory during builds, and use `npm run build`. To change the public media origin, set `NEXT_PUBLIC_R2_BASE_URL` before building. Object keys are repository-relative, e.g. `@koopuluri/stream/assets/beach.jpg`.
