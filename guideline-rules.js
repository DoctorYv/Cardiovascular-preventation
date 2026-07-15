/**
 * Guideline decision rules — reviewed prototype v0.4.0
 * ESC prevention 2021, ESC diabetes 2023, ESC hypertension 2024,
 * ESC/EAS dyslipidaemia focused update 2025.
 *
 * This is a transparent review prototype, not a licensed/validated medical device.
 */

const GuidelineRules = (() => {
    'use strict';

    const VERSION = '0.4.0-review';
    const isNumber = value => typeof value === 'number' && Number.isFinite(value);

    function basePath(overrides) {
        return Object.assign({
            id: 'incomplete',
            name: 'Beurteilung unvollständig',
            reason: 'Für die Pfadauswahl fehlen wesentliche Angaben.',
            scoreApplicable: false,
            calculator: 'Keine Berechnung',
            riskCategory: 'INCOMPLETE',
            minimumRiskCategory: null,
            missingVars: [],
            notes: []
        }, overrides);
    }

    function confirmedUntreatedLdl(data) {
        if (isNumber(data.ldlUntreated)) return data.ldlUntreated;
        if (data.lipidNone === true && isNumber(data.cholLdl)) return data.cholLdl;
        return null;
    }

    function hasCurrentLipidTherapy(data) {
        const other = Array.isArray(data.lipidOther) ? data.lipidOther : [];
        return data.lipidNone === false || Boolean(data.statinType) || other.length > 0;
    }

    function validateInputConsistency(data) {
        const errors = [];
        const warnings = [];
        const addError = (field, message) => errors.push({ field, message });
        const addWarning = (field, message) => warnings.push({ field, message });

        if (isNumber(data.age) && (data.age < 18 || data.age > 110)) addError('age', 'Alter muss zwischen 18 und 110 Jahren liegen.');
        if (data.diabetes && data.diabetes !== 'no' && isNumber(data.dmAgeDiag) && isNumber(data.age) && data.dmAgeDiag > data.age) addError('dm-age-diag', 'Das Alter bei Diabetesdiagnose darf nicht höher als das aktuelle Alter sein.');
        if (data.diabetes && data.diabetes !== 'no' && isNumber(data.dmAgeDiag) && data.dmAgeDiag < 0) addError('dm-age-diag', 'Das Alter bei Diabetesdiagnose darf nicht negativ sein.');
        if (data.smoking === 'former' && isNumber(data.quitYears) && isNumber(data.age) && data.quitYears > data.age) addError('quit-years', 'Jahre seit Rauchstopp dürfen das aktuelle Alter nicht überschreiten.');
        if (isNumber(data.packYears) && data.packYears < 0) addError('pack-years', 'Pack-Years dürfen nicht negativ sein.');

        if (isNumber(data.height) && (data.height < 100 || data.height > 250)) addError('height', 'Größe außerhalb des unterstützten Bereichs 100–250 cm.');
        if (isNumber(data.weight) && (data.weight < 30 || data.weight > 300)) addError('weight', 'Gewicht außerhalb des unterstützten Bereichs 30–300 kg.');

        if (isNumber(data.sbp) && (data.sbp < 70 || data.sbp > 260)) addError('sbp', 'Systolischer Blutdruck außerhalb des plausiblen Bereichs 70–260 mmHg.');
        if (isNumber(data.dbp) && (data.dbp < 40 || data.dbp > 150)) addError('dbp', 'Diastolischer Blutdruck außerhalb des plausiblen Bereichs 40–150 mmHg.');
        if (isNumber(data.sbp) && isNumber(data.dbp) && data.dbp >= data.sbp) addError('dbp', 'Der diastolische Blutdruck muss unter dem systolischen Blutdruck liegen.');

        if (isNumber(data.cholTotal) && data.cholTotal <= 0) addError('chol-total', 'Gesamtcholesterin muss positiv sein.');
        if (isNumber(data.cholHdl) && data.cholHdl <= 0) addError('chol-hdl', 'HDL-Cholesterin muss positiv sein.');
        if (isNumber(data.cholLdl) && data.cholLdl < 0) addError('chol-ldl', 'LDL-Cholesterin darf nicht negativ sein.');
        if (isNumber(data.cholTotal) && isNumber(data.cholHdl) && data.cholHdl >= data.cholTotal) addError('chol-hdl', 'HDL-Cholesterin muss unter dem Gesamtcholesterin liegen.');
        if (isNumber(data.cholTotal) && isNumber(data.cholLdl) && data.cholLdl > data.cholTotal) addError('chol-ldl', 'LDL-Cholesterin darf das Gesamtcholesterin nicht überschreiten.');
        if (isNumber(data.cholTotal) && isNumber(data.cholLdl) && isNumber(data.cholHdl) && data.cholLdl + data.cholHdl > data.cholTotal * 1.05) addWarning('chol-ldl', 'LDL-C plus HDL-C liegt deutlich über dem Gesamtcholesterin; Einheiten und Laborwerte prüfen.');
        if (isNumber(data.triglycerides) && data.triglycerides < 0) addError('triglycerides', 'Triglyceride dürfen nicht negativ sein.');
        if (isNumber(data.ldlUntreated) && data.ldlUntreated <= 0) addError('ldl-untreated', 'Unbehandeltes LDL-C muss positiv sein.');

        if (isNumber(data.egfr) && (data.egfr <= 0 || data.egfr > 150)) addError('egfr', 'eGFR außerhalb des unterstützten Bereichs >0 bis 150 mL/min/1,73 m².');
        if (isNumber(data.acr) && data.acr < 0) addError('acr', 'Albumin-Kreatinin-Ratio darf nicht negativ sein.');
        if (data.diabetes && data.diabetes !== 'no' && isNumber(data.hba1c) && (data.hba1c < 3 || data.hba1c > 20)) addError('hba1c', 'HbA1c außerhalb des unterstützten Bereichs 3–20 %.');

        if (data.lipidNone === true && hasCurrentLipidTherapy(data)) addError('lipid-none', '„Keine lipidsenkende Therapie“ widerspricht den ausgewählten Lipidsenkern.');
        if (Array.isArray(data.lipidOther) && data.lipidOther.includes('pcsk9') && data.lipidOther.includes('inclisiran')) addError('lipid-none', 'PCSK9-Antikörper und Inclisiran dürfen nicht gleichzeitig als aktuelle Therapie ausgewählt werden.');
        if (data.recurrentAscvd2yMaxTherapy && !(Array.isArray(data.ascvd) && data.ascvd.length > 0)) addError('recurrent-ascvd-2y', 'Das Rezidivereignis-Kriterium darf nur bei dokumentierter manifester ASCVD markiert werden.');
        if (data.diabetes === 'no' && (isNumber(data.dmAgeDiag) || isNumber(data.hba1c) || (Array.isArray(data.dmOrgans) && data.dmOrgans.length))) addWarning('dm-status', 'Diabetes-spezifische Angaben sind vorhanden, obwohl „Kein Diabetes“ gewählt wurde; diese Angaben werden ignoriert.');
        if (data.smoking !== 'former' && isNumber(data.quitYears)) addWarning('quit-years', 'Jahre seit Rauchstopp werden nur bei ehemaligem Rauchen berücksichtigt.');
        if (isNumber(data.ldlUntreated) && isNumber(data.cholLdl) && data.lipidNone === true && Math.abs(data.ldlUntreated - data.cholLdl) > 1) addWarning('ldl-untreated', 'Bei „keine Therapie“ unterscheiden sich aktuelles und unbehandeltes LDL-C; Eingabe prüfen.');

        return { valid: errors.length === 0, errors, warnings };
    }

    // Additional major factors used only for the FH risk-category rule.
    // The LDL elevation that defines FH is deliberately not counted again.
    function fhAdditionalMajorRiskFactors(data) {
        const factors = [];
        if (data.smoking === 'current') factors.push('aktives Rauchen');
        if ((isNumber(data.sbp) && data.sbp >= 140) || (isNumber(data.dbp) && data.dbp >= 90) || data.bpMeds) factors.push('Hypertonie');
        if (data.diabetes && data.diabetes !== 'no') factors.push('Diabetes');
        if (isNumber(data.egfr) && data.egfr < 60) factors.push('CKD/eGFR <60');
        return factors;
    }

    // Operationalized major risk factors for the 2025 diabetes categories.
    // The app shows the counted factors transparently; borderline cases remain
    // physician decisions rather than hidden automatic assumptions.
    function diabetesMajorRiskFactors(data) {
        const factors = [];
        if (isNumber(data.age) && data.age >= 50) factors.push('Alter ≥50 Jahre');
        if (data.smoking === 'current') factors.push('aktives Rauchen');
        if ((isNumber(data.sbp) && data.sbp >= 140) || (isNumber(data.dbp) && data.dbp >= 90) || data.bpMeds) factors.push('Hypertonie');
        if (isNumber(data.bmi) && data.bmi >= 30) factors.push('Adipositas (BMI ≥30)');
        const untreatedLdl = confirmedUntreatedLdl(data);
        if ((isNumber(untreatedLdl) && untreatedLdl >= 100)
            || (isNumber(data.cholTotal) && data.cholTotal >= 200)
            || hasCurrentLipidTherapy(data)) factors.push('Dyslipidämie/lipidsenkende Therapie');
        return factors;
    }

    function hasDiabetesTargetOrganDamage(data) {
        const organs = Array.isArray(data.dmOrgans) ? data.dmOrgans : [];
        return organs.length > 0
            || (isNumber(data.acr) && data.acr >= 30);
    }

    function calculateDLCN(data) {
        let points = 0;
        const reasons = [];
        const limitations = [];
        const clues = Array.isArray(data.fhClues) ? data.fhClues : [];

        // Family history — only the highest applicable family-history item counts.
        let familyPoints = 0;
        let familyReason = null;
        if (clues.includes('fh_rel_xanthoma') || clues.includes('fh_child_ldl')) {
            familyPoints = 2;
            familyReason = 'Verwandter 1. Grades mit Sehnenxanthomen/Arcus oder Kind <18 Jahre mit LDL-C >95. Perzentile (+2)';
        } else if (clues.includes('fh_rel_ascvd') || clues.includes('fh_rel_ldl')) {
            familyPoints = 1;
            familyReason = 'Verwandter 1. Grades mit vorzeitiger Gefäßerkrankung oder LDL-C >95. Perzentile (+1)';
        }
        points += familyPoints;
        if (familyReason) reasons.push(familyReason);
        if (clues.includes('fh_known') && familyPoints === 0) {
            limitations.push('„Bekannte FH in der Familie“ wurde ohne genauere DLCN-qualifizierende Angabe nicht automatisch bepunktet.');
        }

        // Personal premature vascular history — use the highest applicable item, do not add both.
        if (clues.includes('fh_self_premature')) {
            points += 2;
            reasons.push('Eigene vorzeitige koronare Herzkrankheit (+2)');
        } else if (clues.includes('fh_self_cerebral')) {
            points += 1;
            reasons.push('Eigene vorzeitige zerebrale oder periphere Gefäßerkrankung (+1)');
        }

        if (clues.includes('fh_xanthoma')) {
            points += 6;
            reasons.push('Sehnenxanthome beim Patienten (+6)');
        }
        if (clues.includes('fh_arcus')) {
            points += 4;
            reasons.push('Arcus cornealis vor dem 45. Lebensjahr (+4)');
        }

        const ldl = confirmedUntreatedLdl(data);
        if (ldl !== null) {
            if (ldl >= 325) {
                points += 8;
                reasons.push(`Unbehandeltes LDL-C ≥325 mg/dL (${ldl} mg/dL) (+8)`);
            } else if (ldl >= 251) {
                points += 5;
                reasons.push(`Unbehandeltes LDL-C 251–324 mg/dL (${ldl} mg/dL) (+5)`);
            } else if (ldl >= 191) {
                points += 3;
                reasons.push(`Unbehandeltes LDL-C 191–250 mg/dL (${ldl} mg/dL) (+3)`);
            } else if (ldl >= 155) {
                points += 1;
                reasons.push(`Unbehandeltes LDL-C 155–190 mg/dL (${ldl} mg/dL) (+1)`);
            }
        }

        if (clues.includes('fh_mutation')) {
            points += 8;
            reasons.push('Pathogene LDLR/APOB/PCSK9-Mutation (+8)');
        }

        let category = 'UNLIKELY';
        let categoryDe = 'FH unwahrscheinlich (<3 Punkte)';
        if (points > 8) {
            category = 'DEFINITE';
            categoryDe = 'Definite FH (>8 Punkte)';
        } else if (points >= 6) {
            category = 'PROBABLE';
            categoryDe = 'Wahrscheinliche FH (6–8 Punkte)';
        } else if (points >= 3) {
            category = 'POSSIBLE';
            categoryDe = 'Mögliche FH (3–5 Punkte)';
        }

        if (!isNumber(data.ldlUntreated) && data.lipidNone !== true) {
            limitations.push('Unbehandeltes LDL-C fehlt; der LDL-Anteil des DLCN-Scores ist nicht sicher beurteilbar.');
        }
        if (data.fhStatus === 'unknown') limitations.push('Familienanamnese nicht vollständig erhoben.');

        return { points, category, categoryDe, reasons, limitations };
    }

    function determinePathway(data) {
        const ascvd = Array.isArray(data.ascvd) ? data.ascvd : [];
        if (ascvd.length > 0) {
            return basePath({
                id: 'secondary',
                name: 'Sekundärprävention (manifeste ASCVD)',
                reason: 'Eine manifeste atherosklerotische kardiovaskuläre Erkrankung ist angegeben. Ein Primärpräventionsscore ist nicht erforderlich.',
                calculator: 'Kein SCORE2 — direkte Sekundärpräventionsklassifikation',
                riskCategory: 'VERY_HIGH'
            });
        }

        // CKD direct categories. Chronizität still needs clinical confirmation.
        if (isNumber(data.egfr) && data.egfr < 30) {
            return basePath({
                id: 'ckd_severe',
                name: 'Schwere Nierenfunktionsstörung / CKD-Signal',
                reason: 'eGFR <30 mL/min/1,73 m² führt bei bestätigter CKD zur direkten Sehr-Hochrisiko-Klassifikation.',
                calculator: 'Direktklassifikation bei bestätigter schwerer CKD',
                riskCategory: 'VERY_HIGH',
                notes: ['Ein einzelner eGFR-Wert allein beweist noch keine chronische Nierenerkrankung.']
            });
        }

        // Diabetes direct very-high-risk categories from the 2025 lipid update.
        if (data.diabetes && data.diabetes !== 'no') {
            const dmFactors = diabetesMajorRiskFactors(data);
            const earlyLongT1 = data.diabetes === 'type1' && isNumber(data.dmDuration) && data.dmDuration > 20;
            if (hasDiabetesTargetOrganDamage(data) || dmFactors.length >= 3 || earlyLongT1) {
                const reasons = [];
                if (hasDiabetesTargetOrganDamage(data)) reasons.push('dokumentierter Zielorganschaden');
                if (dmFactors.length >= 3) reasons.push(`mindestens drei Hauptrisikofaktoren (${dmFactors.join(', ')})`);
                if (earlyLongT1) reasons.push('früh begonnener Typ-1-Diabetes mit Dauer >20 Jahren');
                return basePath({
                    id: 'dm_very_high',
                    name: 'Diabetes — direkte Sehr-Hochrisiko-Klassifikation',
                    reason: `Diabetes mit ${reasons.join(' bzw. ')}.`,
                    calculator: 'Direktklassifikation bei Diabetes',
                    riskCategory: 'VERY_HIGH'
                });
            }
        }

        const fh = calculateDLCN(data);
        if (fh.category === 'DEFINITE' || fh.category === 'PROBABLE') {
            const additionalFactors = fhAdditionalMajorRiskFactors(data);
            return basePath({
                id: 'fh_pathway',
                name: 'Familiäre Hypercholesterinämie (DLCN)',
                reason: `${fh.categoryDe}. ${additionalFactors.length ? `Zusätzlicher Hauptrisikofaktor: ${additionalFactors.join(', ')}.` : 'Kein zusätzlicher Hauptrisikofaktor dokumentiert.'}`,
                calculator: 'DLCN-basierte Direktklassifikation',
                riskCategory: additionalFactors.length ? 'VERY_HIGH' : 'HIGH'
            });
        }

        const untreatedLdl = confirmedUntreatedLdl(data);
        if ((!data.diabetes || data.diabetes === 'no') && ((isNumber(data.cholTotal) && data.cholTotal >= 310)
            || (isNumber(untreatedLdl) && untreatedLdl >= 190)
            || (isNumber(data.sbp) && data.sbp >= 180)
            || (isNumber(data.dbp) && data.dbp >= 110))) {
            return basePath({
                id: 'single_high_risk',
                name: 'Ausgeprägter einzelner Risikofaktor',
                reason: 'Ein deutlich ausgeprägter Einzelrisikofaktor liegt vor (z. B. unbehandeltes LDL-C ≥190 mg/dL, Gesamtcholesterin ≥310 mg/dL oder Blutdruck ≥180/110 mmHg).',
                calculator: 'Direktklassifikation — SCORE2 nicht entscheidungsführend',
                riskCategory: 'HIGH'
            });
        }

        if (data.diabetes && data.diabetes !== 'no') {
            const dmFactors = diabetesMajorRiskFactors(data);
            const durationHigh = isNumber(data.dmDuration) && data.dmDuration >= 10;
            const highFloor = durationHigh || dmFactors.length >= 1 || (isNumber(data.egfr) && data.egfr >= 30 && data.egfr < 60);

            if (data.diabetes === 'type2' && isNumber(data.age) && data.age >= 40 && data.age <= 69) {
                const required = [
                    ['sex', 'Geschlecht'], ['cholTotal', 'Gesamtcholesterin'], ['cholHdl', 'HDL-Cholesterin'],
                    ['sbp', 'systolischer Blutdruck'], ['smoking', 'Raucherstatus'], ['egfr', 'eGFR'],
                    ['dmAgeDiag', 'Alter bei Diabetesdiagnose'], ['hba1c', 'HbA1c']
                ];
                const missingVars = required
                    .filter(([key]) => data[key] === null || data[key] === undefined || data[key] === '')
                    .map(([, label]) => label);
                const notes = [];
                if (durationHigh) notes.push('Diabetesdauer ≥10 Jahre: mindestens Hochrisiko nach krankheitsbasierter Kategorie.');
                if (dmFactors.length) notes.push(`Zusätzliche Risikofaktoren: ${dmFactors.join(', ')}.`);
                return basePath({
                    id: missingVars.length ? 'dm_incomplete' : 'score2_dm',
                    name: missingVars.length ? 'Typ-2-Diabetes — partielle Beurteilung' : 'Primärprävention: SCORE2-Diabetes',
                    reason: missingVars.length
                        ? 'SCORE2-Diabetes kann ohne alle Pflichtvariablen nicht berechnet werden. Gewöhnlicher SCORE2 wird nicht als Ersatz verwendet.'
                        : 'Typ-2-Diabetes, Alter 40–69 Jahre, keine manifeste ASCVD und keine direkte Sehr-Hochrisiko-Konstellation.',
                    scoreApplicable: missingVars.length === 0,
                    calculator: missingVars.length ? 'SCORE2-Diabetes nicht berechenbar' : 'SCORE2-Diabetes — Deutschland/moderate Region',
                    riskCategory: missingVars.length ? (highFloor ? 'HIGH' : 'INCOMPLETE') : 'CALCULATED',
                    minimumRiskCategory: highFloor ? 'HIGH' : null,
                    missingVars,
                    notes
                });
            }

            const duration = data.dmDuration;
            const youngLowBurden = ((data.diabetes === 'type1' && isNumber(data.age) && data.age < 35)
                || (data.diabetes === 'type2' && isNumber(data.age) && data.age < 50))
                && isNumber(duration) && duration < 10 && dmFactors.length === 0;
            return basePath({
                id: 'dm_disease_based',
                name: 'Diabetes — krankheitsbasierte Risikoklassifikation',
                reason: youngLowBurden
                    ? 'Junger Patient mit Diabetesdauer <10 Jahren und ohne dokumentierte zusätzliche Hauptrisikofaktoren.'
                    : 'Diabetes außerhalb des SCORE2-Diabetes-Einsatzbereichs oder anderer Diabetestyp; krankheitsbasierte Einordnung statt fiktiver Scoreberechnung.',
                calculator: 'Kein SCORE2-Diabetes; krankheitsbasierte Einordnung',
                riskCategory: youngLowBurden ? 'MODERATE' : 'HIGH',
                notes: dmFactors.length ? [`Dokumentierte zusätzliche Risikofaktoren: ${dmFactors.join(', ')}.`] : []
            });
        }

        if (isNumber(data.egfr) && data.egfr >= 30 && data.egfr < 60) {
            return basePath({
                id: 'ckd_moderate',
                name: 'Moderate Nierenfunktionsstörung / CKD-Signal',
                reason: 'eGFR 30–59 mL/min/1,73 m² entspricht bei bestätigter CKD einer direkten Hochrisiko-Klassifikation.',
                calculator: 'Direktklassifikation bei bestätigter moderater CKD',
                riskCategory: 'HIGH',
                notes: ['Ein einzelner eGFR-Wert allein beweist noch keine CKD.']
            });
        }

        if (data.ckdKnown && !isNumber(data.egfr)) {
            return basePath({
                id: 'ckd_incomplete',
                name: 'Bekannte CKD — Daten unvollständig',
                reason: 'Eine CKD ist angegeben, aber eGFR fehlt. Eine sichere Risikokategorie und ein LDL-Ziel werden nicht erzwungen.',
                calculator: 'Keine sichere Klassifikation',
                riskCategory: 'INCOMPLETE',
                missingVars: ['eGFR']
            });
        }

        if (!isNumber(data.age)) {
            return basePath({
                id: 'incomplete',
                name: 'Grunddaten fehlen',
                reason: 'Ohne Alter kann kein altersabhängiger Präventionspfad gewählt werden.',
                missingVars: ['Alter']
            });
        }

        if (data.age < 40) {
            return basePath({
                id: 'young_adults',
                name: 'Junge Erwachsene (<40 Jahre)',
                reason: 'SCORE2 ist unter 40 Jahren nicht validiert. Es wird kein fiktives 10-Jahres-Risiko und kein automatischer LDL-Zielwert erzeugt.',
                calculator: 'Kein SCORE2; Lebenszeitrisiko und Risikomodifikatoren beurteilen',
                riskCategory: 'INDIVIDUAL',
                notes: ['FH, unbehandeltes LDL-C, Rauchen, Hypertonie, Diabetes, CKD, Lp(a) und Familienanamnese berücksichtigen.']
            });
        }

        if (hasCurrentLipidTherapy(data)) {
            return basePath({
                id: 'score_blocked_treatment',
                name: 'Primärpräventionsscore unter laufender Lipidtherapie nicht zulässig',
                reason: 'SCORE2/SCORE2-OP sollen nicht mit Lipidwerten unter laufender lipidsenkender Therapie neu berechnet oder zur Re-Klassifikation verwendet werden.',
                calculator: 'Kein neuer SCORE2/SCORE2-OP aus behandelten Lipidwerten',
                riskCategory: 'INCOMPLETE',
                notes: ['Dokumentierte unbehandelte Ausgangswerte bzw. die vor Therapiebeginn festgelegte Risikokategorie verwenden.']
            });
        }

        const requiredScoreVars = [
            ['sex', 'Geschlecht'], ['cholTotal', 'Gesamtcholesterin'], ['cholHdl', 'HDL-Cholesterin'],
            ['sbp', 'systolischer Blutdruck'], ['smoking', 'Raucherstatus']
        ];
        const missingVars = requiredScoreVars
            .filter(([key]) => data[key] === null || data[key] === undefined || data[key] === '')
            .map(([, label]) => label);

        if (data.age <= 69) {
            return basePath({
                id: 'score2',
                name: 'Primärprävention: SCORE2 (40–69 Jahre)',
                reason: 'Keine manifeste ASCVD, kein Diabetes und keine direkt klassifizierende Hochrisikokonstellation dokumentiert.',
                scoreApplicable: missingVars.length === 0,
                calculator: 'SCORE2 — Deutschland/moderate Region',
                riskCategory: missingVars.length ? 'INCOMPLETE' : 'CALCULATED',
                missingVars
            });
        }

        if (data.age <= 89) {
            return basePath({
                id: 'score2_op',
                name: 'Primärprävention: SCORE2-OP (70–89 Jahre)',
                reason: 'Keine manifeste ASCVD, kein Diabetes und keine direkt klassifizierende Hochrisikokonstellation dokumentiert.',
                scoreApplicable: missingVars.length === 0,
                calculator: 'SCORE2-OP — Deutschland/moderate Region',
                riskCategory: missingVars.length ? 'INCOMPLETE' : 'CALCULATED',
                missingVars,
                notes: ['Frailty, Lebenserwartung, Polypharmazie, Verträglichkeit und erwarteten Behandlungsnutzen mitberücksichtigen.']
            });
        }

        return basePath({
            id: 'age_out_of_bounds',
            name: 'Alter außerhalb des validierten Bereichs',
            reason: 'Ab 90 Jahren wird kein SCORE2-/SCORE2-OP-Prozentwert ausgegeben.',
            calculator: 'Keine validierte Scoreberechnung',
            riskCategory: 'INDIVIDUAL'
        });
    }

    function determineLDLTarget(riskCategory, data) {
        const recurrentConfirmed = Boolean(data.recurrentAscvd2yMaxTherapy) && Array.isArray(data.ascvd) && data.ascvd.length > 0;
        const targets = {
            LOW: { targetMgDl: 116, requires50PercentRed: false, name: 'Niedriges Risiko' },
            MODERATE: { targetMgDl: 100, requires50PercentRed: false, name: 'Moderates Risiko' },
            HIGH: { targetMgDl: 70, requires50PercentRed: true, name: 'Hohes Risiko' },
            VERY_HIGH: { targetMgDl: recurrentConfirmed ? 40 : 55, requires50PercentRed: true, name: recurrentConfirmed ? 'Sehr hohes Risiko mit bestätigtem Rezidivereignis' : 'Sehr hohes Risiko' }
        };
        const selected = targets[riskCategory];
        if (!selected) {
            return {
                targetMgDl: null,
                targetMmol: null,
                requires50PercentRed: false,
                categoryNameDe: riskCategory === 'INCOMPLETE' ? 'Risikokategorie unvollständig' : 'Individuelle Beurteilung',
                status: 'NOT_ASSESSABLE',
                note: 'Ohne belastbare Risikokategorie wird kein LDL-C-Zielwert erzwungen.'
            };
        }
        return {
            targetMgDl: selected.targetMgDl,
            targetMmol: Number((selected.targetMgDl / 38.67).toFixed(2)),
            requires50PercentRed: selected.requires50PercentRed,
            categoryNameDe: selected.name,
            status: 'ASSESSABLE',
            note: recurrentConfirmed
                ? 'Ein LDL-C-Ziel <40 mg/dL kann bei einem zweiten vaskulären Ereignis innerhalb von zwei Jahren unter maximal verträglicher statinbasierter Therapie erwogen werden.'
                : null
        };
    }

    function assessBloodPressure(sbp, dbp, isTreated) {
        if (!isNumber(sbp) || !isNumber(dbp)) {
            return { category: 'UNKNOWN', categoryDe: 'Nicht beurteilbar', targetReached: null, recommendation: 'Systolischer und diastolischer Blutdruck erforderlich.' };
        }
        if (sbp >= 180 || dbp >= 110) {
            return {
                category: 'HYPERTENSION_SEVERE',
                categoryDe: 'Ausgeprägte Hypertonie (≥180/110 mmHg)',
                targetReached: false,
                recommendation: 'Messung zeitnah korrekt wiederholen, Symptome und hypertensive Notfallsituation ausschließen; bei Bestätigung dringliche Therapieprüfung. Außerhalb der Praxiswerte durch Heim- oder 24-h-Messung ergänzen, sofern klinisch vertretbar.'
            };
        }
        let category = 'NORMAL';
        let categoryDe = 'Nicht erhöhter Blutdruck (<120/70 mmHg)';
        if (sbp >= 140 || dbp >= 90) {
            category = 'HYPERTENSION';
            categoryDe = 'Hypertonie (≥140/90 mmHg)';
        } else if (sbp >= 120 || dbp >= 70) {
            category = 'ELEVATED';
            categoryDe = 'Erhöhter Blutdruck (120–139/70–89 mmHg)';
        }

        if (isTreated) {
            const targetReached = sbp >= 120 && sbp <= 129 && dbp >= 70 && dbp <= 79;
            let recommendation;
            if (targetReached) {
                recommendation = 'ESC-Zielbereich 120–129/70–79 mmHg erreicht, sofern gut vertragen.';
            } else if (sbp < 120 || dbp < 70) {
                recommendation = 'Wert liegt unter dem üblichen ESC-Zielkorridor; Orthostase, Symptome, Frailty und Verträglichkeit prüfen, nicht automatisch deeskalieren.';
            } else if (sbp >= 140 || dbp >= 90) {
                recommendation = 'Unter Therapie oberhalb der Hypertonieschwelle. Adhärenz, Messqualität, Heim-/24-h-Werte, sekundäre Ursachen und Therapieintensivierung prüfen.';
            } else {
                recommendation = 'Unter Therapie oberhalb des bevorzugten Zielkorridors 120–129/70–79 mmHg. Verträglichkeit, Heim-/24-h-Werte und individuelle Intensivierung prüfen.';
            }
            return { category, categoryDe, targetReached, recommendation };
        }

        let recommendation = 'Regelmäßige Kontrolle und Lebensstilmaßnahmen.';
        if (category === 'ELEVATED') {
            recommendation = 'Erhöhten Praxiswert durch standardisierte Wiederholungsmessungen sowie bevorzugt Heim- oder 24-h-Messung bestätigen. Medikamentöse Behandlung hängt vom Gesamtrisiko und individuellen Kontext ab.';
        } else if (category === 'HYPERTENSION') {
            recommendation = 'Hypertonie durch wiederholte bzw. außerklinische Messungen bestätigen und Gesamtrisiko, Organschäden sowie Therapieindikation beurteilen.';
        }
        return { category, categoryDe, targetReached: null, recommendation };
    }

    return {
        VERSION,
        determinePathway,
        determineLDLTarget,
        calculateDLCN,
        assessBloodPressure,
        validateInputConsistency,
        fhAdditionalMajorRiskFactors,
        diabetesMajorRiskFactors
    };
})();
