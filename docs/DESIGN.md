# Technovo Design System

## Color Palette

### Primary Colors
| Name | Hex | Usage |
|------|-----|-------|
| Primary | `#6D45C9` | Buttons, links, active states |
| Primary Dark | `#5A36A8` | Hover states |
| Primary Light | `#EFEAFB` | Backgrounds, badges |

### Accent Colors
| Name | Hex | Usage |
|------|-----|-------|
| Orange | `#F97316` | Live shopping, secondary data |
| Orange Light | `#FFF7ED` | Orange backgrounds |

### Semantic Colors
| Name | Hex | Usage |
|------|-----|-------|
| Green | `#10B981` | Success, positive growth |
| Green Light | `#D1FAE5` | Success backgrounds |
| Red | `#EF4444` | Danger, errors, negative growth |
| Red Light | `#FEE2E2` | Error backgrounds |
| Yellow | `#F59E0B` | Warnings |
| Yellow Light | `#FEF3C7` | Warning backgrounds |

### Neutral Colors
| Name | Hex | Usage |
|------|-----|-------|
| Gray 50 | `#F9FAFB` | Subtle backgrounds |
| Gray 100 | `#F3F4F6` | Borders, dividers |
| Gray 200 | `#E5E7EB` | Borders |
| Gray 300 | `#D1D5DB` | Disabled states |
| Gray 400 | `#9CA3AF` | Placeholder text |
| Gray 500 | `#6B7280` | Secondary text |
| Gray 600 | `#4B5563` | Body text |
| Gray 700 | `#374151` | Headings |
| Gray 800 | `#1F2937` | Primary text |
| Gray 900 | `#111827` | Darkest text |

### Surface Colors
| Name | Hex | Usage |
|------|-----|-------|
| Background | `#F7F7FB` | Page background |
| Surface | `#FFFFFF` | Cards, modals |
| Border | `#E5E7EB` | Card borders, dividers |

## Typography

### Font Family
- **Primary**: Plus Jakarta Sans (Google Fonts)
- **Fallback**: system-ui, -apple-system, sans-serif
- **Weights**: 400 (regular), 500 (medium), 600 (semibold), 700 (bold)

### Scale
| Class | Size | Weight | Usage |
|-------|------|--------|-------|
| text-xs | 12px | 400 | Captions, badges |
| text-sm | 14px | 400 | Secondary text, table cells |
| text-base | 16px | 400 | Body text |
| text-lg | 18px | 600 | Card titles |
| text-xl | 20px | 600 | Section titles |
| text-2xl | 24px | 700 | Page titles |
| text-3xl | 30px | 700 | Hero headings |

## Spacing

Based on 4px grid:
- `1` = 4px
- `2` = 8px
- `3` = 12px
- `4` = 16px
- `5` = 20px
- `6` = 24px
- `8` = 32px
- `10` = 40px
- `12` = 48px

## Border Radius

| Class | Size | Usage |
|-------|------|-------|
| rounded-sm | 6px | Inputs, small elements |
| rounded-md | 8px | Buttons, badges |
| rounded-lg | 12px | Cards |
| rounded-xl | 16px | Modals, large cards |
| rounded-2xl | 20px | Special cards |
| rounded-full | 9999px | Pills, avatars |

## Shadows

| Class | Value | Usage |
|-------|-------|-------|
| shadow-sm | 0 1px 2px 0 rgb(0 0 0 / 0.05) | Subtle elevation |
| shadow-md | 0 4px 6px -1px rgb(0 0 0 / 0.07) | Cards |
| shadow-lg | 0 10px 15px -3px rgb(0 0 0 / 0.08) | Modals, dropdowns |

## Layout

### Sidebar
- Width: 260px
- Background: white
- Border: right 1px solid `#E5E7EB`
- Logo area: padding 16px
- Menu items: padding 10px 16px
- Active item: background `#EFEAFB`, text `#6D45C9`
- Group header: background `#F7F7FB`, text uppercase 11px

### Topbar
- Height: 64px
- Background: white
- Border: bottom 1px solid `#E5E7EB`
- Sticky positioning

### Page Container
- Background: `#F7F7FB`
- Padding: 24px (6 units)
- Page header margin bottom: 24px

## Components

### Card
- Background: white
- Border: 1px solid `#E5E7EB`
- Border radius: 12px
- Padding: 20px
- Shadow: shadow-sm
- Title: text-lg font-semibold
- Subtitle: text-sm text-gray-500

### Button

#### Primary
- Background: `#6D45C9`
- Text: white
- Hover: `#5A36A8`
- Padding: 8px 16px
- Border radius: 8px

#### Outline
- Background: transparent
- Border: 2px solid `#6D45C9`
- Text: `#6D45C9`
- Hover: `#EFEAFB`

#### Ghost
- Background: transparent
- Text: gray-600
- Hover: gray-100

#### Sizes
- sm: padding 6px 12px, text-sm
- md: padding 8px 16px, text-sm
- lg: padding 10px 20px, text-base
- icon: padding 8px

### Badge
- Padding: 4px 10px
- Border radius: full
- Font size: 12px
- Font weight: 500

### Input
- Border: 1px solid `#E5E7EB`
- Border radius: 8px
- Padding: 8px 12px
- Font size: 14px
- Focus: border `#6D45C9`, ring 1px

### Table
- Header: text-xs uppercase font-semibold gray-500
- Cell: text-sm gray-700
- Row hover: bg-gray-50
- Divider: border-b border-border

### Chart Colors
- Series 1: `#6D45C9` (Primary)
- Series 2: `#F97316` (Orange)
- Positive: `#6D45C9`
- Negative: `#EF4444`
- Grid: `#E5E7EB`

### Segmented Tabs
- Container: bg-gray-100, padding 4px, rounded-lg
- Tab: padding 8px 16px, rounded-md
- Active: bg-white, shadow-sm, text-primary
- Inactive: text-gray-500

## Animations

- Transition default: 150ms ease
- Hover transition: 200ms ease
- Modal animation: 200ms ease-out
- Skeleton pulse: 1.5s infinite

## Breakpoints

| Name | Min Width | Usage |
|------|-----------|-------|
| sm | 640px | Mobile landscape |
| md | 768px | Tablet |
| lg | 1024px | Desktop |
| xl | 1280px | Large desktop |
