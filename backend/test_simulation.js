const { Low } = require('lowdb');
const { JSONFile } = require('lowdb/node');
const path = require('path');

class TriboluminescenceCouplingTest {
    constructor() {
        this.params = {
            piezoelectricCoefficient: 2.5,
            trapDensity: 1.5,
            releaseRate: 0.8,
            quantumEfficiency: 0.6,
            stressCoupling: 0.5,
            ionizationThreshold: 2.0
        };
        this.RESOLUTION = 30;
        this.stressField = [];
        this.trapFill = { shallow: [], medium: [], deep: [] };
        this.lightEmission = [];
        this.testResults = {};
        
        this.initFields();
    }

    initFields() {
        for (let i = 0; i < this.RESOLUTION; i++) {
            this.stressField[i] = [];
            this.trapFill.shallow[i] = [];
            this.trapFill.medium[i] = [];
            this.trapFill.deep[i] = [];
            for (let j = 0; j < this.RESOLUTION; j++) {
                const distFromCenter = Math.sqrt(
                    Math.pow((i / this.RESOLUTION - 0.5) * 2, 2) +
                    Math.pow((j / this.RESOLUTION - 0.5) * 2, 2)
                );
                const inCrystal = distFromCenter <= 1;
                this.stressField[i][j] = inCrystal ? 0 : -1;
                this.trapFill.shallow[i][j] = 0;
                this.trapFill.medium[i][j] = 0;
                this.trapFill.deep[i][j] = 0;
            }
        }
    }

    applyUniformStress(magnitude) {
        const MAX_STRESS = 5.0;
        const couplingStrength = this.params.stressCoupling;
        
        for (let i = 0; i < this.RESOLUTION; i++) {
            for (let j = 0; j < this.RESOLUTION; j++) {
                if (this.stressField[i][j] >= 0) {
                    this.stressField[i][j] = Math.min(
                        this.stressField[i][j] + magnitude * this.params.piezoelectricCoefficient * 0.1,
                        MAX_STRESS
                    );
                    
                    const currentStress = this.stressField[i][j];
                    const captureCrossSection = 1 + couplingStrength * currentStress;
                    const baseFill = this.params.trapDensity * 0.05 * captureCrossSection;
                    
                    this.trapFill.shallow[i][j] = Math.min(this.trapFill.shallow[i][j] + baseFill * 0.5, 1);
                    this.trapFill.medium[i][j] = Math.min(this.trapFill.medium[i][j] + baseFill * 0.35, 1);
                    this.trapFill.deep[i][j] = Math.min(this.trapFill.deep[i][j] + baseFill * 0.15, 1);
                }
            }
        }
    }

    calculateIonizationEnhancement(stress) {
        const threshold = this.params.ionizationThreshold;
        const coupling = this.params.stressCoupling;
        const baseEnhancement = 1 + coupling * (stress / threshold);
        
        return {
            shallow: baseEnhancement * 1.5,
            medium: baseEnhancement * 1.0,
            deep: baseEnhancement * 0.5 + Math.max(0, (stress - threshold) * 0.3)
        };
    }

    calculateLightEmissionStep() {
        const MAX_INTENSITY = 2.0;
        let totalIntensity = 0;
        let activePoints = 0;
        let shallowEmission = 0, mediumEmission = 0, deepEmission = 0;

        for (let i = 0; i < this.RESOLUTION; i++) {
            for (let j = 0; j < this.RESOLUTION; j++) {
                if (this.stressField[i][j] < 0) continue;

                const currentStress = this.stressField[i][j];
                const ionizationEnhancement = this.calculateIonizationEnhancement(currentStress);

                const shallowRelease = this.trapFill.shallow[i][j] * this.params.releaseRate * 0.08 * ionizationEnhancement.shallow;
                const mediumRelease = this.trapFill.medium[i][j] * this.params.releaseRate * 0.05 * ionizationEnhancement.medium;
                const deepRelease = this.trapFill.deep[i][j] * this.params.releaseRate * 0.02 * ionizationEnhancement.deep;

                const energyToLight = (release, depth) => {
                    const raw = release * this.params.quantumEfficiency * currentStress * depth * 3;
                    return MAX_INTENSITY * (1 - Math.exp(-raw / MAX_INTENSITY));
                };

                const sEm = energyToLight(shallowRelease, 0.3);
                const mEm = energyToLight(mediumRelease, 0.6);
                const dEm = energyToLight(deepRelease, 1.0);

                shallowEmission += sEm;
                mediumEmission += mEm;
                deepEmission += dEm;
                totalIntensity += sEm + mEm + dEm;

                this.trapFill.shallow[i][j] -= shallowRelease;
                this.trapFill.medium[i][j] -= mediumRelease;
                this.trapFill.deep[i][j] -= deepRelease;
                this.trapFill.shallow[i][j] = Math.max(this.trapFill.shallow[i][j], 0);
                this.trapFill.medium[i][j] = Math.max(this.trapFill.medium[i][j], 0);
                this.trapFill.deep[i][j] = Math.max(this.trapFill.deep[i][j], 0);

                this.stressField[i][j] *= 0.98;
                activePoints++;
            }
        }

        return {
            total: totalIntensity / activePoints * 1000,
            shallow: shallowEmission / activePoints * 1000,
            medium: mediumEmission / activePoints * 1000,
            deep: deepEmission / activePoints * 1000
        };
    }

