const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { onValueWritten } = require('firebase-functions/v2/database');
const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');
const { defineSecret } = require('firebase-functions/params');
const Stripe = require('stripe');
const crypto = require('crypto');

setGlobalOptions({ region: 'us-central1' });

const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY');
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');

admin.initializeApp();

const pairingRef = (id) => admin.database().ref(`tv_pairings/${id}`);
const pairingHash = (secret) => crypto.createHash('sha256').update(String(secret)).digest('hex');

async function removeExpiredTvPairings(now = Date.now()) {
    const snapshot = await admin.database().ref('tv_pairings').once('value');
    const removals = {};
    snapshot.forEach(child => {
        if (Number(child.val()?.expiresAt) <= now) removals[child.key] = null;
    });
    if (Object.keys(removals).length) await admin.database().ref('tv_pairings').update(removals);
}

exports.createTvPairing = onCall(async () => {
    await removeExpiredTvPairings();
    const pairId = crypto.randomBytes(5).toString('hex').toUpperCase();
    const tvSecret = crypto.randomBytes(24).toString('base64url');
    const approvalSecret = crypto.randomBytes(24).toString('base64url');
    const expiresAt = Date.now() + 10 * 60 * 1000;
    await pairingRef(pairId).set({
        tvSecretHash: pairingHash(tvSecret),
        approvalSecretHash: pairingHash(approvalSecret),
        status: 'pending',
        createdAt: admin.database.ServerValue.TIMESTAMP,
        expiresAt
    });
    return { pairId, tvSecret, approvalSecret, expiresAt };
});

exports.approveTvPairing = onCall(async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Entre com a conta do DJ.');
    const pairId = String(request.data?.pairId || '').toUpperCase();
    const secret = String(request.data?.secret || '');
    const partyName = String(request.data?.partyName || '').trim().slice(0, 50);
    if (!/^[A-F0-9]{10}$/.test(pairId) || secret.length < 24 || !partyName) throw new HttpsError('invalid-argument', 'Dados do pareamento incompletos.');
    const ref = pairingRef(pairId);
    const pairing = (await ref.once('value')).val();
    if (!pairing || pairing.approvalSecretHash !== pairingHash(secret) || Number(pairing.expiresAt) < Date.now()) {
        throw new HttpsError('not-found', 'Este QR Code expirou. Gere outro na TV.');
    }
    if (pairing.status !== 'pending' && pairing.djUid !== request.auth.uid) {
        throw new HttpsError('already-exists', 'Esta TV já foi autorizada por outra conta.');
    }
    const banned = (await admin.database().ref(`users/${request.auth.uid}/isBanned`).once('value')).val() === true;
    if (banned) throw new HttpsError('permission-denied', 'Esta conta não pode abrir festas.');
    const tvUid = `tv_${pairId.toLowerCase()}`;
    const djName = request.auth.token.name || request.auth.token.email || 'DJ';
    let customToken;
    try {
        customToken = await admin.auth().createCustomToken(tvUid, { djUid: request.auth.uid, djName, tvPairing: true });
    } catch (error) {
        console.error('Não foi possível assinar o token da TV.', error);
        throw new HttpsError('internal', 'Não foi possível autorizar a TV agora. Gere um novo QR Code e tente novamente.');
    }
    await ref.update({
        status: 'approved',
        djUid: request.auth.uid,
        djName,
        partyName,
        customToken,
        approvedAt: admin.database.ServerValue.TIMESTAMP
    });
    return { approved: true };
});

exports.getTvPairing = onCall(async (request) => {
    const pairId = String(request.data?.pairId || '').toUpperCase();
    const secret = String(request.data?.secret || '');
    if (!/^[A-F0-9]{10}$/.test(pairId) || secret.length < 24) throw new HttpsError('invalid-argument', 'Pareamento inválido.');
    const pairing = (await pairingRef(pairId).once('value')).val();
    const isTv = pairing?.tvSecretHash === pairingHash(secret);
    const isApprover = pairing?.approvalSecretHash === pairingHash(secret);
    if (!pairing || (!isTv && !isApprover)) throw new HttpsError('not-found', 'Pareamento não encontrado.');
    if (Number(pairing.expiresAt) < Date.now()) throw new HttpsError('deadline-exceeded', 'O pareamento expirou.');
    return {
        status: pairing.status,
        customToken: isTv && pairing.status === 'approved' ? pairing.customToken : null,
        partyName: pairing.partyName || null,
        roomCode: pairing.roomCode || null
    };
});

