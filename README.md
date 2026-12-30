# [RawTalk website](https://razee4315.github.io/RawTalk/)

This folder is a self-contained static site for RawTalk v0.2.1 on Windows x64. It includes the artwork, native app screenshots, font, licenses, portable ZIP, EXE and MSI. There is no build step, CDN, analytics service, remote font, server-side application or user database.

[Desktop preview](previews/desktop.jpg) · [Phone preview](previews/phone.jpg)

## View it

Use the gh-pages branch. Extract the entire folder and open index.html. For a local HTTP preview, run this command from the extracted folder and visit http://127.0.0.1:8080/ in your browser.

    python -B -m http.server 8080 --bind 127.0.0.1

Press Ctrl+C to stop the server. All site and download paths are relative. Keep the directory structure intact.

## Check the package

    python -B checks.py
    node --check site.js

The Python check uses only the standard library. It validates internal links, the local asset set, image dimensions, accessibility basics, ZIP integrity and SHA-256 values for all three downloads. No downloads are executed.

## Check the deployed site

The optional browser check runs against the public project URL. Use Node 22 or later and Chrome. In a fresh copy of this website, install the test-only packages and run the check.

    npm install --ignore-scripts --no-save --no-package-lock playwright-core@1.56.1 axe-core@4.10.3
    node tests/website.cjs

Use `node tests/website.cjs --screens` to save review images in a new temporary folder. To repeat the cross-engine smoke checks, install Playwright's Firefox and WebKit binaries in the test environment and run `node tests/engines.cjs`.

The check compares deployed bytes with the checkout, exercises the tour, navigation and disclosures, tests the no-script fallback, checks multiple viewport sizes, and runs automated accessibility scans. Wait for GitHub Pages to publish your changes before running it.

## Edit or update

- Edit index.html for copy, package links and guide steps. The tour reuses the step captions and images. Keep steps and the corresponding screen pairs together.
- site.css contains type, layout, controls, motion and the portrait and compact breakpoints. site.js handles navigation, the walkthrough, the tour and the connection artwork. With scripting off, navigation, guide text, FAQ and downloads still work.
- The landscape art was generated for this project. The two frames have separate compositions. The speech bubbles are positioned relative to the people in those frames. Do not crop them without checking the placement at both breakpoints.
- The screenshots show a test conversation. Use masked test invitations only. Never include a live invite or a real chat.
- The app logo and two woven ribbons follow the RawTalk desktop UI. The variable Geist font is distributed under the SIL Open Font License in assets/Geist-LICENSE.txt. The application license is in LICENSE.txt.
- Downloadable files are copies of the [0.2.1 GitHub Release](https://github.com/Razee4315/RawTalk/releases/tag/v0.2.1). These builds are unsigned. Before distributing an update, verify it independently, replace the three binaries and downloads/SHA256SUMS.txt together, and update the filenames, version and sizes. Only the website and approved binary downloads belong on this branch. The desktop source remains separate.

## Website verification before the 0.2.1 package update

The [browser and package checks](https://github.com/Razee4315/RawTalk/actions/runs/52660550731) ran against the live page. Chrome checked the centered hero and horizontal overflow at 19 sizes from 320 × 640 through 2560 × 1080. The checks covered keyboard focus, tour playback, reduced motion, menus, the four setup steps, FAQ links, a no-script fallback and the actual download response. Six automated accessibility scans covered the page and tour at three sizes.

Firefox and WebKit each exercised the website at 1366 × 768 and 390 × 844. The browser checks used desktop test engines with resized viewports. They do not certify every physical phone, assistive technology or the security of the Windows app.

All three public Windows files matched their recorded SHA-256 values. The checks downloaded bytes without executing the apps. The [0.2.1 Windows build](https://github.com/Razee4315/RawTalk/actions/runs/52752169389) also checked native title-bar dragging. See [downloads/SHA256SUMS.txt](downloads/SHA256SUMS.txt) for the current files.

## Manual checks

Review the hero at 1440 × 900, 1280 × 720, 1024 × 768, 390 × 844 and 320 × 640. Test keyboard navigation, reduced motion, the mobile menu, all four steps, tour pause and replay, Escape, the privacy link, and each FAQ. Confirm that a download matches its entry in SHA256SUMS.txt before running it.
