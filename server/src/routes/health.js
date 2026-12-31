import { Router } from 'express';
import { sequelize } from '../db/sequelize.js';
import { ApiError } from '../errors.js';

export const healthRoutes = Router();

healthRoutes.get('/health', async (req, res) => {
  try {
    await sequelize.authenticate();
  } catch {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Baza de date nu raspunde.');
  }
  res.json({ status: 'ok' });
});
