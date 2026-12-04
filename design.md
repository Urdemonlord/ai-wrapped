# 9Router Wrapped 2026

## Design System & Experience Specification

- **Product:** 9Router Wrapped
- **Domain:** wrapped.meowlabs.id
- **Brand:** Meow Labs
- **Version:** 1.0
- **Design Direction:** Editorial Brutalism × Data Intelligence
- **Tagline:** The Intelligence Archive

---

## 1. Design Philosophy

9Router Wrapped is an annual AI usage recap experience that transforms raw 9Router database activity into a personal story.

It should not look like a generic analytics dashboard or a direct recreation of GitHub Wrapped.

The experience combines:

- Editorial magazine aesthetics.
- Brutalist typography.
- Technical data visualization.
- AI-inspired visual language.
- Personalized statistics and identity.
- Shareable social media cards.

### Core Message

"You didn't just use AI. You built a relationship with it."

### Design Principles

1. Data is the hero. Numbers and insights must dominate the visual hierarchy.
2. Personality over statistics. Users should discover something about their AI usage habits.
3. Technical but approachable. The interface should feel like an AI intelligence archive, not a developer-only monitoring tool.
4. Shareability matters. Every major insight should be visually interesting enough to share.
5. Authenticity. Every statistic must originate from actual database records or be explicitly identified as illustrative.

---

## 2. Visual Identity

### 2.1 Color Palette

The visual identity uses four primary colors.

| Token | Hex | Usage |
|---|---|---|
| Ink | #111210 | Main dark surfaces |
| Paper | #F2F0E7 | Main background |
| Acid Lime | #B7F52B | Primary accent |
| Signal Orange | #F05A35 | Secondary accent |
| Muted Gray | #85857D | Secondary text |
| Border | #C9C7BC | Dividers and borders |
| White | #FFFFFF | Contrast surfaces |

#### Color Rules

- Paper is the default website background.
- Ink is used for strong contrast and dark editorial sections.
- Acid Lime represents activity, intelligence, and primary metrics.
- Signal Orange represents highlights, routing events, and secondary emphasis.
- Avoid excessive gradients.
- Avoid glassmorphism.
- Avoid generic blue-purple AI gradients.
- Never use lime for every element. Preserve its visual significance.

### 2.2 Typography

Recommended typography:

| Role | Font | Weight |
|---|---|---|
| Display | Geist | 800-900 |
| Heading | Geist | 700 |
| Body | Geist | 400-500 |
| Technical | Geist Mono | 400-500 |
| Data | Geist | 700-900 |

#### Typography Characteristics

- Oversized editorial headlines.
- Tight line-height for display typography.
- Monospaced labels for technical metadata.
- Large numerical values.
- Small uppercase section identifiers.
- Clear distinction between editorial and technical typography.

Example:

```
YOUR YEAR
IN ARTIFICIAL
INTELLIGENCE.

73,531
TOTAL REQUESTS
```

---

## 3. Layout System

### 3.1 General Layout

Use an editorial grid system.

- Maximum content width: 1440px.
- Desktop horizontal padding: 38px.
- Tablet horizontal padding: 24px.
- Mobile horizontal padding: 16px.
- Desktop grid: 12 columns.
- Tablet grid: 6 columns.
- Mobile grid: 4 columns.
- Grid gap: 14px to 20px.

Use asymmetric layouts rather than making every section identical.

### 3.2 Navigation

Minimal navigation:

```
[9R] 9Router

Wrapped   Insights   Timeline   About

                         2026
```

Navigation requirements:

- Sticky navigation on desktop.
- Compact navigation on mobile.
- Active section indicator.
- Minimal border separator.
- No oversized navigation buttons.

---

## 4. Homepage Experience

### 4.1 Hero Section

The hero should immediately communicate the purpose of Wrapped.

Content

Eyebrow:
"9ROUTER / ANNUAL INTELLIGENCE REPORT"

Headline:

"9Router Wrapped 2026"

Subheading:

"The Intelligence Archive."

Supporting copy:

"You didn't just use AI. You built a relationship with it."

Visual Composition

- Large typography occupying the left side.
- Abstract network globe on the right.
- Floating labels for ROUTING, MODELS, PROVIDERS, and YOU.
- Small pixel-based Meow Labs visual signature.
- Thin technical grid lines.

The globe is decorative and should not interfere with readability.

### 4.2 Overview Statistics

Four primary statistic cards.

Total Requests

Display total requests processed.

```
TOTAL REQUESTS

73,531
```

Total Tokens

Display accumulated token usage.

```
TOTAL TOKENS

6.5B
```

AI Streak

Display consecutive active days.

```
AI STREAK

82 DAYS
```

Model Explorer

Display unique models used.

```
MODEL EXPLORER

27 MODELS
```

Each card should have:

- Black header strip.
- Oversized number.
- Small technical label.
- Minimal decorative chart.
- Optional comparison with previous periods when historical data exists.

