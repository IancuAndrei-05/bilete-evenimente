import { migrations } from './migrations.js';
import { sequelize } from './sequelize.js';

const applied = await migrations.up();
console.log(applied.length ? `Migrari aplicate: ${applied.map((m) => m.name).join(', ')}` : 'Baza este la zi');
await sequelize.close();
