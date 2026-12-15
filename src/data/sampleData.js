const PRODUCTS = [
  { id: "prod_mouse", name: "Wireless Mouse", sku: "ELEC-1001", categoryId: "cat_electronics", quantity: 42, unitPrice: 24.99, supplier: "TechSource", minStock: 10, location: "Aisle A / Bin 04", description: "2.4 GHz wireless mouse with a quiet click." },
  { id: "prod_usbc", name: "USB-C Cable 6ft", sku: "ELEC-1002", categoryId: "cat_electronics", quantity: 8, unitPrice: 12.5, supplier: "TechSource", minStock: 15, location: "Aisle A / Bin 11", description: "Braided USB-C to USB-C charging cable." },
  { id: "prod_keyboard", name: "Mechanical Keyboard", sku: "ELEC-1003", categoryId: "cat_electronics", quantity: 0, unitPrice: 89, supplier: "KeyLabs", minStock: 5, location: "Aisle A / Bin 02", description: "Compact keyboard with brown mechanical switches." },
  { id: "prod_stand", name: "Aluminum Laptop Stand", sku: "ELEC-1004", categoryId: "cat_electronics", quantity: 23, unitPrice: 34, supplier: "DeskWorks", minStock: 8, location: "Aisle B / Bin 01", description: "Adjustable stand for laptops up to 16 inches." },
  { id: "prod_hdmi", name: "HDMI Cable 6ft", sku: "ELEC-1005", categoryId: "cat_electronics", quantity: 3, unitPrice: 14.99, supplier: "TechSource", minStock: 12, location: "Aisle A / Bin 11", description: "High-speed cable for monitors and projectors." },
  { id: "prod_arm", name: "Single Monitor Arm", sku: "ELEC-1006", categoryId: "cat_electronics", quantity: 11, unitPrice: 59, supplier: "DeskWorks", minStock: 4, location: "Aisle B / Bin 03", description: "Clamp-on arm with cable clips." },
  { id: "prod_headset", name: "Wireless Headset", sku: "ELEC-1007", categoryId: "cat_electronics", quantity: 14, unitPrice: 49, supplier: "KeyLabs", minStock: 6, location: "Aisle A / Bin 07", description: "Stereo headset with a USB receiver." },
  { id: "prod_paper", name: "A4 Copy Paper (Ream)", sku: "OFF-2001", categoryId: "cat_office", quantity: 120, unitPrice: 6.75, supplier: "PaperCo", minStock: 40, location: "Bulk / Shelf 1", description: "500-sheet ream of bright white paper." },
  { id: "prod_pens", name: "Ballpoint Pens (Box of 12)", sku: "OFF-2002", categoryId: "cat_office", quantity: 5, unitPrice: 8.4, supplier: "PaperCo", minStock: 10, location: "Bulk / Shelf 2", description: "Medium blue ink, one dozen per box." },
  { id: "prod_notes", name: "Sticky Notes Pack", sku: "OFF-2003", categoryId: "cat_office", quantity: 64, unitPrice: 4.25, supplier: "PaperCo", minStock: 20, location: "Bulk / Shelf 2", description: "Twelve pads in assorted colors." },
  { id: "prod_notebook", name: "Hardcover Notebook", sku: "OFF-2004", categoryId: "cat_office", quantity: 48, unitPrice: 9.95, supplier: "PaperCo", minStock: 12, location: "Bulk / Shelf 3", description: "192 lined pages with a lay-flat binding." },
  { id: "prod_labels", name: "Filing Cabinet Labels", sku: "OFF-2005", categoryId: "cat_office", quantity: 86, unitPrice: 7.2, supplier: "PaperCo", minStock: 15, location: "Bulk / Shelf 3", description: "Printable sheets for folder tabs." },
  { id: "prod_lamp", name: "LED Desk Lamp", sku: "HOME-3001", categoryId: "cat_home", quantity: 17, unitPrice: 29.99, supplier: "BrightHome", minStock: 6, location: "Showroom / Endcap", description: "Dimmable lamp with a USB charging port." },
  { id: "prod_mug", name: "Ceramic Desk Mug", sku: "HOME-3002", categoryId: "cat_home", quantity: 0, unitPrice: 11, supplier: "BrightHome", minStock: 8, location: "Showroom / Endcap", description: "12 oz mug, dishwasher safe." },
  { id: "prod_bottle", name: "Insulated Water Bottle 24oz", sku: "HOME-3003", categoryId: "cat_home", quantity: 31, unitPrice: 16.5, supplier: "HydroPlus", minStock: 10, location: "Showroom / Endcap", description: "Double-wall stainless bottle." },
]

