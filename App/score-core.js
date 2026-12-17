(function (root) {
    'use strict';

    const MODES = Object.freeze(['random', 'mic', 'audience', 'mixed']);
    // Aleatorio e so tempero declarado no misto; o peso maior fica nas fontes reais.
    const DEFAULT_WEIGHTS = Object.freeze({ mic: 35, audience: 60, random: 5 });
    const DIFFICULTY_SHIFT = Object.freeze({ super_easy: 12, very_easy: 8, easy: 4, normal: 0, hard: -8 });

    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const finite = value => Number.isFinite(Number(value));
    const round = value => Math.round(clamp(Number(value) || 0, 0, 100));
    // Interpolacao linear entre pontos [x, y] crescentes em x.
    function ramp(value, points) {
        if (value <= points[0][0]) return points[0][1];
        for (let i = 1; i < points.length; i++) {
            if (value <= points[i][0]) {
                const [x0, y0] = points[i - 1]; const [x1, y1] = points[i];
                return y0 + (y1 - y0) * ((value - x0) / (x1 - x0));
            }
        }
        return points[points.length - 1][1];
    }
    function percentile(sorted, p) {
        if (!sorted.length) return null;
        const index = clamp(Math.floor(p * sorted.length), 0, sorted.length - 1);
        return sorted[index];
    }
    const median = values => percentile([...values].sort((a, b) => a - b), 0.5);

    function normalizeSettings(input = {}) {
        const mode = MODES.includes(input.scoreMode) ? input.scoreMode : 'mic';
        const rawMinimum = Number(input.minRandomScore);
        const minRandomScore = clamp(Math.round(Number.isFinite(rawMinimum) ? rawMinimum : 75), 0, 100);
        const source = input.scoreWeights || {};
        const scoreWeights = {
            mic: clamp(Math.round(Number(source.mic) || 0), 0, 100),
            audience: clamp(Math.round(Number(source.audience) || 0), 0, 100),
            random: clamp(Math.round(Number(source.random) || 0), 0, 100)
        };
        if (scoreWeights.mic + scoreWeights.audience + scoreWeights.random !== 100) {
            Object.assign(scoreWeights, DEFAULT_WEIGHTS);
        }
        const difficulty = Object.prototype.hasOwnProperty.call(DIFFICULTY_SHIFT, input.difficulty) ? input.difficulty : 'normal';
        return { scoreMode: mode, minRandomScore, scoreWeights, difficulty, enableScore: input.enableScore !== false };
    }

    function randomScore(minimum, randomValue = Math.random()) {
        const min = clamp(Math.round(Number(minimum) || 0), 0, 100);
        const roll = clamp(Number(randomValue) || 0, 0, 0.999999999);
        return min + Math.floor(roll * (101 - min));
    }

    function audienceScore(votes) {
        const valid = Object.values(votes || {}).map(vote => Number(vote?.stars))
            .filter(stars => Number.isFinite(stars) && stars >= 1 && stars <= 5);
        if (!valid.length) return { available: false, score: null, voteCount: 0 };
        const average = valid.reduce((sum, stars) => sum + stars, 0) / valid.length;
        return { available: true, score: Math.round((average / 5) * 100), voteCount: valid.length };
    }

    /*
     * Analise de apresentacao a partir de quadros agregados do microfone
     * (~10/s): { rmsDb, peak, voiceRatio, pitchHz, clarity }.
     * Mede presenca, energia, estabilidade e dinamica. NAO mede acerto de
     * melodia: nao existe referencia da musica aqui.
     */
    function analyzePerformance(frames, options = {}) {
        const list = (Array.isArray(frames) ? frames : []).filter(frame => frame && finite(frame.rmsDb));
        const difficulty = Object.prototype.hasOwnProperty.call(DIFFICULTY_SHIFT, options.difficulty) ? options.difficulty : 'normal';
        if (list.length < 30) { // menos de ~3s de captura: fonte indisponivel, nao zero punitivo
            return { available: false, score: null, components: null, frameCount: list.length, reason: 'insufficient-samples' };
        }
        const levels = list.map(frame => Number(frame.rmsDb)).sort((a, b) => a - b);
        const noiseFloorDb = percentile(levels, 0.1);
        // Limiar de presenca: acima do ruido de fundo, com teto para nao punir
        // quem canta a musica inteira (o "ruido" viraria a propria voz) e piso
        // para vazamento fraco do playback nao contar como canto.
        const presenceDb = clamp(noiseFloorDb + 9, -46, -36);
        const isActive = frame => Number(frame.rmsDb) >= presenceDb && Number(frame.voiceRatio ?? 1) >= 0.32;
        const active = list.filter(isActive);
        const activeRatio = active.length / list.length;

        // Presenca: pausas naturais nao punem; cantar ~metade do tempo ja e otimo.
        const presence = ramp(activeRatio, [[0, 0], [0.08, 35], [0.2, 62], [0.35, 82], [0.5, 94], [0.65, 100]]);
        // Energia: mediana do trecho cantado; cantar baixo mas constante vale bem,
        // gritar nao ganha mais que cantar firme (satura e depois cai um pouco).
        const activeLevels = active.map(frame => Number(frame.rmsDb));
        const energy = active.length
            ? ramp(median(activeLevels), [[-46, 30], [-40, 58], [-34, 80], [-28, 94], [-22, 100], [-14, 92]])
            : 0;
        // Dinamica: variacao de volume dentro do canto (fraseado x monotonia/grito constante).
        let dynamics = 0;
        if (activeLevels.length >= 20) {
            const sorted = [...activeLevels].sort((a, b) => a - b);
            const spread = percentile(sorted, 0.75) - percentile(sorted, 0.25);
            dynamics = ramp(spread, [[0, 35], [2, 55], [4, 78], [7, 95], [11, 100], [16, 88]]);
        }
        // Estabilidade: voz detectavel e pitch consistente, sem julgar a nota cantada.
        const voiced = active.filter(frame => finite(frame.pitchHz) && Number(frame.pitchHz) >= 65 && Number(frame.pitchHz) <= 800 && Number(frame.clarity) >= 0.6);
        let stability = 0;
        if (active.length) {
            const voicedRatio = voiced.length / active.length;
            const clarity = voiced.length ? median(voiced.map(frame => Number(frame.clarity))) : 0;
            let erratic = 0; let transitions = 0;
            for (let i = 1; i < list.length; i++) {
                const prev = list[i - 1]; const current = list[i];
                if (!isActive(prev) || !isActive(current)) continue;
                if (!(Number(prev.clarity) >= 0.6 && Number(current.clarity) >= 0.6)) continue;
                if (!(Number(prev.pitchHz) > 0 && Number(current.pitchHz) > 0)) continue;
                transitions++;
                const semitones = Math.abs(12 * Math.log2(Number(current.pitchHz) / Number(prev.pitchHz)));
                if (semitones > 12) erratic++;
            }
            const erraticRatio = transitions ? erratic / transitions : 0;
            stability = clamp(
                ramp(voicedRatio, [[0, 10], [0.3, 45], [0.55, 72], [0.8, 92], [1, 100]]) * 0.65
                + ramp(clarity, [[0.6, 55], [0.75, 78], [0.9, 96], [1, 100]]) * 0.35
                - ramp(erraticRatio, [[0, 0], [0.05, 4], [0.15, 12], [0.3, 22]]),
                0, 100);
        }
        // Saturacao: pico colado no teto com frequencia custa um pouco.
        const clipRatio = list.filter(frame => Number(frame.peak) >= 0.985).length / list.length;
        const clippingPenalty = ramp(clipRatio, [[0, 0], [0.02, 2], [0.08, 7], [0.2, 14], [0.4, 20]]);

        const raw = presence * 0.4 + energy * 0.25 + stability * 0.25 + dynamics * 0.1 - clippingPenalty;
        // Curva de festa: quem cantou de verdade nao sai humilhado; silencio nao e premiado.
        const score = round(25 + clamp(raw, 0, 100) * 0.72 + DIFFICULTY_SHIFT[difficulty]);
        return {
            available: true,
            score,
            frameCount: list.length,
            activeRatio: Math.round(activeRatio * 1000) / 1000,
            noiseFloorDb: Math.round(noiseFloorDb * 10) / 10,
            presenceDb: Math.round(presenceDb * 10) / 10,
            components: {
                presence: round(presence),
                energy: round(energy),
                stability: round(stability),
                dynamics: round(dynamics),
                clippingPenalty: round(clippingPenalty)
            }
        };
    }

    const COMPONENT_LABELS = Object.freeze({
        presence: 'Presença', energy: 'Energia', stability: 'Estabilidade', dynamics: 'Dinâmica',
        audience: 'Plateia', random: 'Sorte da festa', mic: 'Microfone'
    });

    function calculate(input = {}) {
        const settings = normalizeSettings(input.settings);
        const audience = audienceScore(input.votes);
        const random = randomScore(settings.minRandomScore, input.randomValue);
        const micAvailable = input.micAvailable === true && finite(input.micScore);
        const mic = micAvailable ? clamp(Math.round(Number(input.micScore)), 0, 100) : null;
        const meta = {
            mode: settings.scoreMode, voteCount: audience.voteCount, fallback: false, sources: {},
            components: micAvailable && input.micComponents ? { ...input.micComponents } : null,
            explanation: []
        };
        const explain = (key, value, weight) => meta.explanation.push({ key, label: COMPONENT_LABELS[key] || key, value, weight });
        const micExplanation = weight => {
            if (!meta.components) { explain('mic', mic, weight); return; }
            for (const key of ['presence', 'energy', 'stability', 'dynamics']) {
                if (finite(meta.components[key])) explain(key, round(meta.components[key]), null);
            }
        };

        if (settings.scoreMode === 'random') {
            meta.source = 'random'; meta.sources.random = 100; explain('random', random, 100);
            return { score: random, meta };
        }
        if (settings.scoreMode === 'mic') {
            if (micAvailable) {
                meta.source = 'mic'; meta.sources.mic = 100; micExplanation(100);
                return { score: mic, meta };
            }
            meta.fallback = true;
            if (audience.available) {
                meta.source = 'fallback-audience'; meta.sources.audience = 100; explain('audience', audience.score, 100);
                return { score: audience.score, meta };
            }
            meta.source = 'fallback-random'; meta.sources.random = 100; explain('random', random, 100);
            return { score: random, meta };
        }
        if (settings.scoreMode === 'audience') {
            if (audience.available) {
                meta.source = 'audience'; meta.sources.audience = 100; explain('audience', audience.score, 100);
                return { score: audience.score, meta };
            }
            meta.fallback = true;
            if (micAvailable) {
                meta.source = 'fallback-mic'; meta.sources.mic = 100; micExplanation(100);
                return { score: mic, meta };
            }
            meta.source = 'fallback-random'; meta.sources.random = 100; explain('random', random, 100);
            return { score: random, meta };
        }

        const values = { mic, audience: audience.score, random };
        const available = { mic: micAvailable, audience: audience.available, random: true };
        const active = Object.entries(settings.scoreWeights)
            .filter(([key, weight]) => weight > 0 && available[key]);
        const totalWeight = active.reduce((sum, [, weight]) => sum + weight, 0);
        if (!totalWeight) {
            meta.source = 'fallback-random'; meta.fallback = true; meta.sources.random = 100; explain('random', random, 100);
            return { score: random, meta };
        }
        let total = 0;
        for (const [key, weight] of active) {
            const normalizedWeight = weight / totalWeight;
            total += values[key] * normalizedWeight;
            meta.sources[key] = Math.round(normalizedWeight * 10000) / 100;
            if (key === 'mic') micExplanation(meta.sources[key]);
            else explain(key, values[key], meta.sources[key]);
        }
        meta.fallback = active.length < Object.values(settings.scoreWeights).filter(weight => weight > 0).length;
        meta.source = meta.fallback && active.length === 1 && active[0][0] === 'random' ? 'fallback-random' : 'mixed';
        return { score: clamp(Math.round(total), 0, 100), meta };
    }

    const api = { MODES, DEFAULT_WEIGHTS, DIFFICULTY_SHIFT, COMPONENT_LABELS, normalizeSettings, randomScore, audienceScore, analyzePerformance, calculate };
    root.ScoreCore = api;
    if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