exports.completeTvPairing = onCall(async (request) => {
    if (!request.auth?.token?.tvPairing || !request.auth.token.djUid) throw new HttpsError('permission-denied', 'Sessão de TV inválida.');
    const pairId = String(request.data?.pairId || '').toUpperCase();
    const secret = String(request.data?.secret || '');
    const roomCode = String(request.data?.roomCode || '').toUpperCase();
    if (!/^[A-F0-9]{10}$/.test(pairId) || secret.length < 24 || !/^[A-Z0-9]{5}$/.test(roomCode)) {
        throw new HttpsError('invalid-argument', 'Dados da sala inválidos.');
    }
    const ref = pairingRef(pairId);
    const pairing = (await ref.once('value')).val();
    if (!pairing || pairing.tvSecretHash !== pairingHash(secret) || pairing.djUid !== request.auth.token.djUid) {
        throw new HttpsError('permission-denied', 'Pareamento inválido.');
    }
    await ref.update({
        status: 'ready',
        roomCode,
        customToken: null,
        readyAt: admin.database.ServerValue.TIMESTAMP,
        expiresAt: Date.now() + 5 * 60 * 1000
    });
    return { ready: true };
});

// Planos: pagamento unico por periodo (sem renovacao automatica).
// Preco e duracao vivem so aqui, nunca no cliente.
const PLANS = {
    'avulso3h':   { name: 'Avulso 3h',      price: 1000,  durationMs: 3 * 60 * 60 * 1000 },
    'avulso8h':   { name: 'Avulso 8h',      price: 1500,  durationMs: 8 * 60 * 60 * 1000 },
    'avulso24h':  { name: 'Avulso 24h',     price: 2500,  durationMs: 24 * 60 * 60 * 1000 },
    'avulso48h':  { name: 'Avulso 48h',     price: 3500,  durationMs: 48 * 60 * 60 * 1000 },
    'casual':     { name: 'Plano Casual',   price: 4000,  durationMs: 30 * 24 * 60 * 60 * 1000 },
    'festa':      { name: 'Plano Festa',    price: 9900,  durationMs: 90 * 24 * 60 * 60 * 1000 },
    'semestral':  { name: 'Plano Semestral', price: 18900, durationMs: 180 * 24 * 60 * 60 * 1000 },
    'anual':      { name: 'Plano Anual',    price: 34900, durationMs: 365 * 24 * 60 * 60 * 1000 }
};
const PLAN_NAMES = {
    casual: 'Casual', festa: 'Festa', semestral: 'Semestral', anual: 'Anual',
    avulso3h: 'Avulso 3h', avulso8h: 'Avulso 8h',
    avulso24h: 'Avulso 24h', avulso48h: 'Avulso 48h'
};

exports.createCheckoutSession = onCall(
    { secrets: [STRIPE_SECRET_KEY] },
    async (request) => {
        if (!request.auth) {
            throw new HttpsError('unauthenticated', 'Login necessário.');
        }
        // O plano e creditado sempre na conta logada; qualquer uid vindo
        // do cliente e ignorado.
        const uid = request.auth.uid;
        const planId = request.data?.planId;
        const plan = PLANS[planId];
        if (!plan) throw new HttpsError('invalid-argument', 'Plano inválido.');

        const banned = (await admin.database().ref(`users/${uid}/isBanned`).once('value')).val() === true;
        if (banned) throw new HttpsError('permission-denied', 'Esta conta está suspensa e não pode comprar planos.');

        const stripe = new Stripe(STRIPE_SECRET_KEY.value());
        try {
            const session = await stripe.checkout.sessions.create({
                payment_method_types: ['card'],
                line_items: [{
                    price_data: {
                        currency: 'brl',
                        product_data: { name: plan.name },
                        unit_amount: plan.price
                    },
                    quantity: 1,
                }],
                mode: 'payment',
                success_url: 'https://karaoke.unodev.com.br/App/cabine-pc.html?session_id={CHECKOUT_SESSION_ID}',
                cancel_url: 'https://karaoke.unodev.com.br/index.html#planos',
                client_reference_id: uid,
                metadata: { source: 'karaoke-party', uid, planId },
                payment_intent_data: {
                    metadata: { source: 'karaoke-party', uid, planId }
                }
            });

            return { url: session.url };
        } catch (error) {
            console.error('Erro Stripe:', error);
            throw new HttpsError('internal', 'Não foi possível iniciar o pagamento agora.');
        }
    }
);

