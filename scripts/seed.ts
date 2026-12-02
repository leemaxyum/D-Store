import { listProducts } from '../lib/db';
console.log(`D-Store ready with ${listProducts().length} seeded products.`);
