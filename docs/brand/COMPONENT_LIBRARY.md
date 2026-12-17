# Xaritoo Component Library – v1.0

## Principles
- Brand orange is an accent and action color, not a full-page background by default.
- Prioritize readable hierarchy, consistent spacing, accessible contrast and predictable interaction.
- Keep customer commerce flows simple; keep operational dashboards information-dense but calm.
- All controls must have real behavior, loading states, validation and clear feedback.

## Core components
| Component | Rules |
|---|---|
| Header | Original logo asset, location selector, global search, account, wishlist and cart |
| Search | Search products, categories, brands and services; show typed result groups |
| Primary button | Orange fill, white label; one primary action per section |
| Secondary button | White/neutral surface with border |
| Product card | Consistent image ratio, title, price, discount, rating and seller context |
| Service card | Service category, provider, location coverage, rating, price/quote cue |
| Seller card | Store identity, verification state, rating and featured products |
| Status badge | Semantic colors only; never use color as the only status cue |
| Data table | Search, filters, sort, pagination, row actions and responsive overflow |
| Dashboard metric | Label, value, comparison period and meaningful trend context |
| Form field | Persistent label, help text, validation and accessible error state |
| Dialog | Clear title, concise content, explicit cancel/confirm actions |
| Empty state | Explain why empty and offer a relevant next action |
| Skeleton | Match final content geometry; avoid layout shift |
| Toast | Brief confirmation/error; do not hide important workflow details |

## Customer storefront layout
1. Announcement bar (optional and dismissible).
2. Header with logo, location, global search and account actions.
3. Category navigation.
4. Campaign/hero area.
5. Category shortcuts.
6. Product and service discovery modules.
7. Seller/provider highlights.
8. Trust, support and app promotion.
9. Footer with policies and support.

## Admin layout
- Persistent sidebar with role-filtered navigation.
- Top bar with page title, global search where appropriate, notifications and account.
- Content area with page-level actions.
- Metrics only when backed by real data.
- Tables with filters, sorting, pagination and bulk actions where justified.
- Audit history for sensitive administrative actions.

## Accessibility
- Keyboard-accessible navigation and dialogs.
- Visible focus indicators.
- Labels for icon-only controls.
- Text contrast target WCAG AA.
- Do not rely on color alone.
- Respect reduced-motion preferences.
- Localize dates, currency and numerals consistently.

## Responsive breakpoints
Use the existing framework's breakpoints where established. Suggested targets:
- Mobile: under 640px
- Tablet: 640–1023px
- Desktop: 1024px and above
- Wide desktop: 1440px and above

## Do not
- Redraw or alter the supplied logo.
- Invent reviews, sales, ratings or analytics.
- use dead buttons or fake checkout confirmations.
- overload every surface with orange.
- expose internal admin actions to customers.
