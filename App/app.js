(function () {

    // XANDU-OKÊ Next Gen - app.js (Clean Build)

    "use strict";

    // ─── State ───────────────────────────────────────────────────────────────────

    let catalog = [];

    let queue = [];

    let currentCode = "";

    let isPlaying = false;

    let currentAudio = null;

    let maxVolume = 0;
    let micSongSamples = 0;
    let micPerformanceFrames = []; // metricas agregadas ~10/s, sem audio gravado
    let micLastFrameAt = 0;
    let performanceScoreSettings = null;

    let audioContext = null, analyzer = null, dataArray = null;

    let pitchShifter = null;

    let audioSource = null;

    let currentPitch = 1.0;
    let tonePerformanceId = "";
    let toneManuallyAdjusted = false;

    let currentCallAudio = null; // Áudio ativo da apresentação do próximo cantor

    let currentCallTimer = null; // Timer ativo da apresentação do próximo cantor
    let scoreFlowActive = false;
    let startApproved = false; // "Aprovar o início": sequência liberada pelo DJ
    let waitingStartApproval = false; // Fila pronta aguardando o play do DJ
    let engagementAdActive = false;
    let engagementAdTimer = null;
    let interactionAdAudio = null; // Vinheta única da divulgação no telão
    let interactionAdAudioTimer = null;
    let lastInteractionAdSfx = 0; // Última Divulgacao_N tocada (0 = nenhuma)
    let engagementAdContinuation = null;
    let engagementAdIndex = -1;
    let completedPresentationsSinceAd = 0;
    let partyRankingTransition = 0;
    let displayedPartyRanking = '';
    let rankingRefreshTimer = null;
    const PARTY_RANKING_CATEGORIES = [
        ['points', 'Participação na festa', 'fa-star', 'pts'],
        ['songs', 'Rei/Rainha do Karaokê', 'fa-microphone', 'músicas'],
        ['launched', 'Maior desafiador', 'fa-fire', 'desafios'],
        ['challenges', 'Mais corajoso', 'fa-shield-halved', 'concluídos'],
        ['groups', 'Parceiro de palco', 'fa-people-group', 'grupos'],
        ['recruits', 'Recrutador', 'fa-bullhorn', 'recrutados'],
        ['receivedVotes', 'Queridinho da galera', 'fa-heart', 'votos'],
        ['streak', 'Incendiário', 'fa-bolt', 'sequência'],
        ['audios', 'Locutor da festa', 'fa-microphone-lines', 'recados']
    ];

    function safeEscape(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    let controlsTimeout = null;

    let idleTimeout = null;

    let screensaverImages = [];

    let screensaverIndex = 0;

    let screensaverInterval = null;

    let forcedScore = null; // Flag para nota 100 discreta (tecla ',')

    let ytPlayer = null;         // Referência global ao YouTube IFrame (não usado diretamente)

    let ytAmbientPlayer = null;  // Player de música ambiente (YouTube API)
    let ytQueuePlayer = null;    // Player de pedidos do YouTube na fila da Cabine PC
    let ytQueueStateTimer = null;

    let isAmbientPlaying = false;

    let ambientLastTime = 0;

    let ambientLastIndex = 0;

    let isDestroyingAmbient = false;

    let ambientRankingTimer = null;

    let ambientRankingPage = 0;

    let ambientStateTimer = null;

    let ambientPublishedVideo = '';

    let ambientVideoRevision = 0;

    let currentVotes = {}; // Armazena votos por usuário da música atual (v9)
    let sessionRanking = []; // Armazena os melhores da noite (v20)
    let currentVolume = parseFloat(localStorage.getItem('djVolume') || '0.7');

    // ─── Cloud Media Settings ─────────────────────────────────────────────────────

    // Coloque aqui o endereço raiz onde suas MP4 ficarão hospedadas (R2, B2, S3, etc)

    // Exemplo: "https://media.unodev.com.br/Musicas/" - Não deixe de incluir a "/" no final.

    // Deixe vazio ("") para buscar localmente na hospedagem atual.

    const CDN_BASE_URL = "https://media.unodev.com.br/file/karaoke-midia/Musicas/";

    // ─── Settings State ───────────────────────────────────────────────────────────

    let settings = {

        autoFullscreen: false,

        ambientUrl: "",

        ambientRankingMode: "balanced",

        playIntroCall: true,
        approveStart: false,
        autoApproveVoiceMessages: false,

        interactionAdsEnabled: true,
        interactionAdsFrequency: 3,
        interactionAdsDuration: 8,

        screensaverTimeout: 30000,

        enableScore: true,

        scoreMode: 'mic',

        minRandomScore: 75,

        scoreWeights: { mic: 35, audience: 60, random: 5 },

        difficulty: 'normal'

    };

    let trialUsedMs = 0;

    let trialTimer = null;
    let premiumTimer = null;

    const TRIAL_LIMIT_MS = window.PlanAccess?.TRIAL_LIMIT_MS || 1800000; // 30 Minutos

    // ─── SaaS Room Auth & Firebase Config ──────────────────────────────────────────

    const firebaseConfig = {

        apiKey: "AIzaSyCnZ8hoE3NGNx2t490Yw12AxlCqVjSguig",

        authDomain: "karaoke-party-online.firebaseapp.com",

        databaseURL: "https://karaoke-party-online-default-rtdb.firebaseio.com",

        projectId: "karaoke-party-online",

        storageBucket: "karaoke-party-online.firebasestorage.app",

        messagingSenderId: "1059879567957",

        appId: "1:1059879567957:web:d4cb88563b39fe08934adc"

    };

    firebase.initializeApp(firebaseConfig);

    const db = firebase.database();

    const auth = firebase.auth();

    const googleProvider = new firebase.auth.GoogleAuthProvider();

    let currentRoomCode = null;
    let startingRoom = false;
    let stopRoomPresence = () => {};
    let catalogReady = false;
    const pendingCatalogRequests = new Map();

    let currentRoomName = "Festa do DJ";

    let hostCommandsQuery = null;

    let hostCommandHandler = null;

    let serverTimeOffset = 0;
    db.ref('.info/serverTimeOffset').on('value', snapshot => {
        const offset = Number(snapshot.val());
        if (Number.isFinite(offset)) serverTimeOffset = offset;
    });

    let hostUser = null;

    let isPremium = false; // Novo: Status VIP
    let planListenerUid = null;
    let hostHasWhatsapp = false;
    let checkoutReturnPending = new URLSearchParams(window.location.search).has('session_id');

    let subscriptionData = null; // Novo: Detalhes da assinatura (expiração, plano)

    const hostMemePhrases = [
        "Atenção, porque agora o microfone tem dono: [Nome]!",
        "Pode abrir espaço que [Nome] chegou para cantar!",
        "O palco está pronto. O microfone também. Agora é com [Nome]!",
        "A próxima apresentação tem nome: [Nome]!",
        "Sem pressão nenhuma... pode chegar, [Nome]!",
        "Atenção, plateia: [Nome] assumiu o microfone!",
        "A música foi escolhida. Agora não tem mais volta, [Nome]!",
        "Preparem os ouvidos e o coração: chegou [Nome]!",
        "O karaokê continua e agora é a vez de [Nome]!",
        "Quem está pronto para mais uma? Porque [Nome] está!",
        "O palco foi liberado. Pode entrar, [Nome]!",
        "Chegou o momento. Respira fundo e vai, [Nome]!",
        "A próxima voz da noite atende pelo nome de [Nome]!",
        "Agora é oficial: [Nome] está com o microfone!",
        "Tudo pronto por aqui. Só faltava [Nome]!",
        "Pode aumentar o volume: [Nome] chegou!",
        "A noite ainda tem história para contar. Com vocês, [Nome]!",
        "Atenção: [Nome] está prestes a fazer acontecer!",
        "O microfone mudou de mãos. Agora é com [Nome]!",
        "A próxima performance começa com um nome: [Nome]!",
        "Segura essa, porque [Nome] vem aí!",
        "O palco está por conta de [Nome]!",
        "A plateia pediu música. [Nome] resolveu atender!",
        "A próxima música já tem protagonista: [Nome]!",
        "Chegou a hora de [Nome] mostrar serviço!",
        "Pode preparar os aplausos: [Nome] está na área!",
        "Agora é aquele momento em que tudo pode acontecer: [Nome] no microfone!",
        "A responsabilidade agora está oficialmente nas mãos de [Nome]!",
        "O show segue e [Nome] é a próxima atração!",
        "Senhoras e senhores... com vocês, [Nome]!",
        "A confiança chegou primeiro. Agora vem [Nome]!",
        "É hora de descobrir o que [Nome] anda cantando por aí!",
        "O microfone está ligado. [Nome] também!",
        "O próximo capítulo da noite começa agora com [Nome]!",
        "Pode vir tranquilo... ou não. É a vez de [Nome]!"
    ];

    let activeUsers = {};

    let recentSingers = JSON.parse(localStorage.getItem('recentSingers') || '[]');

    // ─── Sound Banks ──────────────────────────────────────────────────────────────

    const sounds = {
        suspense: "../SFX/Dando_nota.mp3",
        low: "../SFX/Nota_baixa.mp3",
        med: "../SFX/Nota_media.mp3",
        high: "../SFX/Nota_alta.mp3",
        max: "../SFX/Nota_maxima.mp3",
        applause: "../SFX/Aplausos.mp3"
    };

    const scorePhrases = {

        low: [

            "A nota pode ter sido baixa, mas o seu carisma conquistou o público!",

            "Nota baixa? Isso é só para dar um toque de mistério à sua performance!",

            "Quem precisa de notas altas quando se tem tanto charme não palco?",

            "A próxima música vai ser melhor... se você cantar em playback!"

        ],

        med1: [

            "Você não desafinou, apenas explorou novas notas musicais!",

            "Você está mantendo o mistério, guardando o melhor para o final!",

            "A próxima música vai ser melhor... porque você já aqueceu a voz!",

            "Seu talento é como um diamante em bruto, pronto para polir!"

        ],

        med2: [

            "Não foi um 'Zerou a vida', mas você está evoluindo!",

            "Seu talento é como vinho: melhora a cada nota não karaokê!",

            "Essa música é tão difícil que até o cantor original desafina!",

            "Cê tá cantando tão bem que até o cachorro tá latindo junto!"

        ],

        high: [

            "Arrasou não karaokê, cantou que nem o Roberto Carlos! Mancando.",

            "Você arrasou! Tá saindo da jaula o monstro!",

            "Arrebentou! Quase que o Chacrinha voltou só pra te dar um troféu!",

            "Nota 10? Treina mais um pouquinho e você deixa o Pavarotti não chinelo!",

            "Arrasou, com esta voz vc vai longe! Vai chegar em Japeri!",

            "Cantou como um canarinho. Cuidado! Vão querer te engaiolar!"

        ],

        max: [

            "Nota máxima, hein? Só para os 'mitos' do karaokê!",

            "Nota máxima? Só posso dizer: 'é verdade esse bilete'!",

            "Canta muito! É o famoso 'quem sabe faz ao vivo'!",

            "Que performance! Já pode largar o emprego e virar cantor profissional!",

            "Sua voz é tão boa que até o microfone ficou emocionado!",

            "A galera tá tão impressada que até esqueceu de filmar!"

        ]

    };

    // ─── DOM Refs (after DOMContentLoaded) ───────────────────────────────────────

    let songSearch, songList, queueList, playerArea;

    let topInfoTitle, topInfoArtist, topInfoBox;

    let codeEntryOverlay, codeDisplay, codeSongInfo;

    let modal;
    const songSearchRequests = new Map();

    // ─── Init ─────────────────────────────────────────────────────────────────────

    document.addEventListener("DOMContentLoaded", () => {

        songSearch = document.getElementById('songSearch');

        songList = document.getElementById('songList');

        queueList = document.getElementById('queueList');

        playerArea = document.getElementById('player');

        topInfoTitle = document.getElementById('topInfoTitle');

        topInfoArtist = document.getElementById('topInfoArtist');

        topInfoBox = document.getElementById('topInfoBox');

        codeEntryOverlay = document.getElementById('codeEntryOverlay');

        codeDisplay = document.getElementById('codeDisplay');

        codeSongInfo = document.getElementById('codeSongInfo');

        modal = document.getElementById('customModal');

        const fullscreenContainer = document.getElementById('playerContainer');
        const syncFullscreenClass = () => {
            fullscreenContainer?.classList.toggle(
                'is-native-fullscreen',
                document.fullscreenElement === fullscreenContainer || document.webkitFullscreenElement === fullscreenContainer
            );
            updateFullscreenQueue();
        };
        document.addEventListener('fullscreenchange', syncFullscreenClass);
        document.addEventListener('webkitfullscreenchange', syncFullscreenClass);

        ensureRankingTicker();
        rankingRefreshTimer = setInterval(refreshRankingTicker, 1500);
        window.addEventListener('pagehide', () => clearInterval(rankingRefreshTimer), {once:true});

        // Carregar catálogo dinâmico (v17)
        // Sincronização Fragmentada de Elite (v22 - Míssil)
        if (songList) songList.innerHTML = "<div style='padding:20px; color:var(--text-muted);' id='syncMsg'><i class='fas fa-sync fa-spin'></i> Carregando catálogo...</div>";

        db.ref('config/catalog').on('value', async snap => {
            const config = snap.val();
            if (!config) { loadLocalFallback(); return; }

            try {
                const totalChunks = config.totalChunks || 0;
                const mode = config.mode || 'legacy';

                if (mode === 'fragmented' && totalChunks > 0) {
                    console.log(`Detectado catálogo fragmentado: ${totalChunks} partes.`);

                    const promises = [];
                    for (let i = 0; i < totalChunks; i++) {
                        promises.push(db.ref(`catalog_chunks/part_${i}`).once('value').then(s => s.val()));
                    }

                    const results = await Promise.all(promises);
                    const allSongs = results.flat().filter(s => s !== null);

                    processCatalogData(allSongs);
                    console.log(`Catálogo sincronizado: ${allSongs.length} músicas`);
                } else if (config.url) {
                    // Fallback para modo Storage Legacy se necessário
                    const blob = await firebase.storage().ref('songs.json').getBlob();
                    const text = await blob.text();
                    const data = JSON.parse(text);
                    processCatalogData(data.musicas);
                    console.log(`Catálogo Legacy: ${data.musicas.length} músicas`);
                }

                if (!catalogReady) loadLocalFallback();
                const msg = document.getElementById('syncMsg');
                if (msg) msg.remove();
            } catch (err) {
                console.warn("Falha na sincronização fragmentada:", err);
                loadLocalFallback();
            }
        });

        // showSyncToast removido - sincronização silenciosa

        function processCatalogData(musicas) {
            catalog = musicas.map(m => ({
                id: String(m.codigo).padStart(5, '0'),
                artist: m.artista,
                title: m.titulo,
                lyrics: m.inicioletra,
                estilo: m.estilo || 'Pop',
                idioma: m.idioma || 'BRA'
            }));
            renderSongs(catalog.slice(0, 50));
            initSearchUI();
            catalogReady = true;
            for (const retry of pendingCatalogRequests.values()) retry();
            pendingCatalogRequests.clear();
        }

        function loadLocalFallback() {
            fetch('songs.json')
                .then(r => r.json())
                .then(data => processCatalogData(data.musicas))
                .catch(err => {
                    console.error("Erro fatal no catálogo:", err);
                    if (songList) songList.innerHTML = "<div style='color:var(--color-state-danger);padding:20px;'>ERRO: Falha ao carregar catálogo.</div>";
                });
        }

        // Autenticação do Host (Firebase)

        initHostAuth();

        // Botão de Play Principal (Barra Inferior): handler único.
        // togglePlay() também aprova o início e começa a fila parada.

        const btnPlay = document.querySelector('.btn-play');

        if (btnPlay) btnPlay.onclick = () => togglePlay();

        // Sem pause ao clicar no centro (Douglas, 2026-12-25: ficou ruim).
        // Pausar/retomar é só pelos controles do player, que somem com a
        // música rolando e voltam quando o DJ mexe na tela.

        // Monitoramento de Inatividade e Comandos
        const resetAllTimers = () => { resetIdleTimer(); showControlsUI(); };
        window.addEventListener('mousemove', resetAllTimers);
        window.addEventListener('mousedown', resetAllTimers);
        window.addEventListener('touchstart', resetAllTimers);
        window.addEventListener('keydown', (e) => {
            resetAllTimers();
            handleHotkey(e);
        });


        resetIdleTimer();

        // Handler de Upload de Fotos (Settings)

        const photoInput = document.getElementById('setPhotosInput');

        if (photoInput) {

            photoInput.onchange = handlePhotoUpload;

        }

        // Initial Load

        loadSettings();

        loadScreensaverImages(); // Carrega fotos salvas

        initSettingsUI();
        initInteractionAdControls();
        initDjYoutubeControls();

        try {
            initAmbientPlayer();
        } catch (e) {
            console.warn("Player ambiente bloqueado ou falhou:", e);
        }

        // Retoma o áudio após interação do usuário

        document.addEventListener('click', () => {
            // Garante que o AudioContext seja retomado em qualquer interação (Autoplay Policy)
            if (audioContext && audioContext.state === 'suspended') {
                audioContext.resume();
            }



        }, { once: false });

        initMobileTabs();

        // Inicializa o slider de volume com o volume salvo
        const volRangeInput = document.getElementById('volRange');
        if (volRangeInput) {
            volRangeInput.value = currentVolume;
        }
        updateVolumeUI();
        updatePlayButton();
    });

    // ─── Host Authentication Logic ────────────────────────────────────────────────

    window.openHostLogin = () => {

        document.getElementById('hostAuthOverlay').style.display = 'flex';

        document.getElementById('hostAuthOverlay').style.opacity = '1';

    };

    window.closeHostLogin = () => {

        const overlay = document.getElementById('hostAuthOverlay');

        overlay.style.opacity = '0';

        setTimeout(() => overlay.style.display = 'none', 300);

    };

    function initHostAuth() {

        const overlay = document.getElementById('hostAuthOverlay');

        const btnGoogle = document.getElementById('btnHostLogin');

        auth.onAuthStateChanged((user) => {

            if (user) {
                try {
                    hostUser = user;
                    overlay.style.opacity = '0';
                    setTimeout(() => overlay.style.display = 'none', 500);

                    const wrapper = document.getElementById('main_wrapper');
                    if (wrapper) { wrapper.style.display = 'grid'; window.scrollTo(0, 0); }

                    // Gravação segura no Banco de Dados
                    const safeName = user.displayName || (user.email ? user.email.split('@')[0] : "DJ");
                    db.ref('users/' + user.uid).update({
                        name: safeName,
                        email: user.email || "sem-email",
                        photo: user.photoURL || '',
                        isHost: true,
                        lastLogin: firebase.database.ServerValue.TIMESTAMP
                    }).catch(err => console.warn("Erro ao atualizar perfil do Host:", err));

                    startPlanListener(user.uid);
                    const adminBtn = document.getElementById('adminMenuBtn');
                    if (adminBtn) {
                        adminBtn.style.display = 'flex';
                        adminBtn.textContent = user.email === 'douglasdrm@gmail.com'
                            ? 'ADMINISTRAÇÃO / MEU PAINEL DE DJ' : 'MEU PAINEL DE DJ';
                    }
                    // FIX: displayName pode ser null em alguns provedores
                    const firstName = (hostUser.displayName || safeName).split(' ')[0];
                    showToast(`Bem-vindo de volta, ${firstName}!`);

                    // Carrega estatísticas e personalização do DJ (v17)
                    db.ref(`users/${hostUser.uid}`).on('value', snap => {
                        const data = snap.val() || {};
                        hostUser.djName = data.djName || '';
                        hostUser.logoBase64 = data.logoBase64 || '';
                        hostUser.stats = data.stats || { totalSongsPlayed: 0 };
                        updateDJUI();
                    });

                    checkSubscriptionAndStartRoom();
                } catch (e) {
                    console.error("Erro crítico na inicialização do Host:", e);
                    alert("Ocorreu um erro ao entrar. Verifique o console ou tente novamente.");
                }
            } else {


                hostUser = null;

                isPremium = false;

                overlay.style.display = 'flex';

                overlay.style.opacity = '1';

                document.getElementById('main_wrapper').style.display = 'none';

            }

        });

        // FIX iOS Safari: detectar iPhone/iPad para usar Popup em vez de Redirect
        // O Safari bloqueia cookies de 3rd-party (ITP), quebrando signInWithRedirect
        const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
            (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

        if (btnGoogle) {
            btnGoogle.onclick = () => {
                // Usar Popup por padrão para máxima confiabilidade visual
                auth.signInWithPopup(googleProvider).catch(err => {
                    console.error("Erro no Login Google:", err);
                    if (err.code === 'auth/popup-blocked') {
                        alert("O popup de login foi bloqueado. Por favor, permita popups para este site.");
                    } else if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
                        alert("Erro ao fazer login: " + err.message);
                    }
                });
            };
        }

        // Processar resultado de redirect ao voltar da tela de login Google (apenas não-iOS)
        if (!isIOS) {
            auth.getRedirectResult().then(result => {
                if (result && result.user) {
                    console.log("Login por redirect bem-sucedido:", result.user.email);
                }
            }).catch(err => {
                if (err.code && err.code !== 'auth/no-auth-event') {
                    console.warn("Erro ao processar redirect de login:", err.code);
                }
            });
        }

    }

    let isHostSignUpMode = false;

    window.toggleHostAuthMode = function () {

        isHostSignUpMode = !isHostSignUpMode;

        const btnSubmit = document.getElementById('btnHostAuthSubmit');

        const switchArea = document.getElementById('hostAuthSwitch');

        if (isHostSignUpMode) {

            btnSubmit.innerText = "SOLICITAR ACESSO / CRIAR";

            switchArea.innerHTML = 'Já tem uma conta de DJ? <span onclick="toggleHostAuthMode()">Fazer Login na Cabine</span>';

        } else {

            btnSubmit.innerText = "ENTRAR NA CABINE";

            switchArea.innerHTML = 'Novo na plataforma? <span onclick="toggleHostAuthMode()">Solicitar Acesso / Criar Conta</span>';

        }

    }

    window.handleHostEmailAuth = function () {

        const email = document.getElementById('hostAuthEmail').value.trim();

        const pass = document.getElementById('hostAuthPassword').value;

        if (!email || !pass) { alert("Preencha e-mail e senha!"); return; }

        if (isHostSignUpMode) {
            auth.createUserWithEmailAndPassword(email, pass)
                .catch(err => {
                    let msg = "Erro ao criar conta: " + err.message;
                    if (err.code === 'auth/email-already-in-use') msg = "Este e-mail já está sendo usado por outro DJ.";
                    if (err.code === 'auth/invalid-email') msg = "E-mail inválido. Verifique o formato.";
                    if (err.code === 'auth/weak-password') msg = "Escolha uma senha mais forte (mínimo 6 caracteres).";
                    alert(msg);
                });
        } else {
            auth.signInWithEmailAndPassword(email, pass)
                .catch(err => {
                    let msg = "Erro ao entrar na cabine: " + err.message;
                    if (err.code === 'auth/user-not-found') msg = "Usuário não cadastrado. Verifique o e-mail ou crie uma conta.";
                    if (err.code === 'auth/wrong-password') msg = "Senha incorreta. Tente novamente ou use 'Esqueci a Senha'.";
                    if (err.code === 'auth/invalid-email') msg = "E-mail inválido. Verifique o formato.";
                    if (err.code === 'auth/user-disabled') msg = "Seu acesso à cabine foi desativado. Contate o administrador.";
                    alert(msg);
                });
        }

    }

    window.hostForgotPassword = function () {

        const email = document.getElementById('hostAuthEmail').value.trim();

        if (!email) { alert("Digite seu e-mail de DJ para receber o link."); return; }

        auth.sendPasswordResetEmail(email)

            .then(() => alert("Link de redefinição enviado ao seu e-mail!"))

            .catch(err => alert("Erro: " + err.message));

    }

    async function checkSubscriptionAndStartRoom() {
        db.ref('users/' + hostUser.uid).once('value', (snap) => {
            const userData = snap.val() || {};
            if (userData.isBanned) {
                alert("ACESSO NEGADO: Sua conta foi suspensa por violação dos termos de uso.");
                logoutHost();
                return;
            }

            const sub = userData.subscription;
            const access = window.PlanAccess
                ? window.PlanAccess.evaluatePlanAccess(userData)
                : { state: 'trial-expired', trialUsedMs: userData.trialUsedMs || 0 };
            trialUsedMs = access.trialUsedMs;
            const hasWhatsapp = !!userData.whatsapp;
            hostHasWhatsapp = hasWhatsapp;

            if (isPremium || access.state === 'premium') {
                isPremium = true;
                subscriptionData = sub;
                startPremiumCountdown();
                openStartRoomModal(false, hasWhatsapp);
            } else {
                const isRealPlan = access.state === 'expired-plan';
                if (isRealPlan) {
                    const modal = document.getElementById('trialExpiredModal');
                    if (modal) {
                        modal.style.display = 'flex';
                        const title = modal.querySelector('h2');
                        const text = modal.querySelector('p');
                        const btnCancel = document.getElementById('modalCancel');
                        if (title) title.innerText = "PLANO EXPIRADO";
                        if (text) text.innerHTML = `Seu plano <strong>${safeEscape(sub.plan)}</strong> chegou ao fim. <br>Para continuar usando a Cabine do DJ sem interrupções, renove seu acesso agora.`;
                        if (btnCancel) btnCancel.style.display = 'none';
                    }
                    return;
                }

                if (access.state === 'trial-expired') {
                    document.getElementById('trialExpiredModal').style.display = 'flex';
                } else {
                    openStartRoomModal(true, hasWhatsapp);
                }

                if (!sub) {
                    db.ref('users/' + hostUser.uid + '/subscription').set({
                        active: false,
                        status: 'trial',
                        plan: 'Free Trial',
                        requestDate: firebase.database.ServerValue.TIMESTAMP
                    });
                }
            }
        });
    }

    function openStartRoomModal(isTrial = false, hasWhatsapp = false) {
        const rawName = hostUser.displayName || (hostUser.email ? hostUser.email.split('@')[0] : "DJ");
        const firstName = rawName.split(' ')[0].toUpperCase();
        const title = isTrial ? "MODO DEGUSTAÇÃO (30 MINUTOS)" : `BEM-VINDO AO COMANDO, ${firstName}`;
        const subText = isTrial ? "<p style='color:var(--color-state-warning); font-size:0.8rem; margin-bottom:10px;'>Você ainda possui tempo de teste gratuito. Aproveite!</p>" : "";
        const currentAmbient = settings.ambientUrl || "";

        let modalHTML = `
            ${subText}
            <div style="margin-bottom:15px; text-align:left;">Dê um nome para a sua sala de hoje:</div>
            <input type="text" id="newRoomName" placeholder="Ex: Aniversário do Douglas" autofocus style="width:100%; padding:15px; border-radius:15px; background:rgba(255,255,255,0.05); border:1px solid var(--accent-primary); color:white; text-align:center; margin-bottom:20px;">

            <div style="margin-bottom:8px; text-align:left; font-size:0.9rem;">
                <i class="fab fa-youtube" style="color:#ff0000; margin-right:6px;"></i> Música Ambiente da Tela de Descanso:
            </div>
            <input type="text" id="newRoomAmbientUrl" placeholder="Ex: https://www.youtube.com/watch?v=..." value="${safeEscape(currentAmbient)}" style="width:100%; padding:12px 15px; border-radius:12px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.15); color:white; font-size:0.85rem; margin-bottom:6px;">
            <p style="font-size:0.7rem; opacity:0.6; text-align:left; margin-bottom:20px;">Link do YouTube para a tela de descanso. Deixe em branco para o padrão.</p>
        `;

        if (!hasWhatsapp) {
            modalHTML += `
                <div style="margin-bottom:15px; text-align:left;">Confirme seu WhatsApp (Lead):</div>
                <input type="tel" id="newRoomWhatsapp" placeholder="(00) 00000-0000" maxlength="15" oninput="handlePhoneInput(this)" style="width:100%; padding:15px; border-radius:15px; background:rgba(255,255,255,0.05); border:1px solid var(--accent-primary); color:white; text-align:center;">
                <p style="font-size:0.65rem; opacity:0.5; margin-top:8px;">Obrigatório para iniciar a sala.</p>
            `;
        }

        showModal(title, modalHTML, async () => {
            if (startingRoom || currentRoomCode) return;
            const name = document.getElementById('newRoomName').value;
            const waInput = document.getElementById('newRoomWhatsapp');
            const whatsapp = waInput ? waInput.value : null;

            if (!hasWhatsapp && (!whatsapp || whatsapp.replace(/\D/g, '').length < 10)) {
                alert("Por favor, informe um WhatsApp válido para continuar.");
                checkSubscriptionAndStartRoom(); // Reabre o processo
                return;
            }

            const rawName = hostUser.displayName || (hostUser.email ? hostUser.email.split('@')[0] : "DJ");
            currentRoomName = name || "Festa de " + rawName.split(' ')[0];

            // Atualiza e persiste a Música Ambiente configurada na tela inicial
            const ambientInput = document.getElementById('newRoomAmbientUrl');
            if (ambientInput) {
                const newAmbient = ambientInput.value.trim();
                settings.ambientUrl = newAmbient;
                localStorage.setItem('karaokeSettings', JSON.stringify(settings));
                const setAmbientElem = document.getElementById('setAmbientUrl');
                if (setAmbientElem) setAmbientElem.value = newAmbient;
            }

            if (whatsapp) {
                db.ref('users/' + hostUser.uid + '/whatsapp').set(whatsapp);
            }

            startingRoom = true;
            try {
                await startRoom(currentRoomName);
                if (isTrial) startTrialCountdown();
            } catch (error) {
                console.warn('Falha ao abrir a sala:', error);
                alert('Não foi possível abrir a sala. Confira sua conexão e tente novamente.');
                if (!currentRoomCode) checkSubscriptionAndStartRoom();
                return;
            } finally {
                startingRoom = false;
            }

            // Inicia música ambiente se não houver reprodução ativa e fila vazia
            if (!isPlaying && queue.length === 0) {
                checkAmbientMusic();
            }
        });
    }

    let hasAlerted5Min = false;

    function startTrialCountdown() {
        if (isPremium) {
            console.log("Usuário Premium detectado. Ignorando Trial Timer.");
            return;
        }

        console.log("Iniciando contador de Trial...");

        const banner = document.getElementById('trialTimerBanner');
        const timeText = document.getElementById('trialTimeRemaining');

        if (banner) banner.style.display = 'flex';
        if (trialTimer) clearInterval(trialTimer);

        trialTimer = setInterval(() => {
            trialUsedMs += 5000;
            const remaining = Math.max(0, TRIAL_LIMIT_MS - trialUsedMs);
            const mins = Math.floor(remaining / 60000);
            const secs = Math.floor((remaining % 60000) / 1000);
            const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

            if (timeText) {
                timeText.innerText = timeStr;
                // Alerta discreto aos 5 minutos
                if (mins === 5 && secs <= 5 && !hasAlerted5Min) {
                    hasAlerted5Min = true;
                    showToast("Atenção: Seu tempo de teste gratuito vence em 5 minutos!");
                    banner.style.animation = "pulse-warning 1s infinite";
                    banner.style.borderColor = "var(--color-state-warning)";
                }
                // Alerta crítico ao 1 minuto
                if (mins === 1 && secs <= 5) {
                    banner.style.animation = "pulse-danger 0.5s infinite";
                    banner.style.borderColor = "var(--color-state-danger)";
                }
            }

            if (trialUsedMs % 30000 === 0 || remaining <= 0) {
                db.ref('users/' + hostUser.uid + '/trialUsedMs').set(trialUsedMs);
            }

            if (remaining <= 0) {
                clearInterval(trialTimer);
                document.getElementById('trialExpiredModal').style.display = 'flex';
                if (typeof stopSong === 'function') stopSong();
            }
        }, 5000);
    }

    // NOVO: Contador Regressivo para Usuários Premium (v22)
    function startPremiumCountdown() {
        if (!isPremium || !subscriptionData || !subscriptionData.expiresAt) return;

        console.log("Iniciando monitor do plano Premium...");
        const banner = document.getElementById('premiumTimerBanner');
        const timeText = document.getElementById('premiumTimeRemaining');

        if (premiumTimer) clearInterval(premiumTimer);

        premiumTimer = setInterval(() => {
            const now = Date.now();
            const remaining = subscriptionData.expiresAt - now;

            if (remaining <= 0) {
                clearInterval(premiumTimer);
                alert("SEU TEMPO DE ACESSO EXPIROU!\nA cabine será desconectada.");
                location.reload();
                return;
            }

            const totalHours = (subscriptionData.expiresAt - subscriptionData.lastUpdate) / 3600000;
            const isShortPlan = totalHours <= 48;

            if (isShortPlan || remaining < (2 * 60 * 60 * 1000)) {
                if (banner && banner.style.display !== 'flex') banner.style.display = 'flex';
                if (timeText) {
                    const h = Math.floor(remaining / 3600000);
                    const m = Math.floor((remaining % 3600000) / 60000);
                    const s = Math.floor((remaining % 60000) / 1000);
                    if (h > 0) {
                        timeText.innerText = `${h}h ${String(m).padStart(2, '0')}m`;
                    } else {
                        timeText.innerText = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
                    }
                }
            } else {
                if (banner) banner.style.display = 'none';
            }
        }, 1000);
    }

    // NOVO: Modal de Detalhes da Assinatura (v22)
    window.openSubscriptionModal = function () {
        const modal = document.getElementById('subscriptionModal');
        const content = document.getElementById('subDetailsContent');
        if (!modal || !content) return;

        if (!isPremium || !subscriptionData) {
            content.innerHTML = `
                <div style="color:var(--color-state-danger); margin-bottom:15px;"><i class="fas fa-times-circle" style="font-size:2rem;"></i></div>
                <h3 style="margin-bottom:10px;">Sem plano ativo</h3>
                <p style="font-size:0.9rem; opacity:0.7;">Você está usando o Modo de Degustação Gratuito.</p>
            `;
        } else {
            const expDate = new Date(subscriptionData.expiresAt).toLocaleString('pt-BR');
            const now = Date.now();
            const remaining = subscriptionData.expiresAt - now;
            let timeLabel = "";
            if (remaining > 0) {
                const days = Math.floor(remaining / 86400000);
                const hours = Math.floor((remaining % 86400000) / 3600000);
                if (days > 0) timeLabel = `${days} dias e ${hours}h restantes`;
                else timeLabel = `${hours}h e ${Math.floor((remaining % 3600000) / 60000)}min restantes`;
            }
            content.innerHTML = `
                <div style="color:#ffd700; margin-bottom:15px;"><i class="fas fa-crown" style="font-size:3rem; filter:drop-shadow(0 0 10px rgba(255,215,0,0.5));"></i></div>
                <h3 style="margin-bottom:5px; color:#ffd700;">PLANO ${safeEscape(subscriptionData.plan.toUpperCase())}</h3>
                <p style="font-size:1.1rem; font-weight:700; margin-bottom:15px;">ATIVO</p>
                <div style="text-align:left; background:rgba(255,255,255,0.05); padding:15px; border-radius:10px; margin-bottom:10px;">
                    <div style="font-size:0.8rem; opacity:0.6;">Expira em:</div>
                    <div style="font-weight:600;">${expDate}</div>
                    <div style="font-size:0.85rem; color:var(--color-state-info); margin-top:5px;">${timeLabel}</div>
                </div>
            `;
        }
        modal.style.display = 'flex';
        const settingsModal = document.getElementById('settingsModal');
        if (settingsModal) settingsModal.style.display = 'none';
    }

    async function startRoom(name) {
        const savedCode = localStorage.getItem('lastRoomCode');
        let code = /^[A-Z2-9]{5}$/.test(savedCode || '') ? savedCode : null;
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ2346789';
        let roomRef;
        for (let attempt = 0; attempt < 8; attempt++) {
            code ||= Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
            const candidate = db.ref('salas/' + code);
            if (!(await candidate.child('info').once('value')).exists()) {
                roomRef = candidate;
                break;
            }
            code = null;
        }
        if (!roomRef) throw new Error('Nenhum código de sala disponível.');

        await roomRef.child('info').set({
            name,
            hostId: hostUser.uid,
            hostName: hostUser.displayName || 'DJ',
            hostPhoto: hostUser.photoURL || '',
            status: 'offline',
            timestamp: firebase.database.ServerValue.TIMESTAMP
        });
        currentRoomCode = code;
        localStorage.setItem('lastRoomCode', code);
        resetStartApproval(); // Sala nova: o início precisa de aprovação de novo
        PartyHost.begin(name);
        completedPresentationsSinceAd = 0;
        if (engagementAdActive) completeInteractionAd(false);
        updateInteractionAdControl();
        activeUsers = {};
        recentSingers = [];
        localStorage.removeItem('recentSingers');

        publishHostState({
            playing: false,
            volume: currentVolume,
            pitch: currentPitch
        });

        watchRoomConnection(roomRef);

        // Atualiza UI — nome elegante, código bem legível (v13)

        const roomBadge = document.getElementById('hostRoomCode');

        if (roomBadge) {

            roomBadge.textContent = name;

        }

        const headerPartyName = document.getElementById('headerPartyName');
        const hostConnectionLabel = document.getElementById('hostConnectionLabel');
        if (headerPartyName) headerPartyName.textContent = name;
        if (hostConnectionLabel) hostConnectionLabel.textContent = 'FESTA ONLINE';

        console.log(`[v12] Sala aberta: [${currentRoomCode}] enviando para salas/${currentRoomCode}/queue_sync`);

        // Gera QR Code

        updateQrCodes();

        // Começa a escutar pedidos e usuários

        ChallengeHost.begin();
        SocialHost.begin();
        startMobilePolling();

        startHostCommandListener();

        startActiveUsersListener();
        initReactionListener();

        // O microfone só é aberto durante a pontuação ou um teste explícito.

        // SINCRONIA INICIAL (v11)

        renderQueue();

        // Tour do Host: inicia AQUI, após sala criada e dashboard visível

        if (typeof startHostTour === 'function') {

            setTimeout(() => startHostTour(), 800);

        }

    }

    function watchRoomConnection(roomRef) {
        const connection = db.ref('.info/connected');
        const status = roomRef.child('info/status');
        const disconnect = status.onDisconnect();
        const label = document.getElementById('hostConnectionLabel');
        let revision = 0;

        const onConnection = async snapshot => {
            const attempt = ++revision;
            if (label) label.textContent = 'CABINE DESCONECTADA · RECONECTANDO';
            if (!snapshot.val()) return;

            try {
                await disconnect.set('offline');
                if (attempt !== revision) return;
                await status.set('online');
                if (attempt === revision && label) label.textContent = 'FESTA ONLINE';
            } catch (error) {
                if (attempt === revision && label) label.textContent = 'FALHA NA CONEXÃO DA CABINE';
                console.warn('Não foi possível atualizar a presença da cabine:', error);
            }
        };
        connection.on('value', onConnection);
        stopRoomPresence = () => {
            revision++;
            connection.off('value', onConnection);
            return disconnect.cancel();
        };
    }

    function publishHostState(values) {

        if (!currentRoomCode) return;

        db.ref(`salas/${currentRoomCode}/host_state`).update({
            ...values,
            updatedAt: firebase.database.ServerValue.TIMESTAMP
        }).catch(error => console.warn('Não foi possível publicar o estado da Cabine:', error));

    }

    function stopHostCommandListener() {

        if (hostCommandsQuery && hostCommandHandler) {
            hostCommandsQuery.off('child_added', hostCommandHandler);
        }

        hostCommandsQuery = null;
        hostCommandHandler = null;

    }

    function hostCommandQueueIndex(payload) {

        const itemTime = String(payload?.itemTime || '');
        if (itemTime) {
            const matchingIndex = queue.findIndex(item => String(item?.time || '') === itemTime);
            return matchingIndex;
        }

        const requestedIndex = Number(payload?.index);
        return Number.isInteger(requestedIndex) && requestedIndex >= 0 && requestedIndex < queue.length
            ? requestedIndex
            : -1;

    }

    function startHostCommandListener() {

        stopHostCommandListener();
        if (!currentRoomCode || !hostUser) return;

        // createdAt é relógio do servidor: comparar com o relógio local sem
        // a correção descartava comandos de aparelho com hora adiantada.
        const listenerStartedAt = Date.now() + serverTimeOffset - 5000;
        hostCommandsQuery = db.ref(`salas/${currentRoomCode}/host_commands`).limitToLast(20);
        hostCommandHandler = async (snapshot) => {
            const command = snapshot.val() || {};
            try {
                if (command.senderUid !== hostUser.uid) return;
                if (!Number.isFinite(Number(command.createdAt)) || Number(command.createdAt) < listenerStartedAt) return;

                switch (command.action) {
                    case 'play_pause':
                        togglePlay();
                        break;
                    case 'restart':
                        restartSong();
                        break;
                    case 'skip':
                        skipSong();
                        break;
                    case 'volume':
                        setVideoVolume(Number(command.payload?.value));
                        break;
                    case 'tone_down':
                        changeTone(-0.05);
                        break;
                    case 'tone_reset':
                        resetTone();
                        publishHostState({ pitch: currentPitch });
                        break;
                    case 'tone_up':
                        changeTone(0.05);
                        break;
                    case 'score_100':
                        if (queue.length) forcedScore = 100;
                        break;
                    case 'queue_move': {
                        const index = hostCommandQueueIndex(command.payload);
                        const direction = Number(command.payload?.direction);
                        if (index > 0 && (direction === -1 || direction === 1)) moveQueue(index, direction);
                        break;
                    }
                    case 'queue_next': {
                        const index = hostCommandQueueIndex(command.payload);
                        if (index > 1) {
                            const [item] = queue.splice(index, 1);
                            queue.splice(1, 0, item);
                            renderQueue();
                        }
                        break;
                    }
                    case 'queue_remove': {
                        const index = hostCommandQueueIndex(command.payload);
                        if (index > 0) removeFromQueue(index);
                        break;
                    }
                    case 'queue_add': {
                        const requestedId = String(command.payload?.songId || '').padStart(5, '0');
                        const song = catalog.find(item => item.id === requestedId);
                        const singer = String(command.payload?.singer || '').trim().slice(0, 40);
                        if (song && singer) {
                            if (!Object.values(activeUsers).find(user => user.name === singer)) updateRecentSingers(singer);
                            incrementPeakHour();
                            enqueue({ ...song, singer, time: Date.now() }, command.payload?.playNext === true);
                        }
                        break;
                    }
                    case 'queue_add_youtube': {
                        const videoId = extractYoutubeInfo(command.payload?.youtubeUrl || command.payload?.youtubeId || '').videoId || '';
                        const singer = String(command.payload?.singer || '').trim().slice(0, 40);
                        if (!videoId || !singer) break;
                        const metadata = await fetchYoutubeMetadata(videoId, command.payload?.title);
                        enqueue({ id:`YT:${videoId}`,source:'youtube',youtubeId:videoId,youtubeUrl:`https://www.youtube.com/watch?v=${videoId}`,title:metadata.title,artist:metadata.artist,singer,time:Date.now() }, command.payload?.playNext === true);
                        break;
                    }
                    case 'end_party':
                        await logoutHost();
                        break;
                    default:
                        console.warn('Comando remoto ignorado:', command.action);
                }
            } catch (error) {
                console.error('Erro ao executar comando da Cabine móvel:', error);
            } finally {
                snapshot.ref.remove().catch(error => console.warn('Não foi possível limpar o comando remoto:', error));
            }
        };
        hostCommandsQuery.on('child_added', hostCommandHandler);

    }

    function startActiveUsersListener() {

        if (!currentRoomCode) return;

        db.ref(`salas/${currentRoomCode}/active_users`).on('value', snap => {

            activeUsers = snap.val() || {};

            console.log("Usuários ativos atualizados:", activeUsers);

        });

        // Sincronização de Progresso (Tempo do vídeo)

        setInterval(() => {

            const v = document.getElementById('mainVideo');

            if (v && isPlaying) {

                db.ref(`salas/${currentRoomCode}/now_playing/time`).set({

                    current: v.currentTime,

                    total: v.duration

                });

            }

        }, 2000);

    }

    function updateQrCodes() {

        // Sem festa aberta não há QR: esconde a caixa e não gera código
        // (evita o cartão branco com room=null antes de abrir a sala).
        const qrBox = document.getElementById('qrFullscreenBox');
        if (!currentRoomCode) {
            if (qrBox) qrBox.hidden = true;
            return;
        }
        if (qrBox) qrBox.hidden = false;

        let pathStr = window.location.pathname;

        if (pathStr.endsWith('index.html') || pathStr.endsWith('cabine.html') || pathStr.endsWith('cabine-pc.html')) {

            pathStr = pathStr.substring(0, pathStr.lastIndexOf('/') + 1);

        } else if (!pathStr.endsWith('/')) {

            pathStr += '/';

        }

        const mobileUrl = window.location.origin + pathStr + 'mobile.html?room=' + currentRoomCode;

        const mobileLink = document.getElementById("qrMobileLink");
        if (mobileLink) mobileLink.href = mobileUrl;
        const djControlLink = document.getElementById("qrDjControlLink");
        if (djControlLink) djControlLink.href = window.location.origin + pathStr + 'cabine-mobile.html?room=' + currentRoomCode;
        console.log("URL Mobile:", mobileUrl);

        // QR Code de tela cheia (canto inferior direito)

        const qrFs = document.getElementById('qrcode-fs');

        if (qrFs && typeof QRCode !== 'undefined') {

            try { qrFs.innerHTML = ''; new QRCode(qrFs, { text: mobileUrl, width: 160, height: 160, colorDark: "#000000", colorLight: "#ffffff" }); } catch (e) { }

        }

        // Exibe código da sala em texto (alternativa ao QR para projetores)
        const roomCodeEl = document.getElementById('qrRoomCodeFs');
        if (roomCodeEl && currentRoomCode) {
            roomCodeEl.replaceChildren();
            const caption = document.createElement("span"); caption.textContent = "Código da sala";
            const code = document.createElement("strong"); code.textContent = currentRoomCode;
            roomCodeEl.append(caption, code);
            roomCodeEl.style.display = 'block';
        }

    }

    async function logoutHost() {
        if (engagementAdActive) completeInteractionAd(false);

        try { await PartyHost.end(); } catch (error) {
            if (!confirm("Não foi possível salvar o resumo. Sair mesmo assim?")) return;
        }

        const disarmPresence = stopRoomPresence();
        stopHostCommandListener();
        SocialHost.end();
        await ChallengeHost.end();
        if (currentRoomCode) {
            await disarmPresence?.catch(console.warn);
            await db.ref(`salas/${currentRoomCode}`).remove().catch(console.warn);
        }
        stopMic();
        auth.signOut().then(() => {

            window.location.reload();

        });

    }

    SocialHost.init({db, user: () => hostUser, room: () => currentRoomCode, mount: () => document.getElementById('tab-queue'),
        autoApproveAudio: () => settings.autoApproveVoiceMessages === true,
        busy: () => isPlaying || engagementAdActive || !!currentCallAudio || !!currentCallTimer, pauseAmbient: stopAmbientMusic, resumeAmbient: checkAmbientMusic});

    ChallengeHost.init({db, user: () => hostUser, room: () => currentRoomCode,
        catalog: () => catalog, users: () => activeUsers, mount: () => document.getElementById('tab-queue')});

    PartyHost.init({
        db, user: () => hostUser, room: () => currentRoomCode, members: () => activeUsers, votes: () => currentVotes, song: () => isPlaying ? queue[0] : null, pitch: () => currentPitch, logout: logoutHost,
        setPitch(value) {
            currentPitch = value;
            if (pitchShifter) pitchShifter.setPitchOffset(value);
            const label = document.querySelector(".tone-control .control-label");
            const steps = Math.round((value - 1) / 0.059);
            if (label) label.textContent = `TOM: ${steps > 0 ? "+" : ""}${steps} (salvo)`;
        }
    });

    // ─── Helpers ──────────────────────────────────────────────────────────────────

    function normalizeStr(str) {

        return str ? str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() : "";

    }

    // ─── Settings Logic ──────────────────────────────────────────────────────────

    function loadSettings() {

        const saved = localStorage.getItem('karaokeSettings');

        if (saved) {

            try {

                settings = { ...settings, ...jsonParseSafe(saved) };

            } catch (e) { }

        }

        if (settings.playIntroCall === undefined) {
            settings.playIntroCall = true;
        }

        settings.approveStart = settings.approveStart === true;

    }

    function jsonParseSafe(str) {

        try { return JSON.parse(str); } catch (e) { return {}; }

    }

    function initSettingsUI() {

        const btnSettings = document.getElementById('btnSettings');

        const modalSettings = document.getElementById('settingsModal');

        const btnClose = document.getElementById('settingsClose');

        const btnSave = document.getElementById('settingsSave');

        if (btnSettings) btnSettings.onclick = openSettings;

        document.getElementById('btnSwitchCabinMode')?.addEventListener('click', () => {
            if (currentRoomCode && !window.confirm('Trocar de modo vai sair da cabine atual e desconectar esta festa. Continuar?')) return;
            window.location.assign('cabine.html');
        });

        if (btnClose) btnClose.onclick = closeSettings;

        if (btnSave) btnSave.onclick = saveSettings;

        modalSettings?.querySelectorAll('input[name="scoreMode"]').forEach(input => {
            input.addEventListener('change', updateScoreSettingsUI);
        });
        ['setWeightMic', 'setWeightAudience', 'setWeightRandom'].forEach(id => {
            document.getElementById(id)?.addEventListener('input', updateScoreSettingsUI);
        });

        // Fechar ao clicar fora

        window.addEventListener('click', (e) => {

            if (e.target === modalSettings) closeSettings();

        });

    }

    function readScoreWeights() {
        return {
            mic: Number(document.getElementById('setWeightMic')?.value),
            audience: Number(document.getElementById('setWeightAudience')?.value),
            random: Number(document.getElementById('setWeightRandom')?.value)
        };
    }

    function updateScoreSettingsUI() {
        const mode = document.querySelector('input[name="scoreMode"]:checked')?.value || 'mic';
        const weightsSection = document.getElementById('scoreWeightsSection');
        if (weightsSection) weightsSection.hidden = mode !== 'mixed';
        const difficultySection = document.getElementById('difficultySection');
        if (difficultySection) difficultySection.hidden = !['mic', 'audience', 'mixed'].includes(mode);
        const total = Object.values(readScoreWeights()).reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0);
        const totalLabel = document.getElementById('scoreWeightTotal');
        if (totalLabel) {
            totalLabel.textContent = `Total: ${total}%${total === 100 ? '' : ' — ajuste para 100%'}`;
            totalLabel.classList.toggle('is-invalid', total !== 100);
        }
    }

    function scoreSettingsNeedMic(scoreSettings) {
        if (!scoreSettings || scoreSettings.enableScore === false) return false;
        if (scoreSettings.scoreMode === 'random') return false;
        if (scoreSettings.scoreMode === 'mixed') return Number(scoreSettings.scoreWeights?.mic) > 0;
        return true;
    }

    const INTERACTION_ADS = [
        { icon: 'fa-champagne-glasses', eyebrow: 'A PLATEIA TAMBÉM FAZ PARTE DO SHOW', title: 'Não precisa cantar para participar!', text: 'Entre pelo celular, avalie os cantores, mande recados e divirta-se.' },
        { icon: 'fa-star', eyebrow: 'SUA OPINIÃO CONTA', title: 'E aí, que nota você daria?', text: 'Avalie esta apresentação com estrelas diretamente pelo celular.' },
        { icon: 'fa-comments', eyebrow: 'PARTICIPE DO TELÃO', title: 'Quer aparecer por aqui?', text: 'Envie mensagens e recados pelo celular durante a festa.' },
        { icon: 'fa-microphone', eyebrow: 'SOLTE A VOZ DE OUTRO JEITO', title: 'Sua voz também pode participar!', text: 'Grave um recado de áudio e mande para a festa.' },
        { icon: 'fa-fire', eyebrow: 'DESAFIOS MUSICAIS', title: 'Quem você desafia a cantar?', text: 'Escolha uma música, lance um desafio e veja quem aceita.' }
    ];

    function normalizedInteractionAdSettings() {
        const frequency = [2, 3, 4, 5].includes(Number(settings.interactionAdsFrequency)) ? Number(settings.interactionAdsFrequency) : 3;
        const duration = Math.max(5, Math.min(12, Math.round(Number(settings.interactionAdsDuration) || 8)));
        return { enabled: settings.interactionAdsEnabled !== false, frequency, duration };
    }

    function persistInteractionAdSettings(values) {
        settings.interactionAdsEnabled = values.enabled;
        settings.interactionAdsFrequency = values.frequency;
        settings.interactionAdsDuration = values.duration;
        if (!values.enabled) completedPresentationsSinceAd = 0;
        localStorage.setItem('karaokeSettings', JSON.stringify(settings));
        updateInteractionAdControl();
    }

    function initInteractionAdControls() {
        const actions = document.querySelector('#tab-queue .host-interaction-actions');
        if (!actions || document.getElementById('interactionAdControl')) return;
        const shell = document.createElement('section');
        shell.id = 'interactionAdControl';
        shell.className = 'host-action-expandable interaction-ad-control';
        shell.innerHTML = `
            <button type="button" class="interaction-chip host-action-card interaction-ad-toggle" aria-expanded="false">
                <span class="interaction-chip-icon" aria-hidden="true"><i class="fas fa-bullhorn"></i></span>
                <span class="host-action-copy"><span class="interaction-chip-label">Divulgação no telão</span><small id="interactionAdStatus">A cada 3 apresentações</small></span>
                <i class="fas fa-chevron-down interaction-chevron" aria-hidden="true"></i>
            </button>
            <div class="host-action-details interaction-ad-details" hidden>
                <label class="interaction-ad-switch"><input id="interactionAdsEnabled" type="checkbox"> <span>Ativar propagandas automáticas</span></label>
                <label>Frequência<select id="interactionAdsFrequency" aria-label="Frequência das propagandas"><option value="2">A cada 2 apresentações</option><option value="3">A cada 3 apresentações</option><option value="4">A cada 4 apresentações</option><option value="5">A cada 5 apresentações</option></select></label>
                <label>Duração<select id="interactionAdsDuration" aria-label="Duração das propagandas">${Array.from({length: 8}, (_, index) => `<option value="${index + 5}">${index + 5} segundos</option>`).join('')}</select></label>
                <button id="skipInteractionAd" type="button" class="challenge-btn interaction-ad-skip" hidden><i class="fas fa-forward"></i> Pular propaganda atual</button>
            </div>`;
        actions.append(shell);
        const toggle = shell.querySelector('.interaction-ad-toggle');
        const details = shell.querySelector('.interaction-ad-details');
        toggle.addEventListener('click', () => {
            const opening = details.hidden;
            actions.querySelectorAll('.host-action-details').forEach(node => {
                node.hidden = true;
                node.previousElementSibling?.setAttribute('aria-expanded', 'false');
            });
            details.hidden = !opening;
            toggle.setAttribute('aria-expanded', String(opening));
        });
        shell.querySelector('#interactionAdsEnabled').addEventListener('change', event => {
            const current = normalizedInteractionAdSettings();
            persistInteractionAdSettings({ ...current, enabled: event.target.checked });
        });
        shell.querySelector('#interactionAdsFrequency').addEventListener('change', event => {
            const current = normalizedInteractionAdSettings();
            persistInteractionAdSettings({ ...current, frequency: Number(event.target.value) });
        });
        shell.querySelector('#interactionAdsDuration').addEventListener('change', event => {
            const current = normalizedInteractionAdSettings();
            persistInteractionAdSettings({ ...current, duration: Number(event.target.value) });
        });
        shell.querySelector('#skipInteractionAd').addEventListener('click', skipInteractionAd);
        updateInteractionAdControl();
    }

    function renderSongSearchRequests() {
        const panel = document.getElementById('songSearchRequests');
        const list = document.getElementById('songSearchRequestList');
        const count = document.getElementById('songSearchRequestCount');
        if (!panel || !list || !count) return;
        const items = [...songSearchRequests.entries()].sort((a, b) => Number(a[1].timestamp || 0) - Number(b[1].timestamp || 0));
        panel.hidden = items.length === 0;
        count.textContent = String(items.length);
        list.replaceChildren();
        for (const [key, request] of items) {
            const card = document.createElement('article'); card.className = 'song-search-request';
            const query = document.createElement('strong'); query.textContent = request.query || 'Música não informada';
            const sender = document.createElement('small'); sender.textContent = `Pedido de ${request.singer || 'Participante'}`;
            const actions = document.createElement('div'); actions.className = 'song-search-request-actions';
            const search = document.createElement('button'); search.type = 'button'; search.textContent = 'Buscar catálogo';
            search.onclick = () => { songSearch.value = request.query || ''; songSearch.dispatchEvent(new Event('input')); songSearch.focus(); };
            const youtube = document.createElement('button'); youtube.type = 'button'; youtube.textContent = 'Adicionar YouTube';
            youtube.onclick = () => openDjYoutubeModal({ requestKey: key, title: request.query, singer: request.singer });
            const dismiss = document.createElement('button'); dismiss.type = 'button'; dismiss.textContent = 'Dispensar';
            dismiss.onclick = () => db.ref(`salas/${currentRoomCode}/pedidos/${key}`).remove().catch(console.warn);
            actions.append(search, youtube, dismiss); card.append(query, sender, actions); list.append(card);
        }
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
            // Título é enfeite: se o YouTube demorar ou bloquear a consulta,
            // a música entra na fila mesmo assim, sem travar o botão.
            console.info('Metadados do YouTube indisponíveis:', error);
        } finally {
            if (timeout) clearTimeout(timeout);
        }
        return { title: title || 'Pedido do YouTube', artist };
    }

    function openDjYoutubeModal(prefill = {}) {
        const modalElement = document.getElementById('djYoutubeModal');
        modalElement.dataset.requestKey = prefill.requestKey || '';
        // Cantor que cola o link no pedido de ajuda: o link vai para o campo
        // do link, não para o nome da música.
        let url = String(prefill.url || '').trim();
        let title = String(prefill.title || '').trim();
        if (!url && extractYoutubeInfo(title).videoId) { url = title; title = ''; }
        document.getElementById('djYoutubeUrl').value = url;
        document.getElementById('djYoutubeSongTitle').value = title;
        document.getElementById('djYoutubeSinger').value = prefill.singer || '';
        document.getElementById('djYoutubeError').textContent = '';
        modalElement.style.display = 'flex';
        setTimeout(() => document.getElementById(!url ? 'djYoutubeUrl' : (prefill.singer ? 'djYoutubeConfirm' : 'djYoutubeSinger')).focus(), 60);
    }

    function closeDjYoutubeModal() { document.getElementById('djYoutubeModal').style.display = 'none'; }

    function initDjYoutubeControls() {
        const modalElement = document.getElementById('djYoutubeModal');
        const urlInput = document.getElementById('djYoutubeUrl');
        const singerInput = document.getElementById('djYoutubeSinger');
        const confirmButton = document.getElementById('djYoutubeConfirm');
        document.querySelectorAll('[data-dj-youtube-open]').forEach(button => {
            button.addEventListener('click', () => openDjYoutubeModal());
        });
        // Tablet deitado: catálogo e fila em gaveta sobre o vídeo.
        const drawerButtons = [
            ['btnTabletCatalog', 'tablet-drawer-catalog'],
            ['btnTabletQueue', 'tablet-drawer-queue']
        ];
        drawerButtons.forEach(([id, className]) => {
            const button = document.getElementById(id);
            button?.addEventListener('click', () => {
                const opening = !document.body.classList.contains(className);
                drawerButtons.forEach(([otherId, otherClass]) => {
                    document.body.classList.toggle(otherClass, otherClass === className && opening);
                    document.getElementById(otherId)?.setAttribute('aria-expanded', String(otherClass === className && opening));
                });
                if (opening && className === 'tablet-drawer-catalog') {
                    setTimeout(() => document.getElementById('songSearch')?.focus({ preventScroll: true }), 60);
                }
            });
        });
        document.getElementById('djYoutubeCancel')?.addEventListener('click', closeDjYoutubeModal);
        modalElement?.addEventListener('keydown', event => {
            if (event.key === 'Enter') {
                event.preventDefault();
                confirmButton?.click();
            } else if (event.key === 'Escape') {
                event.preventDefault();
                closeDjYoutubeModal();
            }
        });
        confirmButton?.addEventListener('click', async event => {
            const button = event.currentTarget;
            if (button.disabled) return;
            const url = urlInput.value.trim();
            const info = extractYoutubeInfo(url);
            const singer = singerInput.value.trim().slice(0, 40);
            const error = document.getElementById('djYoutubeError');
            if (!info?.videoId) {
                error.textContent = 'Cole o link do vídeo do YouTube para adicionar.';
                urlInput.focus();
                return;
            }
            if (!singer) {
                error.textContent = 'Informe quem vai cantar.';
                singerInput.focus();
                return;
            }
            const originalLabel = button.textContent;
            button.disabled = true;
            button.textContent = 'ADICIONANDO...';
            error.textContent = '';
            try {
                const metadata = await fetchYoutubeMetadata(
                    info.videoId,
                    document.getElementById('djYoutubeSongTitle').value
                );
                if (!Object.values(activeUsers).find(user => user.name === singer)) updateRecentSingers(singer);
                incrementPeakHour();
                await enqueue({ id:`YT:${info.videoId}`, source:'youtube', youtubeId:info.videoId, youtubeUrl:`https://www.youtube.com/watch?v=${info.videoId}`, title:metadata.title, artist:metadata.artist, singer, time:Date.now() }, false);
                const requestKey = modalElement.dataset.requestKey;
                if (requestKey && currentRoomCode) {
                    await db.ref(`salas/${currentRoomCode}/pedidos/${requestKey}`).remove()
                        .catch(error => console.warn('Música na fila, mas o pedido de ajuda não saiu da lista:', error));
                }
                closeDjYoutubeModal(); showToast(`YouTube adicionado pelo DJ: ${metadata.title}`);
            } catch (youtubeError) { error.textContent = 'Não foi possível adicionar: ' + youtubeError.message; }
            finally {
                button.disabled = false;
                button.textContent = originalLabel;
            }
        });
    }

    function updateInteractionAdControl() {
        const control = document.getElementById('interactionAdControl');
        if (!control) return;
        const config = normalizedInteractionAdSettings();
        const enabled = control.querySelector('#interactionAdsEnabled');
        const frequency = control.querySelector('#interactionAdsFrequency');
        const duration = control.querySelector('#interactionAdsDuration');
        const status = control.querySelector('#interactionAdStatus');
        const skip = control.querySelector('#skipInteractionAd');
        if (enabled) enabled.checked = config.enabled;
        if (frequency) frequency.value = String(config.frequency);
        if (duration) duration.value = String(config.duration);
        if (skip) skip.hidden = !engagementAdActive;
        if (status) {
            const remaining = Math.max(1, config.frequency - completedPresentationsSinceAd);
            status.textContent = engagementAdActive ? 'Exibindo agora · pode pular' : !config.enabled ? 'Desativada' : `Próxima em ${remaining} ${remaining === 1 ? 'apresentação' : 'apresentações'}`;
        }
        if (engagementAdActive) {
            const details = control.querySelector('.interaction-ad-details');
            const toggle = control.querySelector('.interaction-ad-toggle');
            if (details) details.hidden = false;
            toggle?.setAttribute('aria-expanded', 'true');
        }
    }

    function maybeShowInteractionAd(continuation) {
        const config = normalizedInteractionAdSettings();
        if (!config.enabled || engagementAdActive || completedPresentationsSinceAd < config.frequency) return false;
        const target = document.getElementById('player');
        if (!target) return false;
        engagementAdActive = true;
        completedPresentationsSinceAd = 0;
        engagementAdContinuation = continuation;
        engagementAdIndex = (engagementAdIndex + 1) % INTERACTION_ADS.length;
        const piece = INTERACTION_ADS[engagementAdIndex];
        const roomAccess = currentRoomCode ? `Código da sala: ${currentRoomCode}` : 'Entre pelo QR Code do telão';
        target.innerHTML = `
            <div class="interaction-ad-overlay" role="status" aria-live="polite" style="--interaction-ad-duration:${config.duration}s">
                <div class="interaction-ad-glow" aria-hidden="true"></div>
                <div class="interaction-ad-content">
                    <div class="interaction-ad-icon" aria-hidden="true"><i class="fas ${piece.icon}"></i></div>
                    <div class="interaction-ad-eyebrow">${safeEscape(piece.eyebrow)}</div>
                    <h2>${safeEscape(piece.title)}</h2>
                    <p>${safeEscape(piece.text)}</p>
                    <div class="interaction-ad-access"><i class="fas fa-mobile-screen-button" aria-hidden="true"></i><span>${safeEscape(roomAccess)}</span></div>
                </div>
                <div class="interaction-ad-progress" aria-hidden="true"><i></i></div>
            </div>`;
        updateInteractionAdControl();
        playInteractionAdSfx(config);
        engagementAdTimer = setTimeout(() => completeInteractionAd(true), config.duration * 1000);
        return true;
    }

    // Vinheta da divulgação: uma das 8 musiquinhas em rodízio aleatório
    // (sem repetir a anterior), volume baixo, só na entrada da mensagem.
    // Nunca sobre música da fila, tela de nota, chamada do cantor ou
    // música ambiente (isAmbientPlaying/ytAmbientPlayer são o sinal dela:
    // o player ambiente só existe enquanto ela está no palco).
    function playInteractionAdSfx(config) {
        if (isPlaying || scoreFlowActive) return;
        if (document.querySelector('.score-suspense-overlay, .score-final-overlay')) return;
        if (currentCallAudio || currentCallTimer) return;
        if (isAmbientPlaying || ytAmbientPlayer) return;

        stopInteractionAdSfx();

        let sfxNumber = 1 + Math.floor(Math.random() * 8);
        while (sfxNumber === lastInteractionAdSfx) {
            sfxNumber = 1 + Math.floor(Math.random() * 8);
        }
        lastInteractionAdSfx = sfxNumber;

        try {
            interactionAdAudio = new Audio(`../SFX/Divulgacao_${sfxNumber}.mp3`);
            interactionAdAudio.volume = 0.22;
            interactionAdAudio.play().catch(() => { /* autoplay bloqueado: divulgação segue sem som */ });
        } catch (e) {
            interactionAdAudio = null;
            return;
        }

        // Corte garantido no tempo configurado, mesmo se o timer da
        // divulgação atrasar; completeInteractionAd também corta antes.
        interactionAdAudioTimer = setTimeout(stopInteractionAdSfx, config.duration * 1000);
    }

    function stopInteractionAdSfx() {
        if (interactionAdAudioTimer) {
            clearTimeout(interactionAdAudioTimer);
            interactionAdAudioTimer = null;
        }
        if (interactionAdAudio) {
            try {
                interactionAdAudio.pause();
                interactionAdAudio.currentTime = 0;
            } catch (e) { }
            interactionAdAudio = null;
        }
    }

    function completeInteractionAd(shouldContinue = true) {
        stopInteractionAdSfx();
        if (!engagementAdActive) return;
        clearTimeout(engagementAdTimer);
        engagementAdTimer = null;
        engagementAdActive = false;
        const continuation = engagementAdContinuation;
        engagementAdContinuation = null;
        const target = document.getElementById('player');
        if (target?.querySelector('.interaction-ad-overlay')) target.innerHTML = '<div class="placeholder-msg">PREPARANDO O PRÓXIMO SHOW…</div>';
        updateInteractionAdControl();
        if (shouldContinue) continuation?.();
    }

    function skipInteractionAd() {
        if (engagementAdActive) completeInteractionAd(true);
    }

    function closeSettings() {
        document.getElementById('settingsModal').style.display = 'none';
        stopMic('calibration');
    }

    function openSettings() {

        const modal = document.getElementById('settingsModal');

        if (!modal) return;


        document.getElementById('setAutoApproveVoiceMessages').checked = settings.autoApproveVoiceMessages === true;
        const introCallInput = document.getElementById('setPlayIntroCall');
        if (introCallInput) introCallInput.checked = settings.playIntroCall !== false;
        const approveStartInput = document.getElementById('setApproveStart');
        if (approveStartInput) approveStartInput.checked = settings.approveStart === true;

        document.getElementById('setAmbientUrl').value = settings.ambientUrl || "";
        document.getElementById('setAmbientRankingMode').value = settings.ambientRankingMode || "balanced";

        document.getElementById('setScreensaverTime').value = settings.screensaverTimeout || 30000;

        // Nãovas Configurações

        document.getElementById('setEnableScore').checked = settings.enableScore !== false;

        const scoreModeInput = modal.querySelector(`input[name="scoreMode"][value="${settings.scoreMode || 'mic'}"]`);
        (scoreModeInput || document.getElementById('modeMic')).checked = true;

        document.getElementById('setMinRandomScore').value = settings.minRandomScore || 75;
        const weights = ScoreCore.normalizeSettings(settings).scoreWeights;
        document.getElementById('setWeightMic').value = weights.mic;
        document.getElementById('setWeightAudience').value = weights.audience;
        document.getElementById('setWeightRandom').value = weights.random;
        updateScoreSettingsUI();

        const diffRadio = modal.querySelector(`input[name="difficulty"][value="${settings.difficulty || 'normal'}"]`);
        if (diffRadio) diffRadio.checked = true;

        // CAMPOS DE PERSONALIZAÇÃO (v17)
        document.getElementById('setDjName').value = hostUser.djName || "";
        const logoStatus = document.getElementById('logoStatus');
        if (hostUser.logoBase64 && logoStatus) logoStatus.innerText = "Logo carregada e persistente.";

        renderPhotoPreviews(); // Mostra fotos salvas

        modal.style.display = 'flex';

        const testMic = document.getElementById('testMicButton');
        if (testMic) testMic.onclick = async () => {
            if (micReasons.has('calibration')) { stopMic('calibration'); return; }
            await startMic('calibration');
            if (analyzer) startCalibMic();
        };
        if (analyzer) startCalibMic();

    }

    let calibInterval = null;

    function startCalibMic() {

        const bar = document.getElementById('calibBar');

        const valText = document.getElementById('calibVolVal');

        if (!bar || !valText) return;

        if (calibInterval) clearInterval(calibInterval);

        calibInterval = setInterval(() => {

            if (!analyzer || document.getElementById('settingsModal').style.display === 'none') {

                clearInterval(calibInterval);

                return;

            }

            analyzer.getByteFrequencyData(dataArray);

            const binHz = (micContext?.sampleRate || 48000) / analyzer.fftSize;
            const firstBin = Math.max(1, Math.floor(50 / binHz));
            const lastBin = Math.min(dataArray.length - 1, Math.ceil(8000 / binHz));
            let sum = 0;
            for (let i = firstBin; i <= lastBin; i++) sum += dataArray[i];
            const avg = sum / Math.max(1, lastBin - firstBin + 1);

            const percentage = Math.min(100, (avg / 140) * 100);

            bar.style.width = percentage + '%';

            valText.innerText = Math.floor(avg);

        }, 50);

    }

    async function saveSettings() {


        const playIntro = document.getElementById('setPlayIntroCall') ? document.getElementById('setPlayIntroCall').checked : (settings.playIntroCall !== false);

        const approveStart = document.getElementById('setApproveStart') ? document.getElementById('setApproveStart').checked : (settings.approveStart === true);

        const ambient = document.getElementById('setAmbientUrl').value;
        const ambientRankingMode = document.getElementById('setAmbientRankingMode').value;

        const ssTimeout = parseInt(document.getElementById('setScreensaverTime').value);

        const enableScore = document.getElementById('setEnableScore').checked;

        const scoreMode = document.querySelector('input[name="scoreMode"]:checked').value;

        const scoreWeights = readScoreWeights();
        if (scoreMode === 'mixed' && Object.values(scoreWeights).some(value => !Number.isInteger(value) || value < 0 || value > 100)) {
            showToast('Informe pesos inteiros entre 0% e 100%.');
            return;
        }
        if (scoreMode === 'mixed' && Object.values(scoreWeights).reduce((sum, value) => sum + value, 0) !== 100) {
            showToast('Os pesos do modo misto precisam totalizar 100%.');
            return;
        }

        const minRandom = parseInt(document.getElementById('setMinRandomScore').value);
        if (!Number.isInteger(minRandom) || minRandom < 0 || minRandom > 100) {
            showToast('A menor pontuação aleatória deve ficar entre 0 e 100.');
            return;
        }

        const difficulty = document.querySelector('input[name="difficulty"]:checked').value;

        settings = {

            ...settings,

            autoFullscreen: false,

            playIntroCall: playIntro,
            approveStart,
            autoApproveVoiceMessages: document.getElementById('setAutoApproveVoiceMessages').checked,

            ambientUrl: ambient,

            ambientRankingMode,

            screensaverTimeout: ssTimeout,

            enableScore,

            scoreMode,

            minRandomScore: minRandom,

            scoreWeights,

            difficulty

        };

        // SALVA PERSONALIZAÇÃO NO FIREBASE (v17)
        const djName = document.getElementById('setDjName').value.trim();
        db.ref(`users/${hostUser.uid}`).update({
            djName,
            logoBase64: hostUser.logoBase64 || ""
        });

        localStorage.setItem('karaokeSettings', JSON.stringify(settings));

        publishHostState({ scoreSettings: { ...ScoreCore.normalizeSettings(settings), enableScore } });
        closeSettings();
        const effectiveScoreSettings = isPlaying ? performanceScoreSettings : settings;
        if (!scoreSettingsNeedMic(effectiveScoreSettings)) stopMic('song');
        else if (isPlaying && !document.getElementById('mainVideo')?.paused) startMic('song');

        showToast("Configurações salvas com sucesso!");

        resetIdleTimer(); // Recalcula inatividade

        // Desligar "aprovar o início" com a fila esperando libera na hora.
        if (!settings.approveStart && waitingStartApproval) {
            startApproved = true;
            waitingStartApproval = false;
            playNext();
        }

        if (!isPlaying) checkAmbientMusic();

    }

    // ─── Fullscreen & Screensaver Implementation ──────────────────────────────────

    function toggleFullscreen() {

        const container = document.getElementById('playerContainer');

        if (!container) return;

        if (!document.fullscreenElement) {

            if (container.requestFullscreen) {
                container.requestFullscreen().then(() => {
                    if (screen.orientation && screen.orientation.lock) {
                        screen.orientation.lock('landscape').catch(() => { });
                    }
                }).catch(() => { });
            } else if (container.webkitRequestFullscreen) {
                container.webkitRequestFullscreen();
                setTimeout(() => {
                    if (screen.orientation && screen.orientation.lock) {
                        screen.orientation.lock('landscape').catch(() => { });
                    }
                }, 500);
            }

        } else {

            if (document.exitFullscreen) document.exitFullscreen();

        }

    }

    function resetIdleTimer() {

        stopScreensaver(); // Esconde se estiver ativo

        clearTimeout(idleTimeout);

        // Se timeout for 0, nunca ativa

        if (settings.screensaverTimeout === 0) return;

        // Não ativa se estiver tocando música ou mexendo não player

        if (isPlaying) return;

        idleTimeout = setTimeout(startScreensaver, settings.screensaverTimeout);
    }

    // A música está rolando de verdade? (isPlaying marca a apresentação
    // ativa, inclusive pausada; aqui vale o estado real do vídeo/YouTube.)
    function isPlaybackRunning() {
        const v = document.getElementById('mainVideo');
        if (v) return !v.paused && !v.ended;
        if (ytQueuePlayer && document.getElementById('queueYoutube')) {
            try {
                const state = ytQueuePlayer.getPlayerState();
                return state === 1 || state === 3;
            } catch (e) { }
        }
        return false;
    }

    // Player só na Cabine do DJ: com a música rolando, os controles somem
    // sozinhos; o DJ mexe na tela (mouse, toque ou tecla) e eles voltam
    // para pausar. Pausado, ficam visíveis. Vale em qualquer largura,
    // tablet incluído.
    function showControlsUI() {
        const wrapper = document.querySelector('.compact-controls-wrapper');
        if (!wrapper) return;
        wrapper.classList.remove('autohide');
        if (controlsTimeout) clearTimeout(controlsTimeout);
        if (!isPlaying) return;
        controlsTimeout = setTimeout(() => {
            if (!isPlaybackRunning()) return;
            const isInputActive = document.activeElement && (document.activeElement.tagName === 'INPUT');
            const isModalOpen = modal && modal.style.display === 'flex';
            if (isInputActive || isModalOpen) return;
            document.querySelector('.compact-controls-wrapper')?.classList.add('autohide');
        }, 3000);
    }


    function startScreensaver() {

        if (isPlaying || settings.screensaverTimeout === 0 || screensaverImages.length === 0) return;

        const layer = document.getElementById('screensaver');

        if (!layer) return;

        layer.innerHTML = "";

        layer.style.display = "flex";

        layer.style.opacity = "1";

        // Prepara imagens não layer

        screensaverImages.forEach((src, idx) => {

            const img = document.createElement('img');

            img.src = src;

            img.className = `ss-img ${idx === 0 ? 'active' : ''}`;

            layer.appendChild(img);

        });

        screensaverIndex = 0;

        clearInterval(screensaverInterval);

        screensaverInterval = setInterval(() => {

            const imgs = layer.querySelectorAll('.ss-img');

            if (imgs.length < 2) return;

            imgs[screensaverIndex].classList.remove('active');

            screensaverIndex = (screensaverIndex + 1) % imgs.length;

            imgs[screensaverIndex].classList.add('active');

        }, 6000); // Troca a cada 6 segundos

    }

    function stopScreensaver() {

        const layer = document.getElementById('screensaver');

        if (layer && layer.style.display !== 'none') {

            layer.style.opacity = "0";

            setTimeout(() => { layer.style.display = "none"; layer.innerHTML = ""; }, 500);

        }

        clearInterval(screensaverInterval);

    }

    // ─── Photo Management ─────────────────────────────────────────────────────────

    function handlePhotoUpload(e) {

        const files = Array.from(e.target.files);

        let loaded = 0;

        files.forEach(file => {

            const reader = new FileReader();

            reader.onload = (ev) => {

                screensaverImages.push(ev.target.result);

                loaded++;

                if (loaded === files.length) {

                    saveScreensaverImages();

                    renderPhotoPreviews();

                }

            };

            reader.readAsDataURL(file);

        });

        e.target.value = ""; // limpa para re-upload

    }

    // NOVA FUNÇÃO: Upload de Logo (v17)
    function handleLogoUpload(e) {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 512000) { // 500KB
            alert("Erro: A logo deve ter no máximo 500KB para não sobrecarregar o painel.");
            e.target.value = "";
            return;
        }

        const reader = new FileReader();
        reader.onload = (ev) => {
            hostUser.logoBase64 = ev.target.result;
            const status = document.getElementById('logoStatus');
            if (status) status.innerText = "Logo pronta! Não esqueça de SALVAR.";
            updateDJUI();
        };
        reader.readAsDataURL(file);
    }

    // NOVA FUNÇÃO: Atualiza Identidade Visual (v17)
    function updateDJUI() {
        if (!hostUser) return;

        // 1. Stats na Cabine
        const statSongs = document.getElementById('djStatSongs');
        const statGenre = document.getElementById('djStatGenre');
        if (statSongs) statSongs.innerText = hostUser.stats?.totalSongsPlayed || 0;
        if (statGenre) {
            const genres = hostUser.stats?.genres || {};
            const topGenre = PartyCore.genreRanking(genres)[0]?.[0] || 'Sem dados';
            statGenre.innerText = topGenre.toUpperCase();
        }

        // 2. Nome DJ no Rodapé
        const footer = document.getElementById('djFooter');
        const footerName = document.getElementById('djFooterName');
        const safeDjName = hostUser.djName || hostUser.displayName || "DJ";
        if (footer && footerName) {
            footerName.innerText = safeDjName;
            footer.style.display = hostUser.djName ? 'flex' : 'none';
        }

        // 3. Logo/Watermark
        const watermark = document.getElementById('djWatermark');
        if (watermark) {
            watermark.innerHTML = hostUser.logoBase64 ? `<img src="${hostUser.logoBase64}" alt="Logo Profile">` : '';
        }

        // 4. Logo no Screensaver
        const ss = document.getElementById('screensaver');
        if (ss && hostUser.logoBase64) {
            // Injeta no canto ou centro do screensaver opcionalmente
        }
    }

    function saveScreensaverImages() {

        // Tenta salvar, mas limita se o localStorage estiver cheio (~5MB)

        try {

            localStorage.setItem('karaokeScreensaverPhotos', JSON.stringify(screensaverImages));

        } catch (e) {

            alert("O limite de armazenamento de fotos foi atingido! Tente usar fotos menãores ou remover algumas.");

            screensaverImages.pop(); // Remove a última que causou erro

        }

    }

    function loadScreensaverImages() {

        const saved = localStorage.getItem('karaokeScreensaverPhotos');

        if (saved) {

            try {

                screensaverImages = JSON.parse(saved);

            } catch (e) { screensaverImages = []; }

        }

    }

    function renderPhotoPreviews() {

        const grid = document.getElementById('photoPreviewGrid');

        if (!grid) return;

        grid.innerHTML = "";

        screensaverImages.forEach((src, idx) => {

            const div = document.createElement('div');

            div.className = "photo-preview-item";

            div.innerHTML = `

            <img src="${src}">

            <div class="photo-remove" onclick="removePhoto(${idx})">×</div>

        `;

            grid.appendChild(div);

        });

    }

    function removePhoto(idx) {

        screensaverImages.splice(idx, 1);

        saveScreensaverImages();

        renderPhotoPreviews();

    }

    function playSfx(key) {
        if (!sounds[key]) {
            console.error("[SFX] Chave não encontrada:", key);
            return;
        }
        if (ambientVideo && !ambientVideo.paused) return;
        if (currentAudio) {
            try { currentAudio.pause(); } catch (e) { }
            currentAudio = null;
        }

        console.log("[SFX] Tentando carregar:", sounds[key]);
        currentAudio = new Audio(sounds[key]);
        currentAudio.play().then(() => {
            console.log("[SFX] Tocando agora:", key);
        }).catch(e => {
            console.warn("[SFX] Bloqueio do navegador ou arquivo ausente:", key, e.message);
        });
    }

    function formatTime(seconds) {

        if (isNaN(seconds)) return "00:00";

        const m = Math.floor(seconds / 60);

        const s = Math.floor(seconds % 60);

        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

    }

    // ─── Render ───────────────────────────────────────────────────────────────────

    function renderSongs(songs) {

        if (!songList) return;

        songList.innerHTML = '';

        if (!songs || songs.length === 0) {

            songList.innerHTML = '<div class="song-empty-state"><strong>Nenhuma música encontrada</strong><span>Confira a escrita ou tente outro termo.</span></div>';

            return;

        }

        songs.forEach(song => {

            const div = document.createElement('div');

            div.className = 'song-item';

            div.innerHTML = `

            <div class="song-info">

                <strong>${safeEscape(song.artist)}</strong>

                <span>${safeEscape(song.title)}</span>${song.lyrics ? ` <span class="lyrics-preview">${safeEscape(song.lyrics)}</span>` : ''}

                <small class="song-code">CÓDIGO ${String(song.id || '').padStart(5, '0')}</small>

            </div>

            <div class="song-actions">

                <button class="btn-song-play" onclick="event.stopPropagation(); addToQueue('${song.id}', true)" title="Tocar agora"><i class="fas fa-play"></i></button>

                <button class="btn-song-queue" onclick="event.stopPropagation(); addToQueue('${song.id}', false)" title="Adicionar à fila"><i class="fas fa-plus"></i></button>

            </div>

        `;

            songList.appendChild(div);

        });

    }

    function renderQueue(requestKey) {

        // Fila esvaziou: a próxima sequência volta a pedir aprovação.
        if (queue.length === 0) resetStartApproval();

        if (!queueList) return;

        queueList.innerHTML = '';

        const queueCountDesktop = document.getElementById('queueCountDesktop');
        if (queueCountDesktop) queueCountDesktop.textContent = String(queue.length);

        if (queue.length === 0) {
            queueList.innerHTML = '<div class="queue-empty-state"><i class="fas fa-microphone-lines"></i><strong>Ninguém na fila</strong><span>As músicas escolhidas aparecem aqui na ordem da TV.</span></div>';
        }

        let publication;
        if (currentRoomCode) {
            const roomRef = db.ref(`salas/${currentRoomCode}`);
            const queuePayload = JSON.stringify(queue);
            publication = requestKey
                ? roomRef.update({ queue_v13: queuePayload, [`pedidos/${requestKey}/processed`]: true })
                : roomRef.child('queue_v13').set(queuePayload);
            publication.catch(error => console.warn('Falha ao publicar a fila:', error));
        }

        queue.forEach((item, index) => {

            const div = document.createElement('div');

            div.className = `queue-item${index === 0 ? ' is-current' : ''}`;

            div.innerHTML = `

            <div class="rank">${index === 0 ? 'AGORA' : index + 1}</div>

            <div class="info">

                <div class="name">${safeEscape(item.singer)}</div>

                <div class="song">${safeEscape(item.title)}</div>

            </div>

            ${index > 0 ? `<div class="queue-actions">

                ${index > 1 ? `<i class="fas fa-chevron-up" onclick="moveQueue(${index}, -1)"></i>` : ''}

                ${index > 0 && index < queue.length - 1 ? `<i class="fas fa-chevron-down" onclick="moveQueue(${index}, 1)"></i>` : ''}

                <i class="fas fa-trash trash-btn" onclick="removeFromQueue(${index})"></i>

            </div>` : ''}

        `;

            queueList.appendChild(div);

        });

        updateFullscreenQueue();
        updateWaitTimeUI();
        return publication;
    }

    function updateWaitTimeUI() {
        const el = document.getElementById('queueWaitTime');
        if (!el) return;

        if (queue.length <= 1) {
            el.style.display = 'none';
            return;
        }

        // Média de 4 min por música (descontando quem já está no palco)
        const totalMinutes = (queue.length - 1) * 4;
        el.innerText = `ESPERA ESTIMADA: ${totalMinutes} MIN`;
        el.style.display = 'inline-block';
    }

    // ─── Search & Shuffle UI ──────────────────────────────────────────────────────

    function initSearchUI() {

        if (songSearch) {

            songSearch.addEventListener('input', (e) => {

                const term = normalizeStr(e.target.value);

                if (term.length < 2) { renderSongs(catalog.slice(0, 50)); return; }

                const filtered = catalog.filter(s =>

                    (s.id && s.id.includes(term)) ||

                    normalizeStr(s.title).includes(term) ||

                    normalizeStr(s.artist).includes(term) ||

                    normalizeStr(s.lyrics).includes(term)

                ).slice(0, 100);

                renderSongs(filtered);

            });

        }

        const btnShuffle = document.getElementById('btnShuffle');

        if (btnShuffle) {

            btnShuffle.onclick = () => {

                if (catalog.length < 3) return;

                const shuffled = [...catalog].sort(() => 0.5 - Math.random());

                renderSongs(shuffled.slice(0, 5));

            };

        }

        const btnHelp = document.getElementById('btnHelp');

        if (btnHelp) {

            btnHelp.onclick = () => {

                const legend = document.getElementById('hotkeyLegend');

                if (legend) legend.style.display = legend.style.display === 'block' ? 'none' : 'block';

            };

        }

        // O botão de play tem handler único na inicialização (togglePlay).

    }

    // ─── Queue Management ─────────────────────────────────────────────────────────

    function addToQueue(id, playNow = false) {

        const song = catalog.find(s => s.id === id);

        if (!song) return;

        // Prepara chips: Usuários Logados + Recentes

        const chipsData = [];

        // 1. Logados

        Object.values(activeUsers).forEach(u => {

            chipsData.push({ name: u.name, photo: u.photo, type: 'active' });

        });

        // 2. Recentes (que não estejam já nos logados)

        recentSingers.forEach(name => {

            if (!chipsData.find(c => c.name === name)) {

                chipsData.push({ name: name, type: 'recent' });

            }

        });

        if (isPlaying) {

            showCompactSingerInput(song, playNow);

        } else {

            showModal(`CANTOR PARA: ${song.title}`, `

            <div class="modal-artist">${safeEscape(song.artist)}</div>

            <div class="user-chips-container" id="modalChips"></div>

            <input type="text" id="singerName" placeholder="Seu Nome / Mesa" autofocus>

        `, (name) => {

                const finalName = (name && name.trim()) ? name.trim() : 'Cantor Surpresa';

                // Salva nos recentes se for manual e não "Surpresa"

                if (finalName !== 'Cantor Surpresa' && !Object.values(activeUsers).find(u => u.name === finalName)) {
                    updateRecentSingers(finalName);
                }

                // INCREMENTA HORÁRIO DE PICO (v16)
                incrementPeakHour();

                // "Tocar agora" do DJ conta como aprovação do início.
                const wasWaitingApproval = waitingStartApproval;
                if (playNow) { startApproved = true; waitingStartApproval = false; }

                enqueue({ ...song, singer: finalName, time: Date.now() }, playNow);

                // Fila já estava esperando aprovação: começa agora.
                if (playNow && wasWaitingApproval && !isPlaying) playNext();
            }, chipsData);

        }

    }

    function updateRecentSingers(name) {

        recentSingers = recentSingers.filter(n => n !== name);

        recentSingers.unshift(name);

        recentSingers = recentSingers.slice(0, 10);

        localStorage.setItem('recentSingers', JSON.stringify(recentSingers));

    }

    function showCompactSingerInput(song, playNow) {

        document.getElementById('compactSingerForm')?.remove();

        const form = document.createElement('div');

        form.id = 'compactSingerForm';

        form.className = 'compact-singer-form';

        // Prepara chips: Logados + Recentes

        const chipsData = [];

        Object.values(activeUsers).forEach(u => chipsData.push({ name: u.name, photo: u.photo, type: 'active' }));

        recentSingers.forEach(name => { if (!chipsData.find(c => c.name === name)) chipsData.push({ name: name, type: 'recent' }); });

        form.innerHTML = `

        <div class="csf-inner">

            <span class="csf-label">PARA: <strong>${safeEscape(song.title)}</strong></span>

            <input type="text" id="compactSingerName" class="csf-input" placeholder="Nome..." autofocus autocomplete="off">

            <div id="compactChips"></div>

            <button class="csf-btn" onclick="confirmCompactSinger('${song.id}', ${playNow})"><i class="fas fa-plus"></i></button>

            <button class="csf-close-text" onclick="document.getElementById('compactSingerForm').remove()">×</button>

        </div>

    `;

        document.getElementById('playerContainer').appendChild(form);

        // Renderiza chips não modo compacto (horizontal mini)

        const cc = form.querySelector('#compactChips');

        if (cc) {

            chipsData.slice(0, 4).forEach(c => {

                const el = document.createElement('div');

                el.className = `user-chip mini ${c.type}`;

                el.textContent = c.name;

                el.onclick = () => { document.getElementById('compactSingerName').value = c.name; document.getElementById('compactSingerName').focus(); };

                cc.appendChild(el);

            });

        }

        setTimeout(() => document.getElementById('compactSingerName')?.focus(), 100);

        document.getElementById('compactSingerName').onkeydown = (e) => {

            if (e.key === 'Enter') confirmCompactSinger(song.id, playNow);

            if (e.key === 'Escape') form.remove();

        };

    }

    function confirmCompactSinger(id, playNow) {

        const input = document.getElementById('compactSingerName');

        const name = (input && input.value.trim()) ? input.value.trim() : 'Cantor Surpresa';

        const song = catalog.find(s => s.id === id);

        if (song) {

            // Registra o cantor manual como usuário ativo na sala para o Mobile ver

            if (currentRoomCode) {

                db.ref(`salas/${currentRoomCode}/active_users/${btoa(encodeURIComponent(name)).replace(/=/g, '')}`).set({

                    name: name,

                    photo: '',

                    type: 'local',

                    timestamp: firebase.database.ServerValue.TIMESTAMP

                });

            }

            if (name !== 'Cantor Surpresa' && !Object.values(activeUsers).find(u => u.name === name)) {
                updateRecentSingers(name);
            }

            // INCREMENTA HORÁRIO DE PICO (v16)
            incrementPeakHour();

            // "Tocar agora" do DJ conta como aprovação do início.
            if (playNow) { startApproved = true; waitingStartApproval = false; }

            enqueue({ ...song, singer: name, time: Date.now() }, playNow);
        }

        document.getElementById('compactSingerForm')?.remove();

    }

    function rebalanceQueue() {

        if (queue.length <= 1) return;

        // 1. Isolar quem está não palco (Índice 0)

        let currentSong = isPlaying ? queue[0] : null;

        let restOfQueue = isPlaying ? queue.slice(1) : [...queue];

        // 2. FORÇAR conversão para número e normalizar nomes

        restOfQueue.forEach(item => {

            item.time = Number(item.time) || Date.now();

            item.singer = String(item.singer || "CONVIDADO").trim().toUpperCase();

        });

        // 3. PRIMEIRO: Ordenar estritamente por tempo de pedido (quem chegou antes)

        // Isso evita que o PUSH do DJ ou do Mobile flutue para o topo

        restOfQueue.sort((a, b) => a.time - b.time);

        // 4. MAPEAR Rodadas (Singer Count)

        const singerCount = {};

        if (currentSong) {

            const stageSinger = String(currentSong.singer || "CONVIDADO").trim().toUpperCase();

            singerCount[stageSinger] = 1;

        }

        // 5. ATRIBUIR Rodadas baseadas na ordem de chegada

        restOfQueue = restOfQueue.map((item) => {

            const name = item.singer;

            singerCount[name] = (singerCount[name] || 0) + 1;

            item.round = singerCount[name];

            return item;

        });

        // 6. ORDENAÇÃO FINAL: 

        // Prioridade 1: Round (quem tem menos músicas cantando/na fila)

        // Prioridade 2: Time (quem pediu primeiro dentro daquela rodada)

        restOfQueue.sort((a, b) => {

            if (a.round !== b.round) return a.round - b.round;

            return a.time - b.time;

        });

        // 7. Aplicar de volta à fila global e renderizar

        const finalQueue = currentSong ? [currentSong, ...restOfQueue] : restOfQueue;
        queue = finalQueue;

        renderQueue();

    }

    // ─── Estatísticas e Dashboard de Inteligência ──────────────────────────────────
    function updateDJStats(song, score) {
        if (!hostUser) return;
        const statsRef = db.ref(`users/${hostUser.uid}/stats`);

        statsRef.transaction(current => {
            const stats = current || { totalSongsPlayed: 0, genres: {}, records: [], peakHours: {} };

            // 1. Contador Global
            stats.totalSongsPlayed = (stats.totalSongsPlayed || 0) + 1;

            // 2. Contador de Gêneros
            if (song && PartyCore.validGenre(song.estilo)) {
                const genre = song.estilo.trim();
                if (!stats.genres) stats.genres = {};
                stats.genres[genre] = (Number(stats.genres[genre]) || 0) + 1;
            }

            // 3. Sistema de Recordes (Hall da Fama)
            if (!stats.records) stats.records = [];
            stats.records.push({
                singer: song.singer || 'Anônimo',
                song: song.title || '—',
                score: score,
                timestamp: Date.now()
            });
            // Ordena e mantém os 10 melhores
            stats.records.sort((a, b) => b.score - a.score);
            stats.stats_records = stats.records.slice(0, 10);

            return stats;
        });
    }

    function incrementPeakHour() {
        if (!hostUser) return;
        const hour = new Date().getHours();
        const peakRef = db.ref(`users/${hostUser.uid}/stats/peakHours/${hour}`);
        peakRef.transaction(count => (count || 0) + 1);
    }

    function enqueue(entry, playNow, requestKey) {

        entry.singer = (entry.singer || "Convidado").trim().toUpperCase();

        // Se o entry já tem time (veio do Mobile), usa ele. 

        // Se não tem (DJ adicionou), gera agora garantindo que seja o maior da fila.

        if (!entry.time) {

            let maxTime = queue.reduce((max, item) => Math.max(max, Number(item.time) || 0), 0);

            entry.time = Math.max(Date.now(), maxTime + 1);

        } else {

            entry.time = Number(entry.time);

        }

        if (queue.length === 0 && !isPlaying) {

            queue.push(entry);

            const publication = renderQueue(requestKey);
            playNext();
            return publication;

        }

        if (playNow && isPlaying) {

            // Tocar agora: Insere na posição 1 e mantém o tempo original para não ser reordenado pra baixo

            queue.splice(1, 0, entry);

        } else {

            queue.push(entry);

            rebalanceQueue();

        }

        return renderQueue(requestKey);

    }

    function moveQueue(index, dir) {

        if (index <= 0 || index >= queue.length) return;

        const t = index + dir;

        if (t <= 0 || t >= queue.length) return;

        [queue[index], queue[t]] = [queue[t], queue[index]];

        renderQueue();

    }

    function removeFromQueue(idx) {

        if (idx === 0) { skipSong(); } else { ChallengeHost.complete(queue[idx]?.challengeId, "skipped"); queue.splice(idx, 1); renderQueue(); }

    }

    // ─── Player ───────────────────────────────────────────────────────────────────

    function skipSong() {
        if (engagementAdActive) { skipInteractionAd(); return; }
        if (scoreFlowActive) return;
        if (queue.length === 0) return;
        if (currentCallAudio) {
            try { currentCallAudio.pause(); } catch (e) { }
            currentCallAudio = null;
        }
        if (currentCallTimer) {
            clearTimeout(currentCallTimer);
            currentCallTimer = null;
        }
        const video = document.getElementById('mainVideo');
        if (video) {
            video.onended = null;
            try { video.pause(); } catch (e) { }
        }
        try { ytQueuePlayer?.stopVideo(); } catch (e) { }
        if (typeof audioSource !== 'undefined' && audioSource) {
            try { audioSource.disconnect(); } catch (e) { }
            audioSource = null;
        }

        PartyHost.complete(null, "skipped");
        ChallengeHost.complete(queue[0]?.challengeId, "skipped");
        // Pula para a próxima música imediatamente sem dar nota
        // finishSong já cuida de isPlaying=false, queue.shift(), renderQueue() e playNext()
        finishSong(false, true);
    }

    function resetStartApproval() {
        startApproved = false;
        waitingStartApproval = false;
    }

    function playNext() {
        if (engagementAdActive) return;
        // "Aprovar o início": trava num ponto só, até o DJ apertar o play
        // (ou "tocar agora"). Ambiente/ranking continua no palco enquanto espera.
        if (settings.approveStart && !startApproved && !isPlaying && queue.length > 0) {
            if (!waitingStartApproval) {
                waitingStartApproval = true;
                showToast("Fila pronta. Aperte o play para começar a festa.");
            }
            updatePlayButton();
            return;
        }
        if (!isPlaying && SocialHost.beforeNext(playNextAfterAudio)) return;
        playNextAfterAudio();
    }

    function playNextAfterAudio() {
        try {
            if (queue.length === 0) return;
            const current = queue[0];

            // A apresentação visual do próximo cantor deve SEMPRE aparecer entre músicas.
            // settings.playIntroCall controla apenas se o áudio de voz toca ou se exibe com timer visual
            if (isPlaying) {
                startVideoPlay(current);
            } else {
                showComingNext(current.singer, () => startVideoPlay(current));
            }
        } catch (err) {
            console.error("Erro em playNext:", err);
        }
    }

    function rankingEntries(rows, field, limit = 5) {
        return rows.slice()
            .filter(item => (Number(item[field]) || 0) > 0)
            .sort((a, b) => (Number(b[field]) || 0) - (Number(a[field]) || 0) || a.name.localeCompare(b.name, 'pt-BR'))
            .slice(0, limit)
            .map(item => ({name: item.name, value: Number(item[field]) || 0}));
    }

    function rankingModel() {
        const rows = PartyHost.ranking?.() || [];
        return PARTY_RANKING_CATEGORIES.map(([field, title, icon, unit]) => ({
            field, title, icon, unit, entries: rankingEntries(rows, field)
        }));
    }

    function createTickerCard(category) {
        const card = document.createElement('article');
        card.className = 'ranking-ticker-card'; card.dataset.rankingField = category.field;
        const header = document.createElement('div'); header.className = 'ranking-ticker-card-title';
        const icon = document.createElement('i'); icon.className = `fas ${category.icon}`;
        const title = document.createElement('span'); title.textContent = category.title;
        const leader = document.createElement('strong'); leader.className = 'ranking-ticker-leader';
        const value = document.createElement('small'); value.className = 'ranking-ticker-value';
        header.append(icon, title); card.append(header, leader, value); return card;
    }

    function ensureRankingTicker() {
        const ticker = document.getElementById('rankingTicker');
        if (!ticker) return null;
        ticker.querySelectorAll('.ranking-ticker-sequence').forEach(sequence => {
            if (sequence.children.length) return;
            PARTY_RANKING_CATEGORIES.forEach(([field, title, icon, unit]) => sequence.append(createTickerCard({field, title, icon, unit})));
        });
        return ticker;
    }

    function refreshRankingTicker() {
        const ticker = ensureRankingTicker();
        if (!ticker) return;
        const model = rankingModel();
        const board = playerArea?.querySelector('.party-ranking-board');
        if (board) refreshPartyRankingBoard(board, model);
        ticker.querySelectorAll('.ranking-ticker-card').forEach(card => {
            const category = model.find(item => item.field === card.dataset.rankingField);
            const first = category?.entries[0];
            const leader = card.querySelector('.ranking-ticker-leader');
            const value = card.querySelector('.ranking-ticker-value');
            if (leader) leader.textContent = first?.name || 'Ainda não rolou';
            if (value) value.textContent = first ? `${first.value} ${category.unit}` : '';
            card.classList.toggle('is-empty', !first);
        });
        ticker.hidden = !isPlaying;
    }

    function refreshPartyRankingBoard(board, model) {
        const topScores = sessionRanking.slice(0, 3);
        const signature = JSON.stringify([model.map(category => category.entries), topScores]);
        if (displayedPartyRanking === signature) return;
        displayedPartyRanking = signature;
        const [main, ...highlights] = model;
        const heading = document.createElement('header'); heading.className = 'party-ranking-board-heading';
        const eyebrow = document.createElement('span'); eyebrow.textContent = 'PLACAR DA FESTA';
        const title = document.createElement('h2'); title.textContent = 'Participação na festa';
        heading.append(eyebrow, title);
        const podium = document.createElement('ol'); podium.className = 'party-ranking-podium';
        if (!main.entries.length) {
            const empty = document.createElement('li'); empty.className = 'is-empty'; empty.textContent = 'A festa está só começando'; podium.append(empty);
        } else main.entries.slice(0, 3).forEach((entry, index) => {
            const row = document.createElement('li');
            const position = document.createElement('b'); position.textContent = `${index + 1}º`;
            const name = document.createElement('strong'); name.textContent = entry.name;
            const value = document.createElement('span'); value.textContent = `${entry.value} ${main.unit}`;
            row.append(position, name, value); podium.append(row);
        });
        const subtitle = document.createElement('h3'); subtitle.textContent = 'Destaques da festa';
        const grid = document.createElement('div'); grid.className = 'party-ranking-highlights';
        highlights.forEach(category => {
            const card = document.createElement('article'); card.className = 'party-ranking-highlight';
            const icon = document.createElement('i'); icon.className = `fas ${category.icon}`;
            const label = document.createElement('span'); label.textContent = category.title;
            const leader = document.createElement('strong'); leader.textContent = category.entries[0]?.name || 'Sem líder';
            const value = document.createElement('small'); value.textContent = category.entries[0] ? `${category.entries[0].value} ${category.unit}` : '';
            card.classList.toggle('is-empty', !category.entries.length);
            card.append(icon, label, leader, value); grid.append(card);
        });
        const ladders = document.createElement('div');
        ladders.className = 'party-ranking-ladders';
        const scoresHeading = document.createElement('h3');
        scoresHeading.id = 'party-scores-heading';
        scoresHeading.textContent = 'Melhores notas da noite';
        const scores = document.createElement('ol');
        scores.className = 'party-ranking-podium';
        scores.setAttribute('aria-labelledby', scoresHeading.id);
        if (!topScores.length) {
            const empty = document.createElement('li');
            empty.className = 'is-empty';
            empty.textContent = 'Sem notas registradas';
            scores.append(empty);
        } else topScores.forEach((entry, index) => {
            const row = document.createElement('li');
            const position = document.createElement('b'); position.textContent = `${index + 1}º`;
            const label = document.createElement('div'); label.className = 'party-ranking-score-label';
            const name = document.createElement('strong'); name.textContent = entry.singer;
            const title = document.createElement('small'); title.textContent = entry.title;
            const value = document.createElement('span'); value.textContent = `${entry.score}/100`;
            label.append(name, title);
            row.append(position, label, value);
            scores.append(row);
        });
        ladders.append(podium, scoresHeading, scores);
        board.replaceChildren(heading, ladders, subtitle, grid);
    }

    function showPartyRankingCarousel(onComplete, options = {}) {
        partyRankingTransition++;
        const board = document.createElement('section');
        board.className = 'party-ranking-board';
        displayedPartyRanking = '';
        refreshPartyRankingBoard(board, rankingModel());
        const target = options.target || playerArea || document.getElementById('player');
        if (!target) { onComplete?.(); return; }
        target.replaceChildren(board); refreshRankingTicker();
        onComplete?.();
    }

    function showComingNext(singerName, onComplete) {
        if (!playerArea) playerArea = document.getElementById('player');

        // Limpa áudio ou timer anterior caso haja sobreposição rápida
        if (currentCallAudio) {
            try { currentCallAudio.pause(); } catch (e) { }
            currentCallAudio = null;
        }
        if (currentCallTimer) {
            clearTimeout(currentCallTimer);
            currentCallTimer = null;
        }

        const phraseTemplate = hostMemePhrases[Math.floor(Math.random() * hostMemePhrases.length)];
        const cleanName = (singerName || 'CANTOR').toString().trim().toUpperCase();

        let phraseHtml = '';
        if (phraseTemplate.includes('[Nome]')) {
            const parts = phraseTemplate.split('[Nome]');
            const lead = safeEscape(parts[0]);
            const trail = safeEscape(parts.slice(1).join(''));

            phraseHtml = `
                <div class="cn-phrase-container">
                    ${lead ? `<span class="cn-text-lead">${lead}</span>` : ''}
                    <span class="cn-singer-name">${safeEscape(cleanName)}</span>
                    ${trail ? `<span class="cn-text-trail">${trail}</span>` : ''}
                </div>
            `;
        } else {
            phraseHtml = `
                <div class="cn-phrase-container">
                    <span class="cn-text-lead">${safeEscape(phraseTemplate)}</span>
                    <span class="cn-singer-name">${safeEscape(cleanName)}</span>
                </div>
            `;
        }

        playerArea.innerHTML = `
            <div class="coming-next-overlay">
                <div class="cn-stage-glow"></div>
                <div class="cn-badge"><i class="fas fa-microphone" aria-hidden="true"></i> PRÓXIMO SHOW</div>
                <div class="cn-content">
                    ${phraseHtml}
                </div>
                <div class="cn-equalizer" aria-hidden="true" title="Palco Pronto">
                    <span class="cn-bar bar-1"></span>
                    <span class="cn-bar bar-2"></span>
                    <span class="cn-bar bar-3"></span>
                    <span class="cn-bar bar-4"></span>
                    <span class="cn-bar bar-5"></span>
                    <span class="cn-bar bar-6"></span>
                    <span class="cn-bar bar-7"></span>
                </div>
            </div>
        `;

        let callCompleted = false;

        const finalizeCall = () => {
            if (callCompleted) return;
            callCompleted = true;
            if (currentCallTimer) {
                clearTimeout(currentCallTimer);
                currentCallTimer = null;
            }
            if (currentCallAudio) {
                try { currentCallAudio.pause(); } catch (e) { }
                currentCallAudio = null;
            }
            console.log("[Apresentação] Transição finalizada. Iniciando música...");
            const overlay = document.querySelector('.coming-next-overlay');
            if (overlay) overlay.classList.add('fade-out');
            setTimeout(() => {
                if (overlay) overlay.remove();
                onComplete();
            }, 450);
        };

        if (settings.playIntroCall !== false) {
            // CHAMADA DE CANTOR COM ÁUDIO SFX ATIVADO
            const sfxArray = ['Chamada_1.mp3', 'Chamada_2.mp3'];
            const randomSfx = sfxArray[Math.floor(Math.random() * sfxArray.length)];
            const audioUrl = `../SFX/${randomSfx}`;
            console.log("[SFX] Iniciando chamada do próximo cantor:", audioUrl);
            currentCallAudio = new Audio(audioUrl);

            currentCallAudio.onended = finalizeCall;
            currentCallAudio.onerror = () => {
                console.warn("[SFX] Falha ao carregar .mp3, tentando .MP3...");
                const fallback = new Audio(`../SFX/${randomSfx.replace('.mp3', '.MP3')}`);
                fallback.onended = finalizeCall;
                fallback.onerror = () => {
                    console.warn("[SFX] Falha ao carregar .MP3, tentando chamada_1.mp3...");
                    const fallbackFinal = new Audio(`../SFX/chamada_1.mp3`);
                    fallbackFinal.onended = finalizeCall;
                    fallbackFinal.onerror = () => {
                        console.error("[SFX] Falha crítica: Nenhum arquivo de chamada encontrado.");
                        currentCallTimer = setTimeout(finalizeCall, 4000);
                    };
                    currentCallAudio = fallbackFinal;
                    fallbackFinal.play().catch(e => {
                        currentCallTimer = setTimeout(finalizeCall, 4000);
                    });
                };
                currentCallAudio = fallback;
                fallback.play().catch(e => {
                    console.warn("[SFX] Play bloqueado pelo navegador:", e);
                    currentCallTimer = setTimeout(finalizeCall, 4000);
                });
            };

            currentCallAudio.play().catch(e => {
                console.warn("[SFX] Erro ou autoplay bloqueado ao tocar chamada:", e);
                // Se o navegador bloquear o autoplay com som, prossegue após 4 segundos
                currentCallTimer = setTimeout(finalizeCall, 4000);
            });

            // Segurança Máxima caso o áudio não dispare onended
            currentCallTimer = setTimeout(finalizeCall, 10000);
        } else {
            // CHAMADA COM ÁUDIO DESATIVADO: Apresentação visual permanece por 4 segundos
            console.log("[Apresentação] Áudio desativado. Exibindo apresentação visual por 4 segundos.");
            currentCallTimer = setTimeout(finalizeCall, 4000);
        }
    }

    function resetTone() {
        PartyHost.invalidate();
        currentPitch = 1.0;
        if (pitchShifter) {
            try {
                pitchShifter.setPitchOffset(1.0);
            } catch (e) { }
        }
        const v = document.getElementById('mainVideo');
        if (v) {
            v.playbackRate = 1.0;
            v.preservesPitch = true;
        }
        const display = document.querySelector('.tone-control .control-label');
        if (display) {
            display.innerText = 'TOM: 0';
        }
    }

    function startVideoPlay(current) {
        SocialHost.stopAudio();
        try {
            stopYoutubeQueueStateBroadcast();
            tonePerformanceId = Date.now().toString(36) + Math.random().toString(36).slice(2);
            toneManuallyAdjusted = false;
            // Reseta o tom para 0 para toda nova música que iniciar
            resetTone();

            if (!window.matchMedia('(min-width: 981px), (min-width: 881px) and (pointer: fine)').matches) {
                toggleMobilePlayer(true);
            }

            updateDebugInfo(`Iniciando: ${current.id} (${current.title})`);

            if (!playerArea) playerArea = document.getElementById('player');
            if (!topInfoTitle) topInfoTitle = document.getElementById('topInfoTitle');
            if (!topInfoArtist) topInfoArtist = document.getElementById('topInfoArtist');
            if (!topInfoBox) topInfoBox = document.getElementById('topInfoBox');

            isPlaying = true;
            showControlsUI(); // controles somem sozinhos com a música rolando
            performanceScoreSettings = {
                ...ScoreCore.normalizeSettings(settings),
                enableScore: settings.enableScore !== false,
                difficulty: settings.difficulty || 'normal'
            };
            publishHostState({ scoreSettings: performanceScoreSettings });
            maxVolume = 0;
            micSongSamples = 0;
            micPerformanceFrames = [];
            micLastFrameAt = 0;
            refreshRankingTicker();
            stopAmbientMusic();
            forcedScore = null;



            if (topInfoTitle) topInfoTitle.innerText = current.title;
            if (topInfoArtist) topInfoArtist.innerText = `${current.artist} — ${current.singer.toUpperCase()}`;
            if (topInfoBox) topInfoBox.style.display = 'block';

            if (currentRoomCode) {
                db.ref('salas/' + currentRoomCode + '/now_playing').set({
                    title: current.title, artist: current.artist, singer: current.singer, playing: true,
                    songId: current.id, source: current.source || 'catalog', youtubeId: current.youtubeId || null, performanceId: tonePerformanceId, pitch: 1, remoteToneEnabled: true,
                    requesterUid: current.requesterUid || current.singerUid || null,
                    recipientVersion: 1, recipientUids: SingerSelection.recipients(current)
                });
                currentVotes = {};
                db.ref('salas/' + currentRoomCode + '/now_playing/votes').on('value', snap => {
                    currentVotes = snap.val() || {};
                    updatePublicScoreUI();
                });
            }

            PartyHost.playing(current);
            if (current.source === 'youtube' && /^[\w-]{11}$/.test(String(current.youtubeId || ''))) {
                startYoutubeQueueVideo(current);
                return;
            }

            const videoId = String(current.id).padStart(5, '0');
            const baseUrl = CDN_BASE_URL || (window.location.origin + "/Musicas/");
            const videoUrl = baseUrl + videoId + ".mp4";

            playerArea.innerHTML = `
                <div class="video-overlay-banner">
                    <div class="banner-left"><img src="../Assets/brand/logo-horizontal.webp" alt="Karaoke Party"></div>
                    <div class="banner-right"><span>A MELHOR<br>EXPERIÊNCIA<br>DE KARAOKÊ</span></div>
                </div>
                <div id="micBadge" class="mic-active-badge">MIC ATIVO</div>
                
                <video id="mainVideo" width="100%" height="100%" autoplay playsinline crossorigin="anonymous" preload="metadata">
                    <source src="${videoUrl}" type="video/mp4">
                </video>

                <div id="autoplayFallback" class="autoplay-fallback" onclick="handleAutoplayFallback()">
                    <i class="fas fa-play-circle"></i>
                    <p>O navegador bloqueou o áudio.<br>Clique aqui para começar!</p>
                </div>

                <div class="progress-time-display" id="progressTime">00:00 / 00:00</div>
                <div class="progress-container" id="progressContainer"><div class="progress-bar-inner" id="progressBar"></div></div>
            `;

            const video = document.getElementById('mainVideo');
            const loader = document.getElementById('playerLoading');
            const fallback = document.getElementById('autoplayFallback');

            if (video) {
                video.volume = currentVolume;
                // Inicia o vídeo o mais rápido possível
                video.play().then(() => {
                    if (audioContext && audioContext.state === 'suspended') audioContext.resume();
                    // Delay para estabilidade antes de conectar processamento de áudio (Pitch Shift)
                    setTimeout(() => {
                        setupAudioNodes(video);
                    }, 350);
                }).catch(err => {
                    console.warn("Autoplay bloqueado.", err);
                    if (fallback) fallback.style.display = 'flex';
                    updatePlayButton();
                });

                video.onpause = () => { stopMic('song'); updatePlayButton(); showControlsUI(); };
                video.onplaying = () => {
                    if (scoreSettingsNeedMic(performanceScoreSettings)) startMic('song');
                    if (fallback) fallback.style.display = 'none';
                    updateDebugInfo(`TOCANDO: ${videoId}.mp4`);
                    updatePlayButton();
                    showControlsUI();
                };

                video.onerror = () => {
                    updateDebugInfo(`ERRO CDN: ${videoId}.mp4`);
                    handleRankingPlaybackError(current, 'Vídeo indisponível. Pulando música.');
                };

                video.ontimeupdate = () => {
                    const prog = document.getElementById('progressBar');
                    if (prog) prog.style.width = (video.currentTime / video.duration * 100) + '%';
                    const time = document.getElementById('progressTime');
                    if (time) time.innerText = `${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;
                };

                video.onended = () => showScore(null, true);
            }
        } catch (err) {
            console.error("Erro em startVideoPlay:", err);
        }
    }

    function handleRankingPlaybackError(current, message) {
        if (!isPlaying || queue[0] !== current || scoreFlowActive) return;
        PartyHost.complete(null, 'error');
        ChallengeHost.complete(current.challengeId, 'skipped');
        showToast(message);
        stopYoutubeQueueStateBroadcast();
        finishSong(false, false);
    }

    function startYoutubeQueueVideo(current) {
        if (!playerArea) return;
        playerArea.innerHTML = `<div class="video-overlay-banner"><div class="banner-left"><img src="../Assets/brand/logo-horizontal.webp" alt="Karaoke Party"></div><div class="banner-right"><span>PEDIDO<br>DO<br>YOUTUBE</span></div></div><div id="queueYoutube" style="width:100%;height:100%;background:#000"></div><div class="progress-time-display" id="progressTime">00:00 / 00:00</div><div class="progress-container" id="progressContainer"><div class="progress-bar-inner" id="progressBar"></div></div>`;
        const startupDeadline = Date.now() + 10000;
        const start = () => {
            if (!isPlaying || queue[0] !== current || scoreFlowActive) return;
            if (!window.YT?.Player) {
                if (Date.now() >= startupDeadline) {
                    handleRankingPlaybackError(current, 'O player do YouTube não carregou. Pulando música.');
                    return;
                }
                setTimeout(start, 400);
                return;
            }
            try { ytQueuePlayer?.destroy(); } catch (e) { }
            ytQueuePlayer = new YT.Player('queueYoutube', {
                width: '100%', height: '100%', videoId: current.youtubeId,
                playerVars: { autoplay: 1, controls: 1, rel: 0, playsinline: 1 },
                events: {
                    onReady: event => { event.target.setVolume(Math.round(currentVolume * 100)); event.target.playVideo(); startYoutubeQueueStateBroadcast(current.youtubeId); updatePlayButton(); },
                    onStateChange: event => {
                        publishYoutubeQueueState(current.youtubeId);
                        updatePlayButton();
                        showControlsUI();
                        if (event.data === YT.PlayerState.PLAYING) {
                            saveYoutubeToCatalog(current);
                            if (scoreSettingsNeedMic(performanceScoreSettings)) startMic('song');
                        }
                        if (event.data === YT.PlayerState.ENDED) showScore(null, true);
                    },
                    onError: () => handleRankingPlaybackError(current, 'Vídeo do YouTube indisponível. Pulando música.')
                }
            });
        };
        start();
    }

    function stopYoutubeQueueStateBroadcast() {
        if (ytQueueStateTimer) clearInterval(ytQueueStateTimer);
        ytQueueStateTimer = null;
    }

    function publishYoutubeQueueState(fallbackVideoId = '') {
        const iframe = document.getElementById('queueYoutube');
        if (!iframe || !ytQueuePlayer) return;
        try {
            const state = String(ytQueuePlayer.getPlayerState());
            const timeValue = Number(ytQueuePlayer.getCurrentTime()) || 0;
            const duration = Number(ytQueuePlayer.getDuration()) || 0;
            const rate = String(ytQueuePlayer.getPlaybackRate?.() || 1);
            const currentUrl = ytQueuePlayer.getVideoUrl?.() || '';
            const videoId = extractYoutubeInfo(currentUrl).videoId || fallbackVideoId;
            iframe.dataset.queueYoutubeState = state;
            iframe.dataset.queueYoutubeTime = timeValue.toFixed(2);
            iframe.dataset.queueYoutubeDuration = duration.toFixed(2);
            iframe.dataset.queueYoutubeRate = rate;
            if (/^[\w-]{11}$/.test(String(videoId || ''))) iframe.dataset.queueYoutubeVideo = videoId;
            const progress = document.getElementById('progressBar');
            if (progress) progress.style.width = duration > 0 ? `${timeValue / duration * 100}%` : '0%';
            const display = document.getElementById('progressTime');
            if (display) display.textContent = `${formatTime(timeValue)} / ${formatTime(duration)}`;
        } catch (_) { }
    }

    function startYoutubeQueueStateBroadcast(videoId) {
        stopYoutubeQueueStateBroadcast();
        publishYoutubeQueueState(videoId);
        ytQueueStateTimer = setInterval(() => publishYoutubeQueueState(videoId), 200);
    }

    function saveYoutubeToCatalog(current) {
        if (!currentRoomCode || !current?.youtubeId) return;
        const id = String(current.youtubeId);
        const entry = {
            id: `YT:${id}`, source: 'youtube', youtubeId: id,
            youtubeUrl: `https://www.youtube.com/watch?v=${id}`,
            title: String(current.title || 'Pedido do YouTube').slice(0, 120),
            artist: String(current.artist || 'YouTube').slice(0, 100),
            addedAt: firebase.database.ServerValue.TIMESTAMP,
            addedByRoom: currentRoomCode
        };
        db.ref(`youtube_catalog/${id}`).transaction(existing => existing || entry)
            .catch(error => console.warn('Não foi possível salvar o vídeo no catálogo:', error));
    }

    // ─── Audio Routing & Pitch Shifting ──────────────────────────────────────────

    function setupAudioNodes(video) {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioSource) {
            audioSource.disconnect();
        }
        audioSource = audioContext.createMediaElementSource(video);
        pitchShifter = createPitchShifter(audioContext);
        pitchShifter.setPitchOffset(currentPitch);
        audioSource.connect(pitchShifter.input);
        pitchShifter.output.connect(audioContext.destination);

        // Força a ativação do áudio caso o contexto esteja suspenso
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
    }

    window.handleAutoplayFallback = function () {
        const video = document.getElementById('mainVideo');
        const fallback = document.getElementById('autoplayFallback');
        if (video) {
            video.play().catch(e => console.error("Falha ao forçar play:", e));
            if (audioContext) audioContext.resume();
        }
        if (fallback) fallback.style.display = 'none';
    };

    function createPitchShifter(context) {
        const input = context.createGain();
        const output = context.createGain();

        const delayTime = 0.100; // 100ms is smoother for voice
        const delay1 = context.createDelay(0.2);
        const delay2 = context.createDelay(0.2);
        const g1 = context.createGain();
        const g2 = context.createGain();

        input.connect(delay1);
        input.connect(delay2);
        delay1.connect(g1);
        delay2.connect(g2);
        g1.connect(output);
        g2.connect(output);

        // Buffers for modulation (pre-calculated for perfect phase)
        const bufferLen = context.sampleRate; // 1 second
        const ramp1 = context.createBuffer(1, bufferLen, context.sampleRate);
        const ramp2 = context.createBuffer(1, bufferLen, context.sampleRate);
        const fade1Buf = context.createBuffer(1, bufferLen, context.sampleRate);
        const fade2Buf = context.createBuffer(1, bufferLen, context.sampleRate);

        const r1 = ramp1.getChannelData(0);
        const r2 = ramp2.getChannelData(0);
        const f1 = fade1Buf.getChannelData(0);
        const f2 = fade2Buf.getChannelData(0);

        for (let i = 0; i < bufferLen; i++) {
            const x1 = i / bufferLen;
            const x2 = (x1 + 0.5) % 1.0; // 180 degrees shift
            r1[i] = x1;
            r2[i] = x2;
            // Equal power crossfade
            f1[i] = Math.sqrt(0.5 * (1.0 + Math.cos(2.0 * Math.PI * x1 + Math.PI)));
            f2[i] = Math.sqrt(0.5 * (1.0 + Math.cos(2.0 * Math.PI * x2 + Math.PI)));
        }

        const mod1 = context.createBufferSource();
        const mod2 = context.createBufferSource();
        const fade1 = context.createBufferSource();
        const fade2 = context.createBufferSource();

        mod1.buffer = ramp1;
        mod2.buffer = ramp2;
        fade1.buffer = fade1Buf;
        fade2.buffer = fade2Buf;
        mod1.loop = mod2.loop = fade1.loop = fade2.loop = true;

        const modGain1 = context.createGain();
        const modGain2 = context.createGain();
        const offsetNode = context.createConstantSource();
        offsetNode.start();

        mod1.connect(modGain1);
        mod2.connect(modGain2);
        modGain1.connect(delay1.delayTime);
        modGain2.connect(delay2.delayTime);
        offsetNode.connect(delay1.delayTime);
        offsetNode.connect(delay2.delayTime);

        fade1.connect(g1.gain);
        fade2.connect(g2.gain);

        mod1.start();
        mod2.start();
        fade1.start();
        fade2.start();

        return {
            input,
            output,
            setPitchOffset: (pitch) => {
                const shift = 1.0 - pitch;
                if (shift > 0) {
                    modGain1.gain.setTargetAtTime(delayTime, context.currentTime, 0.01);
                    modGain2.gain.setTargetAtTime(delayTime, context.currentTime, 0.01);
                    offsetNode.offset.setTargetAtTime(0, context.currentTime, 0.01);
                } else {
                    modGain1.gain.setTargetAtTime(-delayTime, context.currentTime, 0.01);
                    modGain2.gain.setTargetAtTime(-delayTime, context.currentTime, 0.01);
                    offsetNode.offset.setTargetAtTime(delayTime, context.currentTime, 0.01);
                }
                const modRate = Math.abs(shift) / delayTime;
                const t = context.currentTime;
                mod1.playbackRate.setTargetAtTime(modRate, t, 0.01);
                mod2.playbackRate.setTargetAtTime(modRate, t, 0.01);
                fade1.playbackRate.setTargetAtTime(modRate, t, 0.01);
                fade2.playbackRate.setTargetAtTime(modRate, t, 0.01);
            }
        };
    }

    // ─── Scoring ──────────────────────────────────────────────────────────────────

    function showScore(forceScore = null, completedNormally = false, countForInteractionAd = completedNormally) {
        if (scoreFlowActive || engagementAdActive || !queue.length) return;
        scoreFlowActive = true;
        stopMic();
        stopYoutubeQueueStateBroadcast();
        try { ytQueuePlayer?.pauseVideo(); } catch (_) { }
        const ticker = document.getElementById('rankingTicker');
        if (ticker) ticker.hidden = true;
        console.log("[SCORE] showScore iniciado");

        // Parar vídeo
        try {
            const video = document.getElementById('mainVideo');
            if (video) { video.onended = null; video.pause(); }
        } catch (e) { }

        try {
            if (audioSource) { audioSource.disconnect(); audioSource = null; }
        } catch (e) { }

        // Função local para tocar som SEM depender de playSfx
        function _playSound(path) {
            try {
                const a = new Audio(path);
                a.volume = 1.0;
                a.play().catch(e => console.warn('[SCORE SFX] Bloqueado:', path, e.message));
                return a;
            } catch (e) { return null; }
        }

        // Calcula a nota com a configuração capturada quando a apresentação começou.
        let finalScore = 75;
        let scoreMeta = { mode: 'manual', source: 'manual', voteCount: 0, fallback: false, sources: {} };
        const singer = (queue[0] && queue[0].singer) ? queue[0].singer : "Convidado";
        const scoreSettings = performanceScoreSettings || {
            ...ScoreCore.normalizeSettings(settings), enableScore: settings.enableScore !== false
        };
        const scoreEnabled = scoreSettings.enableScore !== false;
        // Nota do microfone = apresentacao medida (presenca, energia,
        // estabilidade, dinamica), sem sorteio escondido e sem julgar melodia.
        const micAnalysis = ScoreCore.analyzePerformance(micPerformanceFrames, { difficulty: scoreSettings.difficulty });
        const technicalScore = micAnalysis.available ? micAnalysis.score : null;
        const microphoneAvailable = micAnalysis.available;

        if (typeof forceScore === 'number') {
            finalScore = forceScore;
            scoreMeta.source = 'manual';
        } else if (typeof forcedScore === 'number') {
            finalScore = forcedScore;
            scoreMeta.source = 'manual-secret';
        } else if (!scoreEnabled) {
            finalScore = 0;
            scoreMeta = { mode: scoreSettings.scoreMode, source: 'disabled', voteCount: 0, fallback: false, sources: {} };
        } else {
            const result = ScoreCore.calculate({
                settings: scoreSettings,
                votes: currentVotes,
                micAvailable: microphoneAvailable,
                micScore: technicalScore,
                micComponents: micAnalysis.components
            });
            finalScore = result.score;
            scoreMeta = result.meta;
        }
        const numericFinalScore = Number(finalScore);
        finalScore = Math.max(0, Math.min(100, Number.isFinite(numericFinalScore) ? numericFinalScore : 75));
        PartyHost.complete(scoreEnabled ? finalScore : null);
        ChallengeHost.complete(queue[0]?.challengeId);
        forcedScore = null;
        maxVolume = 0;
        console.log("[SCORE] Nota calculada:", finalScore, "| Cantor:", singer, "| Origem:", scoreMeta);

        if (queue[0]) updateDJStats(queue[0], finalScore);
        if (queue[0] && scoreEnabled) {
            sessionRanking.push({
                singer: singer,
                title: queue[0].title,
                artist: queue[0].artist,
                score: finalScore
            });
            // Ordena decrescente pelo score
            sessionRanking.sort((a, b) => b.score - a.score);
            // Mantém top 5
            if (sessionRanking.length > 5) {
                sessionRanking = sessionRanking.slice(0, 5);
            }
        }

        // Grava last_score no Firebase após 15s (aguarda a animação do telão terminar)
        if (currentRoomCode && db) {
            const scoreEntry = queue[0] || {};
            const scoreRoomCode = currentRoomCode;
            const scorePayload = {
                singer: singer,
                singerUid: scoreEntry.singerUid || null,
                recipientVersion: 1,
                recipientUids: SingerSelection.recipients(scoreEntry),
                ...(scoreEntry.challenge ? {challenge:scoreEntry.challenge} : {}),
                title: scoreEntry.title || '',
                artist: scoreEntry.artist || '',
                score: finalScore,
                scoreMeta,
                timestamp: firebase.database.ServerValue.TIMESTAMP
            };
            db.ref(`salas/${scoreRoomCode}/display_score`).set({
                ...scorePayload,
                timestamp: Date.now(),
                revealAt: Date.now() + 8000
            }).catch(e => console.warn('[SCORE] Falha ao sincronizar a nota com a TV:', e));
            setTimeout(() => {
                if (currentRoomCode !== scoreRoomCode) return;
                db.ref(`salas/${scoreRoomCode}/last_score`).set(scorePayload)
                    .catch(e => console.warn('[SCORE] Falha ao gravar last_score:', e));
            }, 15000); // 15s de atraso — dá tempo da animação no telão aparecer primeiro
        }

        // Encontrar container onde mostrar animação
        const targetPlayer = document.getElementById('player');
        if (!targetPlayer) {
            console.error("[SCORE] #player não encontrado, chamando finishSong diretamente");
            finishSong(false, countForInteractionAd);
            return;
        }

        // PASSO 1: Mostrar tela de suspense + tocar aplausos
        targetPlayer.innerHTML = `
    <div class="score-suspense-overlay">
        <div class="cn-stage-glow"></div>
        <div class="sf-badge sf-badge-suspense">DANDO NOTA…</div>
        <div id="tickerScore" class="sf-ticker-value">--</div>
        <div class="sf-singer">Segura o coração, ${safeEscape(singer.toUpperCase())}!</div>
        <div class="cn-equalizer cn-equalizer-fast" aria-hidden="true">
            <span class="cn-bar bar-1"></span>
            <span class="cn-bar bar-2"></span>
            <span class="cn-bar bar-3"></span>
            <span class="cn-bar bar-4"></span>
            <span class="cn-bar bar-5"></span>
            <span class="cn-bar bar-6"></span>
            <span class="cn-bar bar-7"></span>
        </div>
    </div>
`;

        _playSound('../SFX/Aplausos.mp3');
        showApplauseAnimation();

        // PASSO 2: Após 2s — tocar suspense e iniciar ticker
        setTimeout(() => {
            const suspenseAudio = _playSound('../SFX/Dando_nota.mp3');
            const tickerEl = document.getElementById('tickerScore');
            const tickerInt = setInterval(() => {
                if (tickerEl) tickerEl.textContent = Math.floor(Math.random() * 100);
            }, 80);

            // Revelar nota quando o áudio terminar (ou após 15s de fallback)
            let revealed = false;
            function revealScore() {
                if (revealed) return;
                revealed = true;
                clearInterval(tickerInt);

                let sfxFile = 'Nota_media.mp3';
                let cat = 'med1';
                if (finalScore >= 95) { sfxFile = 'Nota_maxima.mp3'; cat = 'max'; }
                else if (finalScore >= 85) { sfxFile = 'Nota_alta.mp3'; cat = 'high'; }
                else if (finalScore >= 70) { sfxFile = 'Nota_media.mp3'; cat = 'med1'; }
                else { sfxFile = 'Nota_baixa.mp3'; cat = 'low'; }

                const phrases = scorePhrases[cat] || scorePhrases['med1'];
                const phrase = phrases[Math.floor(Math.random() * phrases.length)];

                const sourceLabels = {
                    random: 'NOTA ALEATÓRIA', mic: 'NOTA DO MICROFONE', audience: `NOTA DA PLATEIA · ${scoreMeta.voteCount} ${scoreMeta.voteCount === 1 ? 'VOTO' : 'VOTOS'}`,
                    mixed: scoreMeta.voteCount > 0 ? `NOTA MISTA · ${scoreMeta.voteCount} ${scoreMeta.voteCount === 1 ? 'VOTO' : 'VOTOS'}` : 'NOTA MISTA · SEM VOTOS DA PLATEIA',
                    'fallback-mic': 'SEM VOTOS · NOTA DO MICROFONE', 'fallback-audience': 'MICROFONE INDISPONÍVEL · NOTA DA PLATEIA', 'fallback-random': 'FONTE INDISPONÍVEL · NOTA ALEATÓRIA',
                    manual: 'NOTA DEFINIDA PELO DJ', 'manual-secret': 'NOTA ESPECIAL'
                };
                const sourceLabel = sourceLabels[scoreMeta.source] || 'NOTA FINAL';
                const breakdown = (scoreMeta.explanation || []).slice(0, 6).map(item => `
                    <div class="sf-breakdown-row">
                        <span class="sf-breakdown-label">${safeEscape(item.label)}${item.weight ? ` <small>${Math.round(item.weight)}%</small>` : ''}</span>
                        <span class="sf-breakdown-track"><i style="width:${Math.max(0, Math.min(100, Number(item.value) || 0))}%"></i></span>
                        <b>${Math.round(Number(item.value) || 0)}</b>
                    </div>`).join('');
                targetPlayer.innerHTML = `
    <div class="score-final-overlay">
        <div class="cn-stage-glow"></div>
        <div class="sf-badge">${safeEscape(sourceLabel)}</div>
        <div class="sf-score-value">${finalScore}</div>
        <div class="sf-singer">${safeEscape(singer)}</div>
        <div class="sf-phrase">${phrase}</div>
        ${breakdown ? `<div class="sf-breakdown" aria-label="Como a nota foi formada">${breakdown}</div>` : ''}
        <div class="cn-equalizer" aria-hidden="true">
            <span class="cn-bar bar-1"></span>
            <span class="cn-bar bar-2"></span>
            <span class="cn-bar bar-3"></span>
            <span class="cn-bar bar-4"></span>
            <span class="cn-bar bar-5"></span>
            <span class="cn-bar bar-6"></span>
            <span class="cn-bar bar-7"></span>
        </div>
    </div>
`;

                _playSound('../SFX/' + sfxFile);

                // PASSO 4: Após 8s — próxima música
                setTimeout(() => {
                    console.log("[SCORE] Chamando finishSong");
                    finishSong(completedNormally, countForInteractionAd);
                }, 8000);
            }

            // Espera o áudio terminar; fallback de 15s se falhar
            if (suspenseAudio) {
                suspenseAudio.onended = revealScore;
                suspenseAudio.onerror = revealScore;
                setTimeout(revealScore, 15000); // segurança máxima
            } else {
                setTimeout(revealScore, 6000); // sem áudio: tempo fixo
            }
        }, 2000);
    }

    function finishSong(completedNormally = false, countForInteractionAd = completedNormally) {
        stopMic();
        console.log("Encerrando música atual...");
        scoreFlowActive = false;

        // Aplausos já tocaram no showScore, então aqui apenas limpamos
        isPlaying = false;
        refreshRankingTicker();
        resetTone(); // Garante que o tom resete para TOM: 0 a cada término de música
        queue.shift(); // Remove a música que terminou
        performanceScoreSettings = null;

        // Pré-atualiza o topInfoBox com a próxima música ANTES de renderizar

        // para evitar que ele apareça com info desatualizada quando queue.length=1

        if (queue.length > 0) {
            const titleEl = document.getElementById('topInfoTitle');
            const artistEl = document.getElementById('topInfoArtist');
            if (titleEl) titleEl.innerText = queue[0].title;
            if (artistEl) artistEl.innerText = `${queue[0].artist} — ${queue[0].singer.toUpperCase()}`;
        }

        renderQueue(); // Atualiza lista lateral (já chama updateFullscreenQueue internamente)
        updatePlayButton();

        document.getElementById('compactSingerForm')?.remove();

        document.querySelector('.compact-controls-wrapper')?.classList.remove('autohide'); // Show on finish

        // Encerra a escuta da apresentação concluída antes de iniciar a próxima.
        if (currentRoomCode) {
            db.ref('salas/' + currentRoomCode + '/now_playing/playing').set(false).catch(console.warn);
            publishHostState({ playing: false });
            db.ref('salas/' + currentRoomCode + '/now_playing/votes').off();
            db.ref('salas/' + currentRoomCode + '/now_playing/votes').remove();
        }
        currentVotes = {};
        updatePublicScoreUI();

        const continueAutomaticQueue = () => {
          if (queue.length > 0) {
            playNext();
          } else {
            const enterIdle = () => {
                const infoBox = document.getElementById('topInfoBox');
                if (infoBox) infoBox.style.display = 'none';
                const targetPlayer = document.getElementById('player');
                if (targetPlayer) {
                    targetPlayer.innerHTML = '<div class="placeholder-msg">PRONTO PARA O PRÓXIMO SHOW!</div>';
                }
                if (currentRoomCode) {
                    db.ref('salas/' + currentRoomCode + '/now_playing').set({ playing: false });
                }
                checkAmbientMusic();
            };
            // Recados aprovados também entram quando a fila termina. Antes,
            // eles só eram consultados se já existisse uma próxima música.
            if (!SocialHost.beforeNext(enterIdle)) enterIdle();
          }
        };

        if (countForInteractionAd) {
            completedPresentationsSinceAd++;
            updateInteractionAdControl();
            if (!maybeShowInteractionAd(continueAutomaticQueue)) continueAutomaticQueue();
        } else {
            continueAutomaticQueue();
        }

    }

    function updatePublicScoreUI() {

        const el = document.getElementById('publicScoreDisplay');

        const val = document.getElementById('publicScoreVal');

        const bar = document.getElementById('vibeBarInner');

        if (!el || !val || !bar) return;

        const entries = Object.values(currentVotes);

        const count = entries.length;

        if (count === 0) {

            el.style.display = 'none';

            return;

        }

        // Cálculo Robusto de Média (v11)

        const sum = entries.reduce((a, b) => a + (b.stars || 0), 0);

        const avg = sum / count;

        const percent = (avg / 5) * 100;

        // Atualiza Texto: Média + Contagem de Votos

        val.innerHTML = `${avg.toFixed(1)} <span style="font-size:12px; opacity:0.75; font-weight:400; margin-left:5px;">(${count} ${count === 1 ? 'voto' : 'votos'})</span>`;

        bar.style.width = percent + '%';

        // Cores dinâmicas (v11)

        if (avg < 2.5) bar.style.background = '#62A8FF';

        else if (avg < 4.0) bar.style.background = 'linear-gradient(90deg, #facc15, #fb923c)';

        else bar.style.background = 'linear-gradient(90deg, #FF4FD8, #8A3FFC)';

        el.style.display = 'flex';

        // Força visibilidade caso o display esteja em block por algum erro anterior

        if (el.style.display !== 'flex') el.style.setProperty('display', 'flex', 'important');

    }

    // ─── Ambient Music (YouTube) ──────────────────────────────────────────────────

    function initAmbientPlayer() {

        // Carrega API do YouTube

        const tag = document.createElement('script');

        tag.src = "https://www.youtube.com/iframe_api";

        const firstScriptTag = document.getElementsByTagName('script')[0];

        firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

        window.onYouTubeIframeAPIReady = () => {

            // O player será criado sob demanda não checkAmbientMusic

            if (!isPlaying) checkAmbientMusic();

        };

    }

    // stopAmbientMusic usa ytAmbientPlayer (declarado não topo do arquivo)

    function stopAmbientMusic() {

        stopAmbientRankingCycle();
        if (ambientStateTimer) clearInterval(ambientStateTimer);
        ambientStateTimer = null;
        if (!ytAmbientPlayer) return;

        try {

            isDestroyingAmbient = true;

            ambientLastTime = ytAmbientPlayer.getCurrentTime() || 0;

            const idx = ytAmbientPlayer.getPlaylistIndex ? ytAmbientPlayer.getPlaylistIndex() : -1;

            if (idx >= 0) ambientLastIndex = idx;

            ytAmbientPlayer.stopVideo();

            ytAmbientPlayer.destroy();

        } catch (e) { console.warn('stopAmbientMusic erro:', e); }

        finally {

            ytAmbientPlayer = null;

            isAmbientPlaying = false;

            setTimeout(() => { isDestroyingAmbient = false; }, 500);

        }

    }

    function extractYoutubeInfo(url) {
        const raw = String(url || '').trim();
        if (!raw) return { videoId: null, playlistId: null };
        if (/^[\w-]{11}$/.test(raw)) return { videoId: raw, playlistId: null };

        let videoId = null;
        let playlistId = null;
        const candidate = /^(?:https?:)?\/\//i.test(raw)
            ? raw
            : /^(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\//i.test(raw)
                ? `https://${raw}`
                : raw;

        try {
            const parsed = new URL(candidate);
            const hostname = parsed.hostname.toLowerCase();
            if (hostname === 'youtu.be') {
                videoId = parsed.pathname.split('/').filter(Boolean)[0] || null;
            } else if (/(^|\.)youtube(?:-nocookie)?\.com$/.test(hostname)) {
                videoId = parsed.searchParams.get('v')
                    || (parsed.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})(?:[/?#]|$)/) || [])[1]
                    || null;
                playlistId = parsed.searchParams.get('list');
            }
            if (videoId && !/^[\w-]{11}$/.test(videoId)) videoId = null;
        } catch (_) { /* Compatibilidade com os formatos legados abaixo. */ }

        if (!videoId) {
            const match = raw.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})(?:[/?&#]|$)/i);
            if (match) videoId = match[1];
        }
        if (!playlistId) {
            const match = raw.match(/[?&]list=([^#&?]+)/);
            if (match) playlistId = match[1];
        }
        return { videoId, playlistId };

    }

    function stopAmbientRankingCycle() {
        if (ambientRankingTimer) clearTimeout(ambientRankingTimer);
        ambientRankingTimer = null;
        document.getElementById('ambientOverlay')?.classList.remove('is-ranking-visible');
    }

    function publishAmbientState() {
        const container = document.getElementById('ambientContainer');
        if (!container || !ytAmbientPlayer) return;
        try {
            const state = String(ytAmbientPlayer.getPlayerState());
            const time = (ytAmbientPlayer.getCurrentTime() || 0).toFixed(2);
            const rate = String(ytAmbientPlayer.getPlaybackRate?.() || 1);
            const currentUrl = ytAmbientPlayer.getVideoUrl?.() || '';
            const videoId = extractYoutubeInfo(currentUrl).videoId || '';

            if (container.dataset.ambientState !== state) container.dataset.ambientState = state;
            if (container.dataset.ambientTime !== time) container.dataset.ambientTime = time;
            if (container.dataset.ambientRate !== rate) container.dataset.ambientRate = rate;

            // Preserva o último ID válido durante os estados transitórios do player.
            if (videoId && videoId !== ambientPublishedVideo) {
                ambientPublishedVideo = videoId;
                ambientVideoRevision += 1;
                container.dataset.ambientVideo = videoId;
                container.dataset.ambientRevision = String(ambientVideoRevision);
            } else if (ambientPublishedVideo && !container.dataset.ambientVideo) {
                container.dataset.ambientVideo = ambientPublishedVideo;
                container.dataset.ambientRevision = String(ambientVideoRevision);
            }
        } catch (e) { }
    }

    function startAmbientStateBroadcast() {
        if (ambientStateTimer) clearInterval(ambientStateTimer);
        publishAmbientState();
        ambientStateTimer = setInterval(publishAmbientState, 200);
    }

    function disableAmbientCaptions(player) {
        try {
            player.setOption('captions', 'track', {});
        } catch (e) { }
    }

    function renderAmbientRankingPanel() {
        const panel = document.getElementById('ambientRankingPanel');
        if (!panel) return;
        const model = rankingModel();
        const main = model[0];
        const secondary = model.slice(1);
        const offset = (ambientRankingPage % 2) * 4;
        const shown = secondary.slice(offset, offset + 4);
        panel.replaceChildren();

        const eyebrow = document.createElement('span'); eyebrow.className = 'ambient-rank-eyebrow'; eyebrow.textContent = 'PLACAR DA FESTA';
        const heading = document.createElement('h2'); heading.textContent = 'Participação na festa';
        const podium = document.createElement('ol'); podium.className = 'ambient-rank-podium';
        if (!main.entries.length) {
            const empty = document.createElement('li'); empty.className = 'is-empty'; empty.textContent = 'A festa está só começando'; podium.append(empty);
        } else main.entries.slice(0, 3).forEach((entry, index) => {
            const row = document.createElement('li');
            const place = document.createElement('b'); place.textContent = `${index + 1}º`;
            const name = document.createElement('strong'); name.textContent = entry.name;
            const value = document.createElement('small'); value.textContent = `${entry.value} ${main.unit}`;
            row.append(place, name, value); podium.append(row);
        });
        const highlights = document.createElement('div'); highlights.className = 'ambient-rank-highlights';
        shown.forEach(category => {
            const row = document.createElement('article');
            const label = document.createElement('span'); label.textContent = category.title;
            const leader = document.createElement('strong'); leader.textContent = category.entries[0]?.name || 'Ainda não rolou';
            const value = document.createElement('small'); value.textContent = category.entries[0] ? `${category.entries[0].value} ${category.unit}` : '';
            row.append(label, leader, value); highlights.append(row);
        });
        panel.append(eyebrow, heading, podium, highlights);
    }

    function startAmbientRankingCycle() {
        stopAmbientRankingCycle();
        const timing = settings.ambientRankingMode === 'video'
            ? {video: 35000, ranking: 6000}
            : settings.ambientRankingMode === 'rankings'
                ? {video: 15000, ranking: 12000}
                : {video: 25000, ranking: 8000};
        const showPanel = () => {
            if (isPlaying || queue.length || !isAmbientPlaying || !document.getElementById('ambientOverlay')) return;
            renderAmbientRankingPanel();
            document.getElementById('ambientOverlay').classList.add('is-ranking-visible');
            ambientRankingTimer = setTimeout(() => {
                document.getElementById('ambientOverlay')?.classList.remove('is-ranking-visible');
                ambientRankingPage = (ambientRankingPage + 1) % 2;
                ambientRankingTimer = setTimeout(showPanel, timing.video);
            }, timing.ranking);
        };
        ambientRankingTimer = setTimeout(showPanel, timing.video);
    }

    function checkAmbientMusic() {
        console.log("Verificando Música Ambiente... Tocando:", isPlaying, "Fila:", queue.length);
        if (isPlaying || queue.length > 0) return;

        const url = settings.ambientUrl ? settings.ambientUrl.trim() : "";

        // Se não há URL configurada, mostra uma tela bonita de espera

        if (!url) {
            showPartyRankingCarousel();
            return;

            playerArea.innerHTML = `

            <div style="width:100%; height:100%; display:flex; align-items:center; justify-content:center; flex-direction:column; background: radial-gradient(circle at center, rgba(138, 63, 252,0.3) 0%, var(--bg-dark) 70%); color:white;">

                <h2 style="font-weight:900; letter-spacing:15px; margin-bottom:15px; font-size:3rem; text-shadow: 0 0 30px var(--accent-primary);">KARAOKE PARTY</h2>

                <div class="placeholder-msg" style="color:var(--text-main); font-weight:300;">PRONTO PARA O PRÓXIMO SHOW!</div>

            </div>

        `;

            return;

        }

        const info = extractYoutubeInfo(url);

        const videoId = info.videoId;

        const playlistId = info.playlistId;

        if (!videoId && !playlistId) return; // URL inválida

        if (isAmbientPlaying && ytAmbientPlayer && document.getElementById('ambientContainer')) {
            if (!ambientRankingTimer) startAmbientRankingCycle();
            return;
        }

        // Um novo iframe deve confirmar o próprio conteúdo antes de publicá-lo.
        // A revisão permanece monotônica para impedir retorno a uma transição anterior.
        ambientPublishedVideo = '';

        playerArea.innerHTML = `
        <div id="ambientContainer" class="ambient-stage">
            <div id="ytAmbient" class="ambient-video"></div>
            <div id="ambientOverlay" class="ambient-overlay">
                <div class="ambient-heading">
                    <strong>MÚSICA AMBIENTE</strong>
                    <span>AGUARDANDO O PRÓXIMO SHOW</span>
                </div>
                <aside id="ambientRankingPanel" class="ambient-ranking-panel" aria-label="Destaques da festa"></aside>
            </div>
        </div>`;

        setTimeout(() => {

            if (typeof YT !== 'undefined' && YT.Player) {

                const playerConfig = {

                    height: '100%',

                    width: '100%',

                    playerVars: {

                        'autoplay': 1,

                        'controls': 0,

                        'mute': 0,

                        'cc_load_policy': 0,

                        'start': Math.floor(ambientLastTime),

                        'index': Math.floor(ambientLastIndex)

                    },

                    events: {

                        'onReady': (event) => {

                            disableAmbientCaptions(event.target);

                            event.target.playVideo();

                            event.target.setVolume(Math.round(currentVolume * 100));

                            isAmbientPlaying = true;

                            startAmbientRankingCycle();

                            startAmbientStateBroadcast();

                        },

                        'onStateChange': (event) => {
                            disableAmbientCaptions(event.target);
                            publishAmbientState();
                        },

                        'onApiChange': (event) => disableAmbientCaptions(event.target)

                    }

                };

                // Se for uma playlist, configura para tocar a lista

                if (playlistId) {

                    playerConfig.playerVars.listType = 'playlist';

                    playerConfig.playerVars.list = playlistId;

                    // Se o usuário já avançou na playlist (index > 0), NÃO passamos o videoId,

                    // caso contrário o YouTube força o início naquele vídeo e ignãora o index salvo.

                    if (videoId && ambientLastIndex === 0) {

                        playerConfig.videoId = videoId;

                    }

                } else {

                    // Vídeo único

                    playerConfig.videoId = videoId;

                    playerConfig.playerVars.loop = 1;

                    playerConfig.playerVars.playlist = videoId;

                }

                ytAmbientPlayer = new YT.Player('ytAmbient', playerConfig);

                isAmbientPlaying = true;

            }

        }, 500);

    }

    // ─── Som SFX ──────────────────────────────────────────────────────────────────

    let micStream = null, micContext = null, micFrame = null, micPending = null, micGeneration = 0;
    const micReasons = new Set();

    function stopMic(reason) {
        if (reason) micReasons.delete(reason); else micReasons.clear();
        const testButton = document.getElementById('testMicButton');
        if (testButton && !micReasons.has('calibration')) testButton.textContent = 'TESTAR MICROFONE';
        if (micReasons.size) return;
        micGeneration++;
        micPending = null;
        if (micFrame !== null) cancelAnimationFrame(micFrame);
        micFrame = null;
        if (micStream) micStream.getTracks().forEach(track => track.stop());
        micStream = null;
        if (micContext) micContext.close().catch(() => {});
        micContext = null; analyzer = null; dataArray = null;
        if (calibInterval) clearInterval(calibInterval);
        const bar = document.getElementById('vuBar'); if (bar) bar.style.height = '0%';
        const badge = document.getElementById('micBadge'); if (badge) badge.style.display = 'none';
        const calibBar = document.getElementById('calibBar'); if (calibBar) calibBar.style.width = '0%';
        const calibValue = document.getElementById('calibVolVal'); if (calibValue) calibValue.textContent = '0';
    }

    // Um quadro agregado do microfone: nivel, pico, fracao de energia na
    // faixa da voz e pitch por autocorrelacao leve (janela de 1024 amostras).
    // Serve para presenca/energia/estabilidade; nao compara com a melodia.
    function measureMicFrame(timeData, freqData, binHz, sampleRate) {
        let sumSquares = 0; let peak = 0;
        for (let i = 0; i < timeData.length; i++) {
            const value = timeData[i];
            sumSquares += value * value;
            const abs = Math.abs(value);
            if (abs > peak) peak = abs;
        }
        const rms = Math.sqrt(sumSquares / timeData.length);
        const rmsDb = 20 * Math.log10(Math.max(rms, 1e-6));
        let voiceEnergy = 0; let totalEnergy = 0;
        for (let i = 1; i < freqData.length; i++) {
            const hz = i * binHz;
            if (hz > 8000) break;
            const energy = freqData[i] * freqData[i];
            totalEnergy += energy;
            if (hz >= 80 && hz <= 1400) voiceEnergy += energy;
        }
        const voiceRatio = totalEnergy > 0 ? voiceEnergy / totalEnergy : 0;
        let pitchHz = 0; let clarity = 0;
        if (rmsDb > -48) {
            const size = 1024;
            const minLag = Math.floor(sampleRate / 700);
            const maxLag = Math.min(size - 2, Math.ceil(sampleRate / 65));
            let bestLag = -1; let bestCorr = 0;
            for (let lag = minLag; lag <= maxLag; lag++) {
                let corr = 0; let energyA = 0; let energyB = 0;
                for (let i = 0; i + lag < size; i++) {
                    corr += timeData[i] * timeData[i + lag];
                    energyA += timeData[i] * timeData[i];
                    energyB += timeData[i + lag] * timeData[i + lag];
                }
                const normalized = corr / Math.sqrt(Math.max(energyA * energyB, 1e-12));
                if (normalized > bestCorr) { bestCorr = normalized; bestLag = lag; }
            }
            if (bestLag > 0 && bestCorr > 0.5) { pitchHz = sampleRate / bestLag; clarity = bestCorr; }
        }
        return { rmsDb, peak, voiceRatio, pitchHz, clarity };
    }

    async function startMic(reason = 'song') {
        micReasons.add(reason);
        const testButton = document.getElementById('testMicButton');
        if (testButton && micReasons.has('calibration')) testButton.textContent = 'PARAR TESTE';
        if (micStream) return;
        if (micPending) return micPending;
        const generation = micGeneration;
        micPending = (async () => {
            let stream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({ audio: {
                    echoCancellation: false, noiseSuppression: false, autoGainControl: false
                } });
                if (generation !== micGeneration || !micReasons.size) {
                    stream.getTracks().forEach(track => track.stop()); return;
                }
                micStream = stream;
                // Contexto próprio: nunca substitui o processamento do vídeo e do tom.
                micContext = new (window.AudioContext || window.webkitAudioContext)();
                const source = micContext.createMediaStreamSource(stream);
                analyzer = micContext.createAnalyser(); analyzer.fftSize = 2048;
                source.connect(analyzer);
                dataArray = new Uint8Array(analyzer.frequencyBinCount);
                const timeData = new Float32Array(analyzer.fftSize);
                if (micContext.state === 'suspended') await micContext.resume();
                const check = () => {
                    if (!analyzer || generation !== micGeneration) return;
                    analyzer.getByteFrequencyData(dataArray);
                    analyzer.getFloatTimeDomainData(timeData);
                    // Nivel medio na faixa audivel util (mantem a escala do VU/calibracao).
                    const binHz = micContext.sampleRate / analyzer.fftSize;
                    const firstBin = Math.max(1, Math.floor(50 / binHz));
                    const lastBin = Math.min(dataArray.length - 1, Math.ceil(8000 / binHz));
                    let sum = 0;
                    for (let i = firstBin; i <= lastBin; i++) sum += dataArray[i];
                    const avg = sum / Math.max(1, lastBin - firstBin + 1);
                    if (micReasons.has('song')) {
                        micSongSamples++;
                        if (avg > maxVolume) maxVolume = avg;
                        // Metricas agregadas a ~10/s para a nota de apresentacao.
                        // Nenhum audio e gravado ou enviado.
                        const now = performance.now();
                        if (now - micLastFrameAt >= 100 && micPerformanceFrames.length < 3600) {
                            micLastFrameAt = now;
                            micPerformanceFrames.push(measureMicFrame(timeData, dataArray, binHz, micContext.sampleRate));
                        }
                    }
                    const bar = document.getElementById('vuBar');
                    if (bar) bar.style.height = Math.min(100, avg / 140 * 100) + '%';
                    const badge = document.getElementById('micBadge');
                    if (badge) badge.style.display = avg > 8 ? 'block' : 'none';
                    micFrame = requestAnimationFrame(check);
                };
                check();
            } catch (error) {
                if (stream) stream.getTracks().forEach(track => track.stop());
                if (generation === micGeneration) {
                    stopMic();
                    console.warn('Microfone indisponível:', error.message);
                    if (reason === 'calibration') showToast('Não foi possível acessar o microfone. Confira a permissão do navegador.');
                }
            } finally { if (generation === micGeneration) micPending = null; }
        })();
        return micPending;
    }
    window.addEventListener('pagehide', () => stopMic());

    // ─── Controles ─────────────────────────────────────────────────────────────────

    // Botão central reflete o estado real: MP4 pelo paused, pedido do
    // YouTube pelo estado do player (1 = tocando, 3 = carregando).
    function updatePlayButton() {
        const icon = document.querySelector('.btn-play i');
        if (!icon) return;

        const v = document.getElementById('mainVideo');
        let playing = false;
        if (v) {
            playing = !v.paused && !v.ended;
        } else if (ytQueuePlayer && document.getElementById('queueYoutube')) {
            try {
                const state = ytQueuePlayer.getPlayerState();
                playing = state === 1 || state === 3;
            } catch (e) { }
        }

        icon.className = playing ? 'fas fa-pause' : 'fas fa-play';
    }

    function togglePlay() {

        // Esperando aprovação do início: o play do DJ libera a sequência.
        if (waitingStartApproval) {
            startApproved = true;
            waitingStartApproval = false;
            playNext();
            updatePlayButton();
            return;
        }

        const v = document.getElementById('mainVideo');
        const yt = (ytQueuePlayer && document.getElementById('queueYoutube')) ? ytQueuePlayer : null;

        // Nada no palco, mas há fila parada: o play começa (e aprova).
        // Durante chamada/nota/divulgação não reinicia nada.
        if (!v && !yt) {
            if (queue.length > 0 && !isPlaying && !engagementAdActive && !scoreFlowActive && !currentCallAudio && !currentCallTimer) {
                startApproved = true;
                playNext();
            }
            updatePlayButton();
            return;
        }

        // Garante que o áudio seja retomado (Browsers exigem interação)
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume();
        }

        let playing = false;
        if (v) {
            playing = !v.paused && !v.ended;
        } else {
            try {
                const state = yt.getPlayerState();
                playing = state === 1 || state === 3;
            } catch (e) { }
        }

        const publishPlaying = (value) => {
            if (currentRoomCode) db.ref(`salas/${currentRoomCode}/now_playing/playing`).set(value).catch(console.warn);
            publishHostState({ playing: value });
        };

        if (playing) {
            if (v) v.pause();
            if (yt) { try { yt.pauseVideo(); } catch (e) { } }
            publishPlaying(false);
        } else if (v) {
            Promise.resolve(v.play()).then(() => {
                publishPlaying(true);
                updatePlayButton();
            }).catch(error => {
                console.warn('Reprodução bloqueada:', error);
                updatePlayButton();
            });
        } else {
            try { yt.playVideo(); } catch (e) { }
            publishPlaying(true);
        }

        updatePlayButton();
        showControlsUI();

    }

    function restartSong() {

        const v = document.getElementById('mainVideo');

        if (v) v.currentTime = 0;

    }

    function updateVolumeUI() {
        const valueEl = document.getElementById('volumeValue');
        if (valueEl) valueEl.textContent = Math.round(currentVolume * 100) + '%';

        const iconEl = document.getElementById('volumeIcon');
        if (iconEl) {
            const icon = currentVolume <= 0 ? 'fa-volume-xmark'
                : currentVolume <= 0.5 ? 'fa-volume-low'
                : 'fa-volume-high';
            iconEl.className = 'fas ' + icon;
        }
    }

    function setVideoVolume(val) {
        const numericVal = parseFloat(val);
        if (isNaN(numericVal)) return;

        currentVolume = Math.max(0, Math.min(1, numericVal));
        localStorage.setItem('djVolume', currentVolume.toString());

        const v = document.getElementById('mainVideo');
        if (v) v.volume = currentVolume;

        if (ytAmbientPlayer?.setVolume) {
            try { ytAmbientPlayer.setVolume(Math.round(currentVolume * 100)); } catch (e) { }
        }

        if (ytQueuePlayer?.setVolume) {
            try { ytQueuePlayer.setVolume(Math.round(currentVolume * 100)); } catch (e) { }
        }

        const r = document.getElementById('volRange');
        if (r) r.value = currentVolume;

        updateVolumeUI();
        publishHostState({ volume: currentVolume });
    }

    function changeVolume(delta) {
        const newVolume = Math.max(0, Math.min(1, currentVolume + delta));
        setVideoVolume(newVolume);
        resetControlsTimer();
    }

    function changeTone(delta) {
        PartyHost.toneEdited();
        toneManuallyAdjusted = true;

        const v = document.getElementById('mainVideo');

        if (!v) return;

        // Increment pitch factor. Range 0.7 to 1.3 (Security margin)

        // Roughly 0.059 per semitone for better precision

        currentPitch = Math.max(0.7, Math.min(1.3, currentPitch + delta));

        if (pitchShifter) {

            pitchShifter.setPitchOffset(currentPitch);

        }

        // Ensure video playback speed remains normal

        v.playbackRate = 1.0;

        v.preservesPitch = true;

        // Feedback visual 1: Label na barra de controles

        const display = document.querySelector('.tone-control .control-label');

        if (display) {

            const semitones = Math.round((currentPitch - 1.0) / 0.059);

            display.innerText = `TOM: ${semitones > 0 ? '+' : ''}${semitones}`;

        }

        // Keep the adjustment discreet: update only the control label and mobile state.
        if (currentRoomCode && isPlaying) {
            db.ref(`salas/${currentRoomCode}/now_playing/pitch`).set(currentPitch).catch(console.warn);
        }

        publishHostState({ pitch: currentPitch });

        resetControlsTimer();

    }

    function resetControlsTimer() {

        const wrapper = document.querySelector('.compact-controls-wrapper');

        if (!wrapper) return;

        // Show controls and hide screensaver

        wrapper.classList.remove('autohide');

        stopScreensaver();

        // Clear existing timeout

        if (controlsTimeout) clearTimeout(controlsTimeout);

        if (idleTimeout) clearTimeout(idleTimeout);

        // Tocando: agenda o sumiço dos controles (qualquer largura, tablet
        // incluído). Mexer na tela mostra de novo; pausado, ficam visíveis.

        if (isPlaying) {

            showControlsUI();

        } else {

            // If NOT playing, set timeout for screensaver

            if (settings.screensaverTimeout > 0) {

                idleTimeout = setTimeout(() => {

                    if (!isPlaying) startScreensaver();

                }, settings.screensaverTimeout);

            }

        }

    }

    // (Funções de Screensaver e Fullscreen movidas para a seção de Implementação acima)

    // ─── Fullscreen & Video State ────────────────────────────────────────────────

    // Função toggleFullscreen unificada implementada acima.

    // ─── Hotkeys ──────────────────────────────────────────────────────────────────

    function isEditableKeyboardTarget(e) {
        const editableSelector = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
        const eventPath = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];

        const pathHasEditableElement = eventPath.some(node =>
            node instanceof Element && (node.matches(editableSelector) || node.closest(editableSelector))
        );
        if (pathHasEditableElement) return true;

        const focusedElement = document.activeElement;
        return focusedElement instanceof Element && (
            focusedElement.matches(editableSelector) || Boolean(focusedElement.closest(editableSelector))
        );
    }

    function hasActiveModal() {
        const modalElements = document.querySelectorAll('dialog[open], [aria-modal="true"], .modal-overlay');
        return [...modalElements].some(element => {
            if (element.hidden || element.getAttribute('aria-hidden') === 'true') return false;
            const style = window.getComputedStyle(element);
            return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0;
        });
    }

    function handleHotkey(e) {

        // Os listeners próprios de cada modal continuam recebendo o evento.
        // Aqui apenas impedimos que ele também seja interpretado pela cabine.
        if (isEditableKeyboardTarget(e) || hasActiveModal()) return;

        if (e.key >= '0' && e.key <= '9') {

            if (currentCode.length < 5) { currentCode += e.key; updateCodeOverlay(); }

            return;

        }

        if (e.key === 'Backspace' && currentCode.length > 0) { currentCode = currentCode.slice(0, -1); updateCodeOverlay(); return; }

        if (e.key === 'Escape' && currentCode.length > 0) { currentCode = ""; if (codeEntryOverlay) codeEntryOverlay.style.display = 'none'; return; }

        if (e.key === 'Enter' && currentCode.length > 0) {

            const song = catalog.find(s => s.id === currentCode.padStart(5, '0'));

            if (song) { addToQueue(song.id); currentCode = ""; if (codeEntryOverlay) codeEntryOverlay.style.display = 'none'; }

            return;

        }

        switch (e.key) {

            case ' ': e.preventDefault(); togglePlay(); break;

            case 'Delete':
                e.preventDefault();
                showScore(null, false, true);
                break;

            case ',': // Hidden hotkey: apenas agenda a nota 100 (discreto)

                forcedScore = 100;

                break;

            case '+': case '=': changeVolume(0.1); break;

            case '-': case '_': changeVolume(-0.1); break;

            case '[': changeTone(-0.05); break;

            case ']': changeTone(0.05); break;

            case 'Home': restartSong(); break;

            case 'PageDown': e.preventDefault(); skipSong(); break;

            case 'f': case 'F': e.preventDefault(); toggleFullscreen(); break;

        }

    }

    function updateCodeOverlay() {

        if (!codeEntryOverlay || !codeDisplay || !codeSongInfo) return;

        if (currentCode.length > 0) {

            codeEntryOverlay.style.display = 'block';

            codeDisplay.innerText = currentCode.padEnd(5, '_').split('').join(' ');

            const song = catalog.find(s => s.id === currentCode.padStart(5, '0'));

            codeSongInfo.innerText = song ? `${song.artist} - ${song.title}` : (currentCode.length === 5 ? "CÓDIGO INVÁLIDO" : "");

        } else {

            codeEntryOverlay.style.display = 'none';

        }

    }

    // ─── Modal ────────────────────────────────────────────────────────────────────

    function showModal(title, body, onConfirm, chips = []) {

        if (!modal) return;

        document.getElementById('modalTitle').innerText = title;

        document.getElementById('modalBody').innerHTML = body;

        modal.style.display = 'flex';

        // Renderiza chips se houver

        const chipsContainer = document.getElementById('modalChips');

        if (chipsContainer && chips.length > 0) {

            chips.forEach(c => {

                const el = document.createElement('div');

                el.className = `user-chip ${c.type}`;

                el.innerHTML = `

                ${c.photo ? `<img src="${safeEscape(c.photo)}">` : (c.type === 'active' ? '<i class="fas fa-user"></i>' : '<i class="fas fa-history"></i>')}

                <span>${safeEscape(c.name)}</span>

            `;

                el.onclick = () => {

                    const input = document.getElementById('singerName');

                    if (input) {

                        input.value = c.name;

                        input.focus();

                    }

                };

                chipsContainer.appendChild(el);

            });

        }

        // Foca não primeiro input disponível não modal

        setTimeout(() => {

            const inp = modal.querySelector('input[type="text"]');

            if (inp) inp.focus();

        }, 100);

        const closeAndClean = () => {
            modal.style.display = 'none';
            window.removeEventListener('keydown', handler);
        };

        document.getElementById('modalConfirm').onclick = () => {
            const inp = modal.querySelector('input[type="text"]');
            onConfirm(inp ? inp.value : '');
            closeAndClean();
        };

        document.getElementById('modalCancel').onclick = () => {
            closeAndClean();
        };

        const handler = (e) => {
            if (e.key === 'Enter') { document.getElementById('modalConfirm').click(); }
            if (e.key === 'Escape') { document.getElementById('modalCancel').click(); }
        };

        window.addEventListener('keydown', handler);

    }

    // ─── Fullscreen Queue ──────────────────────────────────────────────────────────

    function updateFullscreenQueue() {
        const box = document.getElementById('fsQueueOverlay');
        const topInfo = document.getElementById('topInfoBox');
        const containerEl = document.getElementById('playerContainer');
        const isStageFullscreen = Boolean(
            containerEl && (
                document.fullscreenElement === containerEl ||
                document.webkitFullscreenElement === containerEl ||
                containerEl.classList.contains('is-native-fullscreen')
            )
        );

        if (!box) return;

        const hasWaitingQueue = queue.length > 1;
        box.dataset.queueAvailable = String(hasWaitingQueue);

        if (!hasWaitingQueue) {
            box.style.display = 'none';
            box.replaceChildren();
            if (topInfo && isPlaying) topInfo.style.display = 'block';
            return;
        }

        // No dashboard a fila lateral já apresenta a ordem completa. Mesmo
        // oculta ali, a faixa permanece preenchida para a segunda tela.
        box.style.display = isStageFullscreen ? 'flex' : 'none';
        if (topInfo && isPlaying) topInfo.style.display = isStageFullscreen ? 'none' : 'block';

        const current = queue[0];

        // Mede o container real (playerContainer), não a janela toda
        const refWidth = containerEl ? containerEl.clientWidth : window.innerWidth;

        let qtdProximos = 2;
        if (refWidth >= 1600) {
            qtdProximos = 6;
        } else if (refWidth >= 1366) {
            qtdProximos = 4;
        } else if (refWidth >= 1100) {
            qtdProximos = 3;
        }

        // Corta a fila dinamicamente com base no espaço disponível
        const nexts = queue.slice(1, document.body.classList.contains('cabin-pc-page') ? 7 : qtdProximos + 1);

        const isLandscape = window.innerHeight < 500;
        const usePCLayout = true; // Layout HORIZONTAL PC em todas as telas

        if (usePCLayout) {
            // Layout HORIZONTAL Dashboard/PC (Conforme Referência)
            let html = `<div class="fs-label-header">FILA DE ESPERA · ${queue.length - 1} AGUARDANDO</div>`;

            html += `<div class="fs-row-container">`;

            // Item AGORA (NOVA ESTRUTURA COM fs-info-pc)
            html += `
                <div class="fs-col-pc current">
                    <div class="fs-rank-pc">AGORA</div>
                    <div class="fs-info-pc">
                        <div class="fs-name-pc">${safeEscape(current.singer)}</div>
                        <div class="fs-song-pc">${safeEscape(current.title)} ${isLandscape ? '' : `- ${safeEscape(current.artist)}`}</div>
                    </div>
                </div>
            `;

            if (nexts.length > 0) {
                nexts.forEach((item, i) => {
                    // Itens da fila (NOVA ESTRUTURA COM fs-info-pc)
                    html += `
                        <div class="fs-divider-v-pc"></div>
                        <div class="fs-col-pc">
                            <div class="fs-rank-pc">${i + 2}º</div>
                            <div class="fs-info-pc">
                                <div class="fs-name-pc">${safeEscape(item.singer)}</div>
                                ${isLandscape ? '' : `<div class="fs-song-pc">${safeEscape(item.title)}</div>`}
                            </div>
                        </div>
                    `;
                });
            }
            html += `</div>`;
            box.innerHTML = html;
        } else {
            // Layout VERTICAL Compacto (Mobile Portrait) - MANTIDO INTACTO
            let html = `
                <div class="fs-col fs-col-current">
                    <div class="fs-col-label">CANTANDO AGORA</div>
                    <div class="fs-col-main">
                        <span class="fs-col-title">${safeEscape(current.title)}</span>
                        <span class="fs-col-sep">  · </span>
                        <span class="fs-col-artist">${safeEscape(current.artist)}</span>
                    </div>
                    <div class="fs-col-singer"><i class="fas fa-microphone" aria-hidden="true"></i> ${safeEscape(current.singer)}</div>
                </div>
            `;
            if (nexts.length > 0) {
                html += `<div class="fs-divider-v" style="height: 1px; width: 80%; margin: 5px auto;"></div>`;
                nexts.forEach((item, i) => {
                    html += `
                        <div class="fs-col fs-col-next">
                            <div class="fs-col-label">#${i + 2}</div>
                            <div class="fs-col-main">
                                <span class="fs-col-title">${safeEscape(item.title)}</span>
                            </div>
                            <div class="fs-col-singer">${safeEscape(item.singer)}</div>
                        </div>
                    `;
                });
            }
            box.innerHTML = html;
        }
    }

    // ─── Mobile Poláling (Firebase Sync) ──────────────────────────────────────────

    function startMobilePolling() {

        if (!currentRoomCode) return;

        songSearchRequests.clear();
        renderSongSearchRequests();

        const room = currentRoomCode;
        const requestsRef = db.ref('salas/' + room + '/pedidos');
        pendingCatalogRequests.clear();

        // Desativa listener anterior para evitar duplicatas (vazamento de memória)

        requestsRef.off('child_added');
        requestsRef.off('child_changed');
        requestsRef.off('child_removed');

        // Escuta novos pedidos

        const handleMobileRequest = async (snapshot) => {

            let req = snapshot.val();
            if (req?.kind === 'song_search') {
                if (!req.processed) songSearchRequests.set(snapshot.key, req);
                else songSearchRequests.delete(snapshot.key);
                renderSongSearchRequests();
                return;
            }
            if (req?.kind === 'social') { SocialHost.handle(req, snapshot.key); return; }
            if (req?.kind === 'challenge') { ChallengeHost.handle(req, snapshot.key); return; }
            if (req?.processed) return;
            if (req?.challengeId) {
                try { req = await ChallengeHost.validatedRequest(req, snapshot.key); }
                catch (error) { console.warn('Desafio pendente:', error); return; }
                if (!req) return;
                if (queue.some(item => item.challengeId === req.challengeId)) {
                    requestsRef.child(snapshot.key).update({processed:true}); ChallengeHost.queued(req.challengeId); return;
                }
            }
            if (req && req.kind === "tone") {
                const current = queue[0];
                const state = current ? { ...current, playing: isPlaying, remoteToneEnabled: true, requesterUid: current.requesterUid || current.singerUid } : null;
                if (current && req.performanceId === tonePerformanceId && String(req.id) === String(current.id) &&
                    ToneControl.canControl(state, req.singerUid) && ToneControl.valid(req.pitch) &&
                    !(req.automatic && toneManuallyAdjusted)) {
                    changeTone(req.pitch - currentPitch);
                }
                requestsRef.child(snapshot.key).remove().catch(console.warn);
                return;
            }

            if (req && !req.processed) {

                if (req.source === 'youtube') {
                    console.warn('Pedido direto do YouTube ignorado: somente o DJ pode adicionar vídeos.');
                    requestsRef.child(snapshot.key).remove().catch(console.warn);
                    return;
                }

                if (currentRoomCode !== room) return;
                if (!catalogReady) {
                    pendingCatalogRequests.set(snapshot.key, () => onRequest(snapshot));
                    return;
                }

                const song = catalog.find(item => item.id === String(req.id).padStart(5, '0'));
                if (!song) {
                    if (!req.challengeId) {
                        await snapshot.ref.update({
                            processed: true,
                            rejected: 'Esta música não está disponível no catálogo da cabine.'
                        });
                    }
                    return;
                }

                if (queue.some(item => item.requestKey === snapshot.key)) {
                    await renderQueue(snapshot.key);
                } else {
                    const recipients = SingerSelection.recipients(req);
                    await enqueue({
                        ...song,
                        singer: req.singer,
                        singerUid: req.singerUid || null,
                        requesterUid: req.requesterUid || req.singerUid || null,
                        requestKey: snapshot.key,
                        recipientVersion: 1,
                        recipientUids: recipients,
                        performerCount: Math.max(recipients.length, Number(req.performerCount) || 1),
                        ...(req.challengeId ? { challengeId: req.challengeId, challenge: req.challenge } : {}),
                        time: Number(req.timestamp)
                    }, false, snapshot.key);
                }
                if (currentRoomCode !== room) return;
                if (req.challengeId) ChallengeHost.queued(req.challengeId);
                else showToast(`${req.singer} pediu: ${song.title}`);
            }

        };
        const onRequest = snapshot => handleMobileRequest(snapshot).catch(error => {
            console.warn('Falha ao processar pedido de música:', error);
        });
        requestsRef.on('child_added', onRequest);
        requestsRef.on('child_changed', snapshot => {
            const req = snapshot.val();
            if (req?.kind === 'song_search' || (req?.challengeId && !req.processed)) onRequest(snapshot);
            if (req?.processed) pendingCatalogRequests.delete(snapshot.key);
        });
        requestsRef.on('child_removed', snapshot => {
            pendingCatalogRequests.delete(snapshot.key);
            if (songSearchRequests.delete(snapshot.key)) renderSongSearchRequests();
        });

        // Limpeza periódica de pedidos processados (opcional, para não pesar o DB)

        // Aqui poderíamos adicionar uma lógica de delete após X minutos.

    }

    // ─── Toast ────────────────────────────────────────────────────────────────────

    // O aviso mais novo fica embaixo e empurra os anteriores para cima; no
    // máximo 4 ao mesmo tempo, para uma rajada de pedidos não tomar a tela.
    function stackToasts() {

        const toasts = [...document.querySelectorAll('.kp-toast')].reverse();

        let bottom = 30;

        toasts.forEach((toast, index) => {

            if (index >= 4) { toast.remove(); return; }

            toast.style.bottom = `${bottom}px`;

            bottom += toast.offsetHeight + 10;

        });

    }

    function showToast(msg) {

        const toast = document.createElement('div');

        toast.className = 'kp-toast';

        toast.style.cssText = `position:fixed;bottom:30px;right:30px;background:var(--effect-brand-gradient);color:var(--color-text-primary);padding:15px 25px;border-radius:12px;font-weight:700;font-size:0.95rem;box-shadow:var(--effect-shadow-md);z-index:${document.fullscreenElement ? 54 : 72};max-width:min(420px,calc(100vw - 60px));overflow-wrap:anywhere;pointer-events:none;transition:all 0.5s;opacity:0;transform:translateX(100px);`;

        toast.innerHTML = `<i class="fas fa-mobile-alt" style="margin-right:10px;"></i> ${safeEscape(msg)}`;

        (document.fullscreenElement || document.body).appendChild(toast);

        stackToasts();

        setTimeout(() => { toast.style.opacity = '1'; toast.style.transform = 'translateX(0)'; }, 50);

        setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(100px)'; setTimeout(() => toast.remove(), 500); }, 4000);

    }

    // ─── Debug (console-only em produção) ────────────────────────────────────────

    function updateDebugInfo(msg) {

        console.log('[KARAOKE]', msg);

    }

    /* --- SUBSCRIPTION LOGIC (PREMIUM) --- */

    // Escuta o plano em tempo real: pagamento aprovado em outra aba,
    // no celular ou na volta do checkout libera a Cabine sem recarregar.
    function startPlanListener(uid) {
        if (!uid || planListenerUid === uid) return;
        planListenerUid = uid;
        if (checkoutReturnPending) {
            showToast('Pagamento recebido. Confirmando a liberação do seu plano...');
        }
        db.ref('users/' + uid + '/subscription').on('value', (snapshot) => {
            const sub = snapshot.val();
            const premiumNow = !!(sub && sub.active && sub.expiresAt > Date.now());
            if (premiumNow) {
                const wasPremium = isPremium;
                isPremium = true;
                subscriptionData = sub;
                if (trialTimer) clearInterval(trialTimer);
                const trialBanner = document.getElementById('trialTimerBanner');
                if (trialBanner) trialBanner.style.display = 'none';
                const expiredModal = document.getElementById('trialExpiredModal');
                const wasBlocked = expiredModal && expiredModal.style.display === 'flex';
                if (expiredModal) expiredModal.style.display = 'none';
                startPremiumCountdown();
                if (checkoutReturnPending) {
                    checkoutReturnPending = false;
                    const url = new URL(window.location.href);
                    url.searchParams.delete('session_id');
                    history.replaceState(null, '', url);
                    showToast('Plano liberado. Boa festa!');
                }
                if (!wasPremium && wasBlocked && !currentRoomCode) {
                    openStartRoomModal(false, hostHasWhatsapp);
                }
            } else if (isPremium) {
                // Plano venceu, foi reembolsado ou suspenso durante o uso.
                isPremium = false;
                subscriptionData = sub || null;
                if (premiumTimer) clearInterval(premiumTimer);
                const premiumBanner = document.getElementById('premiumTimerBanner');
                if (premiumBanner) premiumBanner.style.display = 'none';
                const expiredModal = document.getElementById('trialExpiredModal');
                if (expiredModal) expiredModal.style.display = 'flex';
                if (typeof stopSong === 'function') stopSong();
            }
        });
    }

    /* --- EXPORTAÇÃO CONTROLADA (SEGURANÇA) --- */

    window.openHostLogin = typeof openHostLogin !== 'undefined' ? openHostLogin : null;

    window.closeHostLogin = typeof closeHostLogin !== 'undefined' ? closeHostLogin : null;

    window.handleHostEmailAuth = typeof handleHostEmailAuth !== 'undefined' ? handleHostEmailAuth : null;

    window.hostForgotPassword = typeof hostForgotPassword !== 'undefined' ? hostForgotPassword : null;

    window.toggleHostAuthMode = typeof toggleHostAuthMode !== 'undefined' ? toggleHostAuthMode : null;

    window.restartSong = typeof restartSong !== 'undefined' ? restartSong : null;

    window.changeTone = typeof changeTone !== 'undefined' ? changeTone : null;

    window.resetTone = typeof resetTone !== 'undefined' ? resetTone : null;

    window.changeVolume = typeof changeVolume !== 'undefined' ? changeVolume : null;

    window.setVideoVolume = typeof setVideoVolume !== 'undefined' ? setVideoVolume : null;

    window.toggleFullscreen = typeof toggleFullscreen !== 'undefined' ? toggleFullscreen : null;

    window.showScore = typeof showScore !== 'undefined' ? showScore : null;

    window.logoutHost = typeof logoutHost !== 'undefined' ? logoutHost : null;

    window.startHostTour = typeof startHostTour !== 'undefined' ? startHostTour : null;

    window.removePhoto = typeof removePhoto !== 'undefined' ? removePhoto : null;

    window.handlePhotoUpload = typeof handlePhotoUpload !== 'undefined' ? handlePhotoUpload : null;

    window.handleLogoUpload = typeof handleLogoUpload !== 'undefined' ? handleLogoUpload : null;

    window.togglePlay = typeof togglePlay !== 'undefined' ? togglePlay : null;

    window.addToQueue = typeof addToQueue !== 'undefined' ? addToQueue : null;

    window.confirmCompactSinger = typeof confirmCompactSinger !== 'undefined' ? confirmCompactSinger : null;

    // ─── Engajamento em Tempo Real (v20) ──────────────────────────────────────────

    function initReactionListener() {
        if (!currentRoomCode) return;
        console.log("[REACTIONS] Ouvindo sala:", currentRoomCode);
        const reactionsRef = db.ref(`salas/${currentRoomCode}/reactions`);

        // Remove reações antigas (opcional, para limpar o DB)
        reactionsRef.remove().catch(e => console.warn("Erro ao limpar reações:", e));

        reactionsRef.on("child_added", (snapshot) => {
            const reaction = snapshot.val();
            console.log("[REACTIONS] Recebido:", reaction);
            if (reaction) {
                if (reaction.type === 'message') {
                    spawnFloatingMessage(reaction.text, reaction.sender, reaction.photo);
                } else if (reaction.emoji) {
                    spawnFloatingEmoji(reaction.emoji);
                }
            }
        });
    }

    function spawnFloatingMessage(text, sender, photo) {
        console.log("Spawning message bubble:", text, "from", sender);
        const container = document.getElementById("reactionContainer");
        if (!container) {
            console.error("Container de reações não encontrado!");
            return;
        }

        const el = document.createElement("div");
        el.className = "floating-message-bubble";

        // Se houver foto, cria img, senão iniciais estilizadas
        const imgHtml = photo
            ? `<img src="${safeEscape(photo)}" class="msg-avatar" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">`
            : `<div class="msg-avatar-initials">${safeEscape(String(sender || 'C')[0].toUpperCase())}</div>`;

        el.innerHTML = `
            ${imgHtml}
            <div class="msg-body">
                <span class="msg-sender">${safeEscape(sender)}</span>
                <p class="msg-text"></p>
            </div>
        `;

        // Fallback de iniciais caso o carregamento da imagem falhe
        if (photo) {
            const fallback = document.createElement("div");
            fallback.className = "msg-avatar-initials";
            fallback.style.display = "none";
            fallback.innerText = String(sender || 'C')[0].toUpperCase();
            el.insertBefore(fallback, el.firstChild.nextSibling);
        }

        // Sanitização usando textContent contra XSS
        el.querySelector('.msg-text').textContent = text;

        // Posiciona a mensagem dentro da largura do player, inclusive na cabine com as laterais abertas.
        const side = Math.random() > 0.5 ? 'left' : 'right';
        el.style[side] = (Math.random() * 8 + 6) + "%";

        container.appendChild(el);

        // Remove do DOM após a animação de 6 segundos
        setTimeout(() => el.remove(), 6000);
    }

    function spawnFloatingEmoji(emoji) {
        console.log("Spawning emoji:", emoji);
        const container = document.getElementById("reactionContainer");
        if (!container) {
            console.error("Container de reações não encontrado!");
            return;
        }

        const el = document.createElement("div");
        el.className = "floating-emoji";
        el.innerText = emoji;

        // Posição horizontal aleatória
        const startX = Math.random() * 80 + 10; // 10% a 90%
        el.style.left = startX + "%"; // % do palco: vw cortava emoji na cabine embutida

        // Variáveis CSS para trajetórias aleatórias
        el.style.setProperty("--random-x", (Math.random() * 200 - 100) + "px");
        el.style.setProperty("--random-x-end", (Math.random() * 400 - 200) + "px");

        container.appendChild(el);

        // Remove do DOM após a animação
        setTimeout(() => el.remove(), 4500);
    }

    function showApplauseAnimation() {
        // Com tela de nota, as palmas vão dentro dela (CSS deixa atrás do
        // nome); sem ela, fallback pequeno no canto do palco.
        const scoreOverlay = document.querySelector(".score-suspense-overlay");
        const container = scoreOverlay || document.getElementById("playerContainer");
        if (!container) return;

        const overlay = document.createElement("div");
        overlay.className = scoreOverlay ? "applause-overlay" : "applause-overlay applause-overlay--corner";
        overlay.innerHTML = `<div class="clapping-emoji">👏</div>`;

        container.appendChild(overlay);

        setTimeout(() => {
            overlay.style.transition = "opacity 1s";
            overlay.style.opacity = "0";
            setTimeout(() => overlay.remove(), 1000);
        }, 3000);
    }

    function renderRankingBoard(isAmbient = false) {
        const videoArea = isAmbient
            ? document.getElementById("ambientOverlayContent")
            : document.getElementById("player");
        if (!videoArea || sessionRanking.length === 0) return;

        // Limpa ranking e placeholders anteriores (apenas se não for ambient, para não quebrar o player de vídeo)
        if (!isAmbient) {
            videoArea.innerHTML = "";
        } else {
            const oldBoard = videoArea.querySelector(".ranking-board");
            if (oldBoard) oldBoard.remove();
        }

        const board = document.createElement("div");
        board.className = `ranking-board ${isAmbient ? 'is-ambient' : ''}`;

        let itemsHtml = "";
        sessionRanking.forEach((item, i) => {
            itemsHtml += `
                <div class="ranking-item">
                    <div class="rank-pos">${i + 1}º</div>
                    <div class="rank-singer">${safeEscape(item.singer)}</div>
                    <div class="rank-score">${safeEscape(item.score)}</div>
                </div>
            `;
        });

        board.innerHTML = `
            <h2 class="ranking-title">Melhores notas da noite</h2>
            <div class="ranking-list">
                ${itemsHtml}
            </div>
        `;

        videoArea.appendChild(board);
    }

    // ─── Mobile Logic (v4.0) ──────────────────────────────────────────────────

    function initMobileTabs() {
        if (window.innerWidth > 900) return;
        // Garante que o catálogo seja a aba inicial
        switchMobileTab('catalog');
    }

    function switchMobileTab(tab) {
        const catalogTab = document.getElementById('tab-catalog');
        const queueTab = document.getElementById('tab-queue');
        const btnCat = document.getElementById('btn-tab-catalog');
        const btnQue = document.getElementById('btn-tab-queue');

        if (!catalogTab || !queueTab) return;

        if (tab === 'catalog') {
            catalogTab.classList.add('active-tab');
            queueTab.classList.remove('active-tab');
            if (btnCat) btnCat.classList.add('active');
            if (btnQue) btnQue.classList.remove('active');
        } else {
            catalogTab.classList.remove('active-tab');
            queueTab.classList.add('active-tab');
            if (btnCat) btnCat.classList.remove('active');
            if (btnQue) btnQue.classList.add('active');
        }
    }

    function toggleMobilePlayer(expand) {
        const playerContainer = document.getElementById('playerContainer');
        if (!playerContainer) return;

        if (expand) {
            playerContainer.classList.add('expanded');
        } else {
            playerContainer.classList.remove('expanded');
        }
    }

    // Exposure
    window.switchMobileTab = switchMobileTab;
    window.toggleMobilePlayer = toggleMobilePlayer;

    window.handlePhoneInput = function (el) {
        let v = el.value.replace(/\D/g, '');
        if (v.length > 11) v = v.substring(0, 11);
        let val = '';
        if (v.length > 0) val = '(' + v.substring(0, 2);
        if (v.length > 2) val += ') ' + v.substring(2, 7);
        if (v.length > 7) val += '-' + v.substring(7, 11);
        el.value = val;
    }

    window.moveQueue = typeof moveQueue !== 'undefined' ? moveQueue : null;
    window.removeFromQueue = typeof removeFromQueue !== 'undefined' ? removeFromQueue : null;
    window.playNext = typeof playNext !== 'undefined' ? playNext : null;
    window.skipSong = typeof skipSong !== 'undefined' ? skipSong : null;
    window.finishSong = typeof finishSong !== 'undefined' ? finishSong : null;
    window.showScore = typeof showScore !== 'undefined' ? showScore : null;
    window.spawnEmoji = typeof spawnFloatingEmoji !== 'undefined' ? spawnFloatingEmoji : null;

})();
