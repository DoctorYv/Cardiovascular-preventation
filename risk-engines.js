/**
 * Cardiovascular Prevention Assistant — verified risk engines
 * Version 0.3.0-review
 *
 * Deterministic implementations of the published SCORE2, SCORE2-OP and
 * SCORE2-Diabetes equations. Germany is assigned to the MODERATE European
 * risk region. No value is imputed when a required input is missing.
 *
 * Important: this remains a physician-reviewed prototype. Compare reference
 * cases with ESC HeartScore before clinical reliance.
 */

const RiskEngines = (() => {
    'use strict';

    const VERSION = '0.4.0-review';
    const REGION = 'moderate';
    const MGDL_TO_MMOL = 1 / 38.67;

    const RECALIBRATION = {
        score2: {
            male: { scale1: -0.1565, scale2: 0.8009 },
            female: { scale1: -0.3143, scale2: 0.7701 }
        },
        score2op: {
            male: { scale1: 0.01, scale2: 1.25 },
            female: { scale1: -0.10, scale2: 1.10 }
        }
    };

    const isFiniteNumber = value => typeof value === 'number' && Number.isFinite(value);

    function missing(data, fields) {
        return fields.filter(field => {
            const value = data[field.key];
            return value === null || value === undefined || value === '';
        }).map(field => field.label);
    }

    function validateSex(sex) {
        return sex === 'male' || sex === 'female';
    }

    function currentSmoker(smoking) {
        return smoking === 'current' ? 1 : 0;
    }

    function lipidTreatmentIsDocumented(data) {
        // In the app, lipidNone=true explicitly confirms that the patient is untreated.
        // If it is false, current TC/HDL values must not be used to newly calculate or
        // re-assess SCORE2/SCORE2-OP after treatment has started.
        return data.lipidNone === false;
    }

    function displayedRisk(rawPercent, thresholds) {
        const closeToThreshold = thresholds.some(t => Math.abs(rawPercent - t) < 0.15);
        return Number(rawPercent.toFixed(closeToThreshold ? 2 : 1));
    }

    function recalibrate(uncalibratedRisk, sex, model) {
        if (!(uncalibratedRisk > 0 && uncalibratedRisk < 1)) return NaN;
        const scales = RECALIBRATION[model][sex];
        return 1 - Math.exp(-Math.exp(
            scales.scale1 + scales.scale2 * Math.log(-Math.log(1 - uncalibratedRisk))
        ));
    }

    function scoreCategory2025(scorePercent) {
        if (scorePercent < 2) {
            return { cat: 'LOW', label: 'Niedriges Risiko (<2%)' };
        }
        if (scorePercent < 10) {
            return { cat: 'MODERATE', label: 'Moderates Risiko (2 bis <10%)' };
        }
        if (scorePercent < 20) {
            return { cat: 'HIGH', label: 'Hohes Risiko (10 bis <20%)' };
        }
        return { cat: 'VERY_HIGH', label: 'Sehr hohes Risiko (≥20%)' };
    }

    function score2DiabetesCategory(scorePercent) {
        if (scorePercent < 5) {
            return { cat: 'LOW', label: 'Niedriges Diabetes-Risiko (<5%)' };
        }
        if (scorePercent < 10) {
            return { cat: 'MODERATE', label: 'Moderates Diabetes-Risiko (5 bis <10%)' };
        }
        if (scorePercent < 20) {
            return { cat: 'HIGH', label: 'Hohes Diabetes-Risiko (10 bis <20%)' };
        }
        return { cat: 'VERY_HIGH', label: 'Sehr hohes Diabetes-Risiko (≥20%)' };
    }

    function invalid(error, missingVars = []) {
        return {
            valid: false,
            error,
            missingVars,
            score: null,
            category: null,
            categoryDe: 'Nicht berechenbar'
        };
    }

    function calculateSCORE2(data) {
        const required = [
            { key: 'age', label: 'Alter' },
            { key: 'sex', label: 'Geschlecht' },
            { key: 'cholTotal', label: 'Gesamtcholesterin' },
            { key: 'cholHdl', label: 'HDL-Cholesterin' },
            { key: 'sbp', label: 'systolischer Blutdruck' },
            { key: 'smoking', label: 'Raucherstatus' }
        ];
        const missingVars = missing(data, required);
        if (missingVars.length) return invalid('Pflichtvariablen für SCORE2 fehlen.', missingVars);
        if (!validateSex(data.sex)) return invalid('Geschlecht muss als männlich oder weiblich angegeben werden.', ['Geschlecht']);
        if (!isFiniteNumber(data.age) || data.age < 40 || data.age > 69) {
            return invalid('Alter außerhalb des validierten SCORE2-Bereichs (40–69 Jahre).');
        }
        if (data.diabetes && data.diabetes !== 'no') {
            return invalid('SCORE2 ist bei Diabetes nicht anzuwenden.');
        }
        if (data.ascvd && data.ascvd.length) {
            return invalid('SCORE2 ist bei manifester ASCVD nicht anzuwenden.');
        }
        if (lipidTreatmentIsDocumented(data)) {
            return invalid('SCORE2 darf nicht mit Lipidwerten unter laufender lipidsenkender Therapie neu berechnet oder erneut beurteilt werden. Verwenden Sie dokumentierte unbehandelte Ausgangswerte bzw. die vor Therapiebeginn festgelegte Risikokategorie.');
        }

        const tc = data.cholTotal * MGDL_TO_MMOL;
        const hdl = data.cholHdl * MGDL_TO_MMOL;
        if (!(tc > 0 && hdl > 0 && hdl < tc) || !(data.sbp >= 70 && data.sbp <= 260)) {
            return invalid('Mindestens ein Eingabewert liegt außerhalb eines plausiblen Bereichs.');
        }

        const cage = (data.age - 60) / 5;
        const smoke = currentSmoker(data.smoking);
        const csbp = (data.sbp - 120) / 20;
        const ctchol = tc - 6;
        const chdl = (hdl - 1.3) / 0.5;

        const c = data.sex === 'male' ? {
            age: 0.3742, smoke: 0.6012, sbp: 0.2777, tc: 0.1458, hdl: -0.2698,
            ageSmoke: -0.0755, ageSbp: -0.0255, ageTc: -0.0281, ageHdl: 0.0426,
            baseline: 0.9605
        } : {
            age: 0.4648, smoke: 0.7744, sbp: 0.3131, tc: 0.1002, hdl: -0.2606,
            ageSmoke: -0.1088, ageSbp: -0.0277, ageTc: -0.0226, ageHdl: 0.0613,
            baseline: 0.9776
        };

        const lp = c.age * cage + c.smoke * smoke + c.sbp * csbp + c.tc * ctchol + c.hdl * chdl
            + c.ageSmoke * cage * smoke + c.ageSbp * cage * csbp
            + c.ageTc * cage * ctchol + c.ageHdl * cage * chdl;

        const uncalibrated = 1 - Math.pow(c.baseline, Math.exp(lp));
        const calibrated = recalibrate(uncalibrated, data.sex, 'score2');
        if (!Number.isFinite(calibrated)) return invalid('Numerischer Fehler bei der SCORE2-Berechnung.');

        const score = calibrated * 100;
        const displayedScore = displayedRisk(score, [2, 10, 20]);
        const category = scoreCategory2025(score);
        return {
            valid: true,
            model: 'SCORE2',
            region: REGION,
            score: displayedScore,
            rawScore: score,
            category: category.cat,
            categoryDe: category.label,
            details: `SCORE2: ${displayedScore}% 10-Jahres-Risiko für fatale oder nicht-fatale kardiovaskuläre Ereignisse; Deutschland = moderate Risikoregion.`,
            source: 'SCORE2 Working Group, Eur Heart J 2021; published coefficients and moderate-region recalibration.'
        };
    }

    function calculateSCORE2OP(data) {
        const required = [
            { key: 'age', label: 'Alter' },
            { key: 'sex', label: 'Geschlecht' },
            { key: 'cholTotal', label: 'Gesamtcholesterin' },
            { key: 'cholHdl', label: 'HDL-Cholesterin' },
            { key: 'sbp', label: 'systolischer Blutdruck' },
            { key: 'smoking', label: 'Raucherstatus' }
        ];
        const missingVars = missing(data, required);
        if (missingVars.length) return invalid('Pflichtvariablen für SCORE2-OP fehlen.', missingVars);
        if (!validateSex(data.sex)) return invalid('Geschlecht muss als männlich oder weiblich angegeben werden.', ['Geschlecht']);
        if (!isFiniteNumber(data.age) || data.age < 70 || data.age > 89) {
            return invalid('Alter außerhalb des validierten SCORE2-OP-Bereichs (70–89 Jahre).');
        }
        if (data.diabetes && data.diabetes !== 'no') {
            return invalid('SCORE2-OP wird in dieser App nicht als Ersatzscore bei Diabetes verwendet.');
        }
        if (data.ascvd && data.ascvd.length) return invalid('SCORE2-OP ist bei manifester ASCVD nicht anzuwenden.');
        if (lipidTreatmentIsDocumented(data)) {
            return invalid('SCORE2-OP darf nicht mit Lipidwerten unter laufender lipidsenkender Therapie neu berechnet oder erneut beurteilt werden. Verwenden Sie dokumentierte unbehandelte Ausgangswerte bzw. die vor Therapiebeginn festgelegte Risikokategorie.');
        }

        const tc = data.cholTotal * MGDL_TO_MMOL;
        const hdl = data.cholHdl * MGDL_TO_MMOL;
        if (!(tc > 0 && hdl > 0 && hdl < tc) || !(data.sbp >= 70 && data.sbp <= 260)) {
            return invalid('Mindestens ein Eingabewert liegt außerhalb eines plausiblen Bereichs.');
        }

        const ageTerm = data.age - 73;
        const smoke = currentSmoker(data.smoking);
        const sbpTerm = data.sbp - 150;
        const tcTerm = tc - 6;
        const hdlTerm = hdl - 1.4;

        const c = data.sex === 'male' ? {
            age: 0.0634, smoke: 0.3524, sbp: 0.0094, tc: 0.0850, hdl: -0.3564,
            ageSmoke: -0.0247, ageSbp: -0.0005, ageTc: 0.0073, ageHdl: 0.0091,
            baseline: 0.7576, meanLp: 0.0929
        } : {
            age: 0.0789, smoke: 0.4921, sbp: 0.0102, tc: 0.0605, hdl: -0.3040,
            ageSmoke: -0.0255, ageSbp: -0.0004, ageTc: -0.0009, ageHdl: 0.0154,
            baseline: 0.8082, meanLp: 0.2290
        };

        const lp = c.age * ageTerm + c.smoke * smoke + c.sbp * sbpTerm + c.tc * tcTerm + c.hdl * hdlTerm
            + c.ageSmoke * ageTerm * smoke + c.ageSbp * ageTerm * sbpTerm
            + c.ageTc * ageTerm * tcTerm + c.ageHdl * ageTerm * hdlTerm;

        const uncalibrated = 1 - Math.pow(c.baseline, Math.exp(lp - c.meanLp));
        const calibrated = recalibrate(uncalibrated, data.sex, 'score2op');
        if (!Number.isFinite(calibrated)) return invalid('Numerischer Fehler bei der SCORE2-OP-Berechnung.');

        const score = calibrated * 100;
        const displayedScore = displayedRisk(score, [2, 10, 20]);
        const category = scoreCategory2025(score);
        return {
            valid: true,
            model: 'SCORE2-OP',
            region: REGION,
            score: displayedScore,
            rawScore: score,
            category: category.cat,
            categoryDe: category.label,
            details: `SCORE2-OP: ${displayedScore}% 10-Jahres-Risiko; Deutschland = moderate Risikoregion. Bei älteren Menschen zusätzlich Frailty, Lebenserwartung, Polypharmazie und Behandlungsnutzen berücksichtigen.`,
            source: 'SCORE2-OP Working Group, Eur Heart J 2021; moderate-region recalibration.'
        };
    }

    function hba1cPercentToIfcc(percent) {
        return (percent - 2.15) * 10.929;
    }

    function calculateSCORE2Diabetes(data) {
        const required = [
            { key: 'age', label: 'Alter' },
            { key: 'sex', label: 'Geschlecht' },
            { key: 'cholTotal', label: 'Gesamtcholesterin' },
            { key: 'cholHdl', label: 'HDL-Cholesterin' },
            { key: 'sbp', label: 'systolischer Blutdruck' },
            { key: 'smoking', label: 'Raucherstatus' },
            { key: 'egfr', label: 'eGFR' },
            { key: 'dmAgeDiag', label: 'Alter bei Diabetesdiagnose' }
        ];
        const missingVars = missing(data, required);
        const hba1cAvailable = isFiniteNumber(data.hba1c) || isFiniteNumber(data.hba1cMmolMol);
        if (!hba1cAvailable) missingVars.push('HbA1c');
        if (missingVars.length) return invalid('Pflichtvariablen für SCORE2-Diabetes fehlen.', [...new Set(missingVars)]);
        if (!validateSex(data.sex)) return invalid('Geschlecht muss als männlich oder weiblich angegeben werden.', ['Geschlecht']);
        if (data.diabetes !== 'type2') return invalid('SCORE2-Diabetes ist für Typ-2-Diabetes vorgesehen.');
        if (!isFiniteNumber(data.age) || data.age < 40 || data.age > 69) {
            return invalid('SCORE2-Diabetes wird in dieser App nur im leitliniengestützten Altersbereich 40–69 Jahre verwendet.');
        }
        if (data.ascvd && data.ascvd.length) return invalid('SCORE2-Diabetes ist bei manifester ASCVD nicht anzuwenden.');
        if (!(data.egfr > 0) || !(data.dmAgeDiag >= 0 && data.dmAgeDiag <= data.age)) {
            return invalid('eGFR oder Alter bei Diabetesdiagnose ist unplausibel.');
        }

        const tc = data.cholTotal * MGDL_TO_MMOL;
        const hdl = data.cholHdl * MGDL_TO_MMOL;
        const hba1cIfcc = isFiniteNumber(data.hba1cMmolMol)
            ? data.hba1cMmolMol
            : hba1cPercentToIfcc(data.hba1c);
        if (!(tc > 0 && hdl > 0 && hdl < tc) || !(hba1cIfcc > 0) || !(data.sbp >= 70 && data.sbp <= 260)) {
            return invalid('Mindestens ein Eingabewert liegt außerhalb eines plausiblen Bereichs.');
        }

        const cage = (data.age - 60) / 5;
        const smoke = currentSmoker(data.smoking);
        const csbp = (data.sbp - 120) / 20;
        const ctchol = tc - 6;
        const chdl = (hdl - 1.3) / 0.5;
        const cagediab = (data.dmAgeDiag - 50) / 5;
        const chba1c = (hba1cIfcc - 31) / 9.34;
        const clnegfr = (Math.log(data.egfr) - 4.5) / 0.15;

        const c = data.sex === 'male' ? {
            age: 0.5368, smoke: 0.4774, sbp: 0.1322, diabetes: 0.6457,
            tc: 0.1102, hdl: -0.1087, ageSmoke: -0.0672, ageSbp: -0.0268,
            ageDiabetes: -0.0983, ageTc: -0.0181, ageHdl: 0.0095,
            ageDiagnosis: -0.0998, hba1c: 0.0955, lnegfr: -0.0591,
            lnegfr2: 0.0058, ageHba1c: -0.0134, ageLnegfr: 0.0115,
            baseline: 0.9605
        } : {
            age: 0.6624, smoke: 0.6139, sbp: 0.1421, diabetes: 0.8096,
            tc: 0.1127, hdl: -0.1568, ageSmoke: -0.1122, ageSbp: -0.0167,
            ageDiabetes: -0.1272, ageTc: -0.0200, ageHdl: 0.0186,
            ageDiagnosis: -0.1180, hba1c: 0.1173, lnegfr: -0.0640,
            lnegfr2: 0.0062, ageHba1c: -0.0196, ageLnegfr: 0.0169,
            baseline: 0.9776
        };

        const lp = c.age * cage + c.smoke * smoke + c.sbp * csbp + c.diabetes
            + c.tc * ctchol + c.hdl * chdl
            + c.ageSmoke * cage * smoke + c.ageSbp * cage * csbp
            + c.ageDiabetes * cage + c.ageTc * cage * ctchol + c.ageHdl * cage * chdl
            + c.ageDiagnosis * cagediab + c.hba1c * chba1c
            + c.lnegfr * clnegfr + c.lnegfr2 * clnegfr * clnegfr
            + c.ageHba1c * chba1c * cage + c.ageLnegfr * clnegfr * cage;

        const uncalibrated = 1 - Math.pow(c.baseline, Math.exp(lp));
        const calibrated = recalibrate(uncalibrated, data.sex, 'score2');
        if (!Number.isFinite(calibrated)) return invalid('Numerischer Fehler bei der SCORE2-Diabetes-Berechnung.');

        const score = calibrated * 100;
        const displayedScore = displayedRisk(score, [5, 10, 20]);
        const category = score2DiabetesCategory(score);
        return {
            valid: true,
            model: 'SCORE2-Diabetes',
            region: REGION,
            score: displayedScore,
            rawScore: score,
            category: category.cat,
            categoryDe: category.label,
            hba1cIfcc: Number(hba1cIfcc.toFixed(1)),
            details: `SCORE2-Diabetes: ${displayedScore}% 10-Jahres-Risiko bei Typ-2-Diabetes; Deutschland = moderate Risikoregion.`,
            source: 'SCORE2-Diabetes Working Group, Eur Heart J 2023; Supplementary Methods Table 1.'
        };
    }

    return {
        VERSION,
        REGION,
        calculateSCORE2,
        calculateSCORE2OP,
        calculateSCORE2Diabetes,
        categorizeSCORE2Risk: scoreCategory2025,
        categorizeSCORE2DiabetesRisk: score2DiabetesCategory,
        hba1cPercentToIfcc
    };
})();
