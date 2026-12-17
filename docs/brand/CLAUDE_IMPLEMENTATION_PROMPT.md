# CLAUDE TASK: IMPLEMENT XARITOO BRAND SYSTEM IN THE EXISTING PROJECT

You are working on the existing Xaritoo codebase. Apply the supplied official brand assets and design system carefully.

## Read first
- `documentation/BRAND_GUIDELINES.md`
- `documentation/DESIGN_SYSTEM.md`
- `documentation/COMPONENT_LIBRARY.md`
- `design-system/design-tokens.json`
- `design-system/xaritoo-tokens.css`

## Brand assets
Use:
- `assets/xaritoo-logo-round.png`
- `assets/xaritoo-logo-square.png`
- `assets/xaritoo-app-icon-*.png`
- `assets/xaritoo-favicon-*.png`

The original supplied logo artwork is authoritative. Do not redraw, regenerate, recolor, distort or replace it. The logo source supplied is raster; do not represent the PNG-embedded SVG wrapper as a true vector.

## Required workflow
1. Audit the existing framework, CSS system, component library and app structure.
2. Identify the safest place to add the tokens without replacing existing configuration.
3. Map current pages and components to the Xaritoo design system.
4. Create a migration plan and list any conflicts with the current theme.
5. Implement the shared tokens and logo asset references.
6. Redesign the public homepage and global navigation first.
7. Apply shared components to product listing, product detail, cart and checkout.
8. Apply a professional, information-dense version of the same design system to seller and admin interfaces.
9. Prepare consistent mobile app theme tokens and logo usage.
10. Test responsive layouts and existing workflows.

## Visual direction
- Primary orange: #FA812F
- White: #FFFFFF
- Charcoal: #202124
- Slate: #667085
- Background: #F7F8FA
- English type: Inter
- Nepali type: Noto Sans Devanagari
- Tagline: Everything You Need. One Platform.

Orange should be used strategically for primary actions and brand recognition, not as a full-screen background everywhere.

## Non-negotiable safeguards
- Preserve existing working functionality and production data.
- Do not perform destructive migrations.
- Do not upgrade Laravel/PHP or replace the frontend stack without compatibility review and explicit approval.
- Do not introduce fake products, fake reviews, fake analytics or fake payment success.
- Every visible control must work or be explicitly marked as unavailable.
- Keep role-based permissions intact.
- Do not expose secrets.
- Work in staging or a local copy before production deployment.

## Deliverables
- Updated shared theme/tokens
- Logo integration across web surfaces
- Responsive homepage and navigation
- Reusable button, input, card, badge, table and dialog components
- Updated seller/admin visual language
- Mobile theme handoff
- Before/after screenshots
- List of changed files
- Test results
- Rollback instructions

Start with the audit and implementation plan. Do not blindly rewrite the whole application.
