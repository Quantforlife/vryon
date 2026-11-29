# GitHub Pages deployment guide

This project is a Vite + TypeScript static site. GitHub Pages must publish the
generated `dist/` folder; publishing the repository root directly will not
compile the TypeScript.

## Cost and visibility

- GitHub Pages and GitHub Actions can be used without a hosting fee for a public
  repository on GitHub Free. The published website is public.
- A custom domain is not included with GitHub Pages. Buying or renewing one
  from a registrar usually costs money. If you need a zero-cost setup, use the
  default `quantforlife.github.io/vryon/` address instead.
- Do not put credentials, private student data, or private Sheet links in this
  repository or the public website. Keep the waitlist response Sheet private.

## 1. Verify the site builds locally

From the repository root, run:

```sh
npm ci
npm run build
```

The build should complete without errors and create `dist/index.html`,
`dist/assets/`, and `dist/videos/`. `dist/` is generated and should not be
committed.

The current Vite configuration uses relative asset paths for both the project
URL and a custom domain. Keep `base: "./"` in `vite.config.ts`. Files placed
under `assets/` are copied to the build output; for example, the teaser video
is served from `dist/videos/vyron-teaser.mp4`.

## 2. Confirm the Pages deployment workflow

The repository includes `.github/workflows/pages.yml`. It builds the site and
deploys `dist/` when commits are pushed to `main` or `Deployed-vite`, and can
also be started manually from the Actions tab. If recreating the workflow,
use this content:

```yaml
name: Deploy GitHub Pages

on:
  push:
    branches:
      - main
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Check out the repository
        uses: actions/checkout@v6

      - name: Set up Node.js
        uses: actions/setup-node@v5
        with:
          node-version: 24
          cache: npm

      - name: Configure GitHub Pages
        uses: actions/configure-pages@v5

      - name: Install dependencies
        run: npm ci

      - name: Build the site
        run: npm run build

      - name: Upload the built site
        uses: actions/upload-pages-artifact@v4
        with:
          path: dist

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    permissions:
      pages: write
      id-token: write
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

If using a different publishing branch, update `on.push.branches` to match.
Commit and push the workflow to GitHub.

## 3. Enable GitHub Actions as the Pages source

1. Open the `Quantforlife/vryon` repository on GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions** (the
   current repository is configured to publish the `Deployed-vite` branch
   directly; that legacy source does not compile TypeScript or bundle CSS).
4. Open the **Actions** tab and watch the **Deploy GitHub Pages** workflow.
   The build and deploy jobs must both complete successfully.
5. Open the site URL shown in the deploy job. The default project URL should be
   `https://quantforlife.github.io/vryon/`.

Do not select **Deploy from a branch** for this Vite project: that would serve
the source files instead of the built site.

## 4. (Optional) Verify a custom domain before connecting it

If you already own a domain, verify it in GitHub first to reduce the risk of
someone else claiming it for a Pages site:

1. In GitHub account settings (or organization settings, if the repository is
   owned by an organization), open **Pages** under **Code, planning, and
   automation**.
2. Add the domain to the verified domains list.
3. GitHub will show a DNS TXT record. Add that exact record at your DNS
   provider and wait for it to propagate.
4. Return to GitHub and finish verification. Keep the TXT record in DNS.

## 5. Point the domain to GitHub Pages

First add the chosen custom domain under the repository's **Settings → Pages →
Custom domain** and save it. Then add the DNS records at the domain provider.
With a custom Actions workflow, the domain setting is stored in GitHub; a
`CNAME` file in the source or build output is not required.
For an apex domain such as `example.com`, GitHub recommends these `A` records:

| Type | Host/name | Value |
| --- | --- | --- |
| A | `@` (or provider's apex value) | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |

For IPv6, the matching `AAAA` records are optional:

```text
2606:50c0:8000::153
2606:50c0:8001::153
2606:50c0:8002::153
2606:50c0:8003::153
```

To support `www.example.com`, add a `CNAME` record:

| Type | Host/name | Value |
| --- | --- | --- |
| CNAME | `www` | `quantforlife.github.io` |

Use your GitHub Pages account hostname as the CNAME target, without `https://`
and without `/vryon`. If your DNS provider supports `ALIAS` or `ANAME` records,
those can be used for an apex domain instead of the `A` records. Do not use
wildcard DNS records.

DNS changes can take up to 24 hours. You can check records from a terminal:

```sh
dig +short A example.com
dig +short CNAME www.example.com
```

Replace `example.com` with your actual domain. On Windows PowerShell, use
`Resolve-DnsName` if `dig` is unavailable.

## 6. Enable HTTPS and test the deployed site

1. Return to **Settings → Pages** and wait for GitHub to provision the domain's
   TLS certificate. This can take up to 24 hours after DNS is correct.
2. Select **Enforce HTTPS** once GitHub makes it available.
3. Visit the custom domain over HTTPS and test the page on desktop and mobile.
4. In browser developer tools, confirm there are no failed requests for the
   built JavaScript/CSS, the lazy-loaded warp background, or
   `videos/vyron-teaser.mp4`. The teaser video is intentionally loaded only
   when a visitor chooses to play it.
5. Push a small follow-up commit and confirm the workflow automatically builds
   and deploys the updated site.

## Troubleshooting

- **Workflow does not start:** confirm the workflow is on the default branch
  and that its `push` branch matches the branch receiving commits.
- **Workflow cannot deploy:** check that Pages source is **GitHub Actions** and
  that the workflow permissions include `pages: write` and `id-token: write`.
- **Blank page or missing styles/scripts:** make sure the artifact path is
  `dist`, not the repository root, and preserve `base: "./"` in
  `vite.config.ts`.
- **Media returns 404:** keep media inside `assets/`; the build copies that
  directory to the root of `dist/`.
- **Custom domain is not verified or HTTPS is unavailable:** check DNS values,
  remove conflicting records, allow time for DNS propagation and certificate
  provisioning, then retry.
- **Warp effect is absent on a device:** check the browser console for WebGL
  errors. The site falls back to its CSS background when WebGL is unavailable
  and keeps the animation still when reduced motion is requested.

## Official GitHub instructions

- [Using custom workflows with GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [Configuring a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Managing a custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
- [Verifying a custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages)