// Aplica uma compra paga uma unica vez. Reentrega do mesmo evento/sessao
// nao estende de novo; compra com plano vigente soma ao vencimento
// restante em vez de sobrescrever/rebaixar.
async function applyPaidCheckout(event, session) {
    const metadata = session.metadata || {};
    const uid = metadata.uid || session.client_reference_id;
    const planId = metadata.planId;
    const plan = PLANS[planId];

    if (metadata.source && metadata.source !== 'karaoke-party') {
        console.warn('Webhook: sessao de outro produto ignorada.', session.id);
        return { ignored: true };
    }
    if (!uid || !plan) {
        console.error('Webhook: sessao nossa sem uid/plano validos.', session.id, metadata);
        throw new Error('Metadata de checkout invalida.');
    }
    if (session.currency !== 'brl' || session.amount_total !== plan.price) {
        console.error('Webhook: valor/moeda divergem do plano.', session.id, session.amount_total, session.currency, planId);
        throw new Error('Valor do checkout diverge do plano.');
    }

    const paymentIntentId = typeof session.payment_intent === 'string'
        ? session.payment_intent : session.payment_intent?.id || null;
    let chargeId = null;
    if (paymentIntentId) {
        try {
            const stripe = new Stripe(STRIPE_SECRET_KEY.value());
            const intent = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['latest_charge'] });
            chargeId = typeof intent.latest_charge === 'string'
                ? intent.latest_charge : intent.latest_charge?.id || null;
        } catch (error) {
            console.warn('Webhook: nao foi possivel ler a charge da sessao.', session.id, error.message);
        }
    }

    const now = Date.now();
    let applied = false;
    const result = await admin.database().ref(`users/${uid}`).transaction(user => {
        if (!user) user = {};
        user.payments = user.payments || {};
        if (user.payments[session.id]?.status === 'paid' || user.payments[session.id]?.appliedAt) {
            return user; // idempotente: ja aplicado
        }
        const sub = user.subscription || {};
        const currentExpiry = sub.active && Number(sub.expiresAt) > now ? Number(sub.expiresAt) : now;
        const expiresAt = currentExpiry + plan.durationMs;
        user.payments[session.id] = {
            status: 'paid',
            sessionId: session.id,
            eventId: event.id,
            planId,
            plan: PLAN_NAMES[planId],
            durationMs: plan.durationMs,
            amountTotal: session.amount_total,
            currency: session.currency,
            paymentIntentId,
            chargeId,
            paidAt: now,
            appliedAt: now,
            baseExpiresAt: currentExpiry,
            expiresAtAfter: expiresAt
        };
        user.subscription = {
            ...sub,
            active: true,
            status: 'active',
            plan: PLAN_NAMES[planId],
            expiresAt,
            lastUpdate: now,
            paymentId: session.id,
            mode: session.mode
        };
        applied = true;
        return user;
    });
    if (!result.committed) throw new Error('Nao foi possivel gravar o plano.');

    // Indices para localizar a compra em reembolso/chargeback.
    const index = { uid, sessionId: session.id, planId };
    const writes = [];
    if (paymentIntentId) writes.push(admin.database().ref(`stripe_payment_intents/${paymentIntentId}`).set(index));
    if (chargeId) writes.push(admin.database().ref(`stripe_charges/${chargeId}`).set(index));
    await Promise.all(writes);
    return { applied };
}

async function findPaymentIndex(charge) {
    const paymentIntentId = typeof charge?.payment_intent === 'string'
        ? charge.payment_intent : charge?.payment_intent?.id;
    if (paymentIntentId) {
        const found = (await admin.database().ref(`stripe_payment_intents/${paymentIntentId}`).once('value')).val();
        if (found) return found;
    }
    if (charge?.id) {
        const found = (await admin.database().ref(`stripe_charges/${charge.id}`).once('value')).val();
        if (found) return found;
    }
    const metadata = charge?.metadata || {};
    if (metadata.source === 'karaoke-party' && metadata.uid) {
        return { uid: metadata.uid, sessionId: null, planId: metadata.planId || null };
    }
    return null;
}