---

## 5. AI Personality System

This is one of the most important differentiating features.

Users should receive a unique AI usage archetype based on their actual activity.

### 5.1 Personality Types

Initial archetypes:

- **THE NIGHT OWL** — Usage is concentrated during nighttime.
- **THE MODEL HUNTER** — Frequently experiments with different AI models.
- **THE TOKEN BEAST** — Has exceptionally high token consumption.
- **THE ROUTING MASTER** — Uses multiple providers and routing configurations.
- **THE POWER USER** — Has consistently high request activity.
- **THE SPECIALIST** — Relies heavily on a small number of preferred models.
- **THE EXPLORER** — Frequently changes models and providers.

### 5.2 Personality Card

The personality card should be visually dominant.

Example:

```
YOUR AI PERSONALITY

THE
ROUTING
MASTER

You never stick to one.
Exploring models and
providers is your thing.

MULTI-MODEL
POWER USER
ALWAYS EXPLORING
```

Design:

- Black background.
- Acid lime identifier.
- Oversized white typography.
- Abstract orbit visualization.
- Model and provider symbols.
- Small technical metadata.

### 5.3 Classification Rules

Personality must be calculated using normalized metrics.

Do not assign personalities based on arbitrary thresholds without documenting the calculation.

When multiple archetypes qualify:

- Determine the primary archetype using the strongest normalized score.
- Optionally assign a secondary trait.
- Ensure every user receives a meaningful result.
- Avoid misleading personality claims.

---

## 6. Routing Intelligence

This section establishes the visual identity that makes 9Router Wrapped different from other Wrapped products.

### 6.1 Routing Flow Visualization

Show how requests travel through the ecosystem.

Example:

```
USER REQUEST
     |
     v
  9ROUTER
     |
     +------ OpenAI
     |         |
     |         +---- GPT Models
     |
     +------ Anthropic
     |         |
     |         +---- Claude Models
     |
     +------ Google
     |         |
     |         +---- Gemini Models
     |
     +------ Others
```

Visual direction:

- Sankey-inspired flow visualization.
- Different line thicknesses represent request volume.
- Lime represents the primary flow.
- Orange represents secondary flows.
- Gray represents remaining providers.
- Interactive hover details on desktop.
- Tap-to-expand details on mobile.

Do not invent routing relationships that are not present in the source data.

### 6.2 Provider Loyalty

Show the distribution of requests by provider.

Recommended visualization:

- Donut chart.
- Horizontal distribution bars.
- Provider labels.
- Request percentages.

Example:

```
PROVIDER LOYALTY

OpenAI       42.3%
Google       31.7%
Anthropic    15.1%
Others       10.9%
```

The example values are placeholders.

### 6.3 Model DNA

Show the most frequently used models.

Include:

- Top model.
- Model distribution.
- Unique models explored.
- Model switching behavior, if supported by available data.

---

## 7. Usage Timeline

A visual representation of user activity throughout the year.

### 7.1 Monthly Activity

Display January to December activity.

Recommended visualization:

- Editorial bar chart.
- Lime-colored bars.
- Black background.
- Monospaced month labels.
- Peak activity annotation.

### 7.2 Peak Activity

Show:

- Most active day.
- Most active hour.
- Highest request count in a day.
- Longest consecutive activity streak.

Only calculate metrics that can be derived reliably from timestamps.

### 7.3 Activity Map

An optional heatmap can represent daily activity.

However, avoid copying GitHub's exact contribution graph.

Alternative:

- Calendar blocks with varying sizes.
- Pixel-based activity matrix.
- Abstract activity waveform.

---

## 8. Shareable Cards

The sharing system is essential.

Every user should be able to export a personalized Wrapped card.

### 8.1 Card Templates

Template A: Editorial

- Paper background.
- Large black typography.
- Lime and orange highlights.
- Minimal charts.
- Magazine-style composition.

Template B: Dark Intelligence

- Ink background.
- Acid lime metrics.
- Orange highlights.
- Technical network graphics.

Template C: Brutalist

- Extreme typography.
- Thick borders.
- Asymmetric blocks.
- Large numerical statistics.

Template D: Terminal

- Monospaced typography.
- Pixel patterns.
- Terminal-inspired visual language.
- Minimal colors.

### 8.2 Export Formats

| Format | Dimensions |
|---|---|
| Instagram Story | 1080 × 1920 |
| Instagram Portrait | 1080 × 1350 |
| Square | 1080 × 1080 |
| Landscape | 1200 × 630 |

Export requirements:

- High-quality PNG.
- Proper font rendering.
- No clipped content.
- Consistent branding.
- Optional QR code.
- User display name.
- 9Router Wrapped 2026 attribution.

### 8.3 Shareable Identity

Generate one dedicated card containing:

- AI Personality.
- Total requests.
- Total tokens.
- Favorite model.
- Favorite provider.
- Wrapped branding.

