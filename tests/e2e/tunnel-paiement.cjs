// Test de bout en bout du tunnel de paiement contre un faux Supabase/Stripe.
// Lancer avec : npm run test:e2e (nécessite Playwright : npm i -D playwright && npx playwright install chromium)
const { chromium, devices } = require('playwright');
let failed = 0;
const MOCK = 'http://localhost:54399', SITE = 'http://localhost:4174', out = require('os').tmpdir() + '/';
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
  ok(await p.evaluate(() => document.body.innerText.includes("Sommeil d'abord")), 'aperçu du plan visible avant paiement (profil)');
  ok(await p.getByText('Vos 3 priorités').isVisible() && await p.getByText('Exemple de séance', { exact: false }).isVisible() && await p.getByText('Exemple de journée').isVisible(), 'aperçu : priorités, séance et journée type');
  ok(await p.getByText('Sans engagement', { exact: false }).first().isVisible(), 'paywall : sans engagement affiché');
  ok(!(await p.getByText('Aperçu').count()), 'pas de bandeau Aperçu en mode configuré');

  // 2. Paiement -> Stripe (faux) -> /merci -> connexion auto -> plan débloqué
  await p.locator('#paiement').getByRole('checkbox').check();
  await p.locator('#paiement').getByRole('button', { name: /Débloquer mon plan/ }).click();
  await p.waitForURL('**/plan?debloque=1', { timeout: 15000 }); await p.waitForTimeout(800);
  await p.screenshot({ path: out + 'e2e-debloque.png' });
  ok(await p.evaluate(() => document.body.innerText.includes("Sommeil d'abord")), 'verdict affiché après paiement');
  ok(await p.getByText('Paiement confirmé').isVisible(), 'bandeau paiement confirmé');
  const st = await (await fetch('http://localhost:54399/__state')).json();
  ok(st.answers && st.answers.prenom === 'Claire', 'bilan envoyé au serveur (save-plan)');
  const cb = st.checkoutBody || {};
  ok(cb.variant === 'A' && cb.formule === 'mensuel' && /^[0-9a-f-]{36}$/.test(cb.tunnel?.sid || ''), 'paiement : offre et session anonyme transmises');
  ok(!JSON.stringify(cb).match(/regles|gene|poids|sommeil|bouffees/) && !cb.tunnel.fbp && cb.tunnel.ads === false, 'paiement : aucune donnée de santé, rien pour Meta sans accord');
  ok(st.calls.includes('POST /auth/v1/verify'), 'session ouverte automatiquement (verifyOtp)');
  ok(await p.evaluate(() => localStorage.getItem('hormyx.onboarding.v1') === null), 'réponses de santé effacées de l’appareil');
  ok(await p.evaluate(() => localStorage.getItem('hormyx.purchase.cs_test_123') === '1'), 'achat compté une seule fois');

  // 3. Espace abonnée
  await p.getByRole('link', { name: /Commencer mon programme/ }).click();
  await p.waitForURL('**/app'); await p.waitForTimeout(600);
  ok(await p.getByText('Bonjour Claire').waitFor({ timeout: 5000 }).then(() => true, () => false), "accès à l'app après paiement");

  // 3b. Assiette : noter un repas, l'anneau se met à jour, suppression
  ok(await p.getByText('Scanner mon repas').isVisible(), 'Aujourd’hui : raccourci scan');
  await p.getByRole('link', { name: 'Assiette', exact: true }).click();
  await p.getByRole('button', { name: /Saisir à la main/ }).click();
  await p.getByRole('dialog', { name: 'Noter mon repas' }).waitFor();
  const dlg = p.getByRole('dialog', { name: 'Noter mon repas' });
  await dlg.getByLabel('Rechercher un aliment').fill('oeuf');
  await dlg.getByRole('button', { name: /^2 œufs/ }).click();
  await dlg.getByRole('button', { name: 'Oui, la moitié' }).click();
  ok(await p.getByLabel('Protéines estimées').inputValue() === '13', 'recherche d’aliment ajoutée aux protéines');
  await p.getByRole('button', { name: /Ajouter ce repas/ }).click();
  await p.getByRole('dialog').waitFor({ state: 'detached' });
  ok(await p.getByText('Encore', { exact: false }).first().isVisible(), 'anneau mis à jour');
  let st2 = await (await fetch(MOCK + '/__state')).json();
  ok(st2.meals.length === 1 && st2.meals[0].proteines_g === 13 && st2.meals[0].legumes === 'oui', 'repas enregistré au serveur');
  await p.getByRole('button', { name: /Supprimer 2 œufs/ }).click(); await p.waitForTimeout(400);
  st2 = await (await fetch(MOCK + '/__state')).json();
  ok(st2.meals.length === 0 && await p.getByText('Aucun repas noté').isVisible(), 'repas supprimé');

  // 3b-bis. Scan d'assiette : photo -> résultat modifiable -> repas « scan »
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAU0lEQVR4nO3PQQ3AIADAQEA1whCGhIngcVnSU9DOe/b4s6UDXjWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaB9Q40CfIsCIa8AAAAASUVORK5CYII=', 'base64');
  await p.locator('input[type=file]').first().setInputFiles({ name: 'assiette.png', mimeType: 'image/png', buffer: PNG });
  await p.getByRole('dialog', { name: 'Votre assiette', exact: true }).waitFor({ timeout: 8000 });
  ok(await p.getByLabel('Le plat').inputValue() === 'Poulet, riz et brocoli', 'scan : plat pré-rempli');
  ok(await p.getByLabel('Protéines estimées').inputValue() === '35', 'scan : protéines pré-remplies');
  ok(await p.getByText('Doublez le brocoli', { exact: false }).isVisible(), 'scan : conseil affiché');
  await p.getByLabel('Protéines estimées').fill('30');
  await p.getByRole('button', { name: /Ajouter ce repas/ }).click();
  await p.getByRole('dialog').waitFor({ state: 'detached' });
  st2 = await (await fetch(MOCK + '/__state')).json();
  ok(st2.meals.length === 1 && st2.meals[0].source === 'scan' && st2.meals[0].proteines_g === 30, 'scan : repas corrigé enregistré (source scan)');
  await p.getByRole('button', { name: /Supprimer Poulet/ }).click(); await p.waitForTimeout(400);
  // Scan en panne : la saisie à la main reste possible
  await fetch(MOCK + '/__scanFails');
  await p.locator('input[type=file]').first().setInputFiles({ name: 'assiette.png', mimeType: 'image/png', buffer: PNG });
  const fail = p.getByRole('dialog', { name: 'Scan impossible' });
  await fail.waitFor({ timeout: 8000 });
  ok(await fail.getByText('momentanément indisponible', { exact: false }).isVisible(), 'scan en panne : message clair');
  ok(await p.locator('#root').getAttribute('inert') === '', 'arrière-plan inactif sous le panneau');
  await fail.getByRole('button', { name: /Saisir à la main/ }).click();
  ok(await p.getByRole('dialog', { name: 'Noter mon repas' }).isVisible(), 'scan en panne : saisie manuelle proposée');
  await p.getByRole('button', { name: 'Fermer' }).click();
  // Idées de repas et liste de courses
  await p.getByRole('tab', { name: 'Dîner' }).click();
  await p.getByRole('button', { name: /Ajouter « Dahl/ }).click();
  await p.getByRole('button', { name: /Courses \(1\)/ }).click();
  ok(await p.getByRole('dialog', { name: 'Liste de courses' }).getByText('Lentilles corail').isVisible(), 'liste de courses remplie');
  await p.getByRole('button', { name: 'Fermer' }).click();

  // 3c. Check-in
  await p.getByRole('link', { name: 'Suivi' }).click();
  for (const l of ['Énergie', 'Sommeil', 'Bouffées de chaleur', 'Humeur', 'Fringales']) await p.getByRole('radio', { name: `${l} : 3 sur 5` }).click();
  await p.getByRole('button', { name: 'Stress' }).click();
  await p.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await p.getByText('Check-in enregistré').waitFor();
  st2 = await (await fetch(MOCK + '/__state')).json();
  ok(st2.checkins.length === 1 && st2.checkins[0].declencheurs.includes('stress'), 'check-in enregistré au serveur');

  // 3c-bis. Suivi : bilan hebdo, courbes, observations, rapport PDF
  ok(await p.getByText('(1 / 7)', { exact: false }).isVisible(), 'observations : seuil d’une semaine annoncé');
  await p.getByRole('button', { name: 'Faire mon bilan' }).click();
  await p.getByLabel('Tour de taille (cm)').fill('91,5');
  await p.getByLabel(/Poids \(kg\)/).fill('73,4');
  await p.getByLabel(/Test de force/).fill('12');
  await p.getByRole('button', { name: /Enregistrer mon bilan/ }).click();
  await p.getByText('Bilan de la semaine fait').waitFor();
  st2 = await (await fetch(MOCK + '/__state')).json();
  ok(st2.weekly_checks.length === 1 && st2.weekly_checks[0].tour_taille_cm === 91.5 && st2.weekly_checks[0].poids_kg === 73.4 && st2.weekly_checks[0].force_reps === 12, 'bilan hebdo enregistré (virgule acceptée)');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(st2.weekly_checks[0].week) && new Date(st2.weekly_checks[0].week + 'T12:00').getDay() === 1, 'bilan rattaché au lundi de la semaine');
  ok(await p.locator('figure', { hasText: 'Énergie' }).locator('svg').isVisible(), 'courbe énergie affichée');
  ok(await p.locator('figure', { hasText: 'Tour de taille' }).isVisible(), 'courbe tour de taille affichée');
  await p.getByRole('radio', { name: '12 sem.' }).click();
  ok((await p.locator('figure', { hasText: 'Énergie' }).locator('svg desc').textContent()).split(',').length >= 12, '12 semaines affichées');
  await p.getByRole('button', { name: /Créer mon rapport/ }).click();
  const dl = p.getByRole('link', { name: /Télécharger/ });
  await dl.waitFor({ timeout: 10000 });
  const [download] = await Promise.all([p.waitForEvent('download'), dl.click()]);
  const pdf = require('fs').readFileSync(await download.path()).subarray(0, 5).toString();
  ok(pdf === '%PDF-' && /hormyx-suivi-\d{4}-\d{2}-\d{2}\.pdf/.test(download.suggestedFilename()), 'rapport PDF téléchargé');

  // 3d. Séance : on la parcourt jusqu'au bout, elle est enregistrée
  await p.getByRole('link', { name: 'Séances' }).click();
  await p.getByRole('radio', { name: /10 min/ }).click();
  await p.getByRole('button', { name: /^Commencer/ }).click();
  await p.waitForURL('**/app/seance**');
  await p.getByRole('button', { name: 'Commencer' }).click();
  for (let i = 0; i < 40 && !(await p.getByText('Séance terminée', { exact: false }).count()); i++) await p.getByRole('button', { name: 'Exercice suivant' }).click();
  await p.getByRole('button', { name: /Retour à Aujourd'hui/ }).waitFor();
  st2 = await (await fetch(MOCK + '/__state')).json();
  ok(st2.workouts.length === 1 && st2.workouts[0].duree_min === 10, 'séance enregistrée au serveur');
  await p.getByRole('button', { name: /Retour à Aujourd'hui/ }).click();
  await p.waitForURL(SITE + '/app');
  const seen = (t) => p.getByText(t, { exact: true }).waitFor({ timeout: 5000 }).then(() => true, () => false);
  ok((await seen('Séance faite')) && (await seen('Check-in fait')), 'Aujourd’hui : séance et check-in cochés');

  // 3d-bis. Coach IA : bouton flottant, suggestion, réponse, alerte, panne, effacement
  await p.getByRole('button', { name: 'Ouvrir le coach' }).click();
  const coach = p.getByRole('dialog', { name: 'Votre coach' });
  await coach.waitFor();
  ok(await coach.getByText('Ne remplace pas un avis médical', { exact: false }).isVisible(), 'coach : mention médicale visible');
  await coach.getByRole('button', { name: /Que manger le soir pour éviter les fringales/ }).click();
  await coach.getByText('Réponse du coach n°1', { exact: false }).waitFor({ timeout: 5000 });
  ok(true, 'coach : réponse à une suggestion');
  await coach.getByLabel('Votre question').fill('J’ai des saignements alors que je suis ménopausée');
  await coach.getByRole('button', { name: 'Envoyer' }).click();
  await coach.getByText('Réponse du coach n°2', { exact: false }).waitFor({ timeout: 5000 });
  ok(await coach.getByText('l’avis de votre médecin', { exact: false }).or(coach.getByText("l'avis de votre médecin", { exact: false })).isVisible(), 'coach : renvoi vers le médecin affiché');
  let st3 = await (await fetch(MOCK + '/__state')).json();
  ok(st3.coach[1].length === 3 && st3.coach[1][0].role === 'user' && st3.coach[1][1].role === 'assistant', 'coach : la conversation est envoyée avec son contexte');
  ok(await coach.getByText('Encore 3 questions', { exact: false }).isVisible(), 'coach : questions restantes affichées');
  // Urgence : réponse immédiate, sans appel au serveur
  await coach.getByLabel('Votre question').fill('J’ai une douleur dans la poitrine');
  await coach.getByLabel('Votre question').press('Enter');
  await coach.getByRole('link', { name: 'Appeler le 15' }).waitFor({ timeout: 3000 });
  st3 = await (await fetch(MOCK + '/__state')).json();
  ok(st3.coach.length === 2 && (await coach.getByRole('link', { name: 'Appeler le 15' }).getAttribute('href')) === 'tel:15', 'coach : urgence → appeler le 15, sans IA');
  // Panne puis « Réessayer »
  await fetch(MOCK + '/__coachFails');
  await coach.getByLabel('Votre question').fill('Et pour le petit-déjeuner ?');
  await coach.getByRole('button', { name: 'Envoyer' }).click();
  await coach.getByText('momentanément indisponible', { exact: false }).waitFor({ timeout: 5000 });
  await coach.getByRole('button', { name: 'Réessayer' }).click();
  await coach.getByText('Réponse du coach n°4', { exact: false }).waitFor({ timeout: 5000 });
  ok(true, 'coach : panne puis réessai réussi');
  // La conversation reste sur le téléphone après fermeture / réouverture
  await coach.getByRole('button', { name: 'Fermer le coach' }).click();
  ok(await coach.count() === 0, 'coach : fermé');
  await p.getByRole('button', { name: 'Ouvrir le coach' }).click();
  await coach.getByText('Réponse du coach n°4', { exact: false }).waitFor({ timeout: 3000 });
  ok(true, 'coach : conversation conservée sur le téléphone');
  await coach.getByRole('button', { name: 'Effacer la conversation' }).click();
  await coach.getByRole('button', { name: 'Effacer', exact: true }).click();
  ok(await coach.getByText('Réponse du coach', { exact: false }).count() === 0 && await coach.getByText('Pour commencer').isVisible(), 'coach : conversation effacée');
  await p.keyboard.press('Escape');

  // 3e. Profil : portail Stripe
  await p.getByRole('link', { name: 'Mon profil' }).click();
  const [exp] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exporter mes données' }).click()]);
  const data = JSON.parse(require('fs').readFileSync(await exp.path(), 'utf8'));
  ok(data.bilan?.prenom === 'Claire' && data.checkins.length === 1 && data.seances.length === 1 && data.bilans_hebdo.length === 1, 'export des données complet');
  await p.getByRole('button', { name: /Gérer mon abonnement/ }).click();
  await p.waitForURL('**/fake-portal'); ok(true, 'portail Stripe ouvert');

  // 3f. Étape 7 : focus du mois, badges, rappels, pause, résiliation
  await p.goto(SITE + '/app'); await p.getByText('Bonjour Claire').waitFor();
  ok(await p.getByText('Focus du mois').isVisible(), 'Aujourd’hui : focus du mois');
  await p.waitForTimeout(500); await p.screenshot({ path: out + 'e2e-today7.png', fullPage: true });
  await p.goto(SITE + '/app/suivi'); await p.getByRole('heading', { name: 'Mes badges' }).waitFor({ timeout: 5000 }).catch(() => null);
  ok(await p.getByText('Première séance', { exact: false }).first().isVisible() && await p.getByText('Premier check-in : obtenu').count() === 1, 'Suivi : badges obtenus');
  await p.goto(SITE + '/app/profil');
  const rappel = p.getByRole('switch', { name: 'Rappel quotidien' });
  await rappel.waitFor(); await p.waitForTimeout(300);
  await rappel.click(); await p.getByText('Rappel activé.').waitFor({ timeout: 3000 }).catch(() => null);
  ok((await (await fetch(MOCK + '/__state')).json()).prefs?.rappels_actives === true, 'profil : rappel quotidien enregistré');
  ok(await p.getByText('Le rappel vous arrive par email.').isVisible(), 'profil : sans clé de notification, rappel par email');
  await p.getByLabel('Heure du rappel').fill('08:15'); await p.getByLabel('Heure du rappel').blur(); await p.waitForTimeout(400);
  ok((await (await fetch(MOCK + '/__state')).json()).prefs?.rappel_heure === '08:15', 'profil : heure du rappel enregistrée');
  await p.getByRole('switch', { name: 'Emails d’accompagnement' }).or(p.getByRole('switch', { name: "Emails d'accompagnement" })).click(); await p.waitForTimeout(400);
  ok((await (await fetch(MOCK + '/__state')).json()).prefs?.emails_accompagnement === false, 'profil : emails d’accompagnement coupés');
  await p.screenshot({ path: out + 'e2e-rappels.png', fullPage: true });
  await p.getByRole('button', { name: 'Résilier mon abonnement' }).click();
  const leave = p.getByRole('dialog', { name: 'Avant de partir' });
  ok(await leave.getByRole('button', { name: "Faire une pause d'un mois" }).isVisible() && await leave.getByRole('button', { name: 'Continuer vers la résiliation' }).isVisible(), 'avant de partir : pause proposée, résiliation accessible');
  await leave.getByRole('button', { name: "Faire une pause d'un mois" }).click();
  await p.getByText('Votre abonnement est en pause jusqu', { exact: false }).waitFor({ timeout: 5000 });
  await p.getByRole('button', { name: 'Compris' }).click();
  await p.getByRole('heading', { name: 'Votre abonnement est en pause' }).waitFor({ timeout: 8000 });
  ok(await p.getByText('Il reprendra automatiquement le', { exact: false }).waitFor({ timeout: 3000 }).then(() => true, () => false), 'pause : écran dédié avec date de reprise');
  await p.screenshot({ path: out + 'e2e-pause.png' });
  await p.goto(SITE + '/plan'); await p.waitForURL('**/app', { timeout: 5000 }).catch(() => null);
  ok(p.url().endsWith('/app'), 'pause : pas de second abonnement possible (renvoi vers l’app)');
  await p.getByRole('button', { name: 'Reprendre maintenant' }).click();
  ok(await p.getByText('Bonjour Claire').waitFor({ timeout: 8000 }).then(() => true, () => false), 'reprise : retour dans l’app');
  await p.goto(SITE + '/app/profil');
  await p.getByRole('button', { name: 'Résilier mon abonnement' }).click();
  await p.getByRole('button', { name: 'Continuer vers la résiliation' }).click();
  await p.waitForURL('**/fake-portal');
  ok((await (await fetch(MOCK + '/__state')).json()).portalFlow === 'cancel', 'résiliation : portail Stripe sur l’écran de résiliation');
  await p.goto(SITE + '/app/profil?resiliation=1');
  ok(await p.getByText('Votre résiliation est enregistrée.').waitFor({ timeout: 5000 }).then(() => true, () => false), 'retour de résiliation : message clair');
  const funnel = (await (await fetch(MOCK + '/__state')).json()).funnel || [];
  ok(funnel.includes('paywall_view') && funnel.includes('checkout_start') && funnel.filter((e) => e === 'paywall_view').length === 1 && !funnel.includes('purchase'), 'compteurs anonymes : une fois par visite, achat compté par le serveur');

  // 3g. Désabonnement des emails sans connexion, page admin
  const anon = await b.newContext({ viewport: { width: 390, height: 844 } });
  const a = await anon.newPage();
  await a.goto(SITE + '/desabonnement?u=11111111-2222-3333-4444-555555555555&t=jeton-ok');
  await a.getByRole('button', { name: 'Me désabonner' }).click();
  ok(await a.getByRole('heading', { name: "C'est fait" }).waitFor({ timeout: 5000 }).then(() => true, () => false), 'désabonnement des emails : confirmé');
  await a.goto(SITE + '/admin');
  ok(await a.getByRole('heading', { name: 'Connexion nécessaire' }).waitFor({ timeout: 5000 }).then(() => true, () => false), 'admin : connexion demandée');
  await anon.close();
  await p.goto(SITE + '/admin');
  ok(await p.getByRole('heading', { name: 'Accès réservé' }).waitFor({ timeout: 5000 }).then(() => true, () => false), 'admin : refusé sans droit');
  await fetch(MOCK + '/__admin');
  await p.reload();
  ok(await p.getByText('Tableau de bord').waitFor({ timeout: 5000 }).then(() => true, () => false) && await p.getByText('129,90', { exact: false }).isVisible(), 'admin : statistiques et MRR (10 payantes × 12,99 €)');
  ok(await p.getByRole('heading', { name: 'Abandon par étape du bilan' }).isVisible() && await p.getByText('facebook · Instagram (app)').isVisible() && await p.getByText('B · 1 € pendant 7 jours').isVisible(), 'admin : abandon par étape, par source et par offre');
  await p.screenshot({ path: out + 'e2e-admin.png', fullPage: true });

  // 3h. Nouveau bilan depuis la page d'accueil (visiteuse arrivée d'une pub Instagram)
  const ig = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, userAgent: devices['iPhone 13'].userAgent + ' Instagram 300.0.0.0 (iPhone14,5; iOS 17_0)' });
  const pg = await ig.newPage();
  pg.on('pageerror', (e) => errors.push(e.message));
  await pg.goto(SITE + '/legal/cgv');
  await pg.evaluate(() => localStorage.setItem('hormyx.consent.v1', JSON.stringify({ mesure: false, publicite: false, date: new Date().toISOString() })));
  await pg.goto(SITE + '/?utm_source=facebook&utm_medium=paid&utm_campaign=bilan&fbclid=abc');
  ok(await pg.getByText('Question 1 sur 10').first().isVisible(), 'accueil : question 1 sur 10 annoncée');
  await pg.getByRole('button', { name: /50-54 ans/ }).first().click();
  await pg.waitForURL('**/bilan');
  ok(await pg.getByText('Question 2 sur 10').waitFor({ timeout: 5000 }).then(() => true, () => false) && await pg.getByRole('heading', { name: 'Votre objectif n°1 ?' }).isVisible(), "bilan : l'âge choisi saute la question d'âge");
  await pg.getByRole('radio', { name: /Perdre du ventre/ }).click();
  ok(await pg.getByText('À 52 ans', { exact: false }).waitFor({ timeout: 3000 }).then(() => true, () => false), 'avance automatique + micro-résultat personnalisé');
  await pg.getByRole('button', { name: 'Continuer' }).click();
  await pg.getByRole('radio', { name: /Je marche/ }).click();
  await pg.getByRole('radio', { name: /15 minutes/ }).click();
  await pg.getByText('Je mange de tout').click();
  await pg.getByRole('button', { name: 'Continuer' }).click();
  ok(await pg.getByText('Avant les questions santé').isVisible() && !(await pg.getByRole('button', { name: "J'accepte et je continue" }).isEnabled()), 'consentement santé avant les questions de santé, case non cochée');
  // Bouton retour, puis reprise après fermeture de la page
  await pg.getByRole('button', { name: 'Retour' }).click();
  ok(await pg.getByRole('heading', { name: 'Votre alimentation' }).isVisible(), 'bouton retour');
  await pg.reload();
  ok(await pg.getByRole('heading', { name: 'Votre alimentation' }).waitFor({ timeout: 5000 }).then(() => true, () => false), 'progression reprise après fermeture');
  await pg.getByRole('button', { name: 'Continuer' }).click();
  await pg.getByRole('checkbox').check();
  await pg.getByRole('button', { name: "J'accepte et je continue" }).click();
  await pg.getByRole('radio', { name: /irrégulières/ }).click();
  await pg.getByText('Les bouffées de chaleur').click();
  await pg.getByRole('button', { name: 'Continuer' }).click();
  ok(await pg.getByText('déclencheurs', { exact: false }).isVisible(), 'micro-résultat selon la gêne principale');
  await pg.getByRole('button', { name: 'Continuer' }).click();
  await pg.getByRole('radio', { name: /Moyennement/ }).click();
  await pg.getByRole('radio', { name: /De temps en temps/ }).click();
  ok(await pg.getByText('Question 10 sur 10').waitFor({ timeout: 3000 }).then(() => true, () => false), 'dernière question = 10 sur 10');
  await pg.getByLabel('Taille').fill('165');
  await pg.getByLabel('Poids').fill('70');
  await pg.getByRole('button', { name: 'Continuer' }).click();
  ok(await pg.getByText(/Environ \d+ g de protéines par jour/).isVisible(), 'repère protéines calculé');
  await pg.getByRole('button', { name: 'Continuer' }).click();
  await pg.waitForURL('**/plan', { timeout: 15000 });
  ok(await pg.getByText('Votre plan est prêt.').waitFor({ timeout: 5000 }).then(() => true, () => false), 'fin du bilan : aperçu du plan');
  // Relance : email seulement avec accord explicite
  await pg.getByPlaceholder('vous@exemple.fr').fill('anne@exemple.fr');
  ok(!(await pg.getByRole('button', { name: "M'envoyer un rappel" }).isEnabled()), 'relance : bouton bloqué sans accord');
  await pg.getByText("J'accepte de recevoir un email").click();
  await pg.getByRole('button', { name: "M'envoyer un rappel" }).click();
  ok(await pg.getByText("C'est noté").waitFor({ timeout: 5000 }).then(() => true, () => false), 'relance : email enregistré');
  const st4 = await (await fetch(MOCK + '/__state')).json();
  ok(st4.lead && st4.lead.p_email === 'anne@exemple.fr' && /^[0-9a-f-]{36}$/.test(st4.lead.p_session), 'relance : email + session anonyme');
  const evs = (st4.events || []).filter((e) => e.p_in_app === 'instagram');
  const names = new Set(evs.map((e) => e.p_event));
  ok(['landing_view', 'onboarding_start', 'bilan_step_1', 'bilan_step_2', 'bilan_step_7', 'bilan_step_15', 'onboarding_complete', 'paywall_view', 'lead_saved'].every((n) => names.has(n)), 'mesure : chaque étape enregistrée');
  ok(evs.every((e) => e.p_source === 'facebook' && e.p_campaign === 'bilan' && e.p_variant === 'A'), 'mesure : source, campagne et variante jointes');
  ok(!JSON.stringify(st4.events).match(/irregulieres|bouffees|165|anne@/), 'mesure : aucune réponse de santé ni email dans les événements');
  await pg.screenshot({ path: out + 'e2e-apercu.png', fullPage: true });
  await ig.close();

  // 4. Recharger /merci ne recompte pas l'achat et ne casse rien
  await p.goto(SITE + '/app'); await p.waitForTimeout(800);
  ok(p.url().endsWith('/app'), 'session conservée après rechargement');

  // 5. Déconnexion -> accès bloqué
  await p.goto(SITE + '/app/profil'); await p.getByRole('button', { name: 'Se déconnecter' }).click(); await p.waitForURL(SITE + '/');
  await p.goto(SITE + '/app'); await p.waitForTimeout(1000);
  ok(!p.url().endsWith('/app'), 'app bloquée après déconnexion');
  ok(p.url().endsWith('/connexion'), 'redirigée vers la connexion');
  ok(await p.evaluate(() => localStorage.getItem('hormyx.coach')) === null, 'coach : conversation effacée à la déconnexion');

  // 6. Connexion par code reçu par email (8 chiffres, comme le projet réel)
  await p.getByPlaceholder('vous@exemple.fr').fill('claire@test.fr');
  await fetch(MOCK + '/__otpFails');
  await p.getByRole('button', { name: /Recevoir mon lien/ }).click();
  await p.getByText(/Code : envoi_email_/).waitFor({ timeout: 5000 }).then(() => ok(true, 'email non envoyé : code de diagnostic affiché'), () => ok(false, 'email non envoyé : code de diagnostic affiché'));
  await p.getByRole('button', { name: /Recevoir mon lien/ }).click();
  await p.getByLabel('Code reçu par email').fill('00000000');
  await p.getByRole('button', { name: /Me connecter/ }).click(); await p.waitForTimeout(600);
  ok(await p.getByRole('alert').isVisible(), 'mauvais code refusé avec message');
  await p.getByLabel('Code reçu par email').fill('1234 5678');
  await p.getByRole('button', { name: /Me connecter/ }).click();
  await p.waitForURL('**/app', { timeout: 8000 }); ok(true, 'bon code : retour direct dans l’app');

  // 6b. Lien de l'email ouvert dans un AUTRE navigateur (ex. application Gmail) : ça marche quand même
  const otp = await (await fetch(MOCK + '/__state')).json();
  ok(!otp.otpBody.code_challenge && /auth\/callback/.test(decodeURIComponent(otp.otpQuery)), 'lien email sans PKCE, retour sur /auth/callback');
  const other = await b.newContext({ viewport: { width: 390, height: 844 } });
  const q = await other.newPage();
  const at = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: 'u-1', role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600, email: 'claire@test.fr' })).toString('base64url')}.sig`;
  await q.goto(SITE + `/auth/callback#access_token=${at}&refresh_token=rt&expires_in=3600&expires_at=${Math.floor(Date.now() / 1000) + 3600}&token_type=bearer&type=magiclink`);
  await q.waitForURL('**/app', { timeout: 8000 }); ok(true, 'lien email ouvert dans un autre navigateur : connectée');
  await q.goto(SITE + '/auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  ok(await q.getByText('Ce lien a expiré').isVisible({ timeout: 5000 }).catch(() => false) || await q.getByText('Ce lien a expiré').waitFor({ timeout: 5000 }).then(() => true, () => false), 'lien expiré : message clair + nouveau lien');
  await other.close();

  // 7. Suppression du compte
  await p.goto(SITE + '/app/profil');
  await p.getByRole('button', { name: 'Supprimer mon compte' }).click();
  const del = p.getByRole('button', { name: 'Supprimer définitivement' });
  ok(await del.isDisabled(), 'suppression bloquée sans confirmation');
  await p.getByLabel('Tapez SUPPRIMER pour confirmer').fill('supprimer');
  await del.click(); await p.waitForURL('**/?compte=supprime');
  st2 = await (await fetch(MOCK + '/__state')).json();
  ok(st2.deleted, 'compte supprimé côté serveur');
  await p.goto(SITE + '/app'); await p.waitForTimeout(800);
  ok(p.url().endsWith('/connexion'), 'plus d’accès après suppression');
  console.log('erreurs JS :', JSON.stringify(errors));
  await b.close();
  if (failed || errors.length) process.exit(1);
})();
