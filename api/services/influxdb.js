const { InfluxDB } = require('@influxdata/influxdb-client');
const config = require('../../config/database');

// InfluxDB connection
const influxDB = new InfluxDB({ 
    url: config.influxdb.url, 
    token: config.influxdb.token 
});

// Get query API
function getQueryApi() {
    return influxDB.getQueryApi(config.influxdb.org);
}

// Get write API
function getWriteApi() {
    return influxDB.getWriteApi(config.influxdb.org, config.influxdb.bucket);
}

module.exports = {
    getQueryApi,
    getWriteApi
};
