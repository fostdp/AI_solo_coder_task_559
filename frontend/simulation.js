class TriboluminescenceSimulation {
    constructor() {
        this.canvas = document.getElementById('mainCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width;
        this.height = this.canvas.height;

        this.mode = 'friction';
        this.isDrawing = false;
        this.lastX = 0;
        this.lastY = 0;

        this.crystalPoints = [];
        this.stressField = [];
        this.lightEmission = [];

        this.trapLevels = {
            shallow: { depth: 0.3, wavelength: 450, color: '#00bfff' },
            medium: { depth: 0.6, wavelength: 520, color: '#00ff7f' },
            deep: { depth: 1.0, wavelength: 620, color: '#ff6b6b' }
        };

        this.trapFill = {
            shallow: [],
            medium: [],
            deep: []
        };

        this.params = {
            piezoelectricCoefficient: 2.5,
            trapDensity: 1.5,
            releaseRate: 0.8,
            quantumEfficiency: 0.6,
            stressCoupling: 0.5,
            ionizationThreshold: 2.0
        };

        this.currentStress = 0;
        this.currentLightIntensity = 0;
        this.avgTrapFill = 0;
        this.trapStats = { shallow: 0, medium: 0, deep: 0 };

        this.initCrystal();
        this.initEventListeners();
        this.animate();
    }

    initCrystal() {
        const centerX = this.width / 2;
        const centerY = this.height / 2;
        const radius = 180;
        const resolution = 30;

        for (let i = 0; i < resolution; i++) {
            this.crystalPoints[i] = [];
            this.stressField[i] = [];
            this.lightEmission[i] = [];
            this.trapFill.shallow[i] = [];
            this.trapFill.medium[i] = [];
            this.trapFill.deep[i] = [];

            for (let j = 0; j < resolution; j++) {
                const x = (i / resolution - 0.5) * 2 * radius + centerX;
                const y = (j / resolution - 0.5) * 2 * radius + centerY;

                const distFromCenter = Math.sqrt(
                    Math.pow((x - centerX) / radius, 2) +
                    Math.pow((y - centerY) / radius, 2)
                );

                const inCrystal = distFromCenter <= 1;

                this.crystalPoints[i][j] = { x, y, inCrystal };
                this.stressField[i][j] = 0;
                this.lightEmission[i][j] = { total: 0, shallow: 0, medium: 0, deep: 0 };
                this.trapFill.shallow[i][j] = 0;
                this.trapFill.medium[i][j] = 0;
                this.trapFill.deep[i][j] = 0;
            }
        }
    }

    initEventListeners() {
        this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('mouseup', () => this.onMouseUp());
        this.canvas.addEventListener('mouseleave', () => this.onMouseUp());

        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.mode = e.target.dataset.mode;
            });
        });

        document.getElementById('piezoCoeff').addEventListener('input', (e) => {
            this.params.piezoelectricCoefficient = parseFloat(e.target.value);
            document.getElementById('piezoValue').textContent = e.target.value;
        });

        document.getElementById('trapDensity').addEventListener('input', (e) => {
            this.params.trapDensity = parseFloat(e.target.value);
            document.getElementById('trapValue').textContent = e.target.value;
        });

        document.getElementById('releaseRate').addEventListener('input', (e) => {
            this.params.releaseRate = parseFloat(e.target.value);
            document.getElementById('releaseValue').textContent = e.target.value;
        });

        document.getElementById('quantumEff').addEventListener('input', (e) => {
            this.params.quantumEfficiency = parseFloat(e.target.value);
            document.getElementById('quantumValue').textContent = e.target.value;
        });

        document.getElementById('stressCoupling').addEventListener('input', (e) => {
            this.params.stressCoupling = parseFloat(e.target.value);
            document.getElementById('couplingValue').textContent = e.target.value;
        });

        document.getElementById('saveParams').addEventListener('click', () => this.saveParams());
        document.getElementById('takeSnapshot').addEventListener('click', () => this.takeSnapshot());
        document.getElementById('loadSnapshots').addEventListener('click', () => this.loadSnapshots());
    }

    onMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        this.isDrawing = true;
        this.lastX = x;
        this.lastY = y;

        if (this.mode === 'impact') {
            this.applyImpact(x, y);
        }
    }

    onMouseMove(e) {
        if (!this.isDrawing) return;

        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (this.mode === 'friction') {
            this.applyFriction(this.lastX, this.lastY, x, y);
        }

        this.lastX = x;
        this.lastY = y;
    }

    onMouseUp() {
        this.isDrawing = false;
    }

    applyFriction(x1, y1, x2, y2) {
        const frictionForce = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2)) * 0.5;
        const centerX = (x1 + x2) / 2;
        const centerY = (y1 + y2) / 2;

        this.applyStress(centerX, centerY, frictionForce, 40);
    }

    applyImpact(x, y) {
        this.applyStress(x, y, 100, 80);
    }

    applyStress(centerX, centerY, magnitude, radius) {
        const resolution = 30;
        const MAX_STRESS = 5.0;

        for (let i = 0; i < resolution; i++) {
            for (let j = 0; j < resolution; j++) {
                const point = this.crystalPoints[i][j];
                if (!point.inCrystal) continue;

                const dist = Math.sqrt(
                    Math.pow(point.x - centerX, 2) +
                    Math.pow(point.y - centerY, 2)
                );

                if (dist < radius) {
                    const stressFactor = 1 - (dist / radius);
                    const stress = magnitude * stressFactor * this.params.piezoelectricCoefficient * 0.1;
                    this.stressField[i][j] = Math.min(this.stressField[i][j] + stress, MAX_STRESS);

                    this.fillTrapsWithStressCoupling(i, j, stressFactor);
                }
            }
        }
    }

    fillTrapsWithStressCoupling(i, j, stressFactor) {
        const currentStress = this.stressField[i][j];
        const couplingStrength = this.params.stressCoupling;

        const captureCrossSection = 1 + couplingStrength * currentStress;

        const baseFill = this.params.trapDensity * stressFactor * 0.01 * captureCrossSection;

        this.trapFill.shallow[i][j] = Math.min(this.trapFill.shallow[i][j] + baseFill * 0.5, 1);
        this.trapFill.medium[i][j] = Math.min(this.trapFill.medium[i][j] + baseFill * 0.35, 1);
        this.trapFill.deep[i][j] = Math.min(this.trapFill.deep[i][j] + baseFill * 0.15, 1);
    }

    calculateLightEmission() {
        const resolution = 30;
        let totalIntensity = 0;
        let activePoints = 0;
        const TRAP_THRESHOLD = 0.0001;
        const MAX_INTENSITY = 2.0;

        let shallowTotal = 0, mediumTotal = 0, deepTotal = 0;
        let stressValues = [];
        let intensityValues = [];

        const decayConstants = {
            shallow: { fast: 0.3, medium: 0.1, slow: 0.02 },
            medium: { fast: 0.15, medium: 0.05, slow: 0.01 },
            deep: { fast: 0.05, medium: 0.015, slow: 0.003 }
        };

        for (let i = 0; i < resolution; i++) {
            for (let j = 0; j < resolution; j++) {
                if (!this.crystalPoints[i][j].inCrystal) continue;

                const currentStress = this.stressField[i][j];
                stressValues.push(currentStress);

                if (this.trapFill.shallow[i][j] < TRAP_THRESHOLD) this.trapFill.shallow[i][j] = 0;
                if (this.trapFill.medium[i][j] < TRAP_THRESHOLD) this.trapFill.medium[i][j] = 0;
                if (this.trapFill.deep[i][j] < TRAP_THRESHOLD) this.trapFill.deep[i][j] = 0;

                const ionizationEnhancement = this.calculateIonizationEnhancement(currentStress);

                const shallowDecay = this.calculateMultiExponentialDecay(
                    this.trapFill.shallow[i][j], decayConstants.shallow
                );
                const mediumDecay = this.calculateMultiExponentialDecay(
                    this.trapFill.medium[i][j], decayConstants.medium
                );
                const deepDecay = this.calculateMultiExponentialDecay(
                    this.trapFill.deep[i][j], decayConstants.deep
                );

                const shallowRelease = shallowDecay * this.params.releaseRate * ionizationEnhancement.shallow;
                const mediumRelease = mediumDecay * this.params.releaseRate * ionizationEnhancement.medium;
                const deepRelease = deepDecay * this.params.releaseRate * ionizationEnhancement.deep;

                const energyToLight = (release, depth) => {
                    const stressFactor = Math.max(0.1, currentStress * depth * 5);
                    const raw = release * this.params.quantumEfficiency * stressFactor;
                    return MAX_INTENSITY * (1 - Math.exp(-raw / MAX_INTENSITY));
                };

                const shallowEmission = energyToLight(shallowRelease, this.trapLevels.shallow.depth);
                const mediumEmission = energyToLight(mediumRelease, this.trapLevels.medium.depth);
                const deepEmission = energyToLight(deepRelease, this.trapLevels.deep.depth);

                this.lightEmission[i][j] = {
                    total: shallowEmission + mediumEmission + deepEmission,
                    shallow: shallowEmission,
                    medium: mediumEmission,
                    deep: deepEmission
                };

                intensityValues.push(shallowEmission + mediumEmission + deepEmission);

                this.trapFill.shallow[i][j] -= shallowRelease;
                this.trapFill.medium[i][j] -= mediumRelease;
                this.trapFill.deep[i][j] -= deepRelease;

                this.trapFill.shallow[i][j] = Math.max(this.trapFill.shallow[i][j], 0);
                this.trapFill.medium[i][j] = Math.max(this.trapFill.medium[i][j], 0);
                this.trapFill.deep[i][j] = Math.max(this.trapFill.deep[i][j], 0);

                this.stressField[i][j] *= 0.985;

                totalIntensity += shallowEmission + mediumEmission + deepEmission;
                shallowTotal += this.trapFill.shallow[i][j];
                mediumTotal += this.trapFill.medium[i][j];
                deepTotal += this.trapFill.deep[i][j];
                activePoints++;
            }
        }

        this.currentLightIntensity = activePoints > 0 ? totalIntensity / activePoints * 1000 : 0;

        let totalStress = 0;
        for (let i = 0; i < resolution; i++) {
            for (let j = 0; j < resolution; j++) {
                if (this.crystalPoints[i][j].inCrystal) {
                    totalStress += this.stressField[i][j];
                }
            }
        }
        this.currentStress = (totalStress / activePoints) * 100;
        this.avgTrapFill = ((shallowTotal + mediumTotal + deepTotal) / activePoints / 3) * 100;

        this.trapStats = {
            shallow: (shallowTotal / activePoints) * 100,
            medium: (mediumTotal / activePoints) * 100,
            deep: (deepTotal / activePoints) * 100
        };

        this.intensityStats = {
            values: intensityValues,
            mean: intensityValues.reduce((a, b) => a + b, 0) / intensityValues.length * 1000,
            max: Math.max(...intensityValues) * 1000,
            min: Math.min(...intensityValues) * 1000,
            spectrum: {
                shallow: this.trapStats.shallow,
                medium: this.trapStats.medium,
                deep: this.trapStats.deep
            }
        };

        this.stressStats = {
            values: stressValues,
            mean: stressValues.reduce((a, b) => a + b, 0) / stressValues.length * 100,
            max: Math.max(...stressValues) * 100,
            min: Math.min(...stressValues) * 100,
            std: Math.sqrt(stressValues.reduce((sum, val) => sum + Math.pow(val - stressValues.reduce((a, b) => a + b, 0) / stressValues.length, 2), 0) / stressValues.length) * 100
        };

        this.updateStatusDisplay();
    }

    calculateMultiExponentialDecay(trapFill, decayConstants) {
        const fastComponent = trapFill * 0.5 * (1 - Math.exp(-decayConstants.fast));
        const mediumComponent = trapFill * 0.35 * (1 - Math.exp(-decayConstants.medium));
        const slowComponent = trapFill * 0.15 * (1 - Math.exp(-decayConstants.slow));
        return fastComponent + mediumComponent + slowComponent;
    }

    calculateIonizationEnhancement(stress) {
        const threshold = this.params.ionizationThreshold;
        const coupling = this.params.stressCoupling;
        const normalizedStress = stress / threshold;

        const baseEnhancement = 1 + coupling * Math.pow(normalizedStress, 1.5);

        return {
            shallow: baseEnhancement * (1.2 + 0.8 * (1 - Math.exp(-normalizedStress * 3))),
            medium: baseEnhancement * 1.0,
            deep: baseEnhancement * (0.3 + 0.7 * (1 - Math.exp(-Math.max(0, normalizedStress - 1) * 2)))
        };
    }

    calculateHalfLifeEstimate() {
        const shallowHalfLife = Math.log(2) / 0.3;
        const mediumHalfLife = Math.log(2) / 0.1;
        const deepHalfLife = Math.log(2) / 0.02;

        const weightedHalfLife =
            (this.trapStats.shallow * shallowHalfLife +
             this.trapStats.medium * mediumHalfLife +
             this.trapStats.deep * deepHalfLife) /
            (this.trapStats.shallow + this.trapStats.medium + this.trapStats.deep + 0.001);

        return weightedHalfLife.toFixed(2);
    }

    calculateDurationEstimate() {
        const decayFactor = 5;
        const shallowDuration = Math.log(100) / 0.3 * decayFactor;
        const mediumDuration = Math.log(100) / 0.1 * decayFactor;
        const deepDuration = Math.log(100) / 0.02 * decayFactor;

        const weightedDuration =
            (this.trapStats.shallow * shallowDuration +
             this.trapStats.medium * mediumDuration +
             this.trapStats.deep * deepDuration) /
            (this.trapStats.shallow + this.trapStats.medium + this.trapStats.deep + 0.001);

        return weightedDuration.toFixed(0);
    }

    updateStatusDisplay() {
        document.getElementById('currentStress').textContent = this.currentStress.toFixed(2) + ' MPa';
        document.getElementById('lightIntensity').textContent = this.currentLightIntensity.toFixed(2) + ' cd/m²';
        document.getElementById('trapFill').textContent = this.avgTrapFill.toFixed(1) + '%';

        const shallowBar = document.getElementById('shallowBar');
        const mediumBar = document.getElementById('mediumBar');
        const deepBar = document.getElementById('deepBar');
        const shallowPercent = document.getElementById('shallowPercent');
        const mediumPercent = document.getElementById('mediumPercent');
        const deepPercent = document.getElementById('deepPercent');

        if (shallowBar) shallowBar.style.width = Math.min(this.trapStats.shallow, 100) + '%';
        if (mediumBar) mediumBar.style.width = Math.min(this.trapStats.medium, 100) + '%';
        if (deepBar) deepBar.style.width = Math.min(this.trapStats.deep, 100) + '%';

        if (shallowPercent) shallowPercent.textContent = this.trapStats.shallow.toFixed(1) + '%';
        if (mediumPercent) mediumPercent.textContent = this.trapStats.medium.toFixed(1) + '%';
        if (deepPercent) deepPercent.textContent = this.trapStats.deep.toFixed(1) + '%';
    }

    render() {
        this.ctx.fillStyle = '#0a0a1a';
        this.ctx.fillRect(0, 0, this.width, this.height);

        const resolution = 30;
        const cellSize = this.width / resolution;

        for (let i = 0; i < resolution; i++) {
            for (let j = 0; j < resolution; j++) {
                const point = this.crystalPoints[i][j];

                if (point.inCrystal) {
                    const stress = this.stressField[i][j];
                    const emission = this.lightEmission[i][j];

                    const baseColor = this.getStressColor(stress);
                    const emissionColor = this.getSpectralEmissionColor(emission);

                    const r = Math.min(255, baseColor.r + emissionColor.r);
                    const g = Math.min(255, baseColor.g + emissionColor.g);
                    const b = Math.min(255, baseColor.b + emissionColor.b);

                    this.ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
                    this.ctx.fillRect(point.x - cellSize / 2, point.y - cellSize / 2, cellSize + 1, cellSize + 1);

                    if (emission.total > 0.1) {
                        this.drawGlow(point.x, point.y, emission);
                    }
                }
            }
        }

        this.drawCrystalBorder();
    }

    getStressColor(stress) {
        const normalized = Math.min(stress * 3, 1);
        return {
            r: Math.floor(normalized * 80),
            g: Math.floor(normalized * 60),
            b: Math.floor(60 + normalized * 40)
        };
    }

    getSpectralEmissionColor(emission) {
        const shallowWeight = emission.shallow / (emission.total + 0.001);
        const mediumWeight = emission.medium / (emission.total + 0.001);
        const deepWeight = emission.deep / (emission.total + 0.001);

        const intensity = Math.min(emission.total * 2, 1);

        return {
            r: Math.floor(intensity * (shallowWeight * 0 + mediumWeight * 0 + deepWeight * 255)),
            g: Math.floor(intensity * (shallowWeight * 191 + mediumWeight * 255 + deepWeight * 107)),
            b: Math.floor(intensity * (shallowWeight * 255 + mediumWeight * 127 + deepWeight * 107))
        };
    }

    drawGlow(x, y, emission) {
        const glowSize = emission.total * 25;
        const gradient = this.ctx.createRadialGradient(x, y, 0, x, y, glowSize);

        const shallowWeight = emission.shallow / (emission.total + 0.001);
        const mediumWeight = emission.medium / (emission.total + 0.001);
        const deepWeight = emission.deep / (emission.total + 0.001);

        const r = Math.floor(shallowWeight * 0 + mediumWeight * 0 + deepWeight * 255);
        const g = Math.floor(shallowWeight * 191 + mediumWeight * 255 + deepWeight * 107);
        const b = Math.floor(shallowWeight * 255 + mediumWeight * 127 + deepWeight * 107);

        gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(0.6, emission.total * 0.5)})`);
        gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(x, y, glowSize, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawCrystalBorder() {
        const centerX = this.width / 2;
        const centerY = this.height / 2;
        const radius = 180;

        this.ctx.strokeStyle = 'rgba(79, 195, 247, 0.5)';
        this.ctx.lineWidth = 2;

        this.ctx.beginPath();
        for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
            const r = radius * (0.9 + 0.1 * Math.sin(angle * 3));
            const x = centerX + r * Math.cos(angle);
            const y = centerY + r * Math.sin(angle);
            if (angle === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }
        }
        this.ctx.closePath();
        this.ctx.stroke();
    }

    animate() {
        this.calculateLightEmission();
        this.render();
        requestAnimationFrame(() => this.animate());
    }

    async saveParams() {
        try {
            const response = await fetch('http://localhost:3000/api/mechanics-params', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: '参数配置 ' + new Date().toLocaleString(),
                    piezoelectric_coefficient: this.params.piezoelectricCoefficient,
                    trap_density: this.params.trapDensity,
                    release_rate: this.params.releaseRate,
                    quantum_efficiency: this.params.quantumEfficiency,
                    stress_coupling: this.params.stressCoupling
                })
            });
            const result = await response.json();
            if (result.success) {
                alert('参数保存成功！');
            }
        } catch (error) {
            console.error('保存参数失败:', error);
            alert('保存失败，请确保后端服务器已启动');
        }
    }

    async takeSnapshot() {
        const emissionPattern = [];
        const resolution = 30;
        const stressValues = [];
        const emissionValues = [];

        for (let i = 0; i < resolution; i++) {
            for (let j = 0; j < resolution; j++) {
                if (this.crystalPoints[i][j].inCrystal) {
                    const stress = this.stressField[i][j];
                    const emission = this.lightEmission[i][j];

                    emissionPattern.push({
                        i, j,
                        stress: stress,
                        emission: emission.total,
                        emission_spectrum: {
                            shallow: emission.shallow,
                            medium: emission.medium,
                            deep: emission.deep
                        }
                    });

                    stressValues.push(stress);
                    emissionValues.push(emission.total);
                }
            }
        }

        const mean = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
        const variance = (arr, m) => arr.reduce((a, b) => a + Math.pow(b - m, 2), 0) / arr.length;
        const quantile = (arr, q) => {
            const sorted = [...arr].sort((a, b) => a - b);
            const pos = (sorted.length - 1) * q;
            const base = Math.floor(pos);
            const rest = pos - base;
            if (sorted[base + 1] !== undefined) {
                return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
            } else {
                return sorted[base];
            }
        };

        const meanStress = mean(stressValues);
        const meanEmission = mean(emissionValues);
        const stats = {
            stress: {
                mean: meanStress,
                max: Math.max(...stressValues),
                min: Math.min(...stressValues),
                variance: variance(stressValues, meanStress),
                q25: quantile(stressValues, 0.25),
                q50: quantile(stressValues, 0.5),
                q75: quantile(stressValues, 0.75)
            },
            emission: {
                mean: meanEmission,
                max: Math.max(...emissionValues),
                min: Math.min(...emissionValues),
                variance: variance(emissionValues, meanEmission),
                q25: quantile(emissionValues, 0.25),
                q50: quantile(emissionValues, 0.5),
                q75: quantile(emissionValues, 0.75),
                spectrum: {
                    shallow_mean: mean(emissionPattern.map(e => e.emission_spectrum.shallow)),
                    medium_mean: mean(emissionPattern.map(e => e.emission_spectrum.medium)),
                    deep_mean: mean(emissionPattern.map(e => e.emission_spectrum.deep))
                }
            },
            hotspot_count: emissionValues.filter(e => e > 0.5).length,
            uniformity: 1 - Math.sqrt(variance(emissionValues, meanEmission)) / (meanEmission + 0.001),
            trap_distribution: {
                shallow: this.trapStats.shallow,
                medium: this.trapStats.medium,
                deep: this.trapStats.deep
            },
            coupling_params: {
                stress_coupling: this.params.stressCoupling,
                ionization_threshold: this.params.ionizationThreshold
            }
        };

        try {
            const response = await fetch('http://localhost:3000/api/light-snapshots', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    stress_x: this.currentStress,
                    stress_y: this.currentStress * 0.5,
                    stress_z: this.currentStress * 0.3,
                    stress_max: this.stressStats.max,
                    stress_mean: this.stressStats.mean,
                    stress_std: this.stressStats.std,
                    light_intensity: this.currentLightIntensity,
                    intensity_max: this.intensityStats.max,
                    intensity_mean: this.intensityStats.mean,
                    intensity_std: this.intensityStats.values ? 
                        Math.sqrt(this.intensityStats.values.reduce((sum, val) => sum + Math.pow(val - this.intensityStats.mean / 1000, 2), 0) / this.intensityStats.values.length) * 1000 : 0,
                    intensity_spectrum_shallow: this.trapStats.shallow,
                    intensity_spectrum_medium: this.trapStats.medium,
                    intensity_spectrum_deep: this.trapStats.deep,
                    trap_fill_shallow: this.trapStats.shallow,
                    trap_fill_medium: this.trapStats.medium,
                    trap_fill_deep: this.trapStats.deep,
                    afterglow_half_life: this.calculateHalfLifeEstimate(),
                    afterglow_duration: this.calculateDurationEstimate(),
                    emission_pattern: emissionPattern,
                    quantitative_stats: stats,
                    metadata: {
                        version: '1.0.0',
                        simulation_type: 'triboluminescence_coupled',
                        timestamp: new Date().toISOString()
                    }
                })
            });
            const result = await response.json();
            if (result.success) {
                alert('快照保存成功！\n' +
                    `平均光强: ${stats.emission.mean.toFixed(3)}\n` +
                    `光谱比例 - 浅:${(stats.emission.spectrum.shallow_mean / meanEmission * 100).toFixed(1)}% ` +
                    `中:${(stats.emission.spectrum.medium_mean / meanEmission * 100).toFixed(1)}% ` +
                    `深:${(stats.emission.spectrum.deep_mean / meanEmission * 100).toFixed(1)}%`);
                this.loadSnapshots();
            }
        } catch (error) {
            console.error('保存快照失败:', error);
            alert('保存失败，请确保后端服务器已启动');
        }
    }

    async loadSnapshots() {
        try {
            const response = await fetch('http://localhost:3000/api/light-snapshots?limit=20');
            const result = await response.json();
            if (result.success) {
                const snapshotList = document.getElementById('snapshotList');
                if (result.data.length === 0) {
                    snapshotList.innerHTML = '<div class="snapshot-item">暂无快照</div>';
                } else {
                    snapshotList.innerHTML = result.data.map(snapshot => {
                        const stats = snapshot.quantitative_stats;
                        return `
                        <div class="snapshot-item">
                            <div><strong>${new Date(snapshot.timestamp).toLocaleString()}</strong></div>
                            <div>平均应力: ${snapshot.stress_x.toFixed(2)} MPa</div>
                            <div>平均光强: ${snapshot.light_intensity.toFixed(2)} cd/m²</div>
                            ${stats ? `
                            <div style="margin-top: 4px; padding-top: 4px; border-top: 1px solid rgba(255,255,255,0.2); font-size: 11px;">
                                <div>光谱分布: 浅 ${((stats.emission.spectrum.shallow_mean / (stats.emission.mean + 0.001)) * 100).toFixed(0)}% / 
                                      中 ${((stats.emission.spectrum.medium_mean / (stats.emission.mean + 0.001)) * 100).toFixed(0)}% / 
                                      深 ${((stats.emission.spectrum.deep_mean / (stats.emission.mean + 0.001)) * 100).toFixed(0)}%</div>
                                <div>热点数量: ${stats.hotspot_count} | 均匀度: ${(stats.uniformity * 100).toFixed(1)}%</div>
                            </div>
                            ` : ''}
                        </div>
                    `}).join('');
                }
            }
        } catch (error) {
            console.error('加载快照失败:', error);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new TriboluminescenceSimulation();
});
