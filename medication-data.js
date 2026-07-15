/**
 * Lipid-lowering medication reference and conservative decision support.
 * Reviewed prototype v0.4.0 — expected reductions are population ranges,
 * never guaranteed individual responses.
 */

const MedicationData = (() => {
    'use strict';

    const statinRegimens = {
        atorva_10: { name: 'Atorvastatin 10 mg', intensity: 'MODERATE', expectedReduction: [30, 40] },
        atorva_20: { name: 'Atorvastatin 20 mg', intensity: 'MODERATE', expectedReduction: [35, 45] },
        atorva_40: { name: 'Atorvastatin 40 mg', intensity: 'HIGH', expectedReduction: [45, 55] },
        atorva_80: { name: 'Atorvastatin 80 mg', intensity: 'HIGH', expectedReduction: [50, 60] },
        rosuva_5: { name: 'Rosuvastatin 5 mg', intensity: 'MODERATE', expectedReduction: [35, 45] },
        rosuva_10: { name: 'Rosuvastatin 10 mg', intensity: 'MODERATE', expectedReduction: [40, 50] },
        rosuva_20: { name: 'Rosuvastatin 20 mg', intensity: 'HIGH', expectedReduction: [45, 55] },
        rosuva_40: { name: 'Rosuvastatin 40 mg', intensity: 'HIGH', expectedReduction: [50, 60] },
        simva_10: { name: 'Simvastatin 10 mg', intensity: 'LOW', expectedReduction: [20, 30] },
        simva_20: { name: 'Simvastatin 20 mg', intensity: 'MODERATE', expectedReduction: [25, 35] },
        simva_40: { name: 'Simvastatin 40 mg', intensity: 'MODERATE', expectedReduction: [35, 45] },
        prava_20: { name: 'Pravastatin 20 mg', intensity: 'LOW', expectedReduction: [15, 25] },
        prava_40: { name: 'Pravastatin 40 mg', intensity: 'MODERATE', expectedReduction: [20, 35] },
        fluva_40: { name: 'Fluvastatin 40 mg', intensity: 'LOW', expectedReduction: [20, 30] },
        fluva_80: { name: 'Fluvastatin 80 mg', intensity: 'MODERATE', expectedReduction: [25, 40] },
        pitava_2: { name: 'Pitavastatin 2 mg', intensity: 'MODERATE', expectedReduction: [30, 40] },
        pitava_4: { name: 'Pitavastatin 4 mg', intensity: 'MODERATE', expectedReduction: [35, 45] }
    };

    const nonStatins = {
        ezetimibe: { name: 'Ezetimib 10 mg', expectedReduction: [15, 25] },
        pcsk9: { name: 'PCSK9-Antikörper', expectedReduction: [50, 65] },
        inclisiran: { name: 'Inclisiran', expectedReduction: [45, 55] },
        bempedoic: { name: 'Bempedoesäure', expectedReduction: [15, 25] }
    };

    const isNumber = value => typeof value === 'number' && Number.isFinite(value);

    function therapyDescription(data) {
        const items = [];
        if (data.statinType && statinRegimens[data.statinType]) items.push(statinRegimens[data.statinType].name);
        (data.lipidOther || []).forEach(key => {
            if (nonStatins[key]) items.push(nonStatins[key].name);
        });
        if (!items.length) return data.lipidNone ? 'Keine lipidsenkende Therapie' : 'Therapie nicht eindeutig dokumentiert';
        return items.join(' + ');
    }

    function baseResult(data, warnings, recommendation) {
        return {
            status: 'NOT_ASSESSABLE', targetReached: null, absReached: null, relReached: null,
            relPercentCalc: null, requiredLdlCeiling: null, additionalReductionPercent: null,
            additionalReductionMgDl: null, reductionNeedText: 'Nicht beurteilbar',
            limitingCriterion: null, currentTherapy: therapyDescription(data),
            recommendations: [recommendation], warnings
        };
    }

    function evaluateTherapy(data, target) {
        const recommendations = [];
        const warnings = [];
        const currentLdl = data.cholLdl;
        const untreatedLdl = data.ldlUntreated;

        if (data.adherenceIssue) warnings.push('Adhärenz, Einnahmeweise, Nebenwirkungen und tatsächliche Medikamentenverfügbarkeit vor Eskalation klären.');
        if (data.statinIntolerance) warnings.push('Dokumentierte Statinintoleranz differenzieren: Symptome, CK, zeitlicher Zusammenhang, Rechallenge und maximal verträgliche Dosis prüfen.');
        warnings.push('Vor Arzneimitteländerungen Kontraindikationen, Interaktionen, Schwangerschaft/Schwangerschaftsplanung, Lebererkrankung, Nierenfunktion und sekundäre Dyslipidämieursachen prüfen.');

        if (!target || target.targetMgDl === null || target.status !== 'ASSESSABLE') {
            return baseResult(data, warnings, 'Kein belastbarer LDL-C-Zielwert verfügbar. Zuerst Risikopfad bzw. fehlende Daten klären; keine automatische Therapieempfehlung.');
        }
        if (!isNumber(currentLdl)) {
            return baseResult(data, warnings, 'Aktuelles LDL-C fehlt; Zielwerterreichung und Therapiewirkung nicht beurteilbar.');
        }

        // The absolute target is strict (< target). For calculation/display we use
        // target-0.1 mg/dL as the smallest representable value below the threshold.
        const absoluteCeiling = Math.max(0, target.targetMgDl - 0.1);
        const absReached = currentLdl < target.targetMgDl;
        let relativeCeiling = null;
        let relReached = target.requires50PercentRed ? null : true;
        let relPercentCalc = null;
        if (target.requires50PercentRed && isNumber(untreatedLdl) && untreatedLdl > 0) {
            relativeCeiling = untreatedLdl * 0.5;
            relPercentCalc = ((untreatedLdl - currentLdl) / untreatedLdl) * 100;
            relReached = currentLdl <= relativeCeiling;
        }

        let status;
        let targetReached;
        if (!absReached || relReached === false) {
            status = 'NOT_REACHED';
            targetReached = false;
        } else if (target.requires50PercentRed && relReached === null) {
            status = 'ABSOLUTE_REACHED_RELATIVE_UNKNOWN';
            targetReached = null;
        } else {
            status = 'REACHED';
            targetReached = true;
        }

        let requiredLdlCeiling = absoluteCeiling;
        let limitingCriterion = `absolutes Ziel <${target.targetMgDl} mg/dL`;
        if (relativeCeiling !== null && relativeCeiling < requiredLdlCeiling) {
            requiredLdlCeiling = relativeCeiling;
            limitingCriterion = `≥50%-Reduktion (LDL-C ≤${relativeCeiling.toFixed(1)} mg/dL)`;
        }

        const gap = status === 'NOT_REACHED' ? Math.max(0, currentLdl - requiredLdlCeiling) : 0;
        const additionalReductionPercent = status === 'NOT_REACHED' && currentLdl > 0 ? (gap / currentLdl) * 100 : 0;
        let reductionNeedText = 'Keine zusätzliche Senkung erforderlich';
        if (status === 'NOT_REACHED') {
            if (currentLdl === target.targetMgDl && limitingCriterion.startsWith('absolutes')) {
                reductionNeedText = `LDL-C muss geringfügig unter ${target.targetMgDl} mg/dL liegen`;
            } else {
                reductionNeedText = `ca. ${Math.ceil(additionalReductionPercent)}% bzw. mindestens ${gap.toFixed(gap < 1 ? 1 : 0)} mg/dL bis ${limitingCriterion}`;
            }
        } else if (status === 'ABSOLUTE_REACHED_RELATIVE_UNKNOWN') {
            reductionNeedText = 'Absolutes Ziel erreicht; ≥50%-Kriterium ohne unbehandeltes LDL-C nicht beurteilbar';
        }

        if (status === 'REACHED') {
            recommendations.push('Absolutes LDL-C-Ziel und — sofern erforderlich und beurteilbar — relatives Reduktionsziel erreicht. Therapie bei Verträglichkeit und korrekter Indikation fortführen; Verlaufskontrolle risikoadaptiert.');
        } else if (status === 'ABSOLUTE_REACHED_RELATIVE_UNKNOWN') {
            recommendations.push('Absolutes LDL-C-Ziel erreicht. Das geforderte ≥50%-Reduktionskriterium ist ohne unbehandelten Ausgangswert nicht beurteilbar; nicht als vollständig erreicht dokumentieren.');
        } else {
            recommendations.push(`LDL-C-Ziel nicht erreicht. Erforderlich: ${reductionNeedText}.`);

            const statin = data.statinType ? statinRegimens[data.statinType] : null;
            const others = data.lipidOther || [];
            const hasEzetimibe = others.includes('ezetimibe');
            const hasAdvanced = others.includes('pcsk9') || others.includes('inclisiran');

            if (data.adherenceIssue) recommendations.push('Vor einer Dosis- oder Kombinationsänderung zunächst die dokumentierte Adhärenzfrage bearbeiten.');

            if (!statin && !hasEzetimibe && !hasAdvanced && data.lipidNone) {
                if (target.targetMgDl <= 70) {
                    recommendations.push('Bei hoher/sehr hoher Risikokategorie eine leitliniengerechte Statintherapie in maximal verträglicher Intensität besprechen; bei großer erforderlicher LDL-Senkung kann eine frühe Kombination mit Ezetimib sinnvoll sein.');
                } else {
                    recommendations.push('Ob eine medikamentöse Primärprävention begonnen wird, anhand Gesamtrisiko, unbehandeltem LDL-C, Risikomodifikatoren, erwartbarem absolutem Nutzen, Verträglichkeit und Patientenpräferenz entscheiden — nicht allein wegen einer Labor-Markierung.');
                }
            } else {
                if (statin && statin.intensity !== 'HIGH' && !data.statinIntolerance && target.targetMgDl <= 70) {
                    recommendations.push(`Aktuelle Statinintensität: ${statin.intensity === 'LOW' ? 'niedrig' : 'moderat'} (${statin.expectedReduction[0]}–${statin.expectedReduction[1]}% erwartete populationsmittlere LDL-Senkung). Maximal verträgliche hochintensive Statindosis prüfen.`);
                }
                if (statin && !hasEzetimibe && !data.statinIntolerance) recommendations.push('Wenn das Ziel unter maximal verträglicher Statindosis nicht erreicht wird, Ezetimib als Add-on erwägen.');
                if (data.statinIntolerance && !hasEzetimibe) recommendations.push('Bei bestätigter Statinintoleranz maximal verträgliche/intermittierende Statinstrategie und Ezetimib bzw. andere evidenzbasierte Nicht-Statin-Optionen individuell prüfen.');
                if (hasEzetimibe && target.targetMgDl <= 55 && !hasAdvanced) recommendations.push('Bei sehr hohem Risiko und fortbestehender Zielverfehlung trotz maximal verträglichem Statin plus Ezetimib Indikation, Erstattungsbedingungen und Eignung für weitere Nicht-Statin-Therapie prüfen.');
                if (hasAdvanced && status === 'NOT_REACHED') recommendations.push('Trotz fortgeschrittener Kombinationstherapie besteht Zielverfehlung: Adhärenz, Applikationsintervalle, sekundäre Ursachen und lipidologische Mitbeurteilung prüfen.');
            }
        }

        return {
            status, targetReached, absReached, relReached,
            relPercentCalc: relPercentCalc === null ? null : Number(relPercentCalc.toFixed(1)),
            requiredLdlCeiling: Number(requiredLdlCeiling.toFixed(1)),
            additionalReductionPercent: Number(additionalReductionPercent.toFixed(1)),
            additionalReductionMgDl: Number(gap.toFixed(1)),
            reductionNeedText, limitingCriterion,
            currentTherapy: therapyDescription(data), recommendations, warnings
        };
    }

    return { statinRegimens, nonStatins, evaluateTherapy, therapyDescription };
})();
