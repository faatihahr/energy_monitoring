# Energy Monitoring Backend System

Sistem backend untuk monitoring energi Ravelware menggunakan Node.js murni, InfluxDB, dan PostgreSQL.

## Fitur

- **Sensor Simulator**: Program simulasi pengiriman data sensor via MQTT
- **MQTT Receiver**: Program penerima data sensor dan penyimpanan ke database
- **REST API**: API server untuk dashboard web
- **Real-time Monitoring**: Monitoring data real-time dari 3 panel listrik
- **Historical Data**: Data historis penggunaan energi per bulan dan tahun
- **Panel Status**: Monitoring status online/offline panel

## Requirements

- Node.js 16+
- InfluxDB 2.0+
- PostgreSQL 12+
- MQTT Broker (Mosquitto)

## Instalasi

1. Install dependencies:
```bash
npm install
```

2. Setup InfluxDB:
   - Buat organization: `ravelware`
   - Buat bucket: `energy_monitoring`
   - Generate authentication token
   - Update token di `config/database.js`

3. Setup PostgreSQL:
```sql
CREATE DATABASE ravelware_energy;
```

4. Setup MQTT Broker:
   - Install Mosquitto
   - Start broker pada port 1883

## Konfigurasi

Edit file `config/database.js` sesuai environment Anda:

```javascript
const config = {
    influxdb: {
        url: 'http://localhost:8086',
        token: 'your-influxdb-token',
        org: 'ravelware',
        bucket: 'energy_monitoring'
    },
    
    postgresql: {
        host: 'localhost',
        port: 5432,
        database: 'ravelware_energy',
        username: 'postgres',
        password: 'password'
    },
    
    mqtt: {
        broker: 'mqtt://localhost:1883'
    },
    
    energy: {
        costPerKwh: 1500 // IDR per kWh
    }
};
```

## Menjalankan Aplikasi

### 1. Sensor Simulator
Program untuk mensimulasikan pengiriman data dari 3 panel:

```bash
npm run sensor
```

### 2. MQTT Receiver
Program untuk menerima data dan menyimpan ke database:

```bash
npm run receiver
```

### 3. REST API Server
API server untuk dashboard:

```bash
npm run api
```

Atau jalankan semua secara terpisah di terminal yang berbeda.

## API Endpoints

### GET /api/realtime
Mendapatkan data real-time dari semua panel.

**Response:**
```json
{
  "status": "OK",
  "message": "Realtime data retrieved successfully",
  "data": [
    {
      "pmCode": "PANEL_LANTAI_1",
      "timestamp": "2023-07-01T12:30:05.000Z",
      "data": {
        "voltage_1": 224.7,
        "voltage_2": 224.7,
        "voltage_3": 149.8,
        "current_1": 0,
        "current_2": 0.2,
        "current_3": 0.02,
        "current_neutral": 0.07,
        "power_kw": 0.34,
        "energy_kwh": 0.20,
        "power_factor": 0.85,
        "voltage_unbalance": 0.009,
        "current_unbalance": 0.099
      },
      "online": true,
      "lastSeen": "2023-07-01T12:30:05.000Z",
      "todayUsage": {
        "kwh": 32.1,
        "cost": 48150
      }
    }
  ]
}
```

### GET /api/monthly/:pmCode/:year/:month
Mendapatkan data bulanan untuk panel tertentu.

**Contoh:** `/api/monthly/PANEL_LANTAI_1/2023/07`

**Response:**
```json
{
  "status": "OK",
  "message": "",
  "data": {
    "pmCode": "PANEL_LANTAI_1",
    "year": "2023",
    "month": "07",
    "date": ["2023-07-01", "2023-07-02"],
    "energy": [100.5, 105.2],
    "cost": [150750, 157800]
  }
}
```

### GET /api/yearly/:year
Mendapatkan data tahunan untuk semua panel.

**Contoh:** `/api/yearly/2023`

### GET /api/status
Mendapatkan status semua panel.

**Response:**
```json
{
  "status": "OK",
  "message": "Panel status retrieved successfully",
  "data": [
    {
      "pmCode": "PANEL_LANTAI_1",
      "online": true,
      "lastSeen": "2023-07-01T12:30:05.000Z",
      "status": "ONLINE"
    }
  ]
}
```

### GET /api/health
Health check untuk semua sistem.

## Struktur Database

### InfluxDB
- **Measurement**: `energy_data`
- **Tags**: `panel_id`
- **Fields**: Semua sensor data (voltage, current, power, energy, dll)
- **Timestamp**: Waktu pengukuran

### PostgreSQL
- **panel_status**: Status online/offline panel
- **daily_energy**: Rekapitulasi penggunaan energi harian

## Logic Panel Status

Panel akan dianggap **OFFLINE** jika:
- Tidak ada data yang diterima selama lebih dari 5 menit
- Status akan otomatis update menjadi **ONLINE** saat data diterima kembali

## Perhitungan Energy Cost

- **Today's Usage**: Selisih kWh jam 00:00 dengan waktu sekarang
- **Cost**: Total kWh × 1,500 IDR

## Troubleshooting

### Common Issues

1. **MQTT Connection Failed**
   - Pastikan Mosquitto broker berjalan
   - Cek port 1883 tidak diblok

2. **InfluxDB Connection Error**
   - Verifikasi token dan konfigurasi
   - Pastikan bucket dan organization sudah dibuat

3. **PostgreSQL Connection Failed**
   - Cek database sudah dibuat
   - Verifikasi username dan password

### Logs

Setiap component akan menampilkan log ke console untuk debugging.

## Development

Project ini menggunakan:
- Pure Node.js (tanpa framework)
- InfluxDB untuk time-series data
- PostgreSQL untuk status dan rekap data
- MQTT untuk komunikasi sensor

## License

MIT
