// Mock data for the prototype. Edit freely — screens read everything from here.

export const statRanges = {
  '24h': { label: 'Last 24 hours', short: '24h',
    orders: ['$189', '$159', '$1,288', '$1,588'],
    perPres: ['$189', '$159', '$1,288', '$1,588'],
    close: ['25%', '65%', '25%', '15%'] },
  '7d': { label: 'Last 7 days', short: '7d',
    orders: ['$1,240', '$1,105', '$9,870', '$11,402'],
    perPres: ['$212', '$176', '$1,190', '$1,476'],
    close: ['31%', '58%', '27%', '18%'] },
  '30d': { label: 'Last 30 days', short: '30d',
    orders: ['$5,310', '$4,880', '$41,260', '$47,930'],
    perPres: ['$198', '$171', '$1,236', '$1,512'],
    close: ['29%', '61%', '26%', '17%'] },
};
export const statRows = ['Sam D.', 'Dealership', 'Toyota', 'Global'];

export const activity = [
  { kind: 'warning', type: 'product', title: 'Rear Cargo Tote price under cost', meta: '3:30 PM 4/24/2026', target: { route: 'products', product: 'p-tote' } },
  { kind: 'info', type: 'order', title: 'Order #12312 moved to processing', meta: 'by George Lakey, 3:30 PM 4/24/2026', who: 'George Lakey', target: { route: 'order' } },
  { kind: 'warning', type: 'order', title: 'Order #12312 has been in processing for 5 days', meta: '3:30 PM 4/24/2026', who: 'Manny Demarcuez', target: { route: 'order' } },
  { kind: 'info', type: 'addendum', title: 'Addendum #3164314 moved to processed', meta: 'by George Lakey, 2:10 PM 4/24/2026', who: 'George Lakey', target: { route: 'addendum' } },
  { kind: 'info', type: 'order', title: 'Order #12312 moved to delivered', meta: 'by George Lakey, 3:30 PM 4/24/2026', who: 'George Lakey', target: { route: 'order' } },
  { kind: 'info', type: 'addendum', title: 'Addendum #3164301 created', meta: 'by Manny Demarcuez, 11:02 AM 4/24/2026', who: 'Manny Demarcuez', target: { route: 'addendum' } },
  { kind: 'info', type: 'order', title: 'Order #12298 moved to delivered', meta: 'by Manny Demarcuez, 9:45 AM 4/24/2026', who: 'Manny Demarcuez', target: { route: 'order' } },
];

export const whatsNew = [
  { title: '6 new Tacoma TRD kits added', meta: '3:30 PM, 4/24/2026' },
  { title: 'Tacoma TRD Lift kit added', meta: '3:30 PM, 4/24/2026' },
  { title: '6 new Tacoma TRD kits added', meta: '3:30 PM, 4/24/2026' },
];

const IMG = 'assets/img/';
export const products = [
  { id: 'p-lamps', name: 'Rear Hatch Cargo Lamps', sku: 'PT944-48260-C0', img: IMG + 'cargo-lamps.jpg', type: 'Standard', category: 'Electronics', puc: true },
  { id: 'p-pkg', name: 'Product Package 1', sku: 'PT944-48260-C0', img: null, type: 'Package', category: 'TRD', puc: true },
  { id: 'p-tint', name: 'Window Tint', sku: 'CST-PTS30-34000-BK', img: IMG + 'window-tint.jpg', type: 'Custom', category: 'Exterior', puc: true },
  { id: 'p-tote', name: 'Rear Cargo Tote', sku: 'PT346-89220-02', img: IMG + 'cargo-lamps.jpg', type: 'Standard', category: 'Interior', puc: true },
  { id: 'p-rack', name: 'Roof Rack Platform', sku: 'PT278-60200-RR', img: IMG + 'roof-rack.jpg', type: 'Standard', category: 'Overlanding', puc: false },
  { id: 'p-lift', name: 'Tacoma TRD Lift Kit', sku: 'PTR11-35200-LK', img: IMG + 'roof-rack.jpg', type: 'Standard', category: 'TRD', puc: false },
  { id: 'p-sills', name: 'Illuminated Door Sills', sku: 'PT206-35250-02', img: IMG + 'cargo-lamps.jpg', type: 'Standard', category: 'Interior', puc: true },
  { id: 'p-start', name: 'Remote Engine Starter', sku: 'PK3B1-34H8H', img: IMG + 'cargo-lamps.jpg', type: 'Standard', category: 'Electronics', puc: false },
  { id: 'p-mud', name: 'Mudguards', sku: 'PT769-42200-MG', img: IMG + 'roof-rack.jpg', type: 'Standard', category: 'Exterior', puc: true },
  { id: 'p-liner', name: 'All-Weather Floor Liners', sku: 'PT908-42210-20', img: IMG + 'cargo-lamps.jpg', type: 'Standard', category: 'Interior', puc: true },
].map((p) => ({ hidden: 'Y', reqInstall: 'Y', msrp: '$1,165.00', cost: '$1,165.00', partsProfit: '$1,165.00', lbr: '48', salesProfit: '165.00', ...p }));

export const productCategories = ['Electronics', 'Interior', 'Exterior', 'Overlanding', 'TRD'];
export const productTypes = ['Standard', 'Custom', 'Package'];

