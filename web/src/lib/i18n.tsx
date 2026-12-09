import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'fr' | 'en' | 'ar';

const fr = {
  welcome: 'BIENVENUE SUR JURY PRO',
  welcomeSub: 'Sélectionnez le concours que vous êtes chargé de juger.',
  noContest: 'Aucun concours disponible pour le moment.',
  category: 'Catégorie', organizer: 'Organisateur', status: 'Statut', date: 'Date', location: 'Lieu',
  st_ongoing: 'Évaluations en cours', st_upcoming: 'Prochainement', st_closed: 'Clôturé', st_draft: 'Brouillon',
  username: "Nom d'utilisateur", password: 'Mot de passe', login: 'SE CONNECTER', back: 'Retour',
  loginHelp: "Vos identifiants vous sont communiqués par l'administration du concours.",
  participantsTitle: 'PARTICIPANTS À ÉVALUER',
  ps_todo: 'À évaluer', ps_in_progress: 'En cours', ps_validated: 'Évaluation validée', ps_pending: 'En attente de transmission',
  order: 'Passage n°', progress: 'Progression', evaluated: 'évalués', logout: 'Déconnexion',
  filterAll: 'Tous', filterTodo: 'À évaluer', filterDone: 'Validés',
  total: 'TOTAL', points: 'points', required: 'Obligatoire', optional: 'Facultatif', weight: 'Coefficient',
  max: 'max', yes: 'Oui', no: 'Non',
  validate: "VALIDER L'ÉVALUATION",
  missingRequired: 'critère(s) obligatoire(s) non renseigné(s)',
  fixErrors: 'Corrigez les notes signalées en rouge.',
  confirmTitle: 'Récapitulatif',
  confirmMsg: 'Confirmez-vous cette évaluation ? Après validation, votre notation sera transmise à l’administration.',
  backToScoring: 'Retour à la notation', confirmSend: 'Confirmer et transmettre', sending: 'Transmission…',
  sentTitle: 'ÉVALUATION TRANSMISE AVEC SUCCÈS',
  pendingTitle: 'ÉVALUATION ENREGISTRÉE SUR L’APPAREIL',
  pendingMsg: 'Pas de connexion : elle sera transmise automatiquement dès le retour du réseau.',
  participant: 'Participant', totalScore: 'Note totale', validatedAt: 'Date et heure de validation',
  receipt: 'Accusé de réception du serveur', receivedAt: 'Reçue par le serveur le',
  next: 'PARTICIPANT SUIVANT', backToList: 'RETOUR À LA LISTE',
  lockedMsg: 'Évaluation validée et verrouillée. Toute modification nécessite l’autorisation de l’administration.',
  reopenedMsg: 'L’administration a rouvert cette évaluation : vous pouvez la corriger puis la valider à nouveau.',
  congrats: 'FÉLICITATIONS !', allDone: 'Vous avez terminé toutes vos évaluations pour ce concours.',
  nbEvaluated: 'Participants évalués', nbValidated: 'Évaluations validées', endDate: 'Fin de la session',
  finishSession: 'TERMINER MA SESSION', sessionClosed: 'Session terminée — l’administration a été informée.',
  savedLocal: 'Brouillon enregistré', offline: 'Hors connexion', online: 'En ligne', syncing: 'synchronisation…',
  demoBanner: 'DONNÉES DE DÉMONSTRATION — ne pas utiliser pour un concours réel',
  of: 'sur', seeResults: 'Résultats', retry: 'Réessayer', loading: 'Chargement…',
  pendingCount: 'évaluation(s) en attente de transmission',
  theme: 'Thème', language: 'Langue',
  e_INVALID_CREDENTIALS: 'Identifiant ou mot de passe incorrect. Veuillez réessayer.',
  e_NOT_ASSIGNED: "Vous n'êtes pas autorisé à accéder à ce concours. Veuillez contacter l'administration.",
  e_ACCOUNT_DISABLED: "Ce compte est désactivé. Veuillez contacter l'administration.",
  e_CONTEST_NOT_STARTED: "Les évaluations de ce concours n'ont pas encore commencé.",
  e_CONTEST_CLOSED: 'Ce concours est clôturé.',
  e_OFFLINE: 'Connexion au serveur impossible. Vérifiez le réseau.',
  e_TOO_MANY_ATTEMPTS: 'Trop de tentatives. Réessayez dans quelques minutes.',
  e_SESSION_EXPIRED: 'Session expirée. Veuillez vous reconnecter.',
  continueAs: 'Continuer en tant que',
  otherAccount: 'Ou connectez-vous avec un autre compte',
  allValidatedCta: 'Toutes vos évaluations sont validées — terminer la session',
  // admin
  a_dashboard: 'Tableau de bord', a_contests: 'Concours', a_jurors: 'Jurés', a_templates: 'Modèles de grilles',
  a_orgs: 'Organisations', a_audit: 'Historique', a_settings: 'Identité visuelle', a_space: 'Espace administration',
  a_login: 'Connexion administrateur', a_create: '+ CRÉER UN CONCOURS', a_save: 'Enregistrer', a_cancel: 'Annuler',
  a_info: 'Informations', a_criteria: 'Critères', a_participants: 'Participants', a_tracking: 'Suivi en temps réel',
  a_results: 'Résultats', a_exports: 'Exports',
} as const;

