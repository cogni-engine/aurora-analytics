# Aurora Analytics

Aurora's customer-facing revenue dashboard: MRR by plan, weekly signups,
top accounts. Static site — no build step, no dependencies.

```
open index.html      # or: npx serve .
```

- `index.html` — page shell
- `styles.css` — design tokens (light/dark) + layout
- `data.js` — seeded data + aggregation
- `charts.js` — hand-rolled SVG charts (line + bar, hover layer)
- `app.js` — page wiring: KPIs, filters, theme

Charts follow the house rules: single axis, thin marks, direct series
labels, recessive grid, and a CVD-validated palette in both themes.

---

*Aurora is the fictional customer featured in [Cogno](https://cogno.app)
product demos; this repository is its real, working codebase.*
