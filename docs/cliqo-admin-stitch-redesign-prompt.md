# CliQo admin dashboard — Google Stitch redesign brief

## Copy this prompt into Stitch

Design a complete, production-ready **Arabic RTL desktop admin dashboard** for **CliQo | كليكو**, an Egyptian NFC product store. Create a coherent multi-screen UI system, not a marketing landing page. The dashboard is used daily by the owner to manage stock, product designs, orders, customers, email, and selling readiness. Prioritize speed, clarity, and task completion. Design desktop at 1440px and responsive mobile at 390px. Keep all Arabic labels readable, with LTR formatting only for SKU codes, engraved piece IDs, activation codes, phone numbers, tracking numbers, and URLs.

**Brand:** black `#000000`, orange `#FB6221`, charcoal `#1E1E1E`, gray `#D1D2D5`, warm off-white surfaces. Show the CliQo wordmark. Use orange for primary actions and meaningful alerts; use restrained status colors. Clean editorial commerce style, compact data tables, strong hierarchy, clear focus and hover states, no excessive accordions, decorative charts, POS terminals, NFC scanners, warehouse management, or invented features. All sample numbers must be explicitly illustrative. The actual inventory is currently zero; do not imply that demo counts are live.

**Navigation, on the right in RTL:** نظرة عامة، الطلبات، المنتجات، المخزون، العملاء، البريد، السياسات وشروط البيع، جاهزية البيع، الأمان والأجهزة الموثوقة. Keep navigation, top bar, search, alerts, and profile consistent across every screen. Show role-appropriate actions for owner/admin/staff.

### 1. نظرة عامة

Show sales and operations KPIs, daily collection trend for the last 14 days, period filter, Excel export, recent orders, top products, and actionable alerts. Distinguish collected money from order value and distinguish real orders from test orders.

### 2. الطلبات

Show search by reference/customer/phone, status filter, archive, and a readable Kanban board with the real columns: تم الطلب، تم الشحن، خرج للتوصيل، تم التسليم، ملغي، مرتجع. Cards show reference, customer, item count, amount, and separate payment and shipping states. Opening an order shows customer/contact, delivery address, payment method/state, order lines, design files, assigned piece IDs, item status, internal notes, and actions. Include the separate order shipping/fulfillment page: preparation, piece and activation-code check, shipment request, tracking number, shipping transitions, and final delivery. Test orders have a visible badge and no real collection or shipping implication.

### 3. المنتجات والتصاميم

Show product families (stand, coaster, PVC card), visual product/design list, storefront visibility, Arabic/English content, photos, variants, price, and editing actions. A design or variant may have its own SKU, price, and stock. Link from each design to its inventory record. Clearly show the approval gates: price, sample, and fulfillment/packaging.

### 4. المخزون

Build a task-oriented inventory page. At the top show registered SKUs, physical stock (`on hand`), reserved units, and available units (`on hand − reserved`). The real starting balance is zero; use `0` in examples. Show a searchable SKU table with family, design/variant, price, physical/reserved/available quantities, approval state, and quick actions. The main actions are **طلبية تصنيع جديدة**, **إضافة كمية يدويًا**, and **خصم أو تصحيح مخزون** with a required reason. Also show recent inventory movements and a unique piece/QR registry. Provide an engraved-ID lookup to match each physical piece to its activation code.

### 5. طلبية تصنيع جديدة

Make a clear flow: choose products/designs and SKUs → enter quantity for each SKU (mixed order, up to 50 units) → review all quantities → save and download the ZIP organized by product/design/piece. Explain beside the primary action that saving this production order **adds the units to physical inventory immediately**. Manual stock receipt also adds physical inventory. Keep this distinct from sale readiness: having quantity alone does not open a SKU for sale if its required approvals are incomplete.

### 6. العملاء

Search by name, phone, or email. Table shows contact, order count, linked pieces, activation state, and last order. Customer detail connects orders to physical pieces and their activation states.

### 7. البريد

Operational mailboxes for the store's three addresses, inbox/outbox views, read and send actions, and backup/report downloads. Show delivery errors and empty states plainly.

### 8. السياسات وشروط البيع

Manage the four policy pages in Arabic and English. Show draft/published/reviewed state, editing, preview, and a clear warning when any required policy blocks selling.

### 9. جاهزية البيع

Show the actual checklist that controls whether real orders can be accepted: payment method, shipping fees/integration, transactional email test, published bilingual policies, support channel, approved SKUs, and available inventory. Show what needs attention and direct action links. Clearly separate the private test store from opening live sales. Include security/trusted devices as its own subpage.

**UX details:** Include loading, empty, success, validation, and error states. Make destructive actions such as stock correction and order deletion require clear confirmation. Provide accessible contrast and labels. Keep the layout practical at long table lengths and narrow screens. Do not change the business logic in the design: use existing labels and workflows above.