    testStressCaptureCoupling() {
        console.log('\n========== 测试1: 应力-捕获截面耦合验证 ==========');
        const couplingValues = [0, 0.5, 1.0, 1.5, 2.0];
        const results = [];

        for (const coupling of couplingValues) {
            this.initFields();
            this.params.stressCoupling = coupling;
            this.applyUniformStress(2.0);

            let shallowTotal = 0, mediumTotal = 0, deepTotal = 0;
            let activePoints = 0;

            for (let i = 0; i < this.RESOLUTION; i++) {
                for (let j = 0; j < this.RESOLUTION; j++) {
                    if (this.stressField[i][j] >= 0) {
                        shallowTotal += this.trapFill.shallow[i][j];
                        mediumTotal += this.trapFill.medium[i][j];
                        deepTotal += this.trapFill.deep[i][j];
                        activePoints++;
                    }
                }
            }

            const avgFill = (shallowTotal + mediumTotal + deepTotal) / (activePoints * 3) * 100;
            results.push({ coupling, avgFill, shallow: shallowTotal / activePoints * 100, medium: mediumTotal / activePoints * 100, deep: deepTotal / activePoints * 100 });
            console.log(`耦合强度 ${coupling.toFixed(1)} → 平均填充率: ${avgFill.toFixed(1)}%`);
        }

        const monotonic = results.every((r, i) => i === 0 || r.avgFill >= results[i - 1].avgFill * 0.95);
        console.log(`\n耦合效应验证: ${monotonic ? '✓ 通过' : '✗ 失败'}`);
        console.log(`结论: 耦合强度增加应导致陷阱填充率增加`);

        this.testResults.captureCoupling = { passed: monotonic, data: results };
        return monotonic;
    }

    testIonizationThreshold() {
        console.log('\n========== 测试2: 压致电离阈值验证 ==========');
        const stressLevels = [0.5, 1.0, 2.0, 3.0, 5.0];
        const results = [];

        for (const stress of stressLevels) {
            this.initFields();
            this.applyUniformStress(stress);
            
            let intensity = 0;
            for (let step = 0; step < 10; step++) {
                const emission = this.calculateLightEmissionStep();
                intensity += emission.total;
            }
            intensity /= 10;

            let deepRatio = 0;
            let activePoints = 0;
            for (let i = 0; i < this.RESOLUTION; i++) {
                for (let j = 0; j < this.RESOLUTION; j++) {
                    if (this.stressField[i][j] >= 0) {
                        deepRatio += this.trapFill.deep[i][j];
                        activePoints++;
                    }
                }
            }
            deepRatio = deepRatio / activePoints * 100;

            results.push({ stress, intensity, deepRatio });
            console.log(`应力 ${stress.toFixed(1)}MPa → 强度: ${intensity.toFixed(1)} cd/m², 深陷阱残留: ${deepRatio.toFixed(1)}%`);
        }

        const aboveThreshold = results.filter(r => r.stress >= 2.0);
        const belowThreshold = results.filter(r => r.stress < 2.0);
        
        const aboveIntensity = aboveThreshold.reduce((a, b) => a + b.intensity, 0) / aboveThreshold.length;
        const belowIntensity = belowThreshold.reduce((a, b) => a + b.intensity, 0) / belowThreshold.length;
        
        const thresholdEffect = aboveIntensity > belowIntensity * 1.5;
        console.log(`\n阈值效应验证: ${thresholdEffect ? '✓ 通过' : '✗ 失败'}`);
        console.log(`结论: 应力超过阈值时深陷阱电离应显著增强`);

        this.testResults.ionization = { passed: thresholdEffect, data: results };
        return thresholdEffect;
    }

    testTrapLevelSpectrum() {
        console.log('\n========== 测试3: 陷阱能级发光光谱分析 ==========');
        this.initFields();
        this.applyUniformStress(3.0);

        const spectrum = { shallow: 0, medium: 0, deep: 0 };
        let totalIntensity = 0;

        for (let step = 0; step < 20; step++) {
            const emission = this.calculateLightEmissionStep();
            spectrum.shallow += emission.shallow;
            spectrum.medium += emission.medium;
            spectrum.deep += emission.deep;
            totalIntensity += emission.total;
        }

        const shallowRatio = (spectrum.shallow / totalIntensity * 100).toFixed(1);
        const mediumRatio = (spectrum.medium / totalIntensity * 100).toFixed(1);
        const deepRatio = (spectrum.deep / totalIntensity * 100).toFixed(1);

        console.log(`光谱分布 - 浅陷阱: ${shallowRatio}%, 中陷阱: ${mediumRatio}%, 深陷阱: ${deepRatio}%`);

        const mediumDominant = spectrum.medium > spectrum.shallow && spectrum.medium > spectrum.deep;
        console.log(`中陷阱主导验证: ${mediumDominant ? '✓ 通过' : '✗ 失败'}`);

        this.testResults.spectrum = { 
            passed: mediumDominant, 
            ratios: { shallow: shallowRatio, medium: mediumRatio, deep: deepRatio }
        };
        return mediumDominant;
    }

