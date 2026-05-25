const { Low } = require('lowdb');
const { JSONFile } = require('lowdb/node');
const path = require('path');

const dbPath = path.join(__dirname, 'db.json');

const defaultData = {
    mechanics_params: [],
    light_snapshots: [],
    intensity_series: []
};

const adapter = new JSONFile(dbPath);
const db = new Low(adapter, defaultData);

async function initDB() {
    await db.read();
    db.data ||= defaultData;
    await db.write();
}

initDB();

async function getMechanicsParams() {
    await db.read();
    return db.data.mechanics_params.sort((a, b) =>
        new Date(b.created_at) - new Date(a.created_at)
    );
}

async function addMechanicsParam(params) {
    await db.read();
    const newParam = {
        id: Date.now(),
        name: params.name,
        piezoelectric_coefficient: params.piezoelectric_coefficient,
        trap_density: params.trap_density,
        release_rate: params.release_rate,
        quantum_efficiency: params.quantum_efficiency,
        stress_coupling: params.stress_coupling || 0.5,
        ionization_threshold: params.ionization_threshold || 2.0,
        created_at: new Date().toISOString()
    };
    db.data.mechanics_params.push(newParam);
    await db.write();
    return { lastID: newParam.id };
}

async function getLightSnapshots(limit = 100) {
    await db.read();
    return db.data.light_snapshots
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, limit);
}

async function addLightSnapshot(snapshot) {
    await db.read();
    const newSnapshot = {
        id: Date.now(),
        stress_x: snapshot.stress_x,
        stress_y: snapshot.stress_y,
        stress_z: snapshot.stress_z,
        stress_max: snapshot.stress_max || 0,
        stress_mean: snapshot.stress_mean || 0,
        stress_std: snapshot.stress_std || 0,
        light_intensity: snapshot.light_intensity,
        intensity_max: snapshot.intensity_max || 0,
        intensity_mean: snapshot.intensity_mean || 0,
        intensity_std: snapshot.intensity_std || 0,
        intensity_spectrum_shallow: snapshot.intensity_spectrum_shallow || 0,
        intensity_spectrum_medium: snapshot.intensity_spectrum_medium || 0,
        intensity_spectrum_deep: snapshot.intensity_spectrum_deep || 0,
        trap_fill_shallow: snapshot.trap_fill_shallow || 0,
        trap_fill_medium: snapshot.trap_fill_medium || 0,
        trap_fill_deep: snapshot.trap_fill_deep || 0,
        afterglow_half_life: snapshot.afterglow_half_life || 0,
        afterglow_duration: snapshot.afterglow_duration || 0,
        emission_pattern: JSON.stringify(snapshot.emission_pattern),
        quantitative_stats: snapshot.quantitative_stats || null,
        metadata: snapshot.metadata || {
            version: '1.0.0',
            simulation_type: 'triboluminescence'
        },
        timestamp: new Date().toISOString()
    };
    db.data.light_snapshots.push(newSnapshot);
    await db.write();
    return { lastID: newSnapshot.id };
}

async function getIntensitySeries(limit = 1000) {
    await db.read();
    return db.data.intensity_series
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, limit);
}

async function addIntensityData(dataPoint) {
    await db.read();
    const newPoint = {
        id: Date.now(),
        time_ms: dataPoint.time_ms || 0,
        stress: dataPoint.stress || 0,
        intensity_total: dataPoint.intensity_total || 0,
        intensity_shallow: dataPoint.intensity_shallow || 0,
        intensity_medium: dataPoint.intensity_medium || 0,
        intensity_deep: dataPoint.intensity_deep || 0,
        trap_fill_shallow: dataPoint.trap_fill_shallow || 0,
        trap_fill_medium: dataPoint.trap_fill_medium || 0,
        trap_fill_deep: dataPoint.trap_fill_deep || 0,
        timestamp: new Date().toISOString()
    };
    db.data.intensity_series.push(newPoint);
    if (db.data.intensity_series.length > 10000) {
        db.data.intensity_series = db.data.intensity_series.slice(-10000);
    }
    await db.write();
    return { lastID: newPoint.id };
}

async function getSnapshotById(id) {
    await db.read();
    return db.data.light_snapshots.find(s => s.id === id);
}

async function deleteSnapshot(id) {
    await db.read();
    db.data.light_snapshots = db.data.light_snapshots.filter(s => s.id !== id);
    await db.write();
    return { success: true };
}

async function getStatistics() {
    await db.read();
    return {
        total_snapshots: db.data.light_snapshots.length,
        total_params: db.data.mechanics_params.length,
        total_intensity_points: db.data.intensity_series.length,
        latest_snapshot: db.data.light_snapshots.length > 0 ? 
            db.data.light_snapshots[db.data.light_snapshots.length - 1] : null,
        avg_intensity: db.data.light_snapshots.length > 0 ?
            db.data.light_snapshots.reduce((sum, s) => sum + s.light_intensity, 0) / db.data.light_snapshots.length : 0
    };
}

module.exports = {
    getMechanicsParams,
    addMechanicsParam,
    getLightSnapshots,
    addLightSnapshot,
    getIntensitySeries,
    addIntensityData,
    getSnapshotById,
    deleteSnapshot,
    getStatistics
};
