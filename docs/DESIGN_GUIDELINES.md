# LifeLink — Healthcare Product Design Guidelines

## 🏥 Core Philosophy: Genuine Healthcare Management Software

LifeLink is designed to function and feel like an authentic healthcare and clinical inventory management platform built thoughtfully by a professional engineering team. It must never look AI-generated, template-generated, or like a generic SaaS marketing portfolio.

---

## 📋 The 12 Mandatory Frontend Design Rules

1. **Prioritise Usability and Information Hierarchy Over Decoration**
   - The user's goal is fast, error-free clinical inventory coordination.
   - Clinical clarity and fast data scanning take precedence over visual flair or decorative whitespace.

2. **Use Tables, Practical Forms, Filters, and Clear Navigation**
   - Use tabular layouts with sorting, filtering, and pagination for batches and formulation catalogs.
   - Forms must be practical, compact, and clearly labeled with units of measurement (mg, IU/ml, units, ampoules, strips).

3. **Avoid Excessive Rounded Cards, Decorative Icons, Gradients, and Colourful Badges**
   - Restrain border radii to subtle values (`4px` - `8px`).
   - Eliminate decorative background gradients, glassmorphism, and neon highlights.
   - Icons must serve an informative purpose (e.g. indicating an emergency priority), not visual filler.

4. **Do Not Put Every Piece of Information Inside a Separate Card**
   - Group related operational data into structured tables, data rows, or continuous lists.
   - Avoid "card fatigue" where every tiny metric or label is trapped in a rounded box.

5. **Use Realistic Clinical and Inventory Terminology**
   - Use terminology understood by hospital staff, blood bank technicians, and inventory managers:
     - E.g. *ABO/Rh Blood Component Group*, *Safe Reserve Threshold*, *Reorder Point*, *Cold-Chain Storage*, *Batch Number*, *Expiration Date (FIFO)*, *Emergency Mutual Aid Transfer*.
   - Avoid tech-jargon or generic SaaS placeholders like "Upgrade to Pro", "Boost efficiency", or "Supercharge workflow".

6. **Keep Typography Simple, Consistent, and Readable**
   - Standard, highly legible clinical typography (*Plus Jakarta Sans*, standard sans-serif system fallbacks, and *JetBrains Mono* for lot numbers and batch counts).
   - High text contrast meeting WCAG AA standards. No low-contrast faint gray text.

7. **Use Red Only for Blood-Related Items or Critical Safety Alerts**
   - Red is reserved exclusively for ABO/Rh blood group identification, critical shortage warnings (< safe threshold), and immediate emergency alerts.
   - Never use red as a generic brand accent or decorative background.

8. **Use Green and Amber Sparingly for Statuses**
   - Green is used solely for confirmed available supply (*Healthy*, *Available*).
   - Amber/orange is used solely for attention warnings (*Low Stock*, *Expiring Soon*).
   - Muted neutral tones are used for non-urgent or standard states.

9. **Avoid Fake Charts, Fake Real-Time Indicators, and Invented Functionality**
   - Do not display decorative pulsating dots, mock activity tickers, or simulated graphs that have no real data backing.
   - State clearly what data is currently reported or scheduled for subsequent backend stages.

10. **Keep Spacing Consistent Without Rigid Artificial Symmetry**
    - Layouts should adapt naturally to the density and dimensions of real medical data.
    - Avoid forced symmetrical 3-box grids when a 2-column or list view better represents clinical workflow.

11. **Use Realistic Content and Meaningful Information Density**
    - Show realistic quantities, realistic dosage forms (e.g., *500mg Tablet*, *100 IU/ml Vial*, *1g IV Vial*), and realistic batch lifecycles.
    - Optimize information density so healthcare operators can review inventory without unnecessary vertical scrolling.

12. **Preserve Existing Architecture and Incremental Consistency**
    - Build incrementally without rewriting established components unnecessarily.
    - Every new view (requisition, batch registry, facility profile) must inherit this exact design language so LifeLink feels unified, dependable, and production-ready.