    testTemporalDecay() {
        console.log('\n========== 测试4: 时间衰减特性验证 ==========');
        this.initFields();
        this.applyUniformStress(2.0);

        const decayCurve = [];
        for (let step = 0; step < 50; step++) {
            const emission = this.calculateLightEmissionStep();
            if (step % 5 === 0) {
                decayCurve.push({ step, intensity: emission.total });
                console.log(`步骤 ${step}: ${emission.total.toFixed(2)} cd/m²`);
            }
        }

        const halfLife = decayCurve.findIndex(d => d.intensity < decayCurve[0].intensity * 0.5);
        const properDecay = halfLife >= 1 && halfLife < 30;
        console.log(`\n半衰期验证: ${properDecay ? '✓ 通过' : '✗ 失败'} (半衰期: ${halfLife > 0 ? halfLife * 5 : '>50'} 步)`);

        this.testResults.decay = { passed: properDecay, decayCurve };
        return properDecay;
    }

    async testDatabaseStorage() {
        console.log('\n========== 测试5: 光谱数据存储验证 ==========');
        
        const dbPath = path.join(__dirname, 'db.json');
        const adapter = new JSONFile(dbPath);
        const db = new Low(adapter, { mechanics_params: [], light_snapshots: [] });
        await db.read();

        const testSnapshot = {
            stress_x: 123.45,
            stress_y: 61.73,
            stress_z: 37.04,
            light_intensity: 456.78,
            emission_pattern: [{ i: 0, j: 0, stress: 1.0, emission: 0.5, emission_spectrum: { shallow: 0.2, medium: 0.2, deep: 0.1 } }],
            quantitative_stats: {
                stress: { mean: 1.0, max: 1.0, min: 1.0, variance: 0 },
                emission: { mean: 0.5, max: 0.5, min: 0.5, variance: 0, spectrum: { shallow_mean: 0.2, medium_mean: 0.2, deep_mean: 0.1 } },
                hotspot_count: 1,
                uniformity: 0.95,
                trap_distribution: { shallow: 30, medium: 50, deep: 20 },
                coupling_params: { stress_coupling: 0.5, ionization_threshold: 2.0 }
            },
            timestamp: new Date().toISOString()
        };

        db.data.light_snapshots.push(testSnapshot);
        await db.write();
        console.log('测试数据写入完成');

        await db.read();
        const saved = db.data.light_snapshots.find(s => s.timestamp === testSnapshot.timestamp);

        const checks = [
            saved.quantitative_stats.emission.spectrum !== undefined,
            saved.quantitative_stats.trap_distribution !== undefined,
            saved.quantitative_stats.coupling_params !== undefined
        ];

        const allPassed = checks.every(c => c);
        console.log(`光谱数据存储: ${checks[0] ? '✓' : '✗'}`);
        console.log(`陷阱分布存储: ${checks[1] ? '✓' : '✗'}`);
        console.log(`耦合参数存储: ${checks[2] ? '✓' : '✗'}`);
        console.log(`存储验证: ${allPassed ? '全部通过 ✓' : '存在错误 ✗'}`);

        this.testResults.storage = { passed: allPassed, checks };
        return allPassed;
    }

    printSummary() {
        console.log('\n' + '='.repeat(70));
        console.log('                    应力-陷阱耦合测试总结报告');
        console.log('='.repeat(70));

        const tests = [
            { name: '应力-捕获截面耦合', result: this.testResults.captureCoupling },
            { name: '压致电离阈值效应', result: this.testResults.ionization },
            { name: '能级发光光谱分布', result: this.testResults.spectrum },
            { name: '发光时间衰减特性', result: this.testResults.decay },
            { name: '光谱数据持久化', result: this.testResults.storage }
        ];

        let totalPassed = 0;
        tests.forEach(test => {
            const passed = test.result.passed;
            if (passed) totalPassed++;
            console.log(`${passed ? '✅' : '❌'} ${test.name}`);
        });

        console.log('\n' + '-'.repeat(70));
        console.log(`通过: ${totalPassed}/${tests.length}`);
        console.log('='.repeat(70));

        return totalPassed === tests.length;
    }
}

async function runAllTests() {
    console.log('╔══════════════════════════════════════════════════════════════════╗');
    console.log('║              摩擦发光材料应力-陷阱耦合模型验证测试                   ║');
    console.log('╚══════════════════════════════════════════════════════════════════╝');

    const tester = new TriboluminescenceCouplingTest();
    
    tester.testStressCaptureCoupling();
    tester.testIonizationThreshold();
    tester.testTrapLevelSpectrum();
    tester.testTemporalDecay();
    await tester.testDatabaseStorage();
    
    const allPassed = tester.printSummary();
    
    process.exit(allPassed ? 0 : 1);
}

runAllTests();