const CATEGORIES = [
  { id: "cat_electronics", name: "Electronics", description: "Cables, peripherals, and desk electronics." },
  { id: "cat_office", name: "Office Supplies", description: "Paper, writing tools, and everyday consumables." },
  { id: "cat_home", name: "Home & Office", description: "Desk accessories and workplace comfort items." },
]

const MOVEMENTS = [
  { id: "mov_paper", productId: "prod_paper", productName: "A4 Copy Paper (Ream)", sku: "OFF-2001", type: "addition", kind: "receipt", quantity: 40, reason: "Purchase order received from PaperCo", date: "2026-11-28", createdAt: "2026-11-28T15:10:00.000Z" },
  { id: "mov_keyboard", productId: "prod_keyboard", productName: "Mechanical Keyboard", sku: "ELEC-1003", type: "removal", kind: "sale", quantity: 6, reason: "Sold to Harbor Street Accounting", date: "2026-11-27", createdAt: "2026-11-27T18:20:00.000Z" },
  { id: "mov_usbc", productId: "prod_usbc", productName: "USB-C Cable 6ft", sku: "ELEC-1002", type: "removal", kind: "adjustment_out", quantity: 12, reason: "Restocked the front office kits", date: "2026-11-26", createdAt: "2026-11-26T14:05:00.000Z" },
  { id: "mov_mug", productId: "prod_mug", productName: "Ceramic Desk Mug", sku: "HOME-3002", type: "removal", kind: "sale", quantity: 18, reason: "Weekend market sale", date: "2026-11-25", createdAt: "2026-11-25T21:00:00.000Z" },
  { id: "mov_headset", productId: "prod_headset", productName: "Wireless Headset", sku: "ELEC-1007", type: "addition", kind: "receipt", quantity: 10, reason: "Purchase order received from KeyLabs", date: "2026-11-24", createdAt: "2026-11-24T16:40:00.000Z" },
  { id: "mov_pens", productId: "prod_pens", productName: "Ballpoint Pens (Box of 12)", sku: "OFF-2002", type: "removal", kind: "sale", quantity: 8, reason: "Sold to Linden Design Studio", date: "2026-11-22", createdAt: "2026-11-22T13:15:00.000Z" },
  { id: "mov_hdmi", productId: "prod_hdmi", productName: "HDMI Cable 6ft", sku: "ELEC-1005", type: "removal", kind: "sale", quantity: 9, reason: "Conference room setup", date: "2026-11-20", createdAt: "2026-11-20T17:30:00.000Z" },
  { id: "mov_mouse", productId: "prod_mouse", productName: "Wireless Mouse", sku: "ELEC-1001", type: "addition", kind: "receipt", quantity: 20, reason: "Purchase order received from TechSource", date: "2026-11-18", createdAt: "2026-11-18T15:45:00.000Z" },
  { id: "mov_bottle", productId: "prod_bottle", productName: "Insulated Water Bottle 24oz", sku: "HOME-3003", type: "removal", kind: "sale", quantity: 6, reason: "Included in employee welcome kits", date: "2026-11-15", createdAt: "2026-11-15T12:00:00.000Z" },
  { id: "mov_stand", productId: "prod_stand", productName: "Aluminum Laptop Stand", sku: "ELEC-1004", type: "addition", kind: "receipt", quantity: 8, reason: "Purchase order received from DeskWorks", date: "2026-11-12", createdAt: "2026-11-12T19:05:00.000Z" },
]

export function createSampleState() {
  return {
    products: PRODUCTS.map((product) => ({
      ...product,
      unitCost: Math.round(product.unitPrice * 0.62 * 100) / 100,
    })),
    categories: CATEGORIES.map((category) => ({ ...category })),
    movements: MOVEMENTS.map((movement) => ({ ...movement })),
    settings: {
      businessName: "Northwind Supply Co.",
      currency: "USD",
      lowStockDigest: true,
    },
  }
}
