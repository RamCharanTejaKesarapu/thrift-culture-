export interface SizeRecommendationInput {
  heightCm: number;
  weightKg: number;
  chestInches?: number;
  waistInches?: number;
  fitPreference: "SLIM" | "REGULAR" | "RELAXED";
  gender: string;
  availableSizes: string[];
}

export interface SizeRecommendationOutput {
  recommendedSize: string;
  confidence: number;
  rationale: string;
}

export function recommendProductSize(
  input: SizeRecommendationInput
): SizeRecommendationOutput {
  const { heightCm, weightKg, chestInches, waistInches, fitPreference, gender, availableSizes } =
    input;

  // Kids age-bracket estimation
  if (gender === "KIDS") {
    let rec = "7-9Y";
    if (heightCm < 118 || weightKg < 22) rec = "4-6Y";
    else if (heightCm > 138 || weightKg > 33) rec = "10-12Y";

    const chosen = availableSizes.includes(rec) ? rec : availableSizes[0] || rec;
    return {
      recommendedSize: chosen,
      confidence: 88,
      rationale: `Based on ${heightCm} cm height and ${weightKg} kg weight for youth proportions.`,
    };
  }

  // Numeric denim sizing (28, 30, 32, 34)
  const isDenim = availableSizes.some((s) => ["28", "30", "32", "34"].includes(s));
  if (isDenim) {
    let waist = waistInches || Math.round(weightKg * 0.36 + (heightCm - 150) * 0.08 + 5);
    if (fitPreference === "RELAXED") waist += 1;
    if (fitPreference === "SLIM") waist -= 1;

    const denimScale = [28, 30, 32, 34];
    const nearest = denimScale.reduce((prev, curr) =>
      Math.abs(curr - waist) < Math.abs(prev - waist) ? curr : prev
    );
    const chosen = availableSizes.includes(String(nearest))
      ? String(nearest)
      : availableSizes[0] || String(nearest);

    return {
      recommendedSize: chosen,
      confidence: waistInches ? 94 : 84,
      rationale: `Matched to ${waist}" estimated waist with ${fitPreference.toLowerCase()} drape preference.`,
    };
  }

  // Standard XS-XXL apparel sizing
  let indexScore = 0;
  if (chestInches) {
    if (chestInches < 36.5) indexScore = 0; // XS
    else if (chestInches < 38.5) indexScore = 1; // S
    else if (chestInches < 40.5) indexScore = 2; // M
    else if (chestInches < 42.5) indexScore = 3; // L
    else if (chestInches < 45) indexScore = 4; // XL
    else indexScore = 5; // XXL
  } else {
    // BMI + height body frame heuristic
    const frameIndex = (weightKg - 45) / 10 + (heightCm - 160) / 18;
    indexScore = Math.max(0, Math.min(5, Math.round(frameIndex)));
  }

  if (fitPreference === "RELAXED") indexScore = Math.min(5, indexScore + 1);
  if (fitPreference === "SLIM") indexScore = Math.max(0, indexScore - 1);

  const scale = ["XS", "S", "M", "L", "XL", "XXL"];
  let targetCode = scale[indexScore] || "M";
  if (!availableSizes.includes(targetCode) && availableSizes.length > 0) {
    // Pick nearest available size in scale
    const availIdx = availableSizes
      .map((s) => ({ code: s, dist: Math.abs(scale.indexOf(s) - indexScore) }))
      .sort((a, b) => a.dist - b.dist);
    targetCode = availIdx[0].code;
  }

  return {
    recommendedSize: targetCode,
    confidence: chestInches ? 93 : 86,
    rationale: `Calculated for ${heightCm} cm / ${weightKg} kg with ${fitPreference.toLowerCase()} fit preference.`,
  };
}

export function computeFitFeedbackSummary(
  reviews: Array<{ fitFeedback?: string | null }>
) {
  const counts = {
    RUNS_SMALL: 0,
    TRUE_TO_SIZE: 0,
    RUNS_LARGE: 0,
  };
  for (const r of reviews) {
    if (r.fitFeedback === "RUNS_SMALL") counts.RUNS_SMALL += 1;
    else if (r.fitFeedback === "TRUE_TO_SIZE") counts.TRUE_TO_SIZE += 1;
    else if (r.fitFeedback === "RUNS_LARGE") counts.RUNS_LARGE += 1;
  }
  const total = counts.RUNS_SMALL + counts.TRUE_TO_SIZE + counts.RUNS_LARGE;
  let consensus = "True to Size";
  if (total > 0) {
    if (counts.RUNS_SMALL > counts.TRUE_TO_SIZE && counts.RUNS_SMALL >= counts.RUNS_LARGE) {
      consensus = "Runs Slightly Small";
    } else if (counts.RUNS_LARGE > counts.TRUE_TO_SIZE && counts.RUNS_LARGE > counts.RUNS_SMALL) {
      consensus = "Relaxed / Runs Large";
    }
  }
  return { ...counts, total, consensus };
}
