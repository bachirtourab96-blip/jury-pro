export type Criterion = {
  id: number;
  label: string;
  max_score: number;
  weight: number;
  score_type: 'points' | 'yesno';
  required: boolean;
};

export type ScoreMap = Record<string, number | null | undefined>;

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/** Valide les notes saisies et calcule le total pondéré. Source de vérité côté serveur. */
export function computeScores(criteria: Criterion[], scores: ScoreMap, allowDecimals: boolean) {
  const errors: { criterionId: number; code: string; message: string }[] = [];
  let total = 0;
  let maxTotal = 0;
  const clean: { criterionId: number; score: number | null }[] = [];

  for (const c of criteria) {
    const raw = scores[String(c.id)];
    maxTotal += c.max_score * c.weight;
    if (raw === null || raw === undefined || (raw as any) === '') {
      if (c.required) errors.push({ criterionId: c.id, code: 'REQUIRED', message: `« ${c.label} » est obligatoire.` });
      clean.push({ criterionId: c.id, score: null });
      continue;
    }
    const v = Number(raw);
    if (!Number.isFinite(v)) {
      errors.push({ criterionId: c.id, code: 'NAN', message: `« ${c.label} » : valeur invalide.` });
      continue;
    }
    if (v < 0) errors.push({ criterionId: c.id, code: 'NEGATIVE', message: `« ${c.label} » : note négative interdite.` });
    if (v > c.max_score) errors.push({ criterionId: c.id, code: 'OVER_MAX', message: `« ${c.label} » : maximum ${c.max_score}.` });
    if (c.score_type === 'yesno' && v !== 0 && v !== c.max_score)
      errors.push({ criterionId: c.id, code: 'YESNO', message: `« ${c.label} » : 0 ou ${c.max_score} uniquement.` });
    if (c.score_type === 'points' && !allowDecimals && !Number.isInteger(v))
      errors.push({ criterionId: c.id, code: 'DECIMAL', message: `« ${c.label} » : notes entières uniquement.` });
    if (c.score_type === 'points' && allowDecimals && round(v * 100, 6) % 1 !== 0)
      errors.push({ criterionId: c.id, code: 'PRECISION', message: `« ${c.label} » : 2 décimales maximum.` });
    clean.push({ criterionId: c.id, score: v });
    total += v * c.weight;
  }
  const known = new Set(criteria.map((c) => String(c.id)));
  for (const k of Object.keys(scores)) {
    if (!known.has(k)) errors.push({ criterionId: Number(k), code: 'UNKNOWN', message: 'Critère étranger à ce concours.' });
  }
  return { errors, total: round(total), maxTotal: round(maxTotal), clean };
}