// Revoga o tempo daquela compra sem apagar plano posterior valido:
// - se e a compra mais recente aplicada, volta ao vencimento anterior;
// - se compras posteriores foram empilhadas sobre ela, subtrai a duracao
//   do vencimento final (o tempo das outras continua);
// - se a compra posterior comecou depois de um intervalo sem plano,
//   ela nao e tocada.
async function revokePayment(index, reason, event) {
    if (!index?.uid) {
        console.warn('Webhook: reembolso/chargeback sem compra localizada.', event.id);
        return { ignored: true };
    }
    const now = Date.now();
    let changed = false;
    await admin.database().ref(`users/${index.uid}`).transaction(user => {
        if (!user?.payments) return user;
        const sessionId = index.sessionId
            || Object.keys(user.payments).find(id => user.payments[id].planId === index.planId && user.payments[id].status === 'paid');
        const payment = sessionId ? user.payments[sessionId] : null;
        if (!payment || payment.status === reason) return user;

        const others = Object.values(user.payments)
            .filter(p => p.sessionId !== sessionId && p.status === 'paid' && p.appliedAt > payment.appliedAt);
        const sub = user.subscription || {};
        let expiresAt = Number(sub.expiresAt) || 0;
        if (!others.length) {
            expiresAt = Math.min(expiresAt, payment.baseExpiresAt || now);
        } else if (others.some(p => (p.baseExpiresAt || 0) <= payment.expiresAtAfter)) {
            expiresAt = expiresAt - payment.durationMs;
        }
        payment.status = reason;
        payment.revokedAt = now;
        payment.revokeEventId = event.id;
        user.subscription = {
            ...sub,
            active: expiresAt > now,
            status: expiresAt > now ? 'active' : reason,
            expiresAt,
            lastUpdate: now
        };
        changed = true;
        return user;
    });
    return { changed };
}

// Disputa ganha: devolve o tempo suspenso daquela compra, uma vez.
async function restorePayment(index, event) {
    if (!index?.uid || !index.sessionId) return { ignored: true };
    const now = Date.now();
    await admin.database().ref(`users/${index.uid}`).transaction(user => {
        const payment = user?.payments?.[index.sessionId];
        if (!payment || payment.status !== 'disputed') return user;
        const sub = user.subscription || {};
        const base = sub.active && Number(sub.expiresAt) > now ? Number(sub.expiresAt) : now;
        payment.status = 'paid';
        payment.restoredAt = now;
        payment.restoreEventId = event.id;
        user.subscription = {
            ...sub,
            active: true,
            status: 'active',
            plan: payment.plan,
            expiresAt: base + payment.durationMs,
            lastUpdate: now
        };
        return user;
    });
    return { restored: true };
}

exports.stripeWebhook = onRequest(
    { secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET] },
    async (req, res) => {
        const sig = req.headers['stripe-signature'];
        const stripe = new Stripe(STRIPE_SECRET_KEY.value());
        const endpointSecret = STRIPE_WEBHOOK_SECRET.value();

        let event;
        try {
            event = stripe.webhooks.constructEvent(req.rawBody, sig, endpointSecret);
        } catch (err) {
            return res.status(400).send(`Webhook Error: ${err.message}`);
        }

        try {
            if (event.type === 'checkout.session.completed'
                || event.type === 'checkout.session.async_payment_succeeded') {
                const session = event.data.object;
                if (session.payment_status !== 'paid') {
                    // Pagamento assincrono ainda nao confirmado: nao libera.
                    // async_payment_succeeded/failed fecham o ciclo depois.
                    console.warn('Webhook: checkout sem pagamento confirmado.', session.id, session.payment_status);
                } else {
                    await applyPaidCheckout(event, session);
                }
            } else if (event.type === 'checkout.session.async_payment_failed') {
                console.warn('Webhook: pagamento assincrono falhou.', event.data.object.id);
            } else if (event.type === 'charge.refunded') {
                const charge = event.data.object;
                const fullyRefunded = charge.refunded === true
                    || (charge.amount > 0 && charge.amount_refunded >= charge.amount);
                if (fullyRefunded) {
                    await revokePayment(await findPaymentIndex(charge), 'refunded', event);
                } else {
                    // Reembolso parcial nao revoga sozinho: fica registrado
                    // no log para ajuste manual do suporte.
                    console.warn('Webhook: reembolso parcial, acesso mantido.', charge.id, charge.amount_refunded, charge.amount);
                }
            } else if (event.type === 'charge.dispute.created') {
                const dispute = event.data.object;
                const index = await findPaymentIndex({ id: dispute.charge, payment_intent: dispute.payment_intent });
                await revokePayment(index, 'disputed', event);
            } else if (event.type === 'charge.dispute.closed') {
                const dispute = event.data.object;
                if (dispute.status === 'won') {
                    const index = await findPaymentIndex({ id: dispute.charge, payment_intent: dispute.payment_intent });
                    await restorePayment(index, event);
                }
            }
        } catch (error) {
            // Erro nosso/de gravacao: 500 para a Stripe reentregar.
            console.error('Webhook: falha ao processar evento.', event.id, event.type, error);
            return res.status(500).json({ error: 'processing_failed' });
        }
        res.status(200).json({ received: true });
    }
);

