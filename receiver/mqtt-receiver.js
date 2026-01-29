const mqtt = require('mqtt');
const { InfluxDB, Point } = require('@influxdata/influxdb-client');
const { Client } = require('pg');
const config = require('../config/database');

const influxDB = new InfluxDB({ 
    url: config.influxdb.url, 
    token: config.influxdb.token 
});
const writeApi = influxDB.getWriteApi(config.influxdb.org, config.influxdb.bucket);

const pgClient = new Client(config.postgresql);

const mqttClient = mqtt.connect(config.mqtt.broker);

const panelStatus = {
    'PANEL_LANTAI_1': { lastSeen: null, online: false },
    'PANEL_LANTAI_2': { lastSeen: null, online: false },
    'PANEL_LANTAI_3': { lastSeen: null, online: false }
};

async function initializeDatabases() {
    try {
        await pgClient.connect();
        console.log('Connected to PostgreSQL database');
        
        await createPostgreSQLTables();
        
        writeApi.writeRecords([new Point('test').floatField('value', 1)]);
        console.log('InfluxDB connection initialized');
        
    } catch (error) {
        console.error('Database initialization error:', error);
        process.exit(1);
    }
}

async function createPostgreSQLTables() {
    const createTablesQuery = `
        CREATE TABLE IF NOT EXISTS panel_status (
            id SERIAL PRIMARY KEY,
            panel_id VARCHAR(50) UNIQUE NOT NULL,
            last_seen TIMESTAMP,
            online BOOLEAN DEFAULT false,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE TABLE IF NOT EXISTS daily_energy (
            id SERIAL PRIMARY KEY,
            panel_id VARCHAR(50) NOT NULL,
            date DATE NOT NULL,
            start_kwh DECIMAL(10,3),
            end_kwh DECIMAL(10,3),
            total_kwh DECIMAL(10,3),
            cost DECIMAL(15,2),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(panel_id, date)
        );
        
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.updated_at = CURRENT_TIMESTAMP;
            RETURN NEW;
        END;
        $$ language 'plpgsql';
        
        DROP TRIGGER IF EXISTS update_panel_status_updated_at ON panel_status;
        
        CREATE TRIGGER update_panel_status_updated_at 
            BEFORE UPDATE ON panel_status 
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    `;
    
    await pgClient.query(createTablesQuery);
    console.log('PostgreSQL tables created/verified');
}

function processMessage(topic, message) {
    try {
        console.log(`Received message from ${topic}`);
        const data = JSON.parse(message.toString());
        
        if (data.status !== 'OK') {
            console.warn(`Received non-OK status from ${topic}:`, data.status);
            return;
        }
        
        const panelId = topic.split('/').pop();
        const sensorData = data.data;
        
        console.log(`Processing data from ${panelId} at ${sensorData.time}`);
        console.log(`   Energy: ${sensorData.kwh} kWh, Power: ${sensorData.kw} kW`);
        
        storeInInfluxDB(panelId, sensorData);
        
        updatePanelStatus(panelId);
        
        calculateDailyEnergy(panelId, sensorData);
        
    } catch (error) {
        console.error(`Error processing message from ${topic}:`, error);
    }
}

function storeInInfluxDB(panelId, sensorData) {
    try {
        console.log(`Writing to InfluxDB for ${panelId}...`);
        
        const point = new Point('energy_data')
            .tag('panel_id', panelId)
            .floatField('voltage_1', sensorData.v[0])
            .floatField('voltage_2', sensorData.v[1])
            .floatField('voltage_3', sensorData.v[3])
            .floatField('current_1', sensorData.i[0])
            .floatField('current_2', sensorData.i[1])
            .floatField('current_3', sensorData.i[2])
            .floatField('current_neutral', sensorData.i[3])
            .floatField('power_kw', parseFloat(sensorData.kw))
            .floatField('apparent_power_kva', parseFloat(sensorData.kVA))
            .floatField('energy_kwh', parseFloat(sensorData.kwh))
            .floatField('power_factor', parseFloat(sensorData.pf))
            .floatField('voltage_unbalance', parseFloat(sensorData.vunbal))
            .floatField('current_unbalance', parseFloat(sensorData.iunbal))
            .timestamp(new Date(sensorData.time));
        
        writeApi.writePoint(point);
        writeApi.flush();
        
        console.log(`Successfully wrote to InfluxDB: ${panelId} - Energy: ${sensorData.kwh} kWh`);
        
    } catch (error) {
        console.error(`Error writing to InfluxDB for ${panelId}:`, error.message);
    }
}