export const orderStatuses = ['Pending', 'Follow up', 'Sold', 'Approved - Vehicle Inbound', 'Approved', 'Ordered', 'Ready for pickup', 'Ready for install', 'Appointment set', 'Not approved', 'Declined', 'Cancelled', 'Deleted', 'E-com Review', 'Error'];

const names = ['Paige Mange', 'Jane Smith', 'Luis Ortega', 'Dana Whitfield', 'Marcus Lee', 'Priya Natarajan', 'Tom Becker', 'Aisha Grant', 'Chris Novak'];
export const orders = names.map((customer, i) => ({
  id: String(3147490 + i * 7),
  customer,
  date: '03/24/2026',
  type: i % 3 === 2 ? 'Online' : 'Presentation',
  duration: ['2:06', '1:48', '3:12'][i % 3],
  status: ['Appointment set', 'Pending', 'Sold', 'Ready for install'][i % 4],
  consultant: i % 2 ? 'Manny Demarcuez' : 'Vernedrea Williams',
  retail: '$11,165.00',
  comm: '165.00',
}));

export const addendums = names.concat(['Rosa Alvarez']).map((customer, i) => ({
  id: String(3164314 + i * 3),
  customer,
  date: '03/24/2026',
  duration: '2:06',
  stock: String(11235 + i * 4),
  msrp: '$11,412',
  status: ['Pending', 'Printed', 'Processed'][i % 3],
  sales: i % 2 ? 'Manny D.' : 'Vernedrea W.',
  retail: '1,165.00',
  comm: '1,165.00',
}));
export const addendumStatuses = ['Pending', 'Printed', 'Processed'];

export const coupons = [
  { name: 'Military discount', desc: '10% off for all active military', pct: '10%', code: 'MIL10', active: true, duration: '04/20/26 - 05/20/26', by: 'Jamie Miller' },
  { name: 'First responder', desc: '12% off for first responders', pct: '12%', code: 'FR12', active: true, duration: '04/01/26 - 06/30/26', by: 'Jamie Miller' },
  { name: 'Spring TRD event', desc: '15% off TRD accessories', pct: '15%', code: 'TRD15', active: true, duration: '03/15/26 - 04/30/26', by: 'Sam Daniels' },
  { name: 'Holiday floor liners', desc: '20% off all-weather liners', pct: '20%', code: 'LINER20', active: false, duration: '11/20/25 - 12/31/25', by: 'Jamie Miller' },
];

// Dealership team — fictional people for @mention suggestions in notes
export const team = [
  { name: 'George Lakey', role: 'Sales Manager', email: 'george.lakey@wilsontoyota.com' },
  { name: 'Manny Demarcuez', role: 'Sales Consultant', email: 'manny.demarcuez@wilsontoyota.com' },
  { name: 'Vernedrea Williams', role: 'Sales Consultant', email: 'vernedrea.williams@wilsontoyota.com' },
  { name: 'Sam Daniels', role: 'Parts Manager', email: 'sam.daniels@wilsontoyota.com' },
  { name: 'Priya Shah', role: 'Service Advisor', email: 'priya.shah@wilsontoyota.com' },
  { name: 'Dana Ortiz', role: 'Install Technician', email: 'dana.ortiz@wilsontoyota.com' },
  { name: 'Marcus Bell', role: 'Finance Manager', email: 'marcus.bell@wilsontoyota.com' },
  { name: 'Jamie Miller', role: 'Accessories Coordinator', email: 'jamie.miller@wilsontoyota.com' },
  { name: 'Tasha Greene', role: 'General Manager', email: 'tasha.greene@wilsontoyota.com' },
];

export const customer = {
  name: 'Jane Smith', phone: '(555) 555-5555', email: 'Jsmith@yahoo.com',
  address: '3990 S Wadsworth Blvd. #333, Lakewood CO', salesperson: 'Manny Demarcuez',
};
export const vehicle = {
  stock: 'Stock #41912', vin: '2T3P1RFV6RW435147', model: '2025 RAV4 Hybrid XLE', trim: 'CORE 4WD 8AT (6280)',
  ro: '4444', tcuv: '0319', img: IMG + 'rav4.jpg',
};

export const pricingRules = [
  { scope: 'Category', detail: 'All bed products' },
  { scope: 'Category', detail: 'Electronics / Remote Engine Starter' },
  { scope: 'Product', detail: 'PK3B1-34H8H' },
];

export const fitments = [
  { model: '2023 Camry', variants: 'LIMITED 2WD L4 8AT (8648) / LIMITED 4WD L4 8AT (8668) / SR5 2WD L4 8AT (8642) / SR5 4WD L4 8AT (8662)' },
  { model: '2023 Corolla', variants: 'LE 2WD L4 CVT (1852) / SE 2WD L4 CVT (1864) / XSE 2WD L4 CVT (1866)' },
  { model: '2023 Corolla Hatchback', variants: 'SE 2WD L4 CVT (6272) / XSE 2WD L4 CVT (6274)' },
  { model: '2023 Prius', variants: 'LE 2WD L4 ECVT (1223) / XLE 2WD L4 ECVT (1225) / LIMITED 2WD L4 ECVT (1227)' },
  { model: '2021 Camry', variants: 'LE 2WD L4 8AT (2532) / SE 2WD L4 8AT (2546) / XSE 2WD V6 8AT (2554)' },
];