export type Key = keyof typeof fr;

const en: Partial<Record<Key, string>> = {
  welcome: 'WELCOME TO JURY PRO', welcomeSub: 'Select the competition you are judging.', noContest: 'No competition available right now.',
  category: 'Category', organizer: 'Organizer', status: 'Status', date: 'Date', location: 'Venue',
  st_ongoing: 'Judging in progress', st_upcoming: 'Coming soon', st_closed: 'Closed', st_draft: 'Draft',
  username: 'Username', password: 'Password', login: 'SIGN IN', back: 'Back',
  loginHelp: 'Your credentials are provided by the competition administrators.',
  participantsTitle: 'PARTICIPANTS TO EVALUATE',
  ps_todo: 'To evaluate', ps_in_progress: 'In progress', ps_validated: 'Evaluation validated', ps_pending: 'Waiting to be sent',
  order: 'Running order #', progress: 'Progress', evaluated: 'evaluated', logout: 'Sign out',
  filterAll: 'All', filterTodo: 'To evaluate', filterDone: 'Validated',
  total: 'TOTAL', points: 'points', required: 'Required', optional: 'Optional', weight: 'Weight', max: 'max', yes: 'Yes', no: 'No',
  validate: 'VALIDATE EVALUATION', missingRequired: 'required criterion/criteria missing', fixErrors: 'Fix the scores highlighted in red.',
  confirmTitle: 'Summary', confirmMsg: 'Do you confirm this evaluation? Once validated, your scores will be sent to the administration.',
  backToScoring: 'Back to scoring', confirmSend: 'Confirm and send', sending: 'Sending…',
  sentTitle: 'EVALUATION SENT SUCCESSFULLY', pendingTitle: 'EVALUATION SAVED ON THIS DEVICE',
  pendingMsg: 'No connection: it will be sent automatically when the network is back.',
  participant: 'Participant', totalScore: 'Total score', validatedAt: 'Validation date and time',
  receipt: 'Server acknowledgement', receivedAt: 'Received by server on', next: 'NEXT PARTICIPANT', backToList: 'BACK TO LIST',
  lockedMsg: 'This evaluation is validated and locked. Any change requires administrator approval.',
  reopenedMsg: 'The administration reopened this evaluation: you may correct and validate it again.',
  congrats: 'CONGRATULATIONS!', allDone: 'You have completed all your evaluations for this competition.',
  nbEvaluated: 'Participants evaluated', nbValidated: 'Validated evaluations', endDate: 'Session end',
  finishSession: 'END MY SESSION', sessionClosed: 'Session ended — the administration has been notified.',
  savedLocal: 'Draft saved', offline: 'Offline', online: 'Online', syncing: 'syncing…',
  demoBanner: 'DEMO DATA — do not use for a real competition', of: 'of', seeResults: 'Results', retry: 'Retry', loading: 'Loading…',
  pendingCount: 'evaluation(s) waiting to be sent', theme: 'Theme', language: 'Language',
  e_INVALID_CREDENTIALS: 'Incorrect username or password. Please try again.',
  e_NOT_ASSIGNED: 'You are not authorized to access this competition. Please contact the administration.',
  e_ACCOUNT_DISABLED: 'This account is disabled. Please contact the administration.',
  e_CONTEST_NOT_STARTED: 'Judging for this competition has not started yet.', e_CONTEST_CLOSED: 'This competition is closed.',
  e_OFFLINE: 'Cannot reach the server. Check the network.', e_TOO_MANY_ATTEMPTS: 'Too many attempts. Try again in a few minutes.',
  e_SESSION_EXPIRED: 'Session expired. Please sign in again.', continueAs: 'Continue as', otherAccount: 'Or sign in with another account',
  allValidatedCta: 'All your evaluations are validated — end the session',
  a_dashboard: 'Dashboard', a_contests: 'Competitions', a_jurors: 'Jurors', a_templates: 'Grid templates', a_orgs: 'Organizations',
  a_audit: 'Activity log', a_settings: 'Branding', a_space: 'Administration', a_login: 'Administrator sign in', a_create: '+ CREATE A COMPETITION',
  a_save: 'Save', a_cancel: 'Cancel', a_info: 'Details', a_criteria: 'Criteria', a_participants: 'Participants', a_tracking: 'Live tracking',
  a_results: 'Results', a_exports: 'Exports',
};

