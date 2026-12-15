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
                icon: '/Assets/brand/icon-512.png',
                badge: '/Assets/brand/favicon-64.png',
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

    function maybePrompt(user) {
            if (!user || !('Notification' in window)) return;
            if (Notification.permission !== 'default') return;
            if (localStorage.getItem('karaoke_push_prompt_dismissed')) return;
            if (document.getElementById('karaokePushPrompt')) return;
            const bar = document.createElement('div');
            bar.id = 'karaokePushPrompt';
            bar.style.cssText = 'position:fixed;left:16px;right:16px;bottom:88px;z-index:9999;background:#1d1030;color:#fff;border:1px solid rgba(255,255,255,.15);border-radius:16px;padding:16px;font-family:inherit;box-shadow:0 12px 32px rgba(0,0,0,.45)';
            bar.innerHTML = '<strong><i class="fas fa-bell" aria-hidden="true"></i> Não perca sua vez nem os desafios</strong><p style="margin:8px 0 12px;opacity:.75;font-size:.92rem">Ative as notificações para ser avisado mesmo com o celular bloqueado.</p>';
            const enableBtn = document.createElement('button');
            enableBtn.textContent = 'Ativar notificações';
            enableBtn.style.cssText = 'background:#ff7a00;color:#fff;border:0;border-radius:999px;padding:10px 18px;font-weight:700;margin-right:8px';
            enableBtn.onclick = async () => { bar.remove(); await window.KaraokePush.enable(); };
            const dismissBtn = document.createElement('button');
            dismissBtn.textContent = 'Agora não';
            dismissBtn.style.cssText = 'background:transparent;color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:10px 18px';
            dismissBtn.onclick = () => { localStorage.setItem('karaoke_push_prompt_dismissed', '1'); bar.remove(); };
            bar.append(enableBtn, dismissBtn);
            document.body.appendChild(bar);
        }
    
        firebase.auth().onAuthStateChanged(user => {
            if (!user) return;
            register(user).catch(err => console.warn('[Push]', err));
            setTimeout(() => maybePrompt(user), 2500);
        });
})();
