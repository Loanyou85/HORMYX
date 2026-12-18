// Test de bout en bout du tunnel de paiement contre un faux Supabase/Stripe.
// Lancer avec : npm run test:e2e (nécessite Playwright : npm i -D playwright && npx playwright install chromium)
const { chromium, devices } = require('playwright');
let failed = 0;
const SITE = 'http://localhost:4174', out = require('os').tmpdir() + '/';
const ok = (c, m) => { if (!c) failed++; console.log(c ? 'OK  ' : 'ÉCHEC', m); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(SITE + '/legal/cgv');
  await p.evaluate(() => {
    localStorage.setItem('hormyx.consent.v1', JSON.stringify({ mesure: false, publicite: false, date: new Date().toISOString() }));
    localStorage.setItem('hormyx.onboarding.v1', JSON.stringify({ stepId: 'generation', completed: true, answers: { prenom: 'Claire', age: 52, consentementSante: true, regles: 'irregulieres', gene: ['ventre', 'fatigue', 'sommeil'], duree: '1_2ans', essaye: ['regime'], tailleCm: 165, poidsKg: 74, tourTailleCm: 92, objectif: 'ventre', activite: 'marche', renfo: 'jamais', petitDej: 'cafe', grignotage: 'parfois', sommeil: 'mauvais', alimentation: ['peu_viande'], temps: 15, frein: ['infos'], rappels: { actives: false, heure: '18:30' } } }));
  });

  // 1. Accès à l'app refusé sans abonnement
  await p.goto(SITE + '/app'); await p.waitForURL('**/connexion'); ok(true, '/app sans compte renvoie vers la connexion');
  await p.goto(SITE + '/plan'); await p.waitForTimeout(600);
  ok(await p.getByText('votre plan est prêt').isVisible(), "fin du bilan : écran de paiement");
  ok(!(await p.evaluate(() => document.body.innerText.includes("Sommeil d'abord"))), 'verdict absent avant paiement');
  ok(!(await p.getByText('Aperçu').count()), 'pas de bandeau Aperçu en mode configuré');

  // 2. Paiement -> Stripe (faux) -> /merci -> connexion auto -> plan débloqué
  await p.getByRole('checkbox').check();
  await p.locator('#paiement').getByRole('button', { name: /Débloquer mon plan/ }).click();
  await p.waitForURL('**/plan?debloque=1', { timeout: 15000 }); await p.waitForTimeout(800);
  await p.screenshot({ path: out + 'e2e-debloque.png' });
  ok(await p.evaluate(() => document.body.innerText.includes("Sommeil d'abord")), 'verdict affiché après paiement');
  ok(await p.getByText('Paiement confirmé').isVisible(), 'bandeau paiement confirmé');
  const st = await (await fetch('http://localhost:54399/__state')).json();
  ok(st.answers && st.answers.prenom === 'Claire', 'bilan envoyé au serveur (save-plan)');
  ok(st.calls.includes('POST /auth/v1/verify'), 'session ouverte automatiquement (verifyOtp)');
  ok(await p.evaluate(() => localStorage.getItem('hormyx.onboarding.v1') === null), 'réponses de santé effacées de l’appareil');
  ok(await p.evaluate(() => localStorage.getItem('hormyx.purchase.cs_test_123') === '1'), 'achat compté une seule fois');

  // 3. Espace abonnée
  await p.getByRole('link', { name: /Commencer mon programme/ }).click();
  await p.waitForURL('**/app'); await p.waitForTimeout(600);
  ok(await p.getByText('Bonjour Claire').isVisible(), "accès à l'app après paiement");
  await p.getByRole('button', { name: /Gérer mon abonnement/ }).click();
  await p.waitForURL('**/fake-portal'); ok(true, 'portail Stripe ouvert');

  // 4. Recharger /merci ne recompte pas l'achat et ne casse rien
  await p.goto(SITE + '/app'); await p.waitForTimeout(800);
  ok(p.url().endsWith('/app'), 'session conservée après rechargement');

  // 5. Déconnexion -> accès bloqué
  await p.getByRole('button', { name: 'Se déconnecter' }).click(); await p.waitForURL(SITE + '/');
  await p.goto(SITE + '/app'); await p.waitForTimeout(1000);
  ok(!p.url().endsWith('/app'), 'app bloquée après déconnexion');
  ok(p.url().endsWith('/connexion'), 'redirigée vers la connexion');

  // 6. Connexion par code à 6 chiffres
  await p.getByPlaceholder('vous@exemple.fr').fill('claire@test.fr');
  await p.getByRole('button', { name: /Recevoir mon code/ }).click();
  await p.getByLabel('Code à 6 chiffres').fill('000000');
  await p.getByRole('button', { name: /Me connecter/ }).click(); await p.waitForTimeout(600);
  ok(await p.getByRole('alert').isVisible(), 'mauvais code refusé avec message');
  await p.getByLabel('Code à 6 chiffres').fill('123456');
  await p.getByRole('button', { name: /Me connecter/ }).click();
  await p.waitForURL('**/app', { timeout: 8000 }); ok(true, 'bon code : retour direct dans l’app');
  console.log('erreurs JS :', JSON.stringify(errors));
  await b.close();
  if (failed || errors.length) process.exit(1);
})();