async function sendPushToUser(uid, data) {
    const snapshot = await admin.database().ref(`users/${uid}/pushTokens`).once('value');
    const entries = [];
    snapshot.forEach(child => { if (child.val()?.token) entries.push([child.key, child.val().token]); });
    if (!entries.length) return;
    const response = await admin.messaging().sendEachForMulticast({
        tokens: entries.map(([, token]) => token),
        data,
        webpush: { headers: { Urgency: 'high' } }
    });
    const removals = {};
    response.responses.forEach((result, index) => {
        const code = result.error?.code || '';
        if (code.includes('registration-token-not-registered') || code.includes('invalid-argument')) {
            removals[entries[index][0]] = null;
        }
    });
    if (Object.keys(removals).length) {
        await admin.database().ref(`users/${uid}/pushTokens`).update(removals);
    }
}

exports.notifyChallenge = onValueWritten(
    'salas/{room}/challengeState/items/{challengeId}',
    async (event) => {
        const before = event.data.before.val();
        const after = event.data.after.val();
        if (!after) return;
        const { room, challengeId } = event.params;
        const url = `/App/mobile.html?room=${encodeURIComponent(room)}&challenge=${encodeURIComponent(challengeId)}`;
        const song = after.suspense ? `música surpresa de ${after.artist}` : `${after.title} — ${after.artist}`;
    const author = after.authorRole === 'dj' ? 'DJ ' + (after.authorName || 'Alguém') : (after.authorName || 'Alguém');
        if (after.status === 'open' && before?.status !== 'open' && after.targetUid && (after.targetUid !== after.authorUid || after.authorRole === 'dj')) {
            await sendPushToUser(after.targetUid, {
                type: 'challenge', room, challengeId, url,
                title: 'Você foi desafiado!',
                body: `${author} desafiou você: ${song}`
            });
        }
        if (after.status === 'open' && before?.status !== 'open' && !after.targetUid) {
        const activeUsers = (await admin.database().ref('salas/' + room + '/active_users').once('value')).val() || {};
        const recipients = Object.keys(activeUsers).filter(uid => after.authorRole === 'dj' || uid !== after.authorUid);
        await Promise.all(recipients.map(uid => sendPushToUser(uid, {
            type: 'challenge', room, challengeId, url,
            title: 'Novo desafio na festa!',
            body: author + ' desafiou a galera: ' + song
        })));
    }
    if (after.status === 'forming' && after.members) {
            const invited = Object.entries(after.members)
                .filter(([uid, member]) => (uid !== after.authorUid || after.authorRole === 'dj') && !member.confirmed && !before?.members?.[uid])
                .map(([uid]) => uid);
            await Promise.all(invited.map(uid => sendPushToUser(uid, {
                type: 'challenge', room, challengeId, url,
                title: 'Desafio em grupo!',
                body: `${author} chamou você para cantar: ${song}`
            })));
        }
    }
);

// Lista publica e minima das festas online, usada na busca por nome do
// celular. A leitura de `salas` inteira continua bloqueada: la ficam fila,
// participantes e recados. Le o estado atual (e nao o do evento) porque
// eventos de presenca podem chegar fora de ordem.
exports.syncRoomIndex = onValueWritten('salas/{room}/info', async (event) => {
    const { room } = event.params;
    const info = (await admin.database().ref(`salas/${room}/info`).once('value')).val();
    const entry = admin.database().ref(`room_index/${room}`);
    if (!info || !info.hostId || info.status !== 'online') return entry.remove();
    const photo = typeof info.hostPhoto === 'string' && /^https:\/\//.test(info.hostPhoto) && info.hostPhoto.length <= 1000
        ? info.hostPhoto : null;
    return entry.set({
        name: String(info.name || 'Festa').slice(0, 80),
        hostName: String(info.hostName || 'DJ').slice(0, 80),
        hostPhoto: photo
    });
});