The identity card should remain readable even at social media preview sizes.

---

## 9. Featured Profiles

The homepage should include featured example profiles.

Purpose:

- Demonstrate different visual styles.
- Show the capabilities of Wrapped.
- Encourage users to upload their own database.

Requirements:

- Clearly mark all example data.
- Never imply sample statistics belong to real users.
- Allow previewing available card templates.
- Provide PNG and Story previews.

---

## 10. Interaction & Motion

Animation should feel deliberate and technical.

### 10.1 Hero Animation

- Subtle rotation of the network globe.
- Floating routing labels.
- Gradual appearance of headline typography.
- Small node connection animations.

### 10.2 Statistics Animation

- Numbers count up when entering the viewport.
- Bar charts animate from zero.
- Avoid excessive bouncing.
- Avoid long loading animations.

### 10.3 Routing Animation

- Animated flow paths.
- Nodes illuminate when active.
- Hover reveals provider information.
- Respect reduced-motion preferences.

### 10.4 Scroll Experience

- Smooth but restrained transitions.
- Section-based reveal animations.
- Avoid excessive parallax.
- Maintain performance on low-end mobile devices.

---

## 11. Responsive Design

Mobile is a first-class experience.

Desktop

- Full editorial grid.
- Multi-column statistics.
- Large network visualization.
- Interactive routing diagram.

Tablet

- Reduced column count.
- Two-column statistics.
- Simplified visualizations.

Mobile

- Single-column editorial layout.
- Compact navigation.
- Stacked statistic cards.
- Scrollable or simplified routing flow.
- Full-width personality card.
- Touch-friendly interactions.
- Share buttons accessible without excessive scrolling.

Never simply shrink the desktop layout.

---

## 12. Technical Design Requirements

### 12.1 Data Source

The application accepts a user-provided "data.sqlite" file.

Core principles:

- SQLite data stays in the browser.
- Do not upload the original database to a server.
- Do not persist sensitive request content.
- Process only the required statistics.
- Clearly explain data handling to users.

### 12.2 Data Processing

Suggested processing pipeline:

```
SQLite Upload
     |
     v
Database Validation
     |
     v
Schema Detection
     |
     v
Data Extraction
     |
     v
Normalization
     |
     v
Statistics Engine
     |
     v
Personality Engine
     |
     v
Visualization Engine
     |
     v
Wrapped Experience
     |
     v
PNG Export
```

Support schema validation and version compatibility.

Do not assume all 9Router database versions have identical schemas.

### 12.3 Performance

- Lazy-load nonessential visualizations.
- Avoid loading the complete database into memory unnecessarily.
- Use efficient SQLite queries.
- Cache calculated statistics during the session.
- Optimize PNG export.
- Avoid unnecessary animation libraries.

### 12.4 Privacy

Privacy is a core product feature.

- No original database upload.
- No API keys or credentials displayed.
- No prompt or completion content in public cards.
- No sensitive raw database values in URLs.
- No analytics that expose individual request contents.
- Provide a clear explanation of local processing.

---

## 13. Accessibility

- Maintain readable contrast.
- Do not rely on color alone to distinguish providers.
- Use semantic HTML.
- Support keyboard navigation.
- Provide chart descriptions.
- Respect "prefers-reduced-motion".
- Keep typography readable on mobile.

---

## 14. What to Avoid

The following patterns should not appear:

- Generic AI SaaS dashboards.
- Excessive glassmorphism.
- Purple-blue gradient backgrounds.
- Oversized rounded cards everywhere.
- Excessive shadows.
- Generic chatbot illustrations.
- Recreating GitHub contribution graphs exactly.
- Spotify Wrapped visual imitation.
- Unnecessary decorative elements.
- Fake metrics presented as real data.

The goal is not to imitate an existing Wrapped product.

The goal is to establish a recognizable visual identity for 9Router.

---

## 15. Final Design Direction

| Category | Decision |
|---|---|
| Product identity | The Intelligence Archive |
| Design style | Editorial Brutalism |
| Main background | Warm Paper |
| Dark surface | Deep Ink |
| Primary accent | Acid Lime |
| Secondary accent | Signal Orange |
| Display font | Geist |
| Technical font | Geist Mono |
| Main visualization | Routing Flow |
| Signature feature | AI Personality |
| Secondary feature | Usage Timeline |
| Sharing format | PNG / Instagram Story |
| Responsive priority | Mobile-first |
| Privacy | Local SQLite processing |

### Final Design Statement

9Router Wrapped should feel like an annual intelligence report created specifically for the AI generation.

It should combine the visual confidence of an independent editorial publication with the precision of a technical intelligence platform.

Every number tells a story.

Every model represents a choice.

Every request contributes to an identity.

9Router Wrapped 2026.

The Intelligence Archive.

Your year. Your models. Your intelligence.
