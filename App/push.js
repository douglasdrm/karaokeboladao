// Push de verdade (FCM) para o cantor: registra o token deste aparelho
// na conta do usuário para a Cloud Function poder notificar mesmo com
// o app fechado (desafios, vez na fila etc.).
(function () {
    const VAPID_KEY = 'BIxhMbdUKOhjYNp1Wm6-bS26vX1zHbn4FECniP7RNS71OKaUPdjrfGkFP_o4DBZ5oegaDZzkKxDpEV7EKom0IiY';

    async function tokenKey(token) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
        return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
    }

    async function register(user) {
        if (!user || !('Notification' in window) || !('serviceWorker' in navigator)) return;
        if (Notification.permission !== 'granted' || !firebase.messaging) return;
        const registration = await navigator.serviceWorker.ready;
        const messaging = firebase.messaging();
        const token = await messaging.getToken({ vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
        if (!token) return;
        const key = await tokenKey(token);
        await firebase.database().ref('users/' + user.uid + '/pushTokens/' + key).set({
            token,
            updatedAt: Date.now(),
            ua: navigator.userAgent.slice(0, 160)
        });
        messaging.onMessage(payload => {
            const data = payload.data || {};
            if (document.visibilityState === 'visible') return;
            registration.showNotification(data.title || 'Karaoke Party', {
                body: data.body || '',
                icon: '../Assets/brand/icon-192.png',
                badge: '../Assets/brand/icon-192.png',
                vibrate: [300, 100, 300, 100, 500],
                requireInteraction: true,
                tag: data.challengeId ? 'challenge-' + data.challengeId : 'karaoke-push',
                data
            });
        });
    }

    window.KaraokePush = {
        async enable() {
            if (!('Notification' in window)) return 'unsupported';
            const permission = await Notification.requestPermission();
            if (permission === 'granted') {
                const user = firebase.auth().currentUser;
                if (user) await register(user).catch(err => console.warn('[Push]', err));
            }
            return permission;
        }
    };

    firebase.auth().onAuthStateChanged(user => {
        if (user) register(user).catch(err => console.warn('[Push]', err));
    });
})();