async function updatePanelStatus(panelId) {
    const now = new Date();
    panelStatus[panelId].lastSeen = now;
    panelStatus[panelId].online = true;
    
    try {
        const query = `
            INSERT INTO panel_status (panel_id, last_seen, online)
            VALUES ($1, $2, $3)
            ON CONFLICT (panel_id) 
            DO UPDATE SET 
                last_seen = EXCLUDED.last_seen,
                online = EXCLUDED.online,
                updated_at = CURRENT_TIMESTAMP
        `;
        
        await pgClient.query(query, [panelId, now, true]);
        console.log(`Updated status for ${panelId}: ONLINE`);
    } catch (error) {
        console.error(`Error updating panel status for ${panelId}:`, error);
    }
}

async function calculateDailyEnergy(panelId, sensorData) {
    const currentDate = new Date(sensorData.time).toISOString().split('T')[0];
    const currentKwh = parseFloat(sensorData.kwh);
    
    try {
        const result = await pgClient.query(selectQuery, [panelId, currentDate]);
        
        if (result.rows.length === 0) {
            const insertQuery = `
                INSERT INTO daily_energy (panel_id, date, start_kwh, end_kwh, total_kwh, cost)
                VALUES ($1, $2, $3, $3, 0, 0)
            `;
            await pgClient.query(insertQuery, [panelId, currentDate, currentKwh]);
        } else {
            // Update existing record
            const existing = result.rows[0];
            const totalKwh = currentKwh - existing.start_kwh;
            const cost = totalKwh * config.energy.costPerKwh;
            
            const updateQuery = `
                UPDATE daily_energy 
                SET end_kwh = $1, total_kwh = $2, cost = $3
                WHERE panel_id = $4 AND date = $5
            `;
            await pgClient.query(updateQuery, [currentKwh, totalKwh, cost, panelId, currentDate]);
        }
    } catch (error) {
        console.error(`Error calculating daily energy for ${panelId}:`, error);
    }
}

// Check for offline panels
function checkOfflinePanels() {
    const now = new Date();
    const offlineThreshold = 5 * 60 * 1000; // 5 minutes in milliseconds
    
    Object.keys(panelStatus).forEach(async (panelId) => {
        if (panelStatus[panelId].lastSeen) {
            const timeDiff = now - panelStatus[panelId].lastSeen;
            
            if (timeDiff > offlineThreshold && panelStatus[panelId].online) {
                panelStatus[panelId].online = false;
                
                try {
                    const query = `
                        UPDATE panel_status 
                        SET online = false, updated_at = CURRENT_TIMESTAMP
                        WHERE panel_id = $1
                    `;
                    await pgClient.query(query, [panelId]);
                    console.log(`Panel ${panelId} marked as OFFLINE`);
                } catch (error) {
                    console.error(`Error updating offline status for ${panelId}:`, error);
                }
            }
        }
    });
}

// MQTT event handlers
mqttClient.on('connect', async () => {
    console.log('MQTT Receiver connected to broker');
    
    // Subscribe to all panel topics
    config.mqtt.topics.forEach(topic => {
        mqttClient.subscribe(topic, (err) => {
            if (err) {
                console.error(`Error subscribing to ${topic}:`, err);
            } else {
                console.log(`Subscribed to ${topic}`);
            }
        });
    });
});

mqttClient.on('message', processMessage);

mqttClient.on('error', (err) => {
    console.error('MQTT connection error:', err);
});

mqttClient.on('close', () => {
    console.log('MQTT connection closed');
});

// Start the receiver
async function start() {
    await initializeDatabases();
    
    // Check for offline panels every minute
    setInterval(checkOfflinePanels, 60000);
    
    console.log('MQTT Receiver started successfully');
    console.log('Listening for energy data from panels...');
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
    console.log('Shutting down MQTT receiver...');
    writeApi.close();
    await pgClient.end();
    mqttClient.end();
    process.exit(0);
});

// Start the application
start().catch(console.error);
