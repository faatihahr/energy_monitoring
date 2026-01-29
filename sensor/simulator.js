const mqtt = require('mqtt');
const config = require('../config/database');

// MQTT Client
const client = mqtt.connect(config.mqtt.broker);

const panels = [
    { id: 'PANEL_LANTAI_1', topic: 'DATA/PM/PANEL_LANTAI_1', baseKwh: 100 },
    { id: 'PANEL_LANTAI_2', topic: 'DATA/PM/PANEL_LANTAI_2', baseKwh: 150 },
    { id: 'PANEL_LANTAI_3', topic: 'DATA/PM/PANEL_LANTAI_3', baseKwh: 200 }
];

const currentEnergy = {
    'PANEL_LANTAI_1': 100,
    'PANEL_LANTAI_2': 150,
    'PANEL_LANTAI_3': 200
};

function generateSensorData(panelId) {
    const now = new Date();
    const timeString = now.toISOString().replace('T', ' ').substring(0, 19);
    
    currentEnergy[panelId] += (Math.random() * 0.5);
    
    return {
        status: "OK",
        data: {
            v: [
                224.7 + (Math.random() * 10 - 5),
                224.7 + (Math.random() * 10 - 5),
                0,
                149.8 + (Math.random() * 10 - 5)
            ],
            i: [
                Math.random() * 2,
                Math.random() * 2,
                Math.random() * 0.5,
                Math.random() * 0.5
            ],
            kw: (Math.random() * 5).toFixed(2),
            kVA: (Math.random() * 4).toFixed(2),
            kwh: currentEnergy[panelId].toFixed(2),
            pf: 0,
            vunbal: parseFloat((Math.random() * 0.05).toFixed(3)),
            iunbal: parseFloat((Math.random() * 0.2).toFixed(3)),
            time: timeString
        }
    };
}

client.on('connect', () => {
    console.log('Sensor simulator connected to MQTT broker');
    
    panels.forEach((panel, index) => {
        setInterval(() => {
            const sensorData = generateSensorData(panel.id);
            const message = JSON.stringify(sensorData);
            
            client.publish(panel.topic, message, (err) => {
                if (err) {
                    console.error(`Error publishing to ${panel.topic}:`, err);
                } else {
                    console.log(`Data sent to ${panel.topic} at ${new Date().toLocaleTimeString()}`);
                    console.log(`Energy: ${sensorData.data.kwh} kWh, Power: ${sensorData.data.kw} kW`);
                }
            });
        }, 60000);
        
        setTimeout(() => {
            const sensorData = generateSensorData(panel.id);
            const message = JSON.stringify(sensorData);
            client.publish(panel.topic, message);
            console.log(`Initial data sent to ${panel.topic}`);
        }, index * 2000);
    });
});

client.on('error', (err) => {
    console.error('MQTT connection error:', err);
});

client.on('close', () => {
    console.log('MQTT connection closed');
});

process.on('SIGINT', () => {
    console.log('Shutting down sensor simulator...');
    client.end();
    process.exit(0);
});

console.log('Starting Energy Monitoring Sensor Simulator...');
console.log('Connecting to MQTT broker:', config.mqtt.broker);
