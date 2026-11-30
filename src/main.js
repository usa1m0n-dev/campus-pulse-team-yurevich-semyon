import './style.css';
import { CATEGORIES } from './config.js';
for (const category of CATEGORIES) document.querySelector('#category-filter').append(new Option(category, category));
document.querySelector('#session').textContent = 'Supabase integration follows in the next PR';
document.querySelector('#catalog-status').textContent = 'Catalog UI and validation ready. Data integration follows in the next PR.';
