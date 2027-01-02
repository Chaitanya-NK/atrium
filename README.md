This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Checks and deploys

The shared Jenkins ([jenkins-shared-library](https://github.com/Chaitanya-NK/jenkins-shared-library))
checks every commit on every branch, and GitHub shows the result next to the commit. What it runs is
in `Jenkinsfile` and `scripts/ci.sh`; with Docker running you can run any of it yourself, such as
`scripts/ci.sh database`. While your machine is off, commits wait to be checked until it's back.

Pushing to `main` doesn't deploy: Vercel's deploy-on-commit is off (`vercel.json`). To deploy, open
**Atrium → Production** in Jenkins, **Build with Parameters**, and pick patch, minor or major. It
checks `main` and rehearses its migrations on a throwaway copy of the production database
(**Atrium → Rehearse migrations**, `scripts/rehearse.sh`: a Neon branch, migrated twice, then
deleted). If they fail there, it stops. Otherwise it waits for you to press **Deploy**, then:

1. **Migrate**: `scripts/release.sh migrate` on the production database.
2. **Deploy**: builds the version on Vercel and makes it live (`scripts/release.sh deploy`).
3. **Smoke test**: `scripts/smoke.sh` checks the live site runs exactly that build (`/api/health`
   shows its version and commit). If it doesn't, the deployment before comes back.
4. **Release**: a Git tag and a GitHub Release with notes from the commit subjects.

To put an older version back, start Production with it in `EXISTING` (such as `v0.3.0`). Migrations
only ever add, so older code keeps working with the newer database; a rollback never undoes one.
The daily jobs stay on Vercel's cron, so they run while your machine is off.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!
