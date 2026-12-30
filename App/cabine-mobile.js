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

    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    const db = firebase.database();

    const elements = {
        loading: document.getElementById('mobileDjLoading'),
        auth: document.getElementById('mobileDjAuth'),
        connect: document.getElementById('mobileDjConnect'),
        dashboard: document.getElementById('mobileDjDashboard'),
        logout: document.getElementById('mobileDjLogout'),
        authError: document.getElementById('mobileDjAuthError'),
        roomError: document.getElementById('mobileDjRoomError'),
        roomInput: document.getElementById('mobileDjRoomCode'),
        identity: document.getElementById('mobileDjIdentity'),
        partyName: document.getElementById('mobileDjPartyName'),
        roomLabel: document.getElementById('mobileDjRoomLabel'),
        audienceCount: document.getElementById('mobileDjAudienceCount'),
        connection: document.getElementById('mobileDjConnection'),
        playbackDot: document.getElementById('mobileDjPlaybackDot'),
        playbackLabel: document.getElementById('mobileDjPlaybackLabel'),
        nowTitle: document.getElementById('mobileNowTitle'),
        nowMeta: document.getElementById('mobileNowMeta'),
        playIcon: document.getElementById('mobileDjPlayIcon'),
        playLabel: document.getElementById('mobileDjPlayLabel'),
        volume: document.getElementById('mobileDjVolume'),
        volumeValue: document.getElementById('mobileDjVolumeValue'),
        toneNote: document.getElementById('mobileDjToneNote'),
        force100: document.getElementById('mobileDjForce100'),
        queue: document.getElementById('mobileDjQueue'),
        queueCount: document.getElementById('mobileDjQueueCount'),
        catalogCount: document.getElementById('mobileDjCatalogCount'),
        catalogStatus: document.getElementById('mobileDjCatalogStatus'),
        songSearch: document.getElementById('mobileDjSongSearch'),
        songResults: document.getElementById('mobileDjSongResults'),
        searchRequests: document.getElementById('mobileDjSearchRequests'),
        searchRequestCount: document.getElementById('mobileDjSearchRequestCount'),
        searchRequestList: document.getElementById('mobileDjSearchRequestList'),
        youtubeForm: document.getElementById('mobileDjYoutubeForm'),
        youtubeUrl: document.getElementById('mobileDjYoutubeUrl'),
        youtubeTitle: document.getElementById('mobileDjYoutubeTitle'),
        youtubeSinger: document.getElementById('mobileDjYoutubeSinger'),
        songSheet: document.getElementById('mobileDjSongSheet'),
        selectedTitle: document.getElementById('mobileDjSelectedTitle'),
        selectedArtist: document.getElementById('mobileDjSelectedArtist'),
        singerName: document.getElementById('mobileDjSingerName'),
        addNext: document.getElementById('mobileDjAddNext'),
        singerLink: document.getElementById('mobileDjSingerLink'),
        guestLink: document.getElementById('mobileDjGuestLink'),
        guestQr: document.getElementById('mobileDjGuestQr'),
        guestCode: document.getElementById('mobileDjGuestCode'),
        youtubePending: document.getElementById('mobileDjYoutubePending'),
        youtubePendingCount: document.getElementById('mobileDjYoutubePendingCount'),
        youtubePendingList: document.getElementById('mobileDjYoutubePendingList'),
        youtubeSearch: document.getElementById('mobileDjYoutubeSearch'),
        youtubeSearchButton: document.getElementById('mobileDjYoutubeSearchButton'),
        endParty: document.getElementById('mobileDjEndParty'),
        dockSingerLink: document.getElementById('mobileDjDockSingerLink'),
        dockTitle: document.getElementById('mobileDjDockTitle'),
        dockPlayIcon: document.getElementById('mobileDjDockPlayIcon'),
        feedback: document.getElementById('mobileDjFeedback')
    };

    let currentUser = null;
    let currentRoom = '';
    let currentNowPlaying = null;
    let currentQueue = [];
    let hostConnected = false;
    let networkConnected = true;
    let currentRoomMode = '';
    let feedbackTimer = null;
    let authStateVersion = 0;
    let catalog = [];
    let selectedSong = null;
    let catalogPromise = null;
    let controllerPresenceRef = null;
    let controllerConnectionRef = null;
    let controllerConnectionHandler = null;
    let searchRequests = {};
    let youtubePending = {};
    const roomListeners = [];

    function showOnly(target) {
        [elements.loading, elements.auth, elements.connect, elements.dashboard].forEach((section) => {
            const isVisible = section === target;
            section.hidden = !isVisible;
            section.setAttribute('aria-hidden', String(!isVisible));

            // Alguns navegadores móveis permitem que uma regra `display` da página
            // prevaleça durante a troca de estado. O estilo inline garante que uma
            // tela antiga (principalmente o login) não continue sobre a atual.
            if (isVisible) section.style.removeProperty('display');
            else section.style.setProperty('display', 'none', 'important');
        });
    }

    function showError(element, message = '') {
        element.textContent = message;
        element.hidden = !message;
    }

    function roomCode(value) {
        return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    }

    function setFeedback(message, isError = false) {
        clearTimeout(feedbackTimer);
        elements.feedback.textContent = message;
        elements.feedback.classList.toggle('is-error', isError);
        elements.feedback.classList.add('is-visible');
        feedbackTimer = setTimeout(() => elements.feedback.classList.remove('is-visible'), 2600);
    }

    function detachRoom() {
        if (controllerConnectionRef && controllerConnectionHandler) controllerConnectionRef.off('value', controllerConnectionHandler);
        controllerConnectionRef = controllerConnectionHandler = null;
        if (controllerPresenceRef) {
            controllerPresenceRef.onDisconnect().cancel().catch(() => {});
            controllerPresenceRef.remove().catch(() => {});
            controllerPresenceRef = null;
        }
        roomListeners.splice(0).forEach(({ reference, event, handler }) => reference.off(event, handler));
        currentRoom = '';
        currentNowPlaying = null;
        currentQueue = [];
        searchRequests = {};
        youtubePending = {};
        renderSearchRequests();
        renderYoutubePending();
        setHostConnected(false);
    }

    function startControllerPresence(code) {
        const connectionId = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        controllerPresenceRef = db.ref(`salas/${code}/dj_controllers/${currentUser.uid}/${connectionId}`);
        controllerConnectionRef = db.ref('.info/connected');
        controllerConnectionHandler = (snapshot) => {
            networkConnected = snapshot.val() === true;
            setHostConnected(hostConnected);
            if (!networkConnected || !controllerPresenceRef) return;
            controllerPresenceRef.onDisconnect().remove().then(() => controllerPresenceRef.set({
                connectedAt: firebase.database.ServerValue.TIMESTAMP,
                name: currentUser.displayName || currentUser.email || 'DJ'
            })).catch(console.warn);
            db.ref(`salas/${code}/info`).once('value').then(snapshot => applyRoomInfo(snapshot.val())).catch(console.warn);
        };
        controllerConnectionRef.on('value', controllerConnectionHandler);
    }

    function listen(reference, event, handler) {
        reference.on(event, handler);
        roomListeners.push({ reference, event, handler });
    }

    function parseQueue(value) {
        if (!value) return [];
        try {
            const parsed = typeof value === 'string' ? JSON.parse(value) : value;
            return Array.isArray(parsed) ? parsed : Object.values(parsed || {});
        } catch (error) {
            console.warn('Fila inválida recebida da Cabine PC.', error);
            return [];
        }
    }

    function setHostConnected(connected) {
        hostConnected = connected;
        const available = connected && networkConnected;
        elements.dashboard.classList.toggle('is-host-offline', !available);
        document.querySelectorAll('[data-host-command], [data-queue-action], [data-catalog-action]').forEach((control) => {
            const scoreUnavailable = control.dataset.hostCommand === 'score_100' && !currentNowPlaying?.title;
            control.disabled = !available || scoreUnavailable || control.dataset.queueUnavailable === 'true' || control.dataset.roomUnavailable === 'true';
        });
        elements.volume.disabled = !available;
        renderConnectionStatus();
    }

    function renderConnectionStatus() {
        if (!networkConnected) {
            elements.connection.textContent = 'CELULAR SEM INTERNET · RECONECTANDO';
            elements.connection.classList.add('is-offline');
            return;
        }
        if (!hostConnected) {
            elements.connection.textContent = 'CABINE DESCONECTADA · AGUARDANDO';
            elements.connection.classList.add('is-offline');
            return;
        }
        elements.connection.textContent = currentRoomMode === 'tv-standalone' ? 'CONECTADO À CABINE NA TV' : 'CONECTADO À CABINE PC';
        elements.connection.classList.remove('is-offline');
    }

    function applyRoomInfo(info) {
        currentRoomMode = info?.mode || '';
        const connected = Boolean(info && info.status !== 'offline');
        setHostConnected(connected);
        if (!connected) return;
        setRoomMode(currentRoomMode);
        elements.partyName.textContent = info.name || 'Minha festa';
    }

    function setRoomMode(mode) {
        const standaloneTv = mode === 'tv-standalone';
        elements.dashboard.classList.toggle('is-standalone-tv', standaloneTv);
        elements.toneNote.hidden = !standaloneTv;
        document.querySelectorAll('[data-host-command^="tone_"]').forEach((button) => {
            button.disabled = standaloneTv || !hostConnected;
            button.dataset.roomUnavailable = String(standaloneTv);
        });
    }

    function normalizeText(value) {
        return String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
    }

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

    function renderSearchRequests() {
        if (!elements.searchRequests) return;
        const items = Object.entries(searchRequests).filter(([, request]) => request?.kind === 'song_search' && !request.processed);
        elements.searchRequests.hidden = items.length === 0;
        elements.searchRequestCount.textContent = String(items.length);
        elements.searchRequestList.replaceChildren();
        items.sort((a,b) => Number(a[1].timestamp||0)-Number(b[1].timestamp||0)).forEach(([key, request]) => {
            const card = document.createElement('article'); card.className = 'mobile-search-request'; card.dataset.requestKey = key;
            const query = document.createElement('strong'); query.textContent = request.query || 'Música não informada';
            const sender = document.createElement('small'); sender.textContent = `Pedido de ${request.singer || 'Participante'}`;
            const actions = document.createElement('div'); actions.className = 'mobile-search-request-actions';
            for (const [action,label] of [['catalog','Buscar'],['youtube','YouTube'],['dismiss','×']]) { const button=document.createElement('button');button.type='button';button.dataset.requestAction=action;button.textContent=label;actions.append(button); }
            card.append(query,sender,actions);elements.searchRequestList.append(card);
        });
    }

    function processCatalog(items) {
        catalog = (Array.isArray(items) ? items : []).map((item) => ({
            id: String(item.codigo ?? item.id ?? '').padStart(5, '0'),
            artist: item.artista ?? item.artist ?? 'Artista não informado',
            title: item.titulo ?? item.title ?? 'Música sem título',
            lyrics: item.inicioletra ?? item.lyrics ?? '',
            estilo: item.estilo || 'Pop',
            idioma: item.idioma || 'BRA'
        })).filter((item) => item.id !== '00000' && item.title);
        elements.catalogCount.textContent = `${catalog.length} músicas`;
        elements.catalogStatus.hidden = catalog.length > 0;
        renderCatalogResults(catalog.slice(0, 12));
    }

    async function loadCatalog() {
        if (catalog.length) return catalog;
        if (catalogPromise) return catalogPromise;
        elements.catalogStatus.hidden = false;
        elements.catalogStatus.textContent = 'Sincronizando o catálogo da festa…';
        catalogPromise = (async () => {
            try {
                const configSnapshot = await db.ref('config/catalog').once('value');
                const config = configSnapshot.val() || {};
                if (config.mode === 'fragmented' && Number(config.totalChunks) > 0) {
                    const reads = Array.from({ length: Number(config.totalChunks) }, (_, index) =>
                        db.ref(`catalog_chunks/part_${index}`).once('value').then((snapshot) => snapshot.val() || [])
                    );
                    processCatalog((await Promise.all(reads)).flat());
                } else if (config.url && firebase.storage) {
                    const blob = await firebase.storage().ref('songs.json').getBlob();
                    const data = JSON.parse(await blob.text());
                    processCatalog(data.musicas || []);
                } else {
                    const response = await fetch('songs.json');
                    if (!response.ok) throw new Error(`Catálogo local indisponível (${response.status})`);
                    const data = await response.json();
                    processCatalog(data.musicas || []);
                }
            } catch (error) {
                console.error('Falha ao carregar o catálogo da Cabine móvel:', error);
                elements.catalogCount.textContent = 'Indisponível';
                elements.catalogStatus.hidden = false;
                elements.catalogStatus.textContent = 'Não foi possível carregar o catálogo agora.';
            } finally {
                catalogPromise = null;
            }
            return catalog;
        })();
        return catalogPromise;
    }

    function renderCatalogResults(items) {
        elements.songResults.replaceChildren();
        if (!items.length) {
            elements.catalogStatus.hidden = false;
            elements.catalogStatus.textContent = catalog.length ? 'Nenhuma música encontrada.' : 'Sincronizando o catálogo da festa…';
            return;
        }
        elements.catalogStatus.hidden = true;
        items.forEach((song) => {
            const row = document.createElement('li');
            const copy = document.createElement('div');
            const title = document.createElement('strong');
            const artist = document.createElement('span');
            const code = document.createElement('small');
            const add = document.createElement('button');
            title.textContent = song.title;
            artist.textContent = song.artist;
            code.textContent = `CÓDIGO ${song.id}`;
            copy.append(title, artist, code);
            add.type = 'button';
            add.dataset.catalogSong = song.id;
            add.dataset.catalogAction = 'select';
            add.textContent = 'Adicionar';
            add.disabled = !hostConnected;
            row.append(copy, add);
            elements.songResults.append(row);
        });
    }

    function openSongSheet(song) {
        selectedSong = song;
        elements.selectedTitle.textContent = song.title;
        elements.selectedArtist.textContent = `${song.artist} · Código ${song.id}`;
        elements.singerName.value = currentUser?.displayName || '';
        elements.songSheet.hidden = false;
        document.body.classList.add('has-mobile-sheet');
        setTimeout(() => elements.singerName.focus(), 60);
    }

    function closeSongSheet() {
        selectedSong = null;
        elements.songSheet.hidden = true;
        document.body.classList.remove('has-mobile-sheet');
    }

    async function addSelectedSong(playNext) {
        const singer = elements.singerName.value.trim();
        if (!selectedSong || !singer) {
            elements.singerName.focus();
            return;
        }
        const sent = await sendCommand('queue_add', {
            songId: selectedSong.id,
            singer,
            playNext
        }, playNext ? 'Música enviada para a próxima posição.' : 'Música adicionada à fila.');
        if (sent) closeSongSheet();
    }

    function queueCommandPayload(item, index) {
        return {
            index,
            itemTime: String(item?.time || '')
        };
    }

    function renderQueue(items) {
        currentQueue = items;
        elements.queue.replaceChildren();
        elements.queueCount.textContent = `${items.length} ${items.length === 1 ? 'música' : 'músicas'}`;
        if (!items.length) {
            const empty = document.createElement('li');
            empty.className = 'empty-mobile-queue';
            empty.textContent = 'A fila está vazia.';
            elements.queue.append(empty);
            return;
        }

        items.forEach((item, index) => {
            const row = document.createElement('li');
            if (index === 0) row.classList.add('is-current');
            const position = document.createElement('span');
            position.className = 'mobile-queue-position';
            position.textContent = index === 0 ? 'NO PALCO' : String(index + 1).padStart(2, '0');
            const copy = document.createElement('div');
            copy.className = 'mobile-queue-copy';
            const singer = document.createElement('strong');
            singer.textContent = item.singer || 'Cantor';
            const song = document.createElement('span');
            song.textContent = [item.title, item.artist].filter(Boolean).join(' · ') || 'Música';
            copy.append(singer, song);
            row.append(position, copy);
            if (index > 0) {
                const actions = document.createElement('div');
                actions.className = 'mobile-queue-actions';
                const controls = [
                    ['next', 'Próxima', 'Colocar como próxima música', index === 1],
                    ['up', '↑', 'Subir na fila', index === 1],
                    ['down', '↓', 'Descer na fila', index === items.length - 1],
                    ['remove', '×', 'Remover da fila', false]
                ];
                controls.forEach(([action, label, ariaLabel, unavailable]) => {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.dataset.queueAction = action;
                    button.dataset.queueIndex = String(index);
                    button.dataset.queueUnavailable = String(unavailable);
                    button.textContent = label;
                    button.setAttribute('aria-label', `${ariaLabel}: ${item.singer || 'Cantor'} — ${item.title || 'Música'}`);
                    button.disabled = unavailable || !hostConnected;
                    if (action === 'remove') button.className = 'queue-remove-action';
                    if (action === 'next') button.className = 'queue-next-action';
                    actions.append(button);
                });
                row.append(actions);
            }
            elements.queue.append(row);
        });
    }

    function renderNowPlaying(value) {
        const previousSong = currentNowPlaying?.songId || currentNowPlaying?.title || '';
        const nextSong = value?.songId || value?.title || '';
        currentNowPlaying = value || null;
        const playing = value?.playing === true;
        const hasSong = Boolean(value?.title);
        elements.playbackDot.classList.toggle('is-playing', playing);
        elements.playbackLabel.textContent = playing ? 'TOCANDO AGORA' : (hasSong ? 'PAUSADO' : 'AGUARDANDO');
        elements.nowTitle.textContent = hasSong ? value.title : 'Nenhuma música no palco';
        elements.nowMeta.textContent = hasSong
            ? [value.artist, value.singer].filter(Boolean).join(' · ')
            : 'A fila aparecerá aqui quando a festa começar.';
        elements.playIcon.textContent = playing ? 'Ⅱ' : '▶';
        elements.playLabel.textContent = playing ? 'Pausar' : (hasSong ? 'Continuar' : 'Iniciar');
        elements.dockTitle.textContent = hasSong ? value.title : 'Nenhuma música no palco';
        elements.dockPlayIcon.textContent = playing ? 'Ⅱ' : '▶';
        elements.force100.disabled = !hasSong || !hostConnected || !networkConnected;
        if (!hasSong || previousSong !== nextSong) elements.force100.classList.remove('is-armed');
    }

    function renderYoutubePending() {
        const items = Object.entries(youtubePending || {});
        elements.youtubePending.hidden = items.length === 0;
        elements.youtubePendingCount.textContent = String(items.length);
        elements.youtubePendingList.replaceChildren();
        items.forEach(([key, request]) => {
            const item = document.createElement('article');
            item.className = 'mobile-youtube-pending-item';
            const title = document.createElement('strong');
            title.textContent = request.title || 'Vídeo do YouTube';
            const meta = document.createElement('small');
            meta.textContent = `${request.singer || 'Convidado'} · ${request.artist || 'YouTube'}`;
            const actions = document.createElement('div');
            actions.className = 'mobile-youtube-pending-actions';
            const approve = document.createElement('button');
            approve.type = 'button';
            approve.className = 'is-approve';
            approve.textContent = 'Adicionar à fila';
            approve.onclick = async () => {
                approve.disabled = true;
                const sent = await sendCommand('queue_add_youtube', {
                    youtubeUrl: request.youtubeUrl || request.url || '',
                    youtubeId: request.youtubeId || '',
                    title: request.title || '',
                    singer: request.singer || 'Convidado'
                }, 'Pedido do YouTube enviado para a fila.');
                if (sent && currentRoom) {
                    await db.ref(`salas/${currentRoom}/youtube_pending/${key}`).remove().catch(console.warn);
                } else {
                    approve.disabled = false;
                }
            };
            const reject = document.createElement('button');
            reject.type = 'button';
            reject.textContent = 'Recusar';
            reject.onclick = async () => {
                reject.disabled = true;
                if (currentRoom) await db.ref(`salas/${currentRoom}/youtube_pending/${key}`).remove().catch(console.warn);
            };
            actions.append(approve, reject);
            item.append(title, meta, actions);
            elements.youtubePendingList.append(item);
        });
    }

    async function sendCommand(action, payload = {}, successMessage = 'Comando enviado para a Cabine.') {
        if (!currentRoom || !currentUser) return false;
        if (!hostConnected || !networkConnected) {
            setFeedback(networkConnected ? 'A Cabine está desconectada.' : 'O celular está sem internet.', true);
            return false;
        }
        try {
            await db.ref(`salas/${currentRoom}/host_commands`).push().set({
                action,
                payload,
                senderUid: currentUser.uid,
                createdAt: firebase.database.ServerValue.TIMESTAMP
            });
            setFeedback(successMessage);
            return true;
        } catch (error) {
            console.error('Falha ao enviar comando:', error);
            setFeedback('Não foi possível controlar a Cabine.', true);
            return false;
        }
    }

    function bindRoom(code) {
        detachRoom();
        currentRoom = code;
        startControllerPresence(code);
        try { localStorage.setItem('lastDjRemoteRoom', code); } catch {}
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set('room', code);
        history.replaceState(null, '', `${nextUrl.pathname}${nextUrl.search}`);

        elements.roomLabel.textContent = `Sala ${code}`;
        // Mesmo link para o DJ e para os convidados: a Área do Cantor mostra
        // "Modo DJ" só para a conta que abriu a festa.
        const singerUrl = `mobile.html?room=${encodeURIComponent(code)}`;
        elements.singerLink.href = singerUrl;
        elements.dockSingerLink.href = singerUrl;
        elements.guestLink.href = singerUrl;
        elements.guestCode.textContent = code;
        elements.guestQr.replaceChildren();
        if (typeof QRCode !== 'undefined') {
            const guestUrl = new URL(singerUrl, window.location.href).href;
            new QRCode(elements.guestQr, { text: guestUrl, width: 180, height: 180, colorDark: '#000000', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
        }

        const base = db.ref(`salas/${code}`);
        listen(base.child('info'), 'value', (snapshot) => {
            applyRoomInfo(snapshot.val());
        });
        listen(base.child('queue_v13'), 'value', (snapshot) => renderQueue(parseQueue(snapshot.val())));
        listen(base.child('now_playing'), 'value', (snapshot) => renderNowPlaying(snapshot.val()));
        listen(base.child('host_state'), 'value', (snapshot) => {
            const state = snapshot.val() || {};
            const volume = Number(state.volume);
            if (Number.isFinite(volume) && document.activeElement !== elements.volume) {
                elements.volume.value = String(Math.max(0, Math.min(1, volume)));
                elements.volumeValue.textContent = `${Math.round(Number(elements.volume.value) * 100)}%`;
            }
        });
        listen(base.child('active_users'), 'value', (snapshot) => {
            const count = snapshot.numChildren();
            elements.audienceCount.textContent = `${count} ${count === 1 ? 'pessoa' : 'pessoas'}`;
        });
        listen(base.child('pedidos'), 'value', snapshot => { searchRequests = snapshot.val() || {}; renderSearchRequests(); });
        listen(base.child('youtube_pending'), 'value', snapshot => { youtubePending = snapshot.val() || {}; renderYoutubePending(); });
        showOnly(elements.dashboard);
    }

    async function connectRoom(code) {
        const normalized = roomCode(code);
        showError(elements.roomError);
        if (normalized.length !== 5) {
            showError(elements.roomError, 'Digite o código completo de cinco caracteres.');
            return false;
        }

        const snapshot = await db.ref(`salas/${normalized}/info`).once('value');
        const info = snapshot.val();
        if (!info) {
            showError(elements.roomError, 'Sala não encontrada. Confirme o código exibido na Cabine PC.');
            return false;
        }
        if (info.status === 'offline') {
            showError(elements.roomError, 'A Cabine PC desta sala está desconectada.');
            return false;
        }
        if (info.hostId !== currentUser?.uid) {
            showError(elements.roomError, 'Esta sala pertence a outro DJ. Entre com a conta usada para abrir a festa.');
            return false;
        }
        bindRoom(normalized);
        return true;
    }

    document.getElementById('mobileDjGoogle').addEventListener('click', async (event) => {
        showError(elements.authError);
        const button = event.currentTarget;
        button.disabled = true;
        const provider = new firebase.auth.GoogleAuthProvider();
        try {
            const credential = await auth.signInWithPopup(provider);
            if (credential.user) showOnly(elements.connect);
        } catch (error) {
            console.warn('Login Google da Cabine móvel recusado:', error.code);
            if (error.code === 'auth/popup-blocked') {
                showError(elements.authError, 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente novamente (auth/popup-blocked).');
            } else if (error.code !== 'auth/popup-closed-by-user' && error.code !== 'auth/cancelled-popup-request') {
                const errorCode = error.code ? ` (${error.code})` : '';
                showError(elements.authError, `Não foi possível entrar com Google${errorCode}.`);
            }
        } finally {
            button.disabled = false;
        }
    });

    document.getElementById('mobileDjEmailForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        showError(elements.authError);
        const button = event.currentTarget.querySelector('[type="submit"]');
        button.disabled = true;
        try {
            const credential = await auth.signInWithEmailAndPassword(
                document.getElementById('mobileDjEmail').value.trim(),
                document.getElementById('mobileDjPassword').value
            );
            // Não espera a leitura da sala para retirar o formulário de login.
            if (credential.user) showOnly(elements.connect);
        } catch (error) {
            console.warn('Login da Cabine móvel recusado:', error.code);
            showError(elements.authError, 'E-mail ou senha inválidos.');
        } finally {
            button.disabled = false;
        }
    });

    document.getElementById('mobileDjRoomForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        try {
            await connectRoom(elements.roomInput.value);
        } catch (error) {
            console.error('Erro ao conectar à sala:', error);
            showError(elements.roomError, 'Não foi possível consultar essa sala agora.');
        }
    });

    elements.roomInput.addEventListener('input', () => {
        elements.roomInput.value = roomCode(elements.roomInput.value);
    });

    document.getElementById('mobileDjChangeRoom').addEventListener('click', () => {
        const previous = currentRoom;
        detachRoom();
        elements.roomInput.value = previous;
        showOnly(elements.connect);
        elements.roomInput.focus();
    });

    elements.logout.addEventListener('click', async () => {
        detachRoom();
        await auth.signOut();
    });

    document.querySelectorAll('[data-host-command]').forEach((button) => {
        button.addEventListener('click', async () => {
            const action = button.dataset.hostCommand;
            if (action === 'score_100' && !currentNowPlaying?.title) {
                setFeedback('Nenhuma música está no palco.', true);
                return;
            }
            const sent = await sendCommand(action, {}, action === 'score_100' ? 'Nota 100 armada para esta música.' : 'Comando enviado para a Cabine.');
            if (sent && action === 'score_100') button.classList.add('is-armed');
        });
    });

    const sourceTabs = [...document.querySelectorAll('[data-source-tab]')];
    function showSource(source) {
        sourceTabs.forEach((tab) => {
            const selected = tab.dataset.sourceTab === source;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
            document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
        });
    }
    sourceTabs.forEach((tab, index) => {
        tab.addEventListener('click', () => showSource(tab.dataset.sourceTab));
        tab.addEventListener('keydown', (event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            const next = sourceTabs[(index + 1) % sourceTabs.length];
            showSource(next.dataset.sourceTab);
            next.focus();
        });
    });

    function openYoutubeSearch() {
        const term = elements.youtubeSearch.value.trim();
        if (!term) {
            setFeedback('Digite a música ou o artista para procurar no YouTube.', true);
            elements.youtubeSearch.focus();
            return;
        }
        // Outra aba neste aparelho: a exibição na TV não para.
        window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(term + ' karaoke')}`, '_blank', 'noopener');
        setFeedback('Busca aberta em outra aba. Copie o link do vídeo e cole aqui.');
    }
    elements.youtubeSearchButton.addEventListener('click', openYoutubeSearch);
    elements.youtubeSearch.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); openYoutubeSearch(); }
    });

    elements.endParty.addEventListener('click', async () => {
        if (!currentRoom) return;
        if (!window.confirm('Encerrar a festa agora? A sala fecha na tela de exibição e os convidados são desconectados.')) return;
        elements.endParty.disabled = true;
        const sent = await sendCommand('end_party', {}, 'Encerrando a festa na tela de exibição…');
        elements.endParty.disabled = false;
        if (sent) {
            const previous = currentRoom;
            detachRoom();
            elements.roomInput.value = previous;
            showOnly(elements.connect);
        }
    });

    let catalogSearchTimer = null;
    elements.songSearch.addEventListener('input', () => {
        clearTimeout(catalogSearchTimer);
        catalogSearchTimer = setTimeout(() => {
            const term = normalizeText(elements.songSearch.value);
            if (term.length < 2) {
                renderCatalogResults(catalog.slice(0, 12));
                return;
            }
            const matches = catalog.filter((song) =>
                normalizeText(song.id).includes(term) ||
                normalizeText(song.title).includes(term) ||
                normalizeText(song.artist).includes(term) ||
                normalizeText(song.lyrics).includes(term)
            ).slice(0, 30);
            renderCatalogResults(matches);
        }, 100);
    });

    elements.songResults.addEventListener('click', (event) => {
        const button = event.target.closest('[data-catalog-song]');
        if (!button || button.disabled) return;
        const song = catalog.find((item) => item.id === button.dataset.catalogSong);
        if (song) openSongSheet(song);
    });

    elements.searchRequestList.addEventListener('click', async event => {
        const button = event.target.closest('[data-request-action]');
        const card = button?.closest('[data-request-key]');
        if (!button || !card) return;
        const request = searchRequests[card.dataset.requestKey]; if (!request) return;
        if (button.dataset.requestAction === 'catalog') {
            showSource('catalog');
            elements.songSearch.value = request.query || '';
            elements.songSearch.dispatchEvent(new Event('input'));
            elements.songSearch.scrollIntoView({behavior:'smooth',block:'center'});
            elements.songSearch.focus();
        } else if (button.dataset.requestAction === 'youtube') {
            showSource('youtube');
            // Cantor que cola o link no pedido de ajuda: o link vai para o
            // campo do link, não para o nome da música.
            const query = String(request.query || '').trim();
            if (youtubeId(query)) {
                elements.youtubeUrl.value = query;
                elements.youtubeTitle.value = '';
            } else {
                elements.youtubeUrl.value = '';
                elements.youtubeTitle.value = query;
            }
            elements.youtubeSinger.value = request.singer || '';
            elements.youtubeForm.dataset.requestKey = card.dataset.requestKey;
            if (elements.youtubeUrl.value) elements.youtubeForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
            else elements.youtubeUrl.focus();
        } else if (button.dataset.requestAction === 'dismiss') {
            await db.ref(`salas/${currentRoom}/pedidos/${card.dataset.requestKey}`).remove();
        }
    });

    elements.youtubeForm.addEventListener('submit', async event => {
        event.preventDefault();
        const submitButton = elements.youtubeForm.querySelector('[type="submit"]');
        if (submitButton?.disabled) return;
        const id = youtubeId(elements.youtubeUrl.value);
        const singer = elements.youtubeSinger.value.trim().slice(0, 40);
        if (!id) {
            setFeedback('Cole o link do vídeo do YouTube para adicionar.', true);
            elements.youtubeUrl.focus();
            return;
        }
        if (!singer) {
            setFeedback('Informe quem vai cantar.', true);
            elements.youtubeSinger.focus();
            return;
        }
        const matchingInQueue = () => currentQueue.filter(item =>
            String(item?.youtubeId || '') === id
            && String(item?.singer || '').trim().toUpperCase() === singer.toUpperCase()
        ).length;
        const alreadyQueued = matchingInQueue();
        if (submitButton) submitButton.disabled = true;
        try {
            const sent = await sendCommand('queue_add_youtube', {
                youtubeId:id, youtubeUrl:`https://www.youtube.com/watch?v=${id}`,
                title:elements.youtubeTitle.value.trim().slice(0,120), singer
            }, 'Enviando para a Cabine...');
            if (!sent) return;
            // Só diz "na fila" quando a Cabine publica a música: comando
            // gravado no Firebase ainda não é música na fila.
            const deadline = Date.now() + 8000;
            while (matchingInQueue() <= alreadyQueued && Date.now() < deadline) {
                await new Promise(resolve => setTimeout(resolve, 250));
            }
            if (matchingInQueue() <= alreadyQueued) {
                setFeedback('A Cabine ainda não confirmou a música na fila. Confira a fila antes de tentar de novo.', true);
                return;
            }
            setFeedback('Vídeo do YouTube entrou na fila.');
            const requestKey = elements.youtubeForm.dataset.requestKey;
            if (requestKey) {
                await db.ref(`salas/${currentRoom}/pedidos/${requestKey}`).remove()
                    .catch(error => console.warn('Música na fila, mas o pedido de ajuda não saiu da lista:', error));
            }
            elements.youtubeForm.reset(); delete elements.youtubeForm.dataset.requestKey;
        } finally {
            if (submitButton) submitButton.disabled = !hostConnected;
        }
    });

    document.querySelectorAll('[data-close-song-sheet]').forEach((button) => {
        button.addEventListener('click', closeSongSheet);
    });

    document.getElementById('mobileDjUseMyName').addEventListener('click', () => {
        elements.singerName.value = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'DJ';
        elements.singerName.focus();
    });

    document.getElementById('mobileDjAddSongForm').addEventListener('submit', (event) => {
        event.preventDefault();
        addSelectedSong(false);
    });

    elements.addNext.addEventListener('click', () => addSelectedSong(true));

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !elements.songSheet.hidden) closeSongSheet();
    });

    elements.queue.addEventListener('click', (event) => {
        const button = event.target.closest('[data-queue-action]');
        if (!button || button.disabled) return;
        const index = Number(button.dataset.queueIndex);
        const item = currentQueue[index];
        if (!item || index <= 0) return;
        const payload = queueCommandPayload(item, index);
        switch (button.dataset.queueAction) {
            case 'next':
                sendCommand('queue_next', payload, 'Pedido enviado para a próxima posição.');
                break;
            case 'up':
                sendCommand('queue_move', { ...payload, direction: -1 }, 'Pedido movido para cima.');
                break;
            case 'down':
                sendCommand('queue_move', { ...payload, direction: 1 }, 'Pedido movido para baixo.');
                break;
            case 'remove':
                if (window.confirm(`Remover ${item.singer || 'Cantor'} — ${item.title || 'Música'} da fila?`)) {
                    sendCommand('queue_remove', payload, 'Pedido removido da fila.');
                }
                break;
        }
    });

    let volumeTimer = null;
    elements.volume.addEventListener('input', () => {
        const value = Number(elements.volume.value);
        elements.volumeValue.textContent = `${Math.round(value * 100)}%`;
        clearTimeout(volumeTimer);
        volumeTimer = setTimeout(() => sendCommand('volume', { value }), 120);
    });

    auth.onAuthStateChanged(async (user) => {
        const stateVersion = ++authStateVersion;
        currentUser = user;
        elements.logout.hidden = !user;
        if (!user) {
            detachRoom();
            showOnly(elements.auth);
            return;
        }

        elements.identity.textContent = `Conectado como ${user.displayName || user.email || 'DJ'}`;
        loadCatalog();
        // A autenticação já terminou. Mostra a próxima etapa imediatamente e
        // restaura uma sala anterior em segundo plano.
        showOnly(elements.connect);
        const params = new URLSearchParams(window.location.search);
        let savedRoom = params.get('room');
        if (!savedRoom) {
            try { savedRoom = localStorage.getItem('lastDjRemoteRoom'); } catch {}
        }
        if (savedRoom) {
            elements.roomInput.value = roomCode(savedRoom);
            try {
                if (await connectRoom(savedRoom) && stateVersion === authStateVersion && currentUser) return;
            } catch (error) {
                console.warn('Sala anterior indisponível:', error);
            }
        }
        if (stateVersion === authStateVersion && currentUser) showOnly(elements.connect);
    });

    window.addEventListener('pagehide', detachRoom);
})();
