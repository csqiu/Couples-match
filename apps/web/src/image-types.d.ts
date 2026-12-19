// Lets TypeScript understand image imports (`import cover from "./cover.jpg"`). Next writes the
// same line into next-env.d.ts, but that file is generated and not in git, so CI lacks it.
/// <reference types="next/image-types/global" />
