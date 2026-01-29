const config = {
    influxdb: {
        url: 'http://localhost:8086',
        token: '9POuWGi6cq0OTmMhZBnPmNlLl2A2IqaLtPQy42O-K9TfNNkE9_0bKJInXTf-BKQNqjBsJq-1t9PWM3sV3PWPyQ==',
        org: 'ravelware',
        bucket: 'energy_monitoring'
    },
    
    postgresql: {
        host: 'localhost',
        port: 5432,
        database: 'ravelware_energy',
        user: 'postgres',
        password: 'postgres'
    },
    
    mqtt: {
        broker: 'mqtt://localhost:1883',
        topics: [
            'DATA/PM/PANEL_LANTAI_1',
            'DATA/PM/PANEL_LANTAI_2',
            'DATA/PM/PANEL_LANTAI_3'
        ]
    },
    
    energy: {
        costPerKwh: 1500 // IDR per kWh
    }
};

module.exports = config;
