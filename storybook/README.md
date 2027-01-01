# Stories

[Storybook](https://storybook.js.org) with interactive pictures of the library: one story for each class, and stories
for intersections, distance, relations, boolean operations, cutting, ray shooting, planar sets and transforms.
It has its own `package.json`, so nothing here is installed with `@flatten-js/core` or by the root `npm ci`.

    npm ci                      # in the repository root: the library's own dependencies
    npm ci --prefix storybook
    npm run dev --prefix storybook         # http://localhost:6006, runs on the sources in src/
    npm run build --prefix storybook       # static site in storybook/dist, works under any path
    npm test --prefix storybook            # runs every story without a browser
    npm run typecheck --prefix storybook

To add a story, describe it with `story()` from `src/story.ts`: its arguments, the draggable handles, the code to show,
and a `draw()` that calls the library. The picture, the controls and the handles are kept in step for you.
