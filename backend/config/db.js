require('dotenv').config();
const mongoose = require('mongoose');
const logger = require('../util/logger');

let analyticsConn = null;

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 25,
            minPoolSize: Number(process.env.MONGO_MIN_POOL_SIZE) || 2,
            serverSelectionTimeoutMS: 10000,
            socketTimeoutMS: 45000,
        });
        logger.info('MongoDB connected');

        if (process.env.MONGO_READ_REPLICA_URI) {
            analyticsConn = mongoose.createConnection(process.env.MONGO_READ_REPLICA_URI, {
                maxPoolSize: Number(process.env.MONGO_ANALYTICS_POOL_SIZE) || 10,
                readPreference: 'secondaryPreferred',
                serverSelectionTimeoutMS: 10000,
            });
            analyticsConn.on('connected', () => logger.info('MongoDB analytics read-replica connected'));
            analyticsConn.on('error', (e) => logger.warn('MongoDB read-replica error', { error: e.message }));
        }
    } catch (err) {
        logger.error('Error connecting to MongoDB', { error: err.message });
        process.exit(1);
    }
};

function getAnalyticsConnection() {
    return analyticsConn || mongoose.connection;
}

function getAnalyticsReadPreference() {
    return process.env.MONGO_READ_PREFERENCE || 'secondaryPreferred';
}

module.exports = connectDB;
module.exports.getAnalyticsConnection = getAnalyticsConnection;
module.exports.getAnalyticsReadPreference = getAnalyticsReadPreference;