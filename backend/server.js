const express = require('express');
const cors = require('cors');
const path = require('path');
const {
    getMechanicsParams,
    addMechanicsParam,
    getLightSnapshots,
    addLightSnapshot,
    getIntensitySeries,
    addIntensityData,
    getSnapshotById,
    deleteSnapshot,
    getStatistics
} = require('./database');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../frontend')));

app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

app.get('/api/mechanics-params', async (req, res) => {
    try {
        const params = await getMechanicsParams();
        res.json({ success: true, data: params, count: params.length });
    } catch (error) {
        console.error('获取参数失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/mechanics-params', async (req, res) => {
    try {
        const result = await addMechanicsParam(req.body);
        res.json({ success: true, id: result.lastID });
    } catch (error) {
        console.error('保存参数失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/light-snapshots', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 100;
        const snapshots = await getLightSnapshots(limit);
        res.json({
            success: true,
            data: snapshots,
            count: snapshots.length,
            total: snapshots.length
        });
    } catch (error) {
        console.error('获取快照失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/light-snapshots/:id', async (req, res) => {
    try {
        const snapshot = await getSnapshotById(parseInt(req.params.id));
        if (snapshot) {
            res.json({ success: true, data: snapshot });
        } else {
            res.status(404).json({ success: false, error: '快照不存在' });
        }
    } catch (error) {
        console.error('获取快照详情失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/light-snapshots', async (req, res) => {
    try {
        const result = await addLightSnapshot(req.body);
        res.json({ success: true, id: result.lastID });
    } catch (error) {
        console.error('保存快照失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.delete('/api/light-snapshots/:id', async (req, res) => {
    try {
        await deleteSnapshot(parseInt(req.params.id));
        res.json({ success: true, message: '删除成功' });
    } catch (error) {
        console.error('删除快照失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/intensity-series', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 1000;
        const series = await getIntensitySeries(limit);
        res.json({
            success: true,
            data: series,
            count: series.length
        });
    } catch (error) {
        console.error('获取强度序列失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/intensity-series', async (req, res) => {
    try {
        const result = await addIntensityData(req.body);
        res.json({ success: true, id: result.lastID });
    } catch (error) {
        console.error('保存强度数据失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/intensity-series/batch', async (req, res) => {
    try {
        const dataPoints = req.body;
        const results = [];
        for (const point of dataPoints) {
            const result = await addIntensityData(point);
            results.push(result.lastID);
        }
        res.json({ success: true, ids: results, count: results.length });
    } catch (error) {
        console.error('批量保存强度数据失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/statistics', async (req, res) => {
    try {
        const stats = await getStatistics();
        res.json({ success: true, data: stats });
    } catch (error) {
        console.error('获取统计数据失败:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        status: 'running',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.use((req, res) => {
    res.status(404).json({ success: false, error: 'API端点不存在' });
});

app.use((error, req, res, next) => {
    console.error('服务器错误:', error);
    res.status(500).json({ success: false, error: '服务器内部错误' });
});

const server = app.listen(PORT, () => {
    console.log('='.repeat(60));
    console.log(`摩擦发光模拟系统后端服务已启动`);
    console.log(`服务器地址: http://localhost:${PORT}`);
    console.log(`API文档地址: http://localhost:${PORT}/api/health`);
    console.log(`启动时间: ${new Date().toISOString()}`);
    console.log('='.repeat(60));
});

process.on('SIGTERM', () => {
    console.log('收到SIGTERM信号，正在关闭服务器...');
    server.close(() => {
        console.log('服务器已关闭');
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('收到SIGINT信号，正在关闭服务器...');
    server.close(() => {
        console.log('服务器已关闭');
        process.exit(0);
    });
});

module.exports = app;
