# ParisarLekhan — Manual Maintenance Guide

See the full comprehensive guide at [docs/architecture/manual-change-guide.md](file:///d:/OneDrive/Desktop/parisarlekhan/docs/architecture/manual-change-guide.md).

### Quick Summary of Maintenance Workflows:
1. **Adding a Tool**: Add entry to `src/config/tools.js` -> create headless engine in `src/operations/` -> create workspace in `src/components/operations/` -> mount in `src/app/tools/[tool]/page.jsx`.
2. **Fixing a Tool**: Edit the decoupled operation in `src/operations/` and verify via `npm test`.
3. **Updating Styles**: Modify design tokens in `src/app/globals.css` or scoped module styles in `*.module.css`.
4. **Updating Dependencies**: Update `package.json`, install, and copy matching `pdf.worker.min.mjs` to `public/workers/`.