const ar: Partial<Record<Key, string>> = {
  welcome: 'مرحبًا بكم في JURY PRO', welcomeSub: 'اختر المسابقة التي كُلّفت بتحكيمها.', noContest: 'لا توجد مسابقات متاحة حاليًا.',
  category: 'الفئة', organizer: 'الجهة المنظِّمة', status: 'الحالة', date: 'التاريخ', location: 'المكان',
  st_ongoing: 'التقييم جارٍ', st_upcoming: 'قريبًا', st_closed: 'مغلقة', st_draft: 'مسودة',
  username: 'اسم المستخدم', password: 'كلمة المرور', login: 'تسجيل الدخول', back: 'رجوع',
  loginHelp: 'تُرسَل إليك بيانات الدخول من إدارة المسابقة.',
  participantsTitle: 'المشاركون المطلوب تقييمهم',
  ps_todo: 'بانتظار التقييم', ps_in_progress: 'قيد التقييم', ps_validated: 'تم اعتماد التقييم', ps_pending: 'بانتظار الإرسال',
  order: 'رقم الأداء', progress: 'التقدّم', evaluated: 'تم تقييمهم', logout: 'تسجيل الخروج',
  filterAll: 'الكل', filterTodo: 'بانتظار التقييم', filterDone: 'المعتمدة',
  total: 'المجموع', points: 'نقطة', required: 'إلزامي', optional: 'اختياري', weight: 'المعامل', max: 'الحد الأقصى', yes: 'نعم', no: 'لا',
  validate: 'اعتماد التقييم', missingRequired: 'معيار/معايير إلزامية غير مُعبّأة', fixErrors: 'صحّح الدرجات المظلّلة بالأحمر.',
  confirmTitle: 'ملخّص', confirmMsg: 'هل تؤكد هذا التقييم؟ بعد الاعتماد سيتم إرسال درجاتك إلى الإدارة.',
  backToScoring: 'العودة إلى التقييم', confirmSend: 'تأكيد وإرسال', sending: 'جارٍ الإرسال…',
  sentTitle: 'تم إرسال التقييم بنجاح', pendingTitle: 'تم حفظ التقييم على الجهاز', pendingMsg: 'لا يوجد اتصال: سيُرسل تلقائيًا عند عودة الشبكة.',
  participant: 'المشارك', totalScore: 'الدرجة الكلية', validatedAt: 'تاريخ ووقت الاعتماد', receipt: 'إشعار الاستلام من الخادم', receivedAt: 'استلمه الخادم في',
  next: 'المشارك التالي', backToList: 'العودة إلى القائمة',
  lockedMsg: 'هذا التقييم معتمد ومقفل. أي تعديل يتطلب موافقة الإدارة.', reopenedMsg: 'أعادت الإدارة فتح هذا التقييم: يمكنك تصحيحه واعتماده من جديد.',
  congrats: 'تهانينا!', allDone: 'لقد أنهيت جميع تقييماتك لهذه المسابقة.',
  nbEvaluated: 'المشاركون الذين تم تقييمهم', nbValidated: 'التقييمات المعتمدة', endDate: 'نهاية الجلسة',
  finishSession: 'إنهاء جلستي', sessionClosed: 'انتهت الجلسة — تم إبلاغ الإدارة.',
  savedLocal: 'تم حفظ المسودة', offline: 'غير متصل', online: 'متصل', syncing: 'مزامنة…',
  demoBanner: 'بيانات تجريبية — لا تُستخدم لمسابقة حقيقية', of: 'من', seeResults: 'النتائج', retry: 'إعادة المحاولة', loading: 'جارٍ التحميل…',
  pendingCount: 'تقييم/تقييمات بانتظار الإرسال', theme: 'المظهر', language: 'اللغة',
  e_INVALID_CREDENTIALS: 'اسم المستخدم أو كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.',
  e_NOT_ASSIGNED: 'غير مصرّح لك بالدخول إلى هذه المسابقة. يرجى التواصل مع الإدارة.',
  e_ACCOUNT_DISABLED: 'هذا الحساب معطّل. يرجى التواصل مع الإدارة.', e_CONTEST_NOT_STARTED: 'لم يبدأ التقييم في هذه المسابقة بعد.',
  e_CONTEST_CLOSED: 'هذه المسابقة مغلقة.', e_OFFLINE: 'تعذّر الاتصال بالخادم. تحقّق من الشبكة.',
  e_TOO_MANY_ATTEMPTS: 'محاولات كثيرة. أعد المحاولة بعد بضع دقائق.', e_SESSION_EXPIRED: 'انتهت الجلسة. يرجى تسجيل الدخول مجددًا.',
  continueAs: 'المتابعة باسم', otherAccount: 'أو سجّل الدخول بحساب آخر', allValidatedCta: 'تم اعتماد جميع تقييماتك — إنهاء الجلسة',
  a_dashboard: 'لوحة القيادة', a_contests: 'المسابقات', a_jurors: 'الحكّام', a_templates: 'نماذج الشبكات', a_orgs: 'المنظمات',
  a_audit: 'سجل العمليات', a_settings: 'الهوية البصرية', a_space: 'فضاء الإدارة', a_login: 'دخول المسؤول', a_create: '+ إنشاء مسابقة',
  a_save: 'حفظ', a_cancel: 'إلغاء', a_info: 'المعلومات', a_criteria: 'المعايير', a_participants: 'المشاركون', a_tracking: 'المتابعة المباشرة',
  a_results: 'النتائج', a_exports: 'التصدير',
};

const dicts: Record<Lang, Partial<Record<Key, string>>> = { fr, en, ar };

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string; te: (e: any) => string; dir: 'ltr' | 'rtl'; locale: string };
const I18n = createContext<Ctx>(null as any);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('jp.lang') as Lang) || 'fr');
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  useEffect(() => {
    localStorage.setItem('jp.lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);
  const t = (k: Key) => dicts[lang][k] ?? fr[k] ?? k;
  // Message d'erreur traduit à partir du code renvoyé par le serveur
  const te = (e: any) => (e?.code && (`e_${e.code}` in fr) ? t(`e_${e.code}` as Key) : e?.message ?? String(e));
  const locale = lang === 'ar' ? 'ar-DJ' : lang === 'en' ? 'en-GB' : 'fr-FR';
  return <I18n.Provider value={{ lang, setLang, t, te, dir, locale }}>{children}</I18n.Provider>;
}

export const useI18n = () => useContext(I18n);
