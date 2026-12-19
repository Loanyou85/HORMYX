// Faux Supabase + faux Stripe : imite les réponses utilisées par le front configuré.
const http = require('http');
const PORT = 54399, SITE = 'http://localhost:4174';
const state = { subscriber: false, calls: [], answers: null, workouts: [], checkins: [], meals: [], weekly_checks: [], deleted: false };
let seq = 0;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
const user = { id: 'u-1', aud: 'authenticated', role: 'authenticated', email: 'claire@test.fr', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const session = () => ({
  access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u-1', role: 'authenticated', exp: now() + 3600, aud: 'authenticated', email: user.email })}.sig`,
  token_type: 'bearer', expires_in: 3600, expires_at: now() + 3600, refresh_token: 'rt', user,
});
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const send = (code, obj, extra = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', ...cors, ...extra }); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
    if (req.method === 'OPTIONS') return send(204);
    state.calls.push(`${req.method} ${url.pathname}`);
    const json = body ? JSON.parse(body) : {};
    const single = (req.headers.accept || '').includes('vnd.pgrst.object');
    const rows = (r) => send(200, single ? r[0] ?? null : r);
    switch (url.pathname) {
      case '/functions/v1/create-checkout-session':
        if (json.renonciation !== true) return send(400, { error: 'Renonciation requise' });
        return send(200, { url: `http://localhost:${PORT}/fake-checkout` });
      case '/fake-checkout':
        res.writeHead(302, { Location: `${SITE}/merci?session_id=cs_test_123` }); return res.end();
      case '/functions/v1/claim-checkout':
        state.subscriber = true;
        return send(200, { status: 'ok', created: true, active: true, tokenHash: 'th_1', value: 12.99, currency: 'EUR' });
      case '/auth/v1/otp':
        state.otpBody = json; state.otpQuery = url.search;
        if (state.otpFails) { state.otpFails = false; return send(500, { code: 'unexpected_failure', msg: 'Error sending magic link email' }); }
        return send(200, {});
      case '/__otpFails':
        state.otpFails = true; return send(200, {});
      case '/auth/v1/verify':
        if (json.token && json.token !== '12345678') return send(400, { code: 'otp_expired', msg: 'Token has expired or is invalid' });
        state.subscriber = true;
        return send(200, session());
      case '/auth/v1/user':
        return send(200, user);
      case '/auth/v1/logout':
        state.subscriber = false; return send(204);
      case '/functions/v1/save-plan':
        if (json.answers) state.answers = json.answers;
        return send(200, { plan: {}, firstSave: true });
      case '/functions/v1/create-portal-session':
        return send(200, { url: `http://localhost:${PORT}/fake-portal` });
      case '/fake-portal':
        res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<h1>Portail Stripe (faux)</h1>');
      case '/rest/v1/rpc/is_subscriber':
        return send(200, state.subscriber && !!(req.headers.authorization || '').includes('.'));
      case '/rest/v1/onboarding_answers':
        return rows(state.answers ? [{ answers: state.answers }] : []);
      case '/rest/v1/plans':
        return rows(state.answers ? [{ ajustements: {} }] : []);
      case '/rest/v1/profiles':
        return rows([{ prenom: state.answers?.prenom ?? '', created_at: new Date().toISOString() }]);
      case '/rest/v1/workouts':
      case '/rest/v1/checkins':
      case '/rest/v1/meals':
      case '/rest/v1/weekly_checks': {
        const table = url.pathname.split('/').pop();
        if (req.method === 'GET') return rows(state[table]);
        if (req.method === 'POST') {
          const items = (Array.isArray(json) ? json : [json]).map((r) => ({ id: 'r' + ++seq, ...r }));
          for (const r of items) {
            if (table === 'checkins') state.checkins = state.checkins.filter((c) => c.day !== r.day);
            if (table === 'weekly_checks') state.weekly_checks = state.weekly_checks.filter((c) => c.week !== r.week);
            state[table].push(r);
          }
          return send(201);
        }
        if (req.method === 'DELETE') {
          const id = (url.searchParams.get('id') || '').replace(/^eq\./, '');
          state[table] = state[table].filter((r) => r.id !== id);
          return send(204);
        }
        return send(405, {});
      }
      case '/functions/v1/scan-plate':
        state.scans = (state.scans || 0) + 1;
        if (json.mediaType !== 'image/jpeg' || !/^[A-Za-z0-9+/]+=*$/.test(json.image || '')) return send(400, { error: 'Photo illisible' });
        if (state.scanFails) return send(503, { error: 'Le scan est momentanément indisponible. Notez votre repas à la main.' });
        return send(200, { result: { est_un_repas: true, plat: 'Poulet, riz et brocoli', proteines_g: 35, legumes: 'peu', conseil: 'Belle assiette ! Doublez le brocoli pour remplir la moitié de l’assiette.' }, repereRepas: 30 });
      case '/functions/v1/coach': {
        const msgs = Array.isArray(json.messages) ? json.messages : [];
        const last = msgs[msgs.length - 1];
        if (!last || last.role !== 'user' || !last.content) return send(400, { error: 'Message vide' });
        state.coach = (state.coach || []).concat([msgs]);
        if (state.coachFails) { state.coachFails = false; return send(503, { error: 'Le coach est momentanément indisponible. Réessayez dans quelques minutes.' }); }
        const alerte = /saign/i.test(last.content) ? 'medecin' : null;
        return send(200, { reply: `Réponse du coach n°${state.coach.length} : visez 25 g de protéines au dîner.`, alerte, restants: 3 });
      }
      case '/__coachFails':
        state.coachFails = true; return send(200, {});
      case '/__scanFails':
        state.scanFails = true; return send(200, {});
      case '/functions/v1/delete-account':
        if (json.confirm !== 'SUPPRIMER') return send(400, { error: 'Confirmation manquante' });
        state.deleted = true; state.subscriber = false;
        return send(200, { deleted: true });
      case '/__state':
        return send(200, state);
      default:
        return send(404, { error: 'inconnu ' + url.pathname });
    }
  });
}).listen(PORT, () => console.log('mock on', PORT));
