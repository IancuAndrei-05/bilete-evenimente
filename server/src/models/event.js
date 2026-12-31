import { DataTypes } from 'sequelize';
import { sequelize } from '../db/sequelize.js';

export const Event = sequelize.define('Event', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  organizerId: { type: DataTypes.BIGINT, allowNull: false },
  title: { type: DataTypes.TEXT, allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false },
  venue: { type: DataTypes.TEXT, allowNull: false },
  startsAt: { type: DataTypes.DATE, allowNull: false },
  capacity: { type: DataTypes.INTEGER, allowNull: false },
  status: { type: DataTypes.ENUM('DRAFT', 'PUBLISHED', 'CANCELLED'), allowNull: false },
}, { tableName: 'events', underscored: true });

export const Seat = sequelize.define('Seat', {
  id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  eventId: { type: DataTypes.BIGINT, allowNull: false },
  seatNo: { type: DataTypes.INTEGER, allowNull: false },
  reservationId: { type: DataTypes.BIGINT },
}, { tableName: 'seats', underscored: true, timestamps: false });
