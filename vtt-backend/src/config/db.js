const mongoose = require('mongoose');
const logger   = require('../utils/logger');

mongoose.connection.on('connected',    () => logger.info('MongoDB connected'));
mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
mongoose.connection.on('error',        (e) => logger.error('MongoDB error', e));

const connect = async (uri) => {
  uri = uri || process.env.MONGO_URI;
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS:          45000,
  });
};

process.on('SIGINT',  async () => { await mongoose.disconnect(); process.exit(0); });
process.on('SIGTERM', async () => { await mongoose.disconnect(); process.exit(0); });

module.exports = { connect };