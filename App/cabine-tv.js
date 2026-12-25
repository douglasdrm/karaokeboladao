(() => {
    'use strict';

    const firebaseConfig = {
        apiKey: 'AIzaSyCnZ8hoE3NGNx2t490Yw12AxlCqVjSguig',
        authDomain: 'karaoke-party-online.firebaseapp.com',
        databaseURL: 'https://karaoke-party-online-default-rtdb.firebaseio.com',
        projectId: 'karaoke-party-online',
        storageBucket: 'karaoke-party-online.firebasestorage.app',
        messagingSenderId: '1059879567957',
        appId: '1:1059879567957:web:d4cb88563b39fe08934adc'
    };
    const CDN_BASE_URL = 'https://media.unodev.com.br/file/karaoke-midia/Musicas/';
    const SESSION_KEY = 'karaokeStandaloneTvSession';
    const INTRO_PHRASES = [
        'Atenção, porque agora o microfone tem dono: [Nome]!',
        'Pode abrir espaço que [Nome] chegou para cantar!',
        'O palco está pronto. Agora é com [Nome]!',
        'Preparem os ouvidos e o coração: chegou [Nome]!',
        'Senhoras e senhores... com vocês, [Nome]!',
        'Segura essa, porque [Nome] vem aí!',
        'A próxima música já tem protagonista: [Nome]!',
        'Pode preparar os aplausos: [Nome] está na área!'
    ];
    const SCORE_PHRASES = {
        low: ['A coragem valeu mais que a afinação!', 'O importante é que o microfone sobreviveu!', 'A próxima vem ainda melhor!'],
        medium: ['Você aqueceu a voz e a festa junto!', 'O palco gostou de você!', 'Mandou bem e deixou gostinho de bis!'],
        high: ['Arrasou! A plateia sentiu daqui!', 'Essa performance merece replay!', 'Cantou bonito e dominou o palco!'],
        max: ['Nota máxima! Zerou o karaokê!', 'Perfeição desbloqueada!', 'Cem pontos e o respeito da festa inteira!']
    };
    const AUDIO_DURATIONS = {
        'Chamada_1.mp3': 10449, 'Chamada_2.mp3': 3720, 'Aplausos.mp3': 3620,
        'Dando_nota.mp3': 12950, 'Nota_baixa.mp3': 3031, 'Nota_media.mp3': 4555,
        'Nota_alta.mp3': 1353, 'Nota_maxima.mp3': 11309
    };
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    const db = firebase.database();
    const functions = firebase.functions();

    const elements = {
        setup: document.getElementById('tvSetup'), loading: document.getElementById('tvLoading'),
        auth: document.getElementById('tvAuth'), connect: document.getElementById('tvConnect'),
        planGate: document.getElementById('tvPlanGate'), planTitle: document.getElementById('tvPlanTitle'),
        planText: document.getElementById('tvPlanText'), planQr: document.getElementById('tvPlanQr'),
        planRecheck: document.getElementById('tvPlanRecheck'), planError: document.getElementById('tvPlanError'),
        planBanner: document.getElementById('tvPlanBanner'), planOverlay: document.getElementById('tvPlanOverlay'),
        planOverlayTitle: document.getElementById('tvPlanOverlayTitle'), planOverlayText: document.getElementById('tvPlanOverlayText'),
        planOverlayQr: document.getElementById('tvPlanOverlayQr'), planOverlayRecheck: document.getElementById('tvPlanOverlayRecheck'),
        pairingBox: document.getElementById('tvPairingBox'), pairingQr: document.getElementById('tvPairingQr'),
        pairingStatus: document.getElementById('tvPairingStatus'), startPairing: document.getElementById('tvStartPairing'),
        stage: document.getElementById('tvStage'), logout: document.getElementById('tvLogout'),
        authError: document.getElementById('tvAuthError'), roomError: document.getElementById('tvRoomError'),
        partyInput: document.getElementById('tvPartyInput'), identity: document.getElementById('tvIdentity'),
        resumeCard: document.getElementById('tvResumeCard'), resumeName: document.getElementById('tvResumeName'),
        resumeMeta: document.getElementById('tvResumeMeta'), newPartyDivider: document.getElementById('tvNewPartyDivider'),
        video: document.getElementById('tvVideo'), youtube: document.getElementById('tvYoutubePlayer'), idle: document.getElementById('tvIdle'),
        idleEyebrow: document.getElementById('tvIdleEyebrow'), idleTitle: document.getElementById('tvIdleTitle'),
        idleDescription: document.getElementById('tvIdleDescription'), nowPlaying: document.getElementById('tvNowPlaying'),
        connection: document.getElementById('tvConnection'), partyName: document.getElementById('tvPartyName'),
        controllerStatus: document.getElementById('tvControllerStatus'), showAccess: document.getElementById('tvShowAccess'),
        roomLabel: document.getElementById('tvRoomLabel'), idleRoom: document.getElementById('tvIdleRoom'),
        qrCode: document.getElementById('tvQrCode'), djQrCode: document.getElementById('tvDjQrCode'),
        guestQrCompact: document.getElementById('tvGuestQrCompact'), guestRoomCode: document.getElementById('tvGuestRoomCode'),
        playbackLabel: document.getElementById('tvPlaybackLabel'), songTitle: document.getElementById('tvSongTitle'),
        singer: document.getElementById('tvSinger'), artist: document.getElementById('tvSongArtist'),
        singerIntro: document.getElementById('tvSingerIntro'), introLead: document.getElementById('tvIntroLead'),
        introSinger: document.getElementById('tvIntroSinger'), introTrail: document.getElementById('tvIntroTrail'),
        queuePanel: document.getElementById('tvQueuePanel'), queue: document.getElementById('tvQueue'),
        score: document.getElementById('tvScore'), scoreValue: document.getElementById('tvScoreValue'),
        scoreLabel: document.getElementById('tvScoreLabel'), scoreSinger: document.getElementById('tvScoreSinger'),
        scorePhrase: document.getElementById('tvScorePhrase'), scoreBreakdown: document.getElementById('tvScoreBreakdown'), ranking: document.getElementById('tvRanking'),
        rankingList: document.getElementById('tvRankingList'), rankingTicker: document.getElementById('tvRankingTicker'),
        rankingLeader: document.getElementById('tvRankingLeader'), rankingLeaderScore: document.getElementById('tvRankingLeaderScore'),
        reactionLayer: document.getElementById('tvReactionLayer'), youtubeRequests: document.getElementById('tvYoutubeRequests'),
        youtubeRequestsList: document.getElementById('tvYoutubeRequestsList'), youtubeApproval: document.getElementById('tvYoutubeApproval'),
        progress: document.querySelector('#tvProgress span'),
        startPlayback: document.getElementById('tvStartPlayback'), sound: document.getElementById('tvSound'),
        soundLabel: document.getElementById('tvSoundLabel'), showAccessLabel: document.getElementById('tvShowAccessLabel'),
        fullscreen: document.getElementById('tvFullscreen'), fullscreenLabel: document.getElementById('tvFullscreenLabel')
    };

    let currentUser = null;
    let currentHostUid = '';
    let currentHostName = '';
    let currentRoom = '';
    let currentPartyName = '';
    let roomRef = null;
    let queue = [];
    let processedRequestKeys = new Set();
    let catalog = [];
    let currentSongId = '';
    let soundEnabled = true;
    let volume = .7;
    let commandQuery = null;
    let commandHandler = null;
    let requestRef = null;
    let requestHandler = null;
    let toolbarTimer = null;
    let accessTimer = null;
    let playbackGeneration = 0;
    let videoRetryCount = 0;
    let videoWatchdog = null;
    let startPlaybackMode = 'play';
    let videoFailureBusy = false;
    let lastTimePublish = 0;
    let suppressVideoEvents = false;
    let connectionRef = null;
    let connectionHandler = null;
    let controllerRef = null;
    let controllerHandler = null;
    let reactionsRef = null;
    let reactionHandler = null;
    let scoreShowing = false;
    let forcedScore = null;
    let transitionBusy = false;
    let transitionAudio = null;
    let transitionAudioFinish = null;
    let sessionRanking = [];
    let wakeLock = null;
    let pairingTimer = null;
    let activePairing = null;
    let pairedPartyStarting = false;
    let youtubeApprovalRequired = false;
    let youtubePlayer = null;
    let youtubeApiReady = false;
    let youtubeApiWaiters = [];
    let pendingYoutube = {};
    let youtubePendingRef = null;
    let youtubePendingHandler = null;
    let planAccess = null;
    let planTimer = null;
    let planBlocked = false;
    let planWarned5Min = false;
    let planSubRef = null;
    let planSubHandler = null;
    let planGateRef = null;
    let planGateHandler = null;
    let pendingPartyName = '';
    let roomGeneration = 0;
    let serverTimeOffset = 0;
    db.ref('.info/serverTimeOffset').on('value', snapshot => {
        const offset = Number(snapshot.val());
        if (Number.isFinite(offset)) serverTimeOffset = offset;
    });

    window.onYouTubeIframeAPIReady = () => {
        youtubeApiReady = true;
        youtubeApiWaiters.splice(0).forEach(resolve => resolve());
    };

    function youtubeId(value) {
        const raw = String(value || '').trim();
        if (/^[\w-]{11}$/.test(raw)) return raw;
        const candidate = /^(?:https?:)?\/\//i.test(raw)
            ? raw
            : /^(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\//i.test(raw)
                ? `https://${raw}`
                : raw;
        try {
            const url = new URL(candidate);
            const hostname = url.hostname.toLowerCase();
            let id = '';
            if (hostname === 'youtu.be') {
                id = url.pathname.split('/').filter(Boolean)[0] || '';
            } else if (/(^|\.)youtube(?:-nocookie)?\.com$/.test(hostname)) {
                id = url.searchParams.get('v')
                    || (url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})(?:[/?#]|$)/) || [])[1]
                    || '';
            }
            if (/^[\w-]{11}$/.test(id)) return id;
        } catch { /* Tenta o formato colado abaixo. */ }
        const match = raw.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})(?:[/?&#]|$)/i);
        return match ? match[1] : '';
    }

    async function fetchYoutubeMetadata(videoId, fallbackTitle = '') {
        let title = String(fallbackTitle || '').trim().slice(0, 120);
        let artist = 'YouTube';
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timeout = controller ? setTimeout(() => controller.abort(), 2500) : null;
        try {
            const response = await fetch(
                `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
                controller ? { signal: controller.signal } : undefined
            );
            if (response.ok) {
                const metadata = await response.json();
                title = String(metadata.title || title).slice(0, 120);
                artist = String(metadata.author_name || artist).slice(0, 100);
            }
        } catch (error) {
            console.info('Metadados do YouTube indisponíveis:', error);
        } finally {
            if (timeout) clearTimeout(timeout);
        }
        return { title: title || 'Pedido do YouTube', artist };
    }

    function isYoutube(item) { return item?.source === 'youtube' && /^[\w-]{11}$/.test(String(item.youtubeId || '')); }

    function youtubeEntry(request, requestKey = '') {
        const id = youtubeId(request.youtubeUrl) || String(request.youtubeId || '');
        if (!/^[\w-]{11}$/.test(id)) return null;
        return {
            id: `YT:${id}`, source: 'youtube', youtubeId: id, youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
            title: String(request.title || 'Vídeo do YouTube').slice(0, 120),
            artist: String(request.artist || 'YouTube').slice(0, 100),
            singer: request.singer, singerUid: request.singerUid || null,
            requesterUid: request.requesterUid || request.singerUid || null,
            requestKey, time: Number(request.timestamp) || Date.now()
        };
    }

    function readSession() {
        try {
            const value = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
            if (!value || !value.code || !value.uid || Date.now() - Number(value.updatedAt || 0) > 24 * 60 * 60 * 1000) return null;
            return value;
        } catch { return null; }
    }

    function saveSession(patch = {}) {
        if (!currentUser || !currentRoom) return;
        const state = {
            uid: currentUser.uid,
            code: currentRoom,
            name: currentPartyName || 'Minha festa',
            queue,
            processedRequestKeys: [...processedRequestKeys],
            currentSongId,
            currentTime: currentTime(),
            wasPlaying: Boolean(currentSongId && !isCurrentPaused()),
            volume,
            sessionRanking,
            updatedAt: Date.now(),
            ...patch
        };
        try { localStorage.setItem(SESSION_KEY, JSON.stringify(state)); } catch {}
    }

    function clearSession() {
        try { localStorage.removeItem(SESSION_KEY); } catch {}
        elements.resumeCard.hidden = true;
        elements.newPartyDivider.hidden = true;
    }

    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

    function stopTransitionAudio() {
        if (!transitionAudio) return;
        const audio = transitionAudio;
        const finish = transitionAudioFinish;
        try { audio.pause(); } catch {}
        finish?.();
    }

    function playTransitionAudio(path, silentMs) {
        return new Promise(resolve => {
            const file = path.split('/').pop();
            const expectedMs = AUDIO_DURATIONS[file] || silentMs || 5000;
            if (!soundEnabled) { setTimeout(resolve, expectedMs); return; }
            stopTransitionAudio();
            const audio = new Audio(path);
            transitionAudio = audio;
            let done = false;
            let safetyTimer = null;
            const finish = () => {
                if (done) return;
                done = true;
                clearTimeout(safetyTimer);
                audio.onended = audio.onerror = audio.onloadedmetadata = null;
                if (transitionAudio === audio) {
                    transitionAudio = null;
                    transitionAudioFinish = null;
                }
                resolve();
            };
            transitionAudioFinish = finish;
            const armSafety = milliseconds => {
                clearTimeout(safetyTimer);
                safetyTimer = setTimeout(finish, milliseconds);
            };
            audio.onended = finish;
            audio.onerror = finish;
            audio.onloadedmetadata = () => {
                const measuredMs = Number.isFinite(audio.duration) ? audio.duration * 1000 : expectedMs;
                armSafety(Math.max(measuredMs, expectedMs) + 2000);
            };
            armSafety(expectedMs + 3000);
            audio.play().catch(() => {
                clearTimeout(safetyTimer);
                setTimeout(finish, silentMs || expectedMs);
            });
        });
    }

    async function showSingerIntro(entry) {
        transitionBusy = true;
        const template = INTRO_PHRASES[Math.floor(Math.random() * INTRO_PHRASES.length)];
        const [lead = '', trail = ''] = template.split('[Nome]');
        elements.introLead.textContent = lead.trim();
        elements.introSinger.textContent = entry.singer || 'CANTOR';
        elements.introTrail.textContent = trail.trim();
        elements.singerIntro.hidden = false;
        const choices = ['Chamada_1.mp3', 'Chamada_2.mp3'];
        await playTransitionAudio(`../SFX/${choices[Math.floor(Math.random() * choices.length)]}`, 4000);
        elements.singerIntro.classList.add('is-leaving');
        await wait(450);
        elements.singerIntro.hidden = true;
        elements.singerIntro.classList.remove('is-leaving');
        transitionBusy = false;
    }

    function renderRanking() {
        elements.rankingList.replaceChildren();
        sessionRanking.forEach((item, index) => {
            const row = document.createElement('li');
            row.style.animationDelay = `${index * 90}ms`;
            const place = document.createElement('b'); place.textContent = `${index + 1}º`;
            const name = document.createElement('strong'); name.textContent = item.singer;
            const value = document.createElement('span'); value.textContent = `${item.score} pts`;
            row.append(place, name, value); elements.rankingList.append(row);
        });
        const leader = sessionRanking[0];
        elements.rankingTicker.hidden = !leader;
        elements.rankingLeader.textContent = leader?.singer || 'A festa está começando';
        elements.rankingLeaderScore.textContent = leader ? `${leader.score} pontos` : '';
    }

    function updateRanking(entry, score) {
        const singer = entry.singer || 'Cantor';
        const existing = sessionRanking.findIndex(item => item.singer.toLocaleUpperCase('pt-BR') === singer.toLocaleUpperCase('pt-BR'));
        const result = { singer, title: entry.title || '', score, at: Date.now() };
        if (existing < 0) sessionRanking.push(result);
        else if (score >= sessionRanking[existing].score) sessionRanking[existing] = result;
        sessionRanking.sort((a, b) => b.score - a.score || a.at - b.at);
        sessionRanking = sessionRanking.slice(0, 5);
        renderRanking();
        saveSession();
    }

    async function showRanking() {
        if (!sessionRanking.length) return;
        elements.ranking.hidden = false;
        await wait(5000);
        elements.ranking.hidden = true;
    }

    function refreshResumeCard() {
        const session = readSession();
        const canResume = Boolean(session && currentUser && session.uid === currentUser.uid);
        elements.resumeCard.hidden = !canResume;
        elements.newPartyDivider.hidden = !canResume;
        if (!canResume) return;
        elements.resumeName.textContent = session.name || 'Minha festa';
        elements.resumeMeta.textContent = `Sala ${session.code} · ${Array.isArray(session.queue) ? session.queue.length : 0} músicas`;
    }

    function parseQueue(value) {
        if (!value) return [];
        try {
            const parsed = typeof value === 'string' ? JSON.parse(value) : value;
            return Array.isArray(parsed) ? parsed : Object.values(parsed || {});
        } catch { return []; }
    }

    function showSetup(target) {
        elements.setup.hidden = false;
        elements.stage.hidden = true;
        [elements.loading, elements.auth, elements.connect, elements.planGate].forEach(section => { section.hidden = section !== target; });
        // Controle remoto: cada tela abre com o foco na acao principal.
        if (target === elements.auth) elements.startPairing.focus();
        else if (target === elements.planGate) elements.planRecheck.focus();
        else if (target === elements.connect) {
            refreshResumeCard();
            (elements.resumeCard.hidden ? elements.partyInput : document.getElementById('tvResumeParty')).focus();
        }
    }

    function showError(element, message = '') {
        element.textContent = message;
        element.hidden = !message;
    }

    // Plano/trial: mesma regra do PC (plan-access.js). So o anfitriao passa
    // por aqui; convidado entra gratis e nunca ve esta tela.
    function planGateCopy(access) {
        if (access?.state === 'banned') return ['ACESSO DO ANFITRIÃO', 'Conta suspensa', 'Sua conta foi suspensa por violação dos termos de uso. Fale com o suporte para resolver.'];
        if (access?.state === 'expired-plan') return ['PLANO DO ANFITRIÃO', 'Plano expirado', `Seu plano ${access.plan || ''} chegou ao fim. Para continuar usando a Cabine sem interrupções, renove seu acesso pelo celular ou computador.`.replace('  ', ' ')];
        if (access?.state === 'error') return ['PLANO DO ANFITRIÃO', 'Não foi possível verificar seu plano', 'Confira a internet da TV e verifique de novo. Se o problema continuar, abra a Cabine no computador com a mesma conta.'];
        return ['PERÍODO GRATUITO', 'Período de teste encerrado', 'Você aproveitou seus 30 minutos de degustação. Para abrir a festa nesta TV sem limites, escolha um plano pelo celular ou computador.'];
    }

    function showPlanGate(access) {
        const [eyebrow, title, text] = planGateCopy(access);
        document.getElementById('tvPlanEyebrow').textContent = eyebrow;
        elements.planTitle.textContent = title;
        elements.planText.textContent = text;
        drawQr(elements.planQr, new URL('/#planos', window.location.href).href, 118);
        showError(elements.planError);
        showSetup(elements.planGate);
        startPlanGateListener();
    }

    // Na tela de bloqueio, pagamento aprovado pelo celular libera a TV
    // sozinho, sem precisar apertar "verificar de novo" no controle.
    function startPlanGateListener() {
        stopPlanGateListener();
        if (!currentHostUid) return;
        planGateRef = db.ref(`users/${currentHostUid}/subscription`);
        planGateHandler = async snapshot => {
            const sub = snapshot.val();
            if (!sub?.active || !(sub.expiresAt > Date.now())) return;
            stopPlanGateListener();
            planAccess = await fetchPlanAccess();
            if (planAccess.allowed) await continueAfterPlanAllowed();
            else showPlanGate(planAccess);
        };
        planGateRef.on('value', planGateHandler);
    }

    function stopPlanGateListener() {
        if (planGateRef && planGateHandler) planGateRef.off('value', planGateHandler);
        planGateRef = null;
        planGateHandler = null;
    }

    async function continueAfterPlanAllowed() {
        showError(elements.planError);
        if (roomRef) {
            unblockPartyForPlan();
            startPlanMonitor();
        } else if (pendingPartyName) {
            const name = pendingPartyName;
            pendingPartyName = '';
            await createParty(name);
        } else {
            showSetup(elements.connect);
            refreshResumeCard();
        }
    }

    async function fetchPlanAccess() {
        if (!window.PlanAccess) return { state: 'error', allowed: false };
        try {
            // Le so os campos de plano: a sessao pareada da TV (token com
            // djUid) nao tem acesso ao cadastro inteiro do anfitriao.
            const [subSnap, trialSnap, bannedSnap] = await Promise.all([
                db.ref(`users/${currentHostUid}/subscription`).once('value'),
                db.ref(`users/${currentHostUid}/trialUsedMs`).once('value'),
                db.ref(`users/${currentHostUid}/isBanned`).once('value')
            ]);
            const userData = {
                subscription: subSnap.val(),
                trialUsedMs: trialSnap.val() || 0,
                isBanned: bannedSnap.val() === true
            };
            const access = window.PlanAccess.evaluatePlanAccess(userData);
            if (!userData.subscription && access.state === 'trial') {
                db.ref(`users/${currentHostUid}/subscription`).set({
                    active: false, status: 'trial', plan: 'Free Trial',
                    requestDate: firebase.database.ServerValue.TIMESTAMP
                }).catch(() => {});
            }
            return access;
        } catch (error) {
            console.warn('Não foi possível verificar o plano do anfitrião.', error);
            return { state: 'error', allowed: false };
        }
    }

    async function ensurePlanAccess() {
        planAccess = await fetchPlanAccess();
        if (planAccess.allowed) return planAccess;
        showPlanGate(planAccess);
        const error = new Error('Plano do anfitrião necessário para abrir a festa.');
        error.planGate = true;
        throw error;
    }

    function formatPlanRemaining(ms) {
        const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${mins}:${String(secs).padStart(2, '0')}`;
    }

    function showPlanBanner(text) {
        elements.planBanner.textContent = text || '';
        elements.planBanner.hidden = !text;
    }

    function blockPartyForPlan() {
        if (planBlocked) return;
        planBlocked = true;
        elements.planOverlayTitle.textContent = planAccess?.state === 'expired-plan' ? 'Plano expirado' : 'Tempo de festa encerrado';
        elements.planOverlayText.textContent = 'A fila está guardada. Escolha ou renove o plano pelo celular, com a mesma conta do DJ, para continuar de onde parou. Convidados não pagam nada.';
        drawQr(elements.planOverlayQr, new URL('/#planos', window.location.href).href, 154);
        if (currentSongId && !isCurrentPaused()) {
            // Nao corta quem esta cantando: a musica atual termina e a
            // proxima so comeca depois da renovacao.
            showPlanBanner('Seu tempo de festa acabou. Esta música termina e a festa pausa para renovar o plano.');
        } else {
            showPlanBanner('');
            elements.planOverlay.hidden = false;
            elements.planOverlayRecheck.focus();
        }
    }

    function unblockPartyForPlan() {
        const wasBlocked = planBlocked;
        planBlocked = false;
        planWarned5Min = false;
        showPlanBanner('');
        elements.planOverlay.hidden = true;
        if (wasBlocked && roomRef && queue.length && !currentSongId) {
            elements.startPlayback.textContent = 'Continuar apresentação';
            elements.startPlayback.hidden = false;
            elements.startPlayback.focus();
        }
    }

    function applyPlanAccess(access) {
        planAccess = access;
        if (access.allowed) {
            if (planBlocked) unblockPartyForPlan();
        } else if (roomRef) {
            blockPartyForPlan();
        }
    }

    function startPlanMonitor() {
        stopPlanMonitor();
        if (!planAccess) return;
        // Renovacao feita pelo celular libera a festa sem recarregar a TV.
        planSubRef = db.ref(`users/${currentHostUid}/subscription`);
        planSubHandler = snapshot => {
            const sub = snapshot.val();
            if (!sub) return;
            const access = window.PlanAccess.evaluatePlanAccess({
                subscription: sub,
                trialUsedMs: planAccess?.trialUsedMs || 0,
                isBanned: planAccess?.state === 'banned'
            });
            if (access.state === 'premium' || (planAccess?.state === 'premium' && !access.allowed)) applyPlanAccess(access);
        };
        planSubRef.on('value', planSubHandler);
        planTimer = setInterval(() => {
            if (!planAccess || planBlocked) return;
            if (planAccess.state === 'trial') {
                planAccess.trialUsedMs += 5000;
                planAccess.trialRemainingMs = Math.max(0, window.PlanAccess.TRIAL_LIMIT_MS - planAccess.trialUsedMs);
                if (planAccess.trialUsedMs % 30000 === 0 || planAccess.trialRemainingMs <= 0) {
                    db.ref(`users/${currentHostUid}/trialUsedMs`).set(planAccess.trialUsedMs).catch(() => {});
                }
                if (planAccess.trialRemainingMs <= 5 * 60000 && planAccess.trialRemainingMs > 0) {
                    planWarned5Min = true;
                    showPlanBanner(`Seu teste gratuito vence em ${formatPlanRemaining(planAccess.trialRemainingMs)}. Renove pelo celular para a festa não pausar.`);
                }
                if (planAccess.trialRemainingMs <= 0) {
                    applyPlanAccess({ ...planAccess, state: 'trial-expired', allowed: false });
                }
            } else if (planAccess.state === 'premium' && planAccess.expiresAt <= Date.now()) {
                applyPlanAccess({ ...planAccess, state: 'expired-plan', allowed: false });
            }
        }, 5000);
    }

    function stopPlanMonitor() {
        if (planTimer) clearInterval(planTimer);
        planTimer = null;
        if (planSubRef && planSubHandler) planSubRef.off('value', planSubHandler);
        planSubRef = null;
        planSubHandler = null;
    }

    async function recheckPlan(button) {
        button.disabled = true;
        const label = button.textContent;
        button.textContent = 'Verificando…';
        try {
            planAccess = await fetchPlanAccess();
            if (!planAccess.allowed) {
                if (roomRef) blockPartyForPlan();
                else showPlanGate(planAccess);
                showError(elements.planError, 'Ainda não encontramos um plano ativo nesta conta. Confira se entrou com a mesma conta do DJ.');
                return;
            }
            stopPlanGateListener();
            await continueAfterPlanAllowed();
        } catch (error) {
            if (!error.planGate) console.error(error);
        } finally {
            button.disabled = false;
            button.textContent = label;
        }
    }

    function normalizeSong(raw) {
        const id = String(raw?.codigo ?? raw?.id ?? '').padStart(5, '0');
        if (id === '00000') return null;
        return {
            id,
            title: raw?.titulo ?? raw?.title ?? 'Música sem título',
            artist: raw?.artista ?? raw?.artist ?? 'Artista não informado',
            lyrics: raw?.inicioletra ?? raw?.lyrics ?? '',
            estilo: raw?.estilo || 'Pop', idioma: raw?.idioma || 'BRA'
        };
    }

    async function loadCatalog() {
        if (catalog.length) return;
        const config = (await db.ref('config/catalog').once('value')).val() || {};
        let songs = [];
        if (config.mode === 'fragmented' && Number(config.totalChunks) > 0) {
            const reads = Array.from({ length: Number(config.totalChunks) }, (_, index) =>
                db.ref(`catalog_chunks/part_${index}`).once('value').then(snapshot => snapshot.val() || [])
            );
            songs = (await Promise.all(reads)).flat();
        } else if (config.url && firebase.storage) {
            const blob = await firebase.storage().ref('songs.json').getBlob();
            songs = (JSON.parse(await blob.text()).musicas || []);
        } else {
            const response = await fetch('songs.json');
            if (!response.ok) throw new Error('Catálogo indisponível');
            songs = (await response.json()).musicas || [];
        }
        catalog = songs.map(normalizeSong).filter(Boolean);
    }

    function buildUrl(page, code, extra = '') {
        return new URL(`${page}?room=${encodeURIComponent(code)}${extra}`, window.location.href).href;
    }

    function drawQr(container, text, size) {
        container.replaceChildren();
        new QRCode(container, { text, width: size, height: size, colorDark: '#000000', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
    }

    function stopPairing() {
        clearInterval(pairingTimer);
        pairingTimer = null;
    }

    async function pollPairing() {
        if (!activePairing) return;
        try {
            const result = await functions.httpsCallable('getTvPairing')({
                pairId: activePairing.pairId,
                secret: activePairing.tvSecret
            });
            const pairing = result.data || {};
            if (pairing.status !== 'approved' || !pairing.customToken) return;
            stopPairing();
            elements.pairingStatus.textContent = 'Celular confirmado. Abrindo a festa…';
            activePairing.partyName = pairing.partyName || 'Minha festa';
            await auth.signInWithCustomToken(pairing.customToken);
        } catch (error) {
            const expired = ['functions/not-found', 'functions/deadline-exceeded'].includes(error.code);
            if (!expired) return;
            stopPairing();
            activePairing = null;
            elements.pairingStatus.textContent = 'Código expirado. Gere um novo QR Code.';
            elements.startPairing.disabled = false;
            elements.startPairing.textContent = 'Gerar novo QR Code';
        }
    }

    async function startPairing() {
        stopPairing();
        showError(elements.authError);
        elements.startPairing.disabled = true;
        elements.startPairing.textContent = 'Gerando QR Code…';
        try {
            const result = await functions.httpsCallable('createTvPairing')({});
            activePairing = result.data;
            const url = new URL('tv-pair.html', window.location.href);
            url.searchParams.set('id', activePairing.pairId);
            url.searchParams.set('secret', activePairing.approvalSecret);
            drawQr(elements.pairingQr, url.href, 132);
            elements.pairingStatus.textContent = 'Aguardando confirmação…';
            elements.pairingBox.hidden = false;
            elements.startPairing.textContent = 'QR Code gerado';
            pairingTimer = setInterval(pollPairing, 1800);
            pollPairing();
        } catch (error) {
            console.error('Falha ao criar pareamento:', error);
            showError(elements.authError, 'Não foi possível gerar o QR Code agora. Use o login manual.');
            elements.startPairing.disabled = false;
            elements.startPairing.textContent = 'Tentar gerar novamente';
        }
    }

    function renderQr() {
        drawQr(elements.qrCode, buildUrl('mobile.html', currentRoom), 300);
        drawQr(elements.djQrCode, buildUrl('cabine-mobile.html', currentRoom, '&from=tv-standalone'), 170);
        drawQr(elements.guestQrCompact, buildUrl('mobile.html', currentRoom), 180);
        elements.guestRoomCode.textContent = currentRoom || '-----';
    }

    function renderQueue() {
        elements.queue.replaceChildren();
        queue.slice(0, 4).forEach((item, index) => {
            const row = document.createElement('li');
            const position = document.createElement('span');
            const singer = document.createElement('strong');
            const song = document.createElement('small');
            position.textContent = index === 0 ? (currentSongId ? 'NO PALCO' : 'PRÓXIMO') : `${index + 1}º`;
            singer.textContent = item.singer || 'Cantor';
            song.textContent = [item.title, item.artist].filter(Boolean).join(' · ');
            row.append(position, singer, song);
            elements.queue.append(row);
        });
        elements.queuePanel.hidden = queue.length < 2;
        if (!currentSongId) {
            const next = queue[0];
            elements.idleEyebrow.textContent = next ? 'PREPARE O MICROFONE' : 'A FESTA ESTÁ ABERTA';
            elements.idleTitle.textContent = next ? (next.singer || 'Próximo cantor') : 'Escolha sua música';
            elements.idleDescription.textContent = next
                ? [next.title, next.artist].filter(Boolean).join(' · ')
                : 'Convidados usam o QR maior. O DJ usa o QR de controle com sua própria conta.';
        }
    }

    async function publishQueue(requestKey) {
        const generation = roomGeneration;
        const ref = roomRef;
        renderQueue();
        if (ref) {
            const payload = JSON.stringify(queue);
            if (requestKey) {
                await ref.update({ queue_v13: payload, [`pedidos/${requestKey}/processed`]: true });
            } else {
                await ref.child('queue_v13').set(payload);
            }
        }
        // Festa encerrada no meio da escrita: nao grava sessao da sala nova.
        if (generation === roomGeneration) saveSession();
    }

    function rebalanceQueue() {
        const current = currentSongId ? queue[0] : null;
        const waiting = current ? queue.slice(1) : [...queue];
        const counts = {};
        if (current) counts[String(current.singer || '').toUpperCase()] = 1;
        waiting.sort((a, b) => Number(a.time) - Number(b.time));
        waiting.forEach(item => {
            const name = String(item.singer || 'CONVIDADO').trim().toUpperCase();
            item.singer = name;
            counts[name] = (counts[name] || 0) + 1;
            item.round = counts[name];
        });
        waiting.sort((a, b) => a.round - b.round || Number(a.time) - Number(b.time));
        queue = current ? [current, ...waiting] : waiting;
    }

    async function enqueue(song, singer, playNext = false, extra = {}) {
        const { confirmRequest, ...details } = extra;
        const entry = { ...song, ...details, singer: String(singer || 'Convidado').trim().toUpperCase(), time: Number(extra.time) || Date.now() };
        const wasEmpty = queue.length === 0;
        if (playNext && currentSongId) queue.splice(1, 0, entry);
        else { queue.push(entry); rebalanceQueue(); }
        const generation = roomGeneration;
        await publishQueue(confirmRequest ? details.requestKey : undefined);
        if (generation !== roomGeneration) return;
        if (wasEmpty && !currentSongId) playCurrent();
    }

    async function publishPlaying(playing) {
        if (!roomRef || !currentSongId) return;
        await roomRef.child('now_playing/playing').set(playing);
        await roomRef.child('host_state').update({ playing, updatedAt: firebase.database.ServerValue.TIMESTAMP });
        elements.playbackLabel.textContent = playing ? 'CANTANDO AGORA' : 'PAUSADO';
        saveSession({ wasPlaying: playing });
    }

    async function ensureYoutubePlayer() {
        if (youtubePlayer) return youtubePlayer;
        if (window.YT?.Player) youtubeApiReady = true;
        if (!youtubeApiReady) await new Promise(resolve => youtubeApiWaiters.push(resolve));
        return new Promise((resolve, reject) => {
            try {
                youtubePlayer = new YT.Player('tvYoutubeFrame', {
                    width: '100%', height: '100%', playerVars: { autoplay: 1, controls: 1, rel: 0, playsinline: 1 },
                    events: {
                        onReady: () => resolve(youtubePlayer),
                        onStateChange: event => {
                            if (!currentSongId || !isYoutube(queue[0])) return;
                            if (event.data === YT.PlayerState.PLAYING) publishPlaying(true).catch(console.warn);
                            if (event.data === YT.PlayerState.PAUSED) publishPlaying(false).catch(console.warn);
                            if (event.data === YT.PlayerState.ENDED) showScoreAndAdvance().catch(console.warn);
                        },
                        onError: event => {
                            console.warn('YouTube não permitiu a reprodução:', event.data);
                            elements.startPlayback.textContent = 'Vídeo indisponível — pular';
                            elements.startPlayback.hidden = false;
                        }
                    }
                });
            } catch (error) { reject(error); }
        });
    }

    function stopYoutube() {
        try { youtubePlayer?.stopVideo(); } catch {}
        elements.youtube.hidden = true;
    }

    function currentTime() {
        if (isYoutube(queue[0])) { try { return Number(youtubePlayer?.getCurrentTime()) || 0; } catch { return 0; } }
        return Number(elements.video.currentTime) || 0;
    }

    function isCurrentPaused() {
        if (isYoutube(queue[0])) { try { return youtubePlayer?.getPlayerState() !== YT.PlayerState.PLAYING; } catch { return true; } }
        return elements.video.paused;
    }

    function clearVideoWatchdog() {
        clearTimeout(videoWatchdog);
        videoWatchdog = null;
    }

    // Restabelece o elemento de video: apos reload/reentrada nenhum estado
    // de erro, listener pendente ou src antigo pode prender o player.
    function resetVideoElement() {
        clearVideoWatchdog();
        suppressVideoEvents = true;
        try { elements.video.pause(); } catch {}
        elements.video.removeAttribute('src');
        try { elements.video.load(); } catch {}
        suppressVideoEvents = false;
    }

    // Zera TODO o estado da festa anterior (variaveis, player e tela).
    // Sem isso, encerrar e abrir outra festa na mesma pagina herdava a
    // caixa "Cantando agora" da musica anterior sobre tela preta: o
    // nowPlaying nunca era escondido e o intervalo (QRs) nunca voltava.
    // Incrementar as geracoes invalida qualquer fluxo assincrono da sala
    // antiga (intro, nota, retry, play) que ainda esteja em andamento.
    function resetPartyState() {
        roomGeneration += 1;
        playbackGeneration += 1;
        clearVideoWatchdog();
        videoRetryCount = 0;
        videoFailureBusy = false;
        startPlaybackMode = 'play';
        queue = [];
        processedRequestKeys = new Set();
        currentSongId = '';
        currentRoom = '';
        currentPartyName = '';
        roomRef = null;
        sessionRanking = [];
        forcedScore = null;
        scoreShowing = false;
        transitionBusy = false;
        pendingYoutube = {};
        stopTransitionAudio();
        resetVideoElement();
        stopYoutube();
        elements.nowPlaying.hidden = true;
        elements.playbackLabel.textContent = 'CANTANDO AGORA';
        elements.songTitle.textContent = '';
        elements.singer.textContent = '';
        elements.artist.textContent = '';
        elements.idle.hidden = false;
        elements.startPlayback.hidden = true;
        elements.progress.style.width = '0%';
        elements.stage.classList.remove('is-playing', 'show-access');
        elements.showAccessLabel.textContent = 'Mostrar QR Codes';
        [elements.singerIntro, elements.score, elements.ranking].forEach(element => { element.hidden = true; });
        elements.singerIntro.classList.remove('is-leaving');
        elements.score.classList.remove('is-suspense', 'is-final');
        elements.reactionLayer.replaceChildren();
        elements.youtubeRequests.hidden = true;
        elements.youtubeRequestsList.replaceChildren();
        renderRanking();
        renderQueue();
    }

    function showStartPlayback(mode, text) {
        startPlaybackMode = mode;
        elements.startPlayback.textContent = text;
        elements.startPlayback.hidden = false;
        elements.startPlayback.focus();
    }

    function armVideoWatchdog(generation, resumeAt) {
        clearVideoWatchdog();
        videoWatchdog = setTimeout(() => {
            if (generation !== playbackGeneration || !currentSongId || isYoutube(queue[0])) return;
            if (elements.video.readyState >= 2 && !elements.video.paused) return;
            // Esperando toque do usuario ou pausado pelo DJ: nao e falha.
            if (!elements.startPlayback.hidden) return;
            if (elements.playbackLabel.textContent === 'PAUSADO') return;
            handleVideoFailure(generation, resumeAt, 'watchdog');
        }, 9000);
    }

    async function handleVideoFailure(generation, resumeAt = 0, reason = 'error') {
        if (generation !== playbackGeneration || !currentSongId || isYoutube(queue[0]) || scoreShowing) return;
        if (videoFailureBusy) return;
        videoFailureBusy = true;
        clearVideoWatchdog();
        if (videoRetryCount < 2) {
            videoRetryCount += 1;
            const at = Math.max(resumeAt || 0, Number(elements.video.currentTime) || 0);
            console.warn(`Video da TV falhou (${reason}); tentativa ${videoRetryCount} de 2.`);
            await wait(800 * videoRetryCount);
            if (generation !== playbackGeneration || !currentSongId) { videoFailureBusy = false; return; }
            suppressVideoEvents = true;
            try { elements.video.pause(); } catch {}
            elements.video.src = `${CDN_BASE_URL}${currentSongId}.mp4`;
            elements.video.volume = volume;
            elements.video.muted = !soundEnabled;
            elements.video.load();
            suppressVideoEvents = false;
            if (at > 0) {
                elements.video.addEventListener('loadedmetadata', () => {
                    if (generation !== playbackGeneration) return;
                    try { elements.video.currentTime = Math.min(at, Math.max(0, elements.video.duration - 1)); } catch {}
                }, { once: true });
            }
            videoFailureBusy = false;
            requestPlayback(generation, at);
            armVideoWatchdog(generation, at);
            return;
        }
        // Nunca tela preta eterna: o botao central pula para a proxima.
        videoFailureBusy = false;
        publishPlaying(false).catch(console.warn);
        showStartPlayback('skip', 'Vídeo indisponível · tocar para pular');
    }

    async function playCurrent({ resumeAt = 0, autoplay = true, intro = true } = {}) {
        const roomGen = roomGeneration;
        const generation = ++playbackGeneration;
        videoRetryCount = 0;
        videoFailureBusy = false;
        clearVideoWatchdog();
        if (planBlocked) {
            currentSongId = '';
            elements.startPlayback.hidden = true;
            elements.idle.hidden = false;
            elements.nowPlaying.hidden = true;
            elements.stage.classList.remove('is-playing');
            await roomRef?.child('now_playing').set({ playing: false }).catch(() => {});
            showPlanBanner('');
            elements.planOverlay.hidden = false;
            elements.planOverlayRecheck.focus();
            renderQueue();
            return;
        }
        if (!queue.length || !roomRef) {
            currentSongId = '';
            // Ao pular a última música, a tela voltava ao estado vazio mas o
            // elemento de vídeo anterior continuava tocando em segundo plano.
            suppressVideoEvents = true;
            try { elements.video.pause(); } catch {}
            elements.video.removeAttribute('src');
            elements.video.load();
            suppressVideoEvents = false;
            stopYoutube();
            elements.startPlayback.hidden = true;
            elements.progress.style.width = '0%';
            elements.idle.hidden = false;
            elements.nowPlaying.hidden = true;
            elements.stage.classList.remove('is-playing');
            await roomRef?.child('now_playing').set({ playing: false });
            renderQueue();
            saveSession({ currentSongId: '', currentTime: 0, wasPlaying: false });
            return;
        }
        const current = queue[0];
        if (elements.stage.classList.contains('show-access')) toggleAccess(false);
        if (intro) {
            await showSingerIntro(current);
            if (roomGen !== roomGeneration || !queue.length || queue[0] !== current || !roomRef) return;
        }
        currentSongId = isYoutube(current) ? `YT:${current.youtubeId}` : String(current.id).padStart(5, '0');
        elements.idle.hidden = true;
        elements.nowPlaying.hidden = false;
        elements.stage.classList.add('is-playing');
        elements.playbackLabel.textContent = autoplay ? 'CANTANDO AGORA' : 'PAUSADO';
        elements.songTitle.textContent = current.title;
        elements.singer.textContent = current.singer;
        elements.artist.textContent = current.artist;
        elements.progress.style.width = '0%';
        renderQueue();
        await roomRef.child('now_playing').set({
            title: current.title, artist: current.artist, singer: current.singer,
            songId: currentSongId, playing: autoplay, pitch: 1, source: current.source || 'catalog', youtubeId: current.youtubeId || null,
            requesterUid: current.requesterUid || current.singerUid || null,
            time: { current: resumeAt, total: 0 }
        });
        if (roomGen !== roomGeneration) return;
        if (isYoutube(current)) {
            resetVideoElement();
            elements.youtube.hidden = false;
            const player = await ensureYoutubePlayer();
            if (roomGen !== roomGeneration) return;
            player.setVolume(Math.round(volume * 100));
            player.loadVideoById({ videoId: current.youtubeId, startSeconds: resumeAt || 0 });
            if (!autoplay) player.pauseVideo();
        } else {
            stopYoutube();
            // Player limpo a cada musica (inclusive ao retomar a festa):
            // sem isso, um erro anterior deixava o elemento preso no preto.
            resetVideoElement();
            elements.video.src = `${CDN_BASE_URL}${currentSongId}.mp4`;
            elements.video.volume = volume;
            elements.video.muted = !soundEnabled;
            elements.video.load();
            if (resumeAt > 0) {
                // O seek espera os metadados, mas o play NAO: antes, se o
                // loadedmetadata nao disparasse, nada tocava e nao havia erro.
                elements.video.addEventListener('loadedmetadata', () => {
                    if (generation !== playbackGeneration) return;
                    try { elements.video.currentTime = Math.min(resumeAt, Math.max(0, elements.video.duration - 1)); } catch {}
                }, { once: true });
            }
            if (autoplay) {
                requestPlayback(generation, resumeAt);
                armVideoWatchdog(generation, resumeAt);
            } else showStartPlayback('play', 'Continuar apresentação');
        }
        saveSession({ currentSongId, currentTime: resumeAt, wasPlaying: autoplay });
    }

    async function finishCurrent() {
        if (!currentSongId) return;
        const generation = roomGeneration;
        forcedScore = null;
        queue.shift();
        currentSongId = '';
        await publishQueue();
        if (generation !== roomGeneration) return;
        await playCurrent();
    }

    function spawnReaction(reaction) {
        if (!elements.reactionLayer || !reaction) return;
        const isMessage = reaction.type === 'message' && String(reaction.text || '').trim();
        const node = document.createElement('div');
        if (isMessage) {
            node.className = 'tv-floating-message';
            const sender = document.createElement('strong');
            const text = document.createElement('span');
            sender.textContent = reaction.sender || 'Convidado';
            text.textContent = String(reaction.text).slice(0, 80);
            node.append(sender, text);
            node.style.setProperty('--reaction-left', `${6 + Math.random() * 8}%`);
        } else if (reaction.emoji) {
            node.className = 'tv-floating-emoji';
            node.textContent = String(reaction.emoji).slice(0, 4);
            node.style.setProperty('--reaction-left', `${8 + Math.random() * 80}%`);
            node.style.setProperty('--reaction-drift', `${Math.round(Math.random() * 180 - 90)}px`);
        } else return;
        elements.reactionLayer.append(node);
        setTimeout(() => node.remove(), isMessage ? 6100 : 4700);
    }

    function spawnApplauseBurst() {
        if (!elements.reactionLayer) return;
        // Palmas da nota só nas laterais e menores, para não cobrir o nome do
        // cantor no centro. Reações normais da plateia seguem em spawnReaction().
        for (let index = 0; index < 10; index++) {
            setTimeout(() => {
                const node = document.createElement('div');
                const onLeft = index % 2 === 0;
                node.className = 'tv-floating-emoji';
                node.textContent = index % 4 === 0 ? '🎉' : '👏';
                node.style.fontSize = 'clamp(2rem, 4vw, 4rem)';
                node.style.setProperty('--reaction-left', onLeft ? `${2 + Math.random() * 12}%` : `${80 + Math.random() * 8}%`);
                node.style.setProperty('--reaction-drift', `${Math.round(onLeft ? Math.random() * 30 : -Math.random() * 30)}px`);
                elements.reactionLayer.append(node);
                setTimeout(() => node.remove(), 4700);
            }, index * 105);
        }
    }

    async function showScoreAndAdvance() {
        if (!currentSongId || !queue.length || scoreShowing) return;
        const generation = roomGeneration;
        scoreShowing = true;
        const entry = queue[0];
        if (isYoutube(entry)) youtubePlayer?.pauseVideo(); else elements.video.pause();
        await publishPlaying(false).catch(() => {});
        let votes = {};
        let scoreSettings = null;
        try {
            const [votesSnap, settingsSnap] = await Promise.all([
                roomRef.child('now_playing/votes').once('value'),
                roomRef.child('host_state/scoreSettings').once('value')
            ]);
            votes = votesSnap.val() || {};
            scoreSettings = settingsSnap.val();
        } catch {}
        // Mesma composicao do PC, sem fingir microfone na TV: valem os ajustes
        // do DJ, a plateia e o tempero aleatorio declarado no modo misto.
        let finalScore;
        let scoreMeta = { mode: 'manual', source: 'manual', voteCount: 0, fallback: false, sources: {}, explanation: [] };
        if (typeof forcedScore === 'number') {
            finalScore = forcedScore;
        } else if (scoreSettings && scoreSettings.enableScore === false) {
            finalScore = 0;
            scoreMeta = { ...scoreMeta, mode: scoreSettings.scoreMode || 'mic', source: 'disabled' };
        } else {
            const result = window.ScoreCore.calculate({
                settings: scoreSettings || { scoreMode: 'audience' },
                votes,
                micAvailable: false
            });
            finalScore = result.score;
            scoreMeta = result.meta;
        }
        finalScore = Math.max(0, Math.min(100, finalScore));
        forcedScore = null;
        const payload = {
            singer: entry.singer || 'Cantor', singerUid: entry.singerUid || null,
            recipientVersion: 1,
            recipientUids: [...new Set([entry.singerUid, entry.requesterUid].filter(Boolean))],
            title: entry.title || '', artist: entry.artist || '', score: finalScore, scoreMeta,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        };
        elements.score.classList.add('is-suspense');
        elements.score.classList.remove('is-final');
        elements.scoreLabel.textContent = 'DANDO NOTA…';
        elements.scoreValue.textContent = '--';
        elements.scoreSinger.textContent = `Segura o coração, ${entry.singer || 'Cantor'}!`;
        elements.scorePhrase.textContent = '';
        if (elements.scoreBreakdown) elements.scoreBreakdown.replaceChildren();
        elements.score.hidden = false;
        spawnApplauseBurst();
        await playTransitionAudio('../SFX/Aplausos.mp3', AUDIO_DURATIONS['Aplausos.mp3']);
        await wait(250);
        let tickerValue = 0;
        const ticker = setInterval(() => {
            tickerValue = Math.floor(Math.random() * 101);
            elements.scoreValue.textContent = tickerValue;
        }, 75);
        await playTransitionAudio('../SFX/Dando_nota.mp3', AUDIO_DURATIONS['Dando_nota.mp3']);
        clearInterval(ticker);
        const category = finalScore >= 95 ? 'max' : finalScore >= 85 ? 'high' : finalScore >= 70 ? 'medium' : 'low';
        const sound = category === 'max' ? 'Nota_maxima.mp3' : category === 'high' ? 'Nota_alta.mp3' : category === 'medium' ? 'Nota_media.mp3' : 'Nota_baixa.mp3';
        const phrases = SCORE_PHRASES[category];
        elements.score.classList.remove('is-suspense');
        elements.score.classList.add('is-final');
        const sourceLabels = {
            random: 'NOTA ALEATÓRIA', mic: 'NOTA DO MICROFONE',
            audience: `NOTA DA PLATEIA · ${scoreMeta.voteCount} ${scoreMeta.voteCount === 1 ? 'VOTO' : 'VOTOS'}`,
            mixed: scoreMeta.voteCount > 0 ? `NOTA MISTA · ${scoreMeta.voteCount} ${scoreMeta.voteCount === 1 ? 'VOTO' : 'VOTOS'}` : 'NOTA MISTA · SEM VOTOS DA PLATEIA',
            'fallback-mic': 'SEM VOTOS · NOTA DO MICROFONE',
            'fallback-audience': 'SEM MICROFONE NA TV · NOTA DA PLATEIA',
            'fallback-random': 'FONTE INDISPONÍVEL · NOTA ALEATÓRIA',
            manual: 'NOTA DEFINIDA PELO DJ', disabled: 'NOTA DESATIVADA'
        };
        elements.scoreLabel.textContent = sourceLabels[scoreMeta.source] || 'NOTA FINAL';
        elements.scoreValue.textContent = finalScore;
        elements.scoreSinger.textContent = entry.singer || 'Cantor';
        elements.scorePhrase.textContent = phrases[Math.floor(Math.random() * phrases.length)];
        if (elements.scoreBreakdown) {
            elements.scoreBreakdown.replaceChildren(...(scoreMeta.explanation || []).slice(0, 6).map(item => {
                const row = document.createElement('div'); row.className = 'tv-score-breakdown-row';
                const label = document.createElement('span');
                label.textContent = item.weight ? `${item.label} ${Math.round(item.weight)}%` : item.label;
                const track = document.createElement('span'); track.className = 'tv-score-breakdown-track';
                const fill = document.createElement('i');
                fill.style.width = `${Math.max(0, Math.min(100, Number(item.value) || 0))}%`;
                track.append(fill);
                const value = document.createElement('b'); value.textContent = Math.round(Number(item.value) || 0);
                row.append(label, track, value);
                return row;
            }));
        }
        if (generation !== roomGeneration) return;
        const finalAudio = playTransitionAudio(`../SFX/${sound}`, AUDIO_DURATIONS[sound]);
        await Promise.all([
            roomRef.child('display_score').set({ ...payload, timestamp: Date.now(), revealAt: Date.now() }),
            roomRef.child('last_score').set(payload)
        ]).catch(error => console.warn('Não foi possível publicar a nota.', error));
        if (generation !== roomGeneration) return;
        updateRanking(entry, finalScore);
        await Promise.all([finalAudio, wait(7000)]);
        if (generation !== roomGeneration) return;
        elements.score.hidden = true;
        elements.score.classList.remove('is-final');
        await showRanking();
        if (generation !== roomGeneration) return;
        scoreShowing = false;
        await finishCurrent();
    }

    async function togglePlayback() {
        if (scoreShowing || transitionBusy || planBlocked) return;
        if (!currentSongId) {
            if (queue.length) await playCurrent();
            return;
        }
        if (isCurrentPaused()) requestPlayback();
        else { if (isYoutube(queue[0])) youtubePlayer?.pauseVideo(); else elements.video.pause(); await publishPlaying(false); }
    }

    function requestPlayback(generation = playbackGeneration, resumeAt = 0) {
        if (isYoutube(queue[0])) {
            try { youtubePlayer?.playVideo(); } catch {}
            return;
        }
        if (!elements.video.getAttribute('src')) {
            if (currentSongId) handleVideoFailure(generation, resumeAt, 'sem-src');
            return;
        }
        const attempt = elements.video.play();
        if (!attempt?.catch) return;
        attempt.then(() => {
            if (generation !== playbackGeneration) return;
            if (startPlaybackMode !== 'skip') elements.startPlayback.hidden = true;
            publishPlaying(true).catch(console.warn);
        }).catch(error => {
            if (generation !== playbackGeneration) return;
            // Apos reload/reentrada o navegador da TV bloqueia autoplay COM
            // som (o gesto de retomar se perde nas chamadas assincronas).
            // Toca mutado para a imagem voltar e pede o toque para o som.
            if (error?.name === 'NotAllowedError' && !elements.video.muted) {
                soundEnabled = false;
                elements.video.muted = true;
                elements.soundLabel.textContent = 'Ativar som';
                elements.video.play().then(() => {
                    if (generation !== playbackGeneration) return;
                    publishPlaying(true).catch(console.warn);
                    showStartPlayback('unmute', 'Ativar som e continuar');
                }).catch(() => handleVideoFailure(generation, resumeAt, 'autoplay'));
                return;
            }
            if (error?.name === 'AbortError') {
                // load()/seek interrompeu este play; o watchdog cobre se travar.
                return;
            }
            if (error?.name === 'NotAllowedError') {
                publishPlaying(false).catch(console.warn);
                showStartPlayback('play', 'Iniciar apresentação');
                return;
            }
            handleVideoFailure(generation, resumeAt, error?.name || 'play');
        });
    }

    function findQueueIndex(payload) {
        const itemTime = String(payload?.itemTime || '');
        if (itemTime) return queue.findIndex(item => String(item.time || '') === itemTime);
        const index = Number(payload?.index);
        return Number.isInteger(index) && index >= 0 && index < queue.length ? index : -1;
    }

    async function handleCommand(snapshot) {
        const command = snapshot.val() || {};
        try {
            if (command.senderUid !== currentHostUid) return;
            if ((scoreShowing || transitionBusy) && ['play_pause', 'restart', 'skip'].includes(command.action)) return;
            const payload = command.payload || {};
            switch (command.action) {
                case 'play_pause':
                    await togglePlayback();
                    break;
                case 'restart': if (isYoutube(queue[0])) youtubePlayer?.seekTo(0, true); else elements.video.currentTime = 0; break;
                case 'skip': await finishCurrent(); break;
                case 'volume':
                    if (!Number.isFinite(Number(payload.value))) break;
                    volume = Math.max(0, Math.min(1, Number(payload.value)));
                    elements.video.volume = volume;
                    try { youtubePlayer?.setVolume(Math.round(volume * 100)); } catch {}
                    await roomRef.child('host_state').update({ volume, updatedAt: firebase.database.ServerValue.TIMESTAMP });
                    saveSession();
                    break;
                case 'score_100':
                    if (currentSongId) forcedScore = 100;
                    break;
                case 'queue_add': {
                    const song = catalog.find(item => item.id === String(payload.songId || '').padStart(5, '0'));
                    if (song && String(payload.singer || '').trim()) await enqueue(song, payload.singer, payload.playNext === true);
                    break;
                }
                case 'queue_add_youtube': {
                    const videoId = youtubeId(payload.youtubeUrl || payload.youtubeId || '');
                    const singer = String(payload.singer || '').trim().slice(0, 40);
                    if (videoId && singer) {
                        const metadata = await fetchYoutubeMetadata(videoId, payload.title);
                        const song = { id:`YT:${videoId}`,source:'youtube',youtubeId:videoId,youtubeUrl:`https://www.youtube.com/watch?v=${videoId}`,title:metadata.title,artist:metadata.artist };
                        await enqueue(song, singer, payload.playNext === true);
                    }
                    break;
                }
                case 'queue_move': {
                    const index = findQueueIndex(payload);
                    const target = index + Number(payload.direction);
                    if (index > 0 && target > 0 && target < queue.length) {
                        [queue[index], queue[target]] = [queue[target], queue[index]];
                        await publishQueue();
                    }
                    break;
                }
                case 'queue_next': {
                    const index = findQueueIndex(payload);
                    if (index > 1) { const [item] = queue.splice(index, 1); queue.splice(1, 0, item); await publishQueue(); }
                    break;
                }
                case 'queue_remove': {
                    const index = findQueueIndex(payload);
                    if (index > 0) { queue.splice(index, 1); await publishQueue(); }
                    break;
                }
                case 'end_party':
                    await endParty();
                    break;
            }
        } catch (error) {
            console.error('Falha ao executar comando na TV:', error);
        } finally {
            snapshot.ref.remove().catch(console.warn);
        }
    }

    function renderPendingYoutube() {
        const items = Object.entries(pendingYoutube);
        const focused = document.activeElement?.closest?.('#tvYoutubeRequestsList button');
        const focusedKey = focused ? `${focused.dataset.requestKey}:${focused.dataset.action}` : '';
        elements.youtubeRequests.hidden = items.length === 0;
        elements.youtubeRequestsList.replaceChildren();
        items.forEach(([key, request]) => {
            const row = document.createElement('li');
            const title = document.createElement('strong'); title.textContent = request.title || 'Vídeo do YouTube';
            const meta = document.createElement('small'); meta.textContent = `${request.singer || 'Convidado'} · ${request.artist || 'YouTube'}`;
            const approve = document.createElement('button'); approve.textContent = 'Adicionar à fila'; approve.dataset.requestKey = key; approve.dataset.action = 'approve';
            approve.onclick = async () => {
                const entry = youtubeEntry(request, key);
                if (!entry) return;
                approve.disabled = true;
                await enqueue(entry, entry.singer, false, entry);
                processedRequestKeys.add(key);
                await roomRef.child(`youtube_pending/${key}`).remove();
            };
            const reject = document.createElement('button'); reject.textContent = 'Recusar'; reject.dataset.requestKey = key; reject.dataset.action = 'reject';
            reject.onclick = () => roomRef.child(`youtube_pending/${key}`).remove();
            row.append(title, meta, approve, reject); elements.youtubeRequestsList.append(row);
        });
        if (focusedKey) {
            const [key, action] = focusedKey.split(':');
            const again = elements.youtubeRequestsList.querySelector(`button[data-request-key="${CSS.escape(key)}"][data-action="${action}"]`)
                || elements.youtubeRequestsList.querySelector('button');
            if (again) again.focus();
            else if (!elements.stage.hidden) elements.stage.focus({ preventScroll: true });
        }
    }

    async function handleRequest(snapshot) {
        const request = snapshot.val() || {};
        if (request.processed) return;
        if (request.kind === 'social' && request.action === 'audio') {
            await snapshot.ref.parent.parent.update({
                [`pedidos/${snapshot.key}`]: null,
                [`audioReceipts/${snapshot.key}`]: {
                    ok: false,
                    status: 'rejected',
                    message: 'Recados de áudio estão disponíveis nas festas com Cabine PC.',
                    at: Date.now()
                }
            });
            return;
        }
        if (request.kind) return;
        if (processedRequestKeys.has(snapshot.key) || queue.some(item => item.requestKey === snapshot.key)) {
            await publishQueue(snapshot.key);
            return;
        }
        if (request.source === 'youtube') {
            console.warn('Pedido direto do YouTube ignorado: somente o DJ pode adicionar vídeos.');
            snapshot.ref.remove().catch(() => {});
            return;
        }
        const song = catalog.find(item => item.id === String(request.id || '').padStart(5, '0'));
        if (!song || !request.singer) {
            await snapshot.ref.update({
                processed: true,
                rejected: 'Esta música não está disponível no catálogo da cabine.'
            });
            return;
        }
        await enqueue(song, request.singer, false, {
            singerUid: request.singerUid || null,
            requesterUid: request.requesterUid || request.singerUid || null,
            requestKey: snapshot.key,
            confirmRequest: true,
            time: Number(request.timestamp) || Date.now()
        });
        processedRequestKeys.add(snapshot.key);
        saveSession();
    }

    function stopRoomListeners() {
        if (commandQuery && commandHandler) commandQuery.off('child_added', commandHandler);
        if (requestRef && requestHandler) requestRef.off('child_added', requestHandler);
        commandQuery = commandHandler = requestRef = requestHandler = null;
        if (connectionRef && connectionHandler) connectionRef.off('value', connectionHandler);
        if (controllerRef && controllerHandler) controllerRef.off('value', controllerHandler);
        if (reactionsRef && reactionHandler) reactionsRef.off('child_added', reactionHandler);
        connectionRef = connectionHandler = controllerRef = controllerHandler = null;
        reactionsRef = reactionHandler = null;
        if (youtubePendingRef && youtubePendingHandler) youtubePendingRef.off('value', youtubePendingHandler);
        youtubePendingRef = youtubePendingHandler = null;
        pendingYoutube = {};
        renderPendingYoutube();
    }

    function startRoomListeners() {
        const generation = roomGeneration;
        const ref = roomRef;
        // createdAt é relógio do servidor: comparar com o relógio local sem
        // a correção descartava comandos de aparelho com hora adiantada.
        const startedAt = Date.now() + serverTimeOffset - 5000;
        commandQuery = roomRef.child('host_commands').limitToLast(20);
        commandHandler = snapshot => {
            if (generation !== roomGeneration || roomRef !== ref) return;
            const value = snapshot.val() || {};
            if (Number(value.createdAt) >= startedAt) handleCommand(snapshot);
            else snapshot.ref.remove().catch(console.warn);
        };
        commandQuery.on('child_added', commandHandler);
        requestRef = roomRef.child('pedidos');
        requestHandler = snapshot => {
            if (generation !== roomGeneration || roomRef !== ref) return;
            handleRequest(snapshot).catch(console.error);
        };
        requestRef.on('child_added', requestHandler);
        connectionRef = db.ref('.info/connected');
        connectionHandler = snapshot => {
            const online = snapshot.val() === true;
            elements.connection.textContent = online ? 'TV ONLINE' : 'TV SEM INTERNET';
            elements.connection.classList.toggle('is-offline', !online);
            elements.stage.classList.toggle('is-offline', !online);
            if (online && generation === roomGeneration && roomRef === ref) {
                ref.child('info').update({
                    status: 'online',
                    reconnectedAt: firebase.database.ServerValue.TIMESTAMP
                }).then(() => armDisconnectState()).catch(error => console.warn('Não foi possível restaurar a presença da TV.', error));
            }
        };
        connectionRef.on('value', connectionHandler);
        controllerRef = roomRef.child(`dj_controllers/${currentHostUid}`);
        controllerHandler = snapshot => {
            if (generation !== roomGeneration || roomRef !== ref) return;
            const connected = snapshot.numChildren() > 0;
            elements.controllerStatus.textContent = connected ? 'CELULAR DO DJ CONECTADO' : 'AGUARDANDO CELULAR DO DJ';
            elements.controllerStatus.classList.toggle('is-connected', connected);
        };
        controllerRef.on('value', controllerHandler);
        reactionsRef = roomRef.child('reactions');
        reactionHandler = snapshot => {
            if (generation !== roomGeneration || roomRef !== ref) return;
            spawnReaction(snapshot.val());
            setTimeout(() => snapshot.ref.remove().catch(() => {}), 6500);
        };
        reactionsRef.on('child_added', reactionHandler);
        youtubePendingRef = roomRef.child('youtube_pending');
        youtubePendingHandler = snapshot => {
            if (generation !== roomGeneration || roomRef !== ref) return;
            pendingYoutube = snapshot.val() || {};
            renderPendingYoutube();
        };
        youtubePendingRef.on('value', youtubePendingHandler);
    }

    async function generateRoomCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ2346789';
        for (let attempt = 0; attempt < 8; attempt++) {
            let code = '';
            for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
            if (!(await db.ref(`salas/${code}/info`).once('value')).exists()) return code;
        }
        throw new Error('Não foi possível gerar uma sala livre.');
    }

    function roomInfo(name) {
        return {
            name,
            hostId: currentHostUid,
            hostName: currentHostName || 'DJ',
            hostPhoto: currentUser.photoURL || '',
            status: 'online',
            mode: 'tv-standalone',
            youtubeApprovalRequired,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        };
    }

    function showPartyStage(name) {
        currentPartyName = name;
        elements.partyName.textContent = name;
        elements.roomLabel.textContent = `SALA ${currentRoom}`;
        elements.idleRoom.textContent = `SALA ${currentRoom}`;
        elements.connection.textContent = 'TV ONLINE';
        elements.controllerStatus.textContent = 'AGUARDANDO CELULAR DO DJ';
        elements.controllerStatus.classList.remove('is-connected');
        renderQr();
        renderQueue();
        // Palco sempre coerente com o estado: sem musica atual, intervalo
        // com QRs visivel e nenhuma caixa da festa anterior.
        elements.idle.hidden = Boolean(currentSongId);
        elements.nowPlaying.hidden = !currentSongId;
        elements.stage.classList.toggle('is-playing', Boolean(currentSongId));
        elements.setup.hidden = true;
        elements.stage.hidden = false;
        elements.soundLabel.textContent = soundEnabled ? 'Desativar som' : 'Ativar som';
        elements.stage.focus({ preventScroll: true });
        showToolbar();
        requestWakeLock();
        startPlanMonitor();
    }

    async function requestWakeLock() {
        if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || wakeLock) return;
        try {
            wakeLock = await navigator.wakeLock.request('screen');
            wakeLock.addEventListener('release', () => { wakeLock = null; }, { once: true });
        } catch (error) { console.info('A TV não permitiu manter a tela ativa.', error); }
    }

    function toggleAccess(force) {
        const show = typeof force === 'boolean' ? force : !elements.stage.classList.contains('show-access');
        elements.stage.classList.toggle('show-access', show);
        elements.idle.hidden = show ? false : Boolean(currentSongId);
        elements.showAccessLabel.textContent = show ? 'Fechar QR Codes' : 'Mostrar QR Codes';
        // QR grande manual não fica esquecido sobre a festa: fecha sozinho
        // em 20s e playCurrent fecha ao começar a próxima música.
        clearTimeout(accessTimer);
        if (show) accessTimer = setTimeout(() => toggleAccess(false), 20000);
        showToolbar();
    }

    function armDisconnectState() {
        return roomRef.child('info').onDisconnect().update({
            status: 'offline',
            disconnectedAt: firebase.database.ServerValue.TIMESTAMP
        });
    }

    async function createParty(name) {
        await ensurePlanAccess();
        showError(elements.roomError);
        await loadCatalog();
        if (!catalog.length) throw new Error('O catálogo não pôde ser carregado.');
        const previousSession = readSession();
        if (previousSession?.uid === currentUser.uid) {
            const previousRef = db.ref(`salas/${previousSession.code}`);
            const previousInfo = (await previousRef.child('info').once('value')).val();
            if (previousInfo?.hostId === currentHostUid) await previousRef.remove().catch(() => {});
        }
        clearSession();
        // Festa nova na mesma pagina comeca limpa, mesmo se a anterior
        // nao passou pelo encerrar (pareamento, troca de conta): listeners
        // da sala antiga desligados e player/tela zerados.
        stopRoomListeners();
        resetPartyState();
        currentRoom = await generateRoomCode();
        youtubeApprovalRequired = elements.youtubeApproval.checked;
        roomRef = db.ref(`salas/${currentRoom}`);
        await roomRef.set({
            info: roomInfo(name),
            queue_v13: '[]',
            host_state: { playing: false, volume, pitch: 1, toneAvailable: false, updatedAt: firebase.database.ServerValue.TIMESTAMP }
        });
        await armDisconnectState();
        try { localStorage.setItem('lastStandalonePartyName', name); } catch {}
        showPartyStage(name);
        saveSession({ currentSongId: '', currentTime: 0, wasPlaying: false });
        startRoomListeners();
        if (activePairing) {
            await functions.httpsCallable('completeTvPairing')({
                pairId: activePairing.pairId,
                secret: activePairing.tvSecret,
                roomCode: currentRoom
            });
            activePairing = null;
        }
    }

    async function resumeParty() {
        await ensurePlanAccess();
        const session = readSession();
        if (!session || session.uid !== currentUser?.uid) throw new Error('A festa anterior não está mais disponível.');
        await loadCatalog();
        const resumeRef = db.ref(`salas/${session.code}`);
        const snapshot = await resumeRef.once('value');
        const remote = snapshot.val();
        if (remote?.info?.hostId && remote.info.hostId !== currentHostUid) throw new Error('O código anterior agora pertence a outra festa.');
        const resumedQueue = remote ? parseQueue(remote.queue_v13) : (Array.isArray(session.queue) ? session.queue : []);
        const resumedRanking = Array.isArray(session.sessionRanking) ? session.sessionRanking.slice(0, 5) : [];
        const resumedKeys = new Set(Array.isArray(session.processedRequestKeys) ? session.processedRequestKeys : []);
        resumedQueue.forEach(item => { if (item.requestKey) resumedKeys.add(item.requestKey); });
        const resumedVolume = Math.max(0, Math.min(1, Number(remote?.host_state?.volume ?? session.volume ?? .7)));
        const remoteSongId = String(remote?.now_playing?.songId || '');
        const savedSongId = String(session.currentSongId || '');
        const candidateSongId = remoteSongId || savedSongId;
        const hasCurrent = Boolean(resumedQueue[0] && (isYoutube(resumedQueue[0]) ? `YT:${resumedQueue[0].youtubeId}` : String(resumedQueue[0].id).padStart(5, '0')) === candidateSongId);
        const resumeAt = Number(remote?.now_playing?.time?.current ?? session.currentTime) || 0;
        const wasPlaying = remote?.now_playing?.playing ?? session.wasPlaying ?? false;
        // Reentrada limpa: zera qualquer festa anterior nesta pagina e so
        // entao aplica fila/ranking da festa retomada.
        stopRoomListeners();
        resetPartyState();
        currentRoom = session.code;
        currentPartyName = session.name || 'Minha festa';
        roomRef = resumeRef;
        youtubeApprovalRequired = remote?.info?.youtubeApprovalRequired === true;
        elements.youtubeApproval.checked = youtubeApprovalRequired;
        queue = resumedQueue;
        sessionRanking = resumedRanking;
        processedRequestKeys = resumedKeys;
        volume = resumedVolume;
        renderRanking();
        renderQueue();
        await roomRef.update({
            info: roomInfo(currentPartyName),
            queue_v13: JSON.stringify(queue),
            host_state: { playing: Boolean(hasCurrent && wasPlaying), volume, pitch: 1, toneAvailable: false, updatedAt: firebase.database.ServerValue.TIMESTAMP }
        });
        await armDisconnectState();
        showPartyStage(currentPartyName);
        if (hasCurrent) await playCurrent({ resumeAt, autoplay: Boolean(wasPlaying), intro: false });
        else if (queue.length) await playCurrent({ autoplay: false, intro: false });
        else saveSession({ currentSongId: '', currentTime: 0, wasPlaying: false });
        startRoomListeners();
    }

    async function endParty() {
        const ref = roomRef;
        stopPlanMonitor();
        planBlocked = false;
        showPlanBanner('');
        elements.planOverlay.hidden = true;
        stopRoomListeners();
        // Zera player, fila, ranking e tela ANTES de remover a sala: nada
        // da festa encerrada pode aparecer na proxima festa desta pagina.
        resetPartyState();
        elements.stage.classList.remove('toolbar-visible');
        clearTimeout(toolbarTimer);
        if (wakeLock) await wakeLock.release().catch(() => {});
        wakeLock = null;
        if (ref) {
            await ref.onDisconnect().cancel().catch(() => {});
            await ref.remove().catch(console.warn);
        }
        clearSession();
        showSetup(elements.connect);
    }

    async function forgetSavedParty() {
        const session = readSession();
        if (session?.uid === currentUser?.uid) {
            const savedRef = db.ref(`salas/${session.code}`);
            const info = (await savedRef.child('info').once('value')).val();
            if (info?.hostId === currentHostUid) await savedRef.remove().catch(() => {});
        }
        clearSession();
    }

    document.getElementById('tvGoogle').addEventListener('click', async event => {
        showError(elements.authError);
        event.currentTarget.disabled = true;
        try { await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); }
        catch (error) {
            if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(error.code)) {
                showError(elements.authError, `Não foi possível entrar com Google${error.code ? ` (${error.code})` : ''}.`);
            }
        } finally { event.currentTarget.disabled = false; }
    });

    document.getElementById('tvEmailForm').addEventListener('submit', async event => {
        event.preventDefault();
        showError(elements.authError);
        const button = event.currentTarget.querySelector('[type="submit"]');
        button.disabled = true;
        try { await auth.signInWithEmailAndPassword(document.getElementById('tvEmail').value.trim(), document.getElementById('tvPassword').value); }
        catch { showError(elements.authError, 'E-mail ou senha inválidos.'); }
        finally { button.disabled = false; }
    });

    document.getElementById('tvRoomForm').addEventListener('submit', async event => {
        event.preventDefault();
        const name = elements.partyInput.value.trim();
        if (!name) return;
        const button = event.currentTarget.querySelector('[type="submit"]');
        button.disabled = true;
        button.textContent = 'Abrindo festa…';
        try { await createParty(name); }
        catch (error) { console.error(error); showError(elements.roomError, error.message || 'Não foi possível abrir a festa nesta TV.'); }
        finally { button.disabled = false; button.textContent = 'Abrir festa na TV'; }
    });

    document.getElementById('tvResumeParty').addEventListener('click', async event => {
        const button = event.currentTarget;
        showError(elements.roomError);
        button.disabled = true;
        button.textContent = 'Retomando…';
        try { await resumeParty(); }
        catch (error) {
            console.error(error);
            showError(elements.roomError, error.message || 'Não foi possível retomar a festa.');
        } finally { button.disabled = false; button.textContent = 'Retomar'; }
    });

    document.getElementById('tvForgetParty').addEventListener('click', () => forgetSavedParty().catch(console.warn));
    elements.startPairing.addEventListener('click', startPairing);
    elements.planRecheck.addEventListener('click', event => recheckPlan(event.currentTarget));
    elements.planOverlayRecheck.addEventListener('click', event => recheckPlan(event.currentTarget));

    elements.logout.addEventListener('click', async () => { if (roomRef) await endParty(); await auth.signOut(); });
    document.getElementById('tvChangeRoom').addEventListener('click', async () => {
        if (window.confirm('Encerrar esta festa e remover a sala?')) await endParty();
    });
    elements.sound.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        elements.video.muted = !soundEnabled;
        try { youtubePlayer?.mute && (soundEnabled ? youtubePlayer.unMute() : youtubePlayer.mute()); } catch {}
        elements.soundLabel.textContent = soundEnabled ? 'Desativar som' : 'Ativar som';
        if (soundEnabled && startPlaybackMode === 'unmute') { startPlaybackMode = 'play'; elements.startPlayback.hidden = true; }
        if (soundEnabled && currentSongId && isCurrentPaused()) requestPlayback();
    });
    function fullscreenElement() {
        return document.fullscreenElement || document.webkitFullscreenElement || null;
    }
    function updateFullscreenLabel() {
        if (elements.fullscreenLabel) elements.fullscreenLabel.textContent = fullscreenElement() ? 'Sair da tela cheia' : 'Tela cheia';
    }
    async function exitFullscreen() {
        if (!fullscreenElement()) return false;
        try {
            if (document.exitFullscreen) await document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
            else if (document.webkitCancelFullScreen) document.webkitCancelFullScreen();
        } catch {}
        updateFullscreenLabel();
        return true;
    }
    async function toggleFullscreen() {
        try {
            if (fullscreenElement()) { await exitFullscreen(); return; }
            const root = document.documentElement;
            if (root.requestFullscreen) await root.requestFullscreen();
            else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
            else { alert('Use a opção de tela cheia do navegador.'); return; }
        } catch { alert('Use a opção de tela cheia do navegador.'); }
        updateFullscreenLabel();
    }
    elements.fullscreen.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', updateFullscreenLabel);
    document.addEventListener('webkitfullscreenchange', updateFullscreenLabel);
    updateFullscreenLabel();
    elements.showAccess.addEventListener('click', () => toggleAccess());
    elements.startPlayback.addEventListener('click', async () => {
        if (startPlaybackMode === 'skip') {
            elements.startPlayback.hidden = true;
            startPlaybackMode = 'play';
            await finishCurrent();
            return;
        }
        if (startPlaybackMode === 'unmute') {
            soundEnabled = true;
            elements.video.muted = false;
            elements.soundLabel.textContent = 'Desativar som';
            startPlaybackMode = 'play';
            elements.startPlayback.hidden = true;
            if (elements.video.paused) requestPlayback();
            return;
        }
        requestPlayback();
    });
    elements.video.addEventListener('play', () => { if (!suppressVideoEvents) publishPlaying(true).catch(console.warn); });
    elements.video.addEventListener('pause', () => { if (!suppressVideoEvents && currentSongId && !elements.video.ended) publishPlaying(false).catch(console.warn); });
    elements.video.addEventListener('ended', () => showScoreAndAdvance().catch(console.error));
    elements.video.addEventListener('timeupdate', () => {
        const total = Number(elements.video.duration) || 0;
        const current = Number(elements.video.currentTime) || 0;
        elements.progress.style.width = `${total ? current / total * 100 : 0}%`;
        if (roomRef && currentSongId && Date.now() - lastTimePublish > 1000) {
            lastTimePublish = Date.now();
            roomRef.child('now_playing/time').set({ current, total }).catch(() => {});
            saveSession({ currentTime: current });
        }
    });
    elements.video.addEventListener('error', () => {
        if (suppressVideoEvents || !currentSongId || !elements.video.getAttribute('src')) return;
        handleVideoFailure(playbackGeneration, Number(elements.video.currentTime) || 0, 'error');
    });
    elements.video.addEventListener('playing', () => {
        clearVideoWatchdog();
        if (startPlaybackMode === 'play') elements.startPlayback.hidden = true;
    });
    setInterval(() => {
        if (!roomRef || !currentSongId || !isYoutube(queue[0])) return;
        try {
            const current = Number(youtubePlayer?.getCurrentTime()) || 0;
            const total = Number(youtubePlayer?.getDuration()) || 0;
            elements.progress.style.width = `${total ? current / total * 100 : 0}%`;
            roomRef.child('now_playing/time').set({ current, total }).catch(() => {});
            saveSession({ currentTime: current });
        } catch {}
    }, 1000);
    function hideToolbar() {
        clearTimeout(toolbarTimer);
        elements.stage.classList.remove('toolbar-visible');
        // Sem tirar o foco, :focus-within/hover seguravam a toolbar aberta
        // para sempre sobre o video.
        if (document.getElementById('tvToolbar')?.contains(document.activeElement)) {
            elements.stage.focus({ preventScroll: true });
        }
    }
    function showToolbar() {
        clearTimeout(toolbarTimer);
        elements.stage.classList.add('toolbar-visible');
        toolbarTimer = setTimeout(hideToolbar, 2500);
    }
    elements.stage.addEventListener('pointermove', showToolbar);
    document.getElementById('tvToolbar')?.addEventListener('focusin', showToolbar);
    function remoteFocusables() {
        return [...document.querySelectorAll('button:not([disabled]), a[href], input:not([disabled])')]
            .filter(node => !node.closest('[hidden]') && node.getClientRects().length);
    }

    function moveRemoteFocus(direction) {
        const focusable = remoteFocusables();
        if (!focusable.length) return;
        const current = document.activeElement;
        // No palco sem foco em controle, a primeira seta revela a toolbar.
        if (!elements.stage.hidden && !focusable.includes(current)) {
            showToolbar();
            (elements.startPlayback.hidden ? elements.sound : elements.startPlayback).focus();
            return;
        }
        if (!focusable.includes(current)) { focusable[0].focus(); return; }
        const from = current.getBoundingClientRect();
        const cx = from.left + from.width / 2;
        const cy = from.top + from.height / 2;
        let best = null;
        let bestScore = Infinity;
        focusable.forEach(node => {
            if (node === current) return;
            const rect = node.getBoundingClientRect();
            const dx = rect.left + rect.width / 2 - cx;
            const dy = rect.top + rect.height / 2 - cy;
            const primary = direction === 'left' ? -dx : direction === 'right' ? dx : direction === 'up' ? -dy : dy;
            if (primary <= 4) return;
            const secondary = Math.abs(direction === 'left' || direction === 'right' ? dy : dx);
            const score = primary + secondary * 2;
            if (score < bestScore) { bestScore = score; best = node; }
        });
        if (best) {
            best.focus();
            if (!elements.stage.hidden) showToolbar();
            return;
        }
        // Sem vizinho na direcao: circula na ordem da tela.
        const step = direction === 'left' || direction === 'up' ? -1 : 1;
        const index = focusable.indexOf(current);
        focusable[(index + step + focusable.length) % focusable.length].focus();
        if (!elements.stage.hidden) showToolbar();
    }

    function handleRemoteBack() {
        // Voltar sai primeiro da tela cheia, antes de qualquer outra acao.
        if (fullscreenElement()) { exitFullscreen(); return; }
        if (!elements.stage.hidden) {
            if (!elements.planOverlay.hidden) { elements.planOverlayRecheck.focus(); return; }
            if (elements.stage.classList.contains('show-access')) {
                toggleAccess(false);
                elements.showAccess.focus();
            } else if (elements.stage.classList.contains('toolbar-visible') || elements.stage.contains(document.activeElement) && document.activeElement !== elements.stage) {
                hideToolbar();
            }
            // Sem overlay aberto, voltar nao sai da festa.
            return;
        }
        window.location.href = 'cabine.html';
    }

    window.addEventListener('keydown', event => {
        const key = event.key;
        const stageVisible = !elements.stage.hidden;
        const typing = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)
            && document.activeElement.type !== 'checkbox';

        if (stageVisible && ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop'].includes(key)) {
            event.preventDefault();
            showToolbar();
            if (key === 'MediaPlayPause') togglePlayback().catch(console.warn);
            else if (key === 'MediaPlay') { if (currentSongId && isCurrentPaused()) requestPlayback(); else togglePlayback().catch(console.warn); }
            else if (currentSongId && !isCurrentPaused()) togglePlayback().catch(console.warn);
            return;
        }
        const isBack = ['Escape', 'BrowserBack', 'GoBack'].includes(key)
            || event.keyCode === 461 || event.keyCode === 10009
            || (key === 'Backspace' && !typing);
        if (isBack) {
            event.preventDefault();
            handleRemoteBack();
            return;
        }
        if (stageVisible && !typing && key.length === 1) {
            const letter = key.toLowerCase();
            if (letter === 'f') document.getElementById('tvFullscreen').click();
            if (letter === 'm') elements.sound.click();
            if (letter === 'q') elements.showAccess.click();
        }
        if (key === 'Enter' && document.activeElement?.type === 'checkbox') {
            event.preventDefault();
            document.activeElement.click();
            return;
        }
        const directions = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
        if (!directions[key]) return;
        // Digitando, esquerda/direita movem o cursor; cima/baixo navegam.
        if (typing && (key === 'ArrowLeft' || key === 'ArrowRight')) return;
        event.preventDefault();
        moveRemoteFocus(directions[key]);
    });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && !elements.stage.hidden) requestWakeLock();
    });

    auth.onAuthStateChanged(async user => {
        currentUser = user;
        currentHostUid = '';
        currentHostName = '';
        elements.logout.hidden = !user;
        if (!user) { stopPlanMonitor(); stopPlanGateListener(); stopRoomListeners(); resetPartyState(); planAccess = null; planBlocked = false; pendingPartyName = ''; showSetup(elements.auth); return; }
        try {
            const token = await user.getIdTokenResult();
            currentHostUid = token.claims.djUid || user.uid;
            currentHostName = token.claims.djName || user.displayName || user.email || 'DJ';
        } catch {
            currentHostUid = user.uid;
            currentHostName = user.displayName || user.email || 'DJ';
        }
        elements.identity.textContent = `Conectado como ${currentHostName}`;
        if (activePairing?.partyName && !pairedPartyStarting) {
            pairedPartyStarting = true;
            pendingPartyName = activePairing.partyName;
            try { await createParty(activePairing.partyName); pendingPartyName = ''; }
            catch (error) {
                if (!error.planGate) {
                    console.error('Falha ao abrir festa pareada:', error);
                    showSetup(elements.auth);
                    showError(elements.authError, error.message || 'Não foi possível abrir a festa pareada.');
                }
            } finally { pairedPartyStarting = false; }
            return;
        }
        try { elements.partyInput.value = localStorage.getItem('lastStandalonePartyName') || ''; } catch {}
        planAccess = await fetchPlanAccess();
        if (!planAccess.allowed) { showPlanGate(planAccess); return; }
        showSetup(elements.connect);
        refreshResumeCard();
        loadCatalog().catch(error => console.warn('Catálogo ainda não disponível:', error));
    });
})();
