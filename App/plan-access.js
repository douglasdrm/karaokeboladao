(() => {
    'use strict';

    // Regra unica de plano/trial do anfitriao (PC e TV). Convidado nunca
    // passa por aqui: cantor entra com conta gratuita e nao paga nada.
    const TRIAL_LIMIT_MS = 1800000; // 30 minutos de degustacao

    function evaluatePlanAccess(userData, now = Date.now()) {
        const data = userData || {};
        const sub = data.subscription || null;
        const trialUsedMs = Math.max(0, Number(data.trialUsedMs) || 0);
        const base = {
            subscription: sub,
            plan: sub?.plan || '',
            expiresAt: Number(sub?.expiresAt) || 0,
            trialUsedMs,
            trialRemainingMs: Math.max(0, TRIAL_LIMIT_MS - trialUsedMs)
        };
        if (data.isBanned) return { ...base, state: 'banned', allowed: false };
        if (sub && (sub.active === true || sub.status === 'active') && base.expiresAt > now) {
            return { ...base, state: 'premium', allowed: true };
        }
        const isRealPlan = Boolean(sub && sub.plan && sub.plan !== 'Free Trial' && sub.plan !== 'Gratuito');
        if (isRealPlan) return { ...base, state: 'expired-plan', allowed: false };
        if (trialUsedMs >= TRIAL_LIMIT_MS) return { ...base, state: 'trial-expired', allowed: false };
        return { ...base, state: 'trial', allowed: true };
    }

    window.PlanAccess = { TRIAL_LIMIT_MS, evaluatePlanAccess };
})();
