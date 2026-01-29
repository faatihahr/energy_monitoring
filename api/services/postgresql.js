const { Client } = require('pg');
const config = require('../../config/database');

// PostgreSQL connection
const pgClient = new Client(config.postgresql);

// Initialize connection
async function initConnection() {
    try {
        await pgClient.connect();
        console.log('REST API connected to PostgreSQL');
    } catch (error) {
        console.error('PostgreSQL connection error:', error.message);
        throw error;
    }
}

// Query helper
async function query(text, params) {
    return await pgClient.query(text, params);
}

// Close connection
async function close() {
    await pgClient.end();
}

module.exports = {
    pgClient,
    initConnection,
    query,
    close
};
