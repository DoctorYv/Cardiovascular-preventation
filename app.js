/** Main UI controller — reviewed prototype v0.4.0 */

'use strict';

let lastLipidUnit = 'mgdl';

window.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('patient-form');
    const bpMeds = document.getElementById('bp-meds');
    const smoking = document.getElementById('smoking-status');
    const diabetes = document.getElementById('dm-status');
    const fhStatus = document.getElementById('fh-status');
    const lipidNone = document.getElementById('lipid-none');
    const statinType = document.getElementById('statin-type');

    const syncConditionalSections = () => {
        document.getElementById('bp-meds-detail').classList.toggle('hidden', !bpMeds.checked);
        const smokeValue = smoking.value;
        document.getElementById('smoking-details').classList.toggle('hidden', smokeValue === '' || smokeValue === 'never');
        const former = document.querySelector('.id-former-only');
        if (former) former.classList.toggle('hidden', smokeValue !== 'former');
        document.getElementById('dm-details').classList.toggle('hidden', diabetes.value === 'no');
        document.getElementById('fh-clues').classList.toggle('hidden', fhStatus.value !== 'positive');
        document.getElementById('lipid-drugs').classList.toggle('hidden', lipidNone.checked);
    };

    [bpMeds, smoking, diabetes, fhStatus].forEach(el => {
        el.addEventListener('change', () => {
            syncConditionalSections();
            triggerCalculation();
        });
    });

    lipidNone.addEventListener('change', () => {
        if (lipidNone.checked) {
            statinType.value = '';
            document.querySelectorAll('.lipid-cb').forEach(cb => { cb.checked = false; });
        }
        syncConditionalSections();
        triggerCalculation();
    });

    statinType.addEventListener('change', () => {
        if (statinType.value) lipidNone.checked = false;
        syncConditionalSections();
        triggerCalculation();
    });

    document.querySelectorAll('.lipid-cb').forEach(cb => {
        cb.addEventListener('change', () => {
            if (cb.checked) lipidNone.checked = false;
            syncConditionalSections();
        });
    });


    document.querySelectorAll('.ascvd-cb').forEach(cb => {
        cb.addEventListener('change', () => {
            if (!document.querySelector('.ascvd-cb:checked')) {
                document.getElementById('recurrent-ascvd-2y').checked = false;
            }
            triggerCalculation();
        });
    });

    form.addEventListener('input', triggerCalculation);
    form.addEventListener('change', triggerCalculation);

    document.querySelectorAll('input[name="lipid-unit"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const newUnit = document.querySelector('input[name="lipid-unit"]:checked').value;
            convertVisibleLipidUnits(lastLipidUnit, newUnit);
            lastLipidUnit = newUnit;
            updateUnitLabels(newUnit);
            triggerCalculation();
        });
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
        if (!window.confirm('Alle eingegebenen Patientendaten löschen?')) return;
        form.reset();
        lastLipidUnit = 'mgdl';
        updateUnitLabels('mgdl');
        syncConditionalSections();
        triggerCalculation();
    });

    document.getElementById('btn-load-demo').addEventListener('click', loadDemoCase);
    document.getElementById('btn-theme-toggle').addEventListener('click', toggleTheme);
    document.getElementById('doc-mode-select').addEventListener('change', triggerCalculation);
    document.getElementById('btn-copy-doc').addEventListener('click', copyDocumentation);

    if (localStorage.getItem('cpa-theme') === 'dark') document.body.classList.add('dark-mode');
    syncConditionalSections();
    updateUnitLabels(lastLipidUnit);
    triggerCalculation();
});

function numberValue(id) {
    const el = document.getElementById(id);
    if (!el || el.value.trim() === '') return null;
    const value = Number(el.value);
    return Number.isFinite(value) ? value : null;
}

function checkedValues(className) {
    return Array.from(document.querySelectorAll(`.${className}:checked`)).map(el => el.value);
}

function convertVisibleLipidUnits(from, to) {
    if (from === to) return;
    const cholesterolIds = ['chol-total', 'chol-hdl', 'chol-ldl', 'ldl-untreated'];
    const convert = (id, divisor) => {
        const el = document.getElementById(id);
        if (!el || el.value.trim() === '') return;
        const value = Number(el.value);
        if (!Number.isFinite(value)) return;
        el.value = from === 'mgdl'
            ? (value / divisor).toFixed(2)
            : (value * divisor).toFixed(1);
    };
    cholesterolIds.forEach(id => convert(id, 38.67));
    convert('triglycerides', 88.57);
}

function updateUnitLabels(unit) {
    document.querySelectorAll('.unit-label').forEach(label => {
        label.textContent = unit === 'mmol' ? 'mmol/L' : 'mg/dL';
    });
    updateLipidInputConstraints(unit);
}

function updateLipidInputConstraints(unit) {
    const cholesterol = {
        'chol-total': [50, 1000], 'chol-hdl': [10, 200],
        'chol-ldl': [10, 800], 'ldl-untreated': [10, 800]
    };
    Object.entries(cholesterol).forEach(([id, range]) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.min = unit === 'mmol' ? (range[0] / 38.67).toFixed(2) : String(range[0]);
        el.max = unit === 'mmol' ? (range[1] / 38.67).toFixed(2) : String(range[1]);
        el.step = unit === 'mmol' ? '0.01' : 'any';
    });
    const tg = document.getElementById('triglycerides');
    if (tg) {
        tg.min = unit === 'mmol' ? (20 / 88.57).toFixed(2) : '20';
        tg.max = unit === 'mmol' ? (3000 / 88.57).toFixed(2) : '3000';
        tg.step = unit === 'mmol' ? '0.01' : 'any';
    }
}

function collectFormData() {
    const unit = document.querySelector('input[name="lipid-unit"]:checked').value;
    const cholesterolToMgDl = value => value === null ? null : (unit === 'mmol' ? value * 38.67 : value);
    const triglycerideToMgDl = value => value === null ? null : (unit === 'mmol' ? value * 88.57 : value);

    const age = numberValue('age');
    const dmAgeDiag = numberValue('dm-age-diag');
    const height = numberValue('height');
    const weight = numberValue('weight');
    const tc = cholesterolToMgDl(numberValue('chol-total'));
    const hdl = cholesterolToMgDl(numberValue('chol-hdl'));
    const ldl = cholesterolToMgDl(numberValue('chol-ldl'));
    const untreatedLdl = cholesterolToMgDl(numberValue('ldl-untreated'));
    const egfr = numberValue('egfr');

    const bmi = height && weight ? weight / Math.pow(height / 100, 2) : null;
    document.getElementById('bmi').value = bmi === null ? '' : bmi.toFixed(1);
    document.getElementById('chol-non-hdl').value = tc !== null && hdl !== null
        ? displayLipidValue(tc - hdl, unit)
        : '';

    let dmDuration = null;
    if (age !== null && dmAgeDiag !== null && dmAgeDiag <= age) dmDuration = age - dmAgeDiag;
    document.getElementById('dm-duration').value = dmDuration === null ? '' : dmDuration;

    let ckdStage = null;
    if (egfr !== null) {
        if (egfr < 15) ckdStage = 'G5';
        else if (egfr < 30) ckdStage = 'G4';
        else if (egfr < 45) ckdStage = 'G3b';
        else if (egfr < 60) ckdStage = 'G3a';
        else if (egfr < 90) ckdStage = 'G2';
        else ckdStage = 'G1';
    }
    document.getElementById('ckd-stage').value = ckdStage || '';

    return {
        age,
        sex: document.getElementById('sex').value || null,
        height,
        weight,
        bmi,
        waist: numberValue('waist'),
        sbp: numberValue('sbp'),
        dbp: numberValue('dbp'),
        bpMeds: document.getElementById('bp-meds').checked,
        bpMedsText: document.getElementById('bp-meds-text').value.trim(),
        smoking: document.getElementById('smoking-status').value || null,
        packYears: numberValue('pack-years'),
        quitYears: numberValue('quit-years'),
        cholTotal: roundOrNull(tc),
        cholHdl: roundOrNull(hdl),
        cholLdl: roundOrNull(ldl),
        ldlUntreated: roundOrNull(untreatedLdl),
        triglycerides: roundOrNull(triglycerideToMgDl(numberValue('triglycerides'))),
        lpa: numberValue('lpa'),
        lpaUnit: document.getElementById('lpa-unit').value,
        apob: numberValue('apob'),
        diabetes: document.getElementById('dm-status').value,
        hba1c: numberValue('hba1c'),
        dmAgeDiag,
        dmDuration,
        dmOrgans: checkedValues('dm-organ'),
        egfr,
        creatinine: numberValue('creatinine'),
        ckdStage,
        acr: numberValue('acr'),
        ckdKnown: document.getElementById('ckd-known').checked,
        ascvd: checkedValues('ascvd-cb'),
        recurrentAscvd2yMaxTherapy: document.getElementById('recurrent-ascvd-2y').checked,
        fhStatus: document.getElementById('fh-status').value,
        fhClues: checkedValues('fh-cb'),
        lipidNone: document.getElementById('lipid-none').checked,
        statinType: document.getElementById('statin-type').value || null,
        lipidOther: checkedValues('lipid-cb'),
        statinIntolerance: document.getElementById('statin-intolerance').checked,
        adherenceIssue: document.getElementById('adherence-issue').checked,
        enteredLipidUnit: unit
    };
}

function roundOrNull(value) {
    return value === null ? null : Number(value.toFixed(2));
}

function displayLipidValue(mgDl, unit) {
    return unit === 'mmol' ? (mgDl / 38.67).toFixed(2) : mgDl.toFixed(0);
}

function triggerCalculation() {
    try {
        const data = collectFormData();
        const consistency = GuidelineRules.validateInputConsistency(data);
        clearFieldValidation();
        applyFieldValidation(consistency);
        const pathway = consistency.valid
            ? GuidelineRules.determinePathway(data)
            : {
                id: 'invalid_input', name: 'Eingaben widersprüchlich oder unplausibel',
                reason: consistency.errors.map(item => item.message).join(' '), scoreApplicable: false,
                calculator: 'Keine Berechnung bis zur Korrektur', riskCategory: 'INCOMPLETE',
                minimumRiskCategory: null, missingVars: consistency.errors.map(item => item.message),
                notes: consistency.warnings.map(item => item.message)
            };
        let riskCalc = null;
        if (pathway.scoreApplicable) {
            if (pathway.id === 'score2') riskCalc = RiskEngines.calculateSCORE2(data);
            if (pathway.id === 'score2_op') riskCalc = RiskEngines.calculateSCORE2OP(data);
            if (pathway.id === 'score2_dm') riskCalc = RiskEngines.calculateSCORE2Diabetes(data);
        }

        let finalRiskCategory = riskCalc && riskCalc.valid ? riskCalc.category : pathway.riskCategory;
        if (pathway.minimumRiskCategory && riskRank(pathway.minimumRiskCategory) > riskRank(finalRiskCategory)) {
            finalRiskCategory = pathway.minimumRiskCategory;
            if (riskCalc && riskCalc.valid) {
                riskCalc.effectiveCategory = finalRiskCategory;
                riskCalc.effectiveCategoryDe = riskLabel(finalRiskCategory);
                riskCalc.details += ` Aufgrund einer direkt klassifizierenden Begleitkonstellation gilt mindestens: ${riskLabel(finalRiskCategory)}.`;
            }
        }
        const ldlTarget = GuidelineRules.determineLDLTarget(finalRiskCategory, data);
        const therapyEval = MedicationData.evaluateTherapy(data, ldlTarget);
        const bpEval = GuidelineRules.assessBloodPressure(data.sbp, data.dbp, data.bpMeds);
        const fhScore = GuidelineRules.calculateDLCN(data);
        const results = { pathway, riskCalc, ldlTarget, therapyEval, bpEval, fhScore };

        updatePathwayUI(pathway);
        updateRiskUI(pathway, riskCalc);
        updateTargetUI(data, ldlTarget, therapyEval);
        updateMiniModulesUI(bpEval, fhScore);
        document.getElementById('doc-output').value = TextTemplates.generate(
            document.getElementById('doc-mode-select').value,
            data,
            results
        );
    } catch (error) {
        console.error(error);
        document.getElementById('pathway-badge').textContent = 'Technischer Fehler';
        document.getElementById('pathway-badge').className = 'badge badge-red';
        document.getElementById('pathway-reason').textContent = `Die Berechnung wurde sicher abgebrochen: ${error.message}`;
    }
}

function clearFieldValidation() {
    document.querySelectorAll('.field-invalid').forEach(el => el.classList.remove('field-invalid'));
}

function applyFieldValidation(consistency) {
    [...consistency.errors, ...consistency.warnings].forEach(item => {
        const el = document.getElementById(item.field);
        if (el) el.classList.add('field-invalid');
    });
}

function updatePathwayUI(pathway) {
    const badge = document.getElementById('pathway-badge');
    badge.textContent = pathway.name;
    badge.className = `badge ${pathway.riskCategory === 'VERY_HIGH' ? 'badge-red' : pathway.riskCategory === 'HIGH' ? 'badge-orange' : 'badge-blue'}`;
    const notes = pathway.notes && pathway.notes.length ? ` Hinweise: ${pathway.notes.join(' ')}` : '';
    document.getElementById('pathway-reason').textContent = pathway.reason + notes;

    const alertBox = document.getElementById('missing-data-alert');
    if (pathway.missingVars && pathway.missingVars.length) {
        document.getElementById('missing-data-text').textContent = pathway.missingVars.join(', ');
        alertBox.classList.remove('hidden');
    } else {
        alertBox.classList.add('hidden');
    }
}

function updateRiskUI(pathway, riskCalc) {
    const badge = document.getElementById('risk-category-badge');
    document.getElementById('calc-used').textContent = pathway.calculator;

    if (riskCalc && riskCalc.valid) {
        document.getElementById('calc-result').textContent = `${riskCalc.score}% (10 Jahre)`;
        const shownCategory = riskCalc.effectiveCategory || riskCalc.category;
        badge.textContent = riskCalc.effectiveCategoryDe || riskCalc.categoryDe;
        badge.className = `badge ${badgeColor(shownCategory)}`;
        document.getElementById('calc-details').textContent = `${riskCalc.details} Quelle: ${riskCalc.source}`;
        return;
    }

    document.getElementById('calc-result').textContent = pathway.riskCategory === 'VERY_HIGH'
        ? 'Direkte Sehr-Hochrisiko-Klassifikation'
        : pathway.riskCategory === 'HIGH'
            ? 'Direkte Hochrisiko-Klassifikation'
            : pathway.riskCategory === 'MODERATE'
                ? 'Direkte moderate Klassifikation'
                : 'Keine Prozentberechnung';
    badge.textContent = riskLabel(pathway.riskCategory);
    badge.className = `badge ${badgeColor(pathway.riskCategory)}`;
    document.getElementById('calc-details').textContent = riskCalc && riskCalc.error
        ? `${riskCalc.error}${riskCalc.missingVars?.length ? ` Fehlend: ${riskCalc.missingVars.join(', ')}.` : ''}`
        : pathway.reason;
}

function updateTargetUI(data, target, therapy) {
    document.getElementById('val-current-ldl').textContent = data.cholLdl === null ? '-' : `${formatNumber(data.cholLdl)} mg/dL`;
    document.getElementById('val-untreated-ldl').textContent = data.ldlUntreated === null ? 'Unbekannt' : `${formatNumber(data.ldlUntreated)} mg/dL`;
    document.getElementById('val-target-ldl').textContent = target.targetMgDl === null
        ? 'Nicht sicher ableitbar'
        : `< ${target.targetMgDl} mg/dL${target.requires50PercentRed ? ' und ≥50% Senkung' : ''}`;

    const badge = document.getElementById('target-reached-badge');
    const reduction = document.getElementById('val-reduction-needed');
    if (therapy.status === 'REACHED') {
        badge.textContent = 'Ziel erreicht';
        badge.className = 'badge badge-green';
        reduction.textContent = 'Keine';
    } else if (therapy.status === 'ABSOLUTE_REACHED_RELATIVE_UNKNOWN') {
        badge.textContent = 'Absolut erreicht; relativ unklar';
        badge.className = 'badge badge-yellow';
        reduction.textContent = '≥50%-Kriterium ohne Ausgangs-LDL nicht beurteilbar';
    } else if (therapy.status === 'NOT_REACHED') {
        badge.textContent = 'Ziel nicht erreicht';
        badge.className = 'badge badge-red';
        reduction.textContent = therapy.reductionNeedText;
    } else {
        badge.textContent = 'Nicht beurteilbar';
        badge.className = 'badge badge-gray';
        reduction.textContent = 'Daten oder belastbare Risikokategorie fehlen';
    }

    const list = document.getElementById('therapy-recommendations-list');
    list.innerHTML = '';
    therapy.recommendations.forEach(text => {
        const li = document.createElement('li');
        li.textContent = text;
        list.appendChild(li);
    });

    const warning = document.getElementById('therapy-warnings');
    warning.textContent = therapy.warnings.join('\n\n');
    warning.classList.toggle('hidden', therapy.warnings.length === 0);
}

function updateMiniModulesUI(bp, fh) {
    document.getElementById('bp-status-text').textContent = `${bp.categoryDe}. ${bp.recommendation}`;
    const bpBadge = document.getElementById('bp-badge');
    bpBadge.textContent = bp.categoryDe;
    bpBadge.className = `badge badge-small ${bp.category === 'NORMAL' ? 'badge-green' : bp.category === 'UNKNOWN' ? 'badge-gray' : 'badge-orange'}`;

    const limitations = fh.limitations.length ? ` Einschränkungen: ${fh.limitations.join(' ')}` : '';
    document.getElementById('fh-status-text').textContent = `DLCN: ${fh.points} Punkte — ${fh.categoryDe}.${limitations}`;
    const fhBadge = document.getElementById('fh-badge');
    fhBadge.textContent = fh.categoryDe;
    fhBadge.className = `badge badge-small ${fh.points >= 6 ? 'badge-red' : fh.points >= 3 ? 'badge-orange' : 'badge-green'}`;
}

function riskRank(category) {
    return ({ LOW: 1, MODERATE: 2, HIGH: 3, VERY_HIGH: 4 }[category] || 0);
}

function riskLabel(category) {
    const labels = {
        LOW: 'Niedriges Risiko', MODERATE: 'Moderates Risiko', HIGH: 'Hohes Risiko',
        VERY_HIGH: 'Sehr hohes Risiko', CALCULATED: 'Berechnung ausstehend',
        INCOMPLETE: 'Unvollständig', INDIVIDUAL: 'Individuelle Beurteilung'
    };
    return labels[category] || 'Nicht berechnet';
}

function badgeColor(category) {
    if (category === 'VERY_HIGH') return 'badge-red';
    if (category === 'HIGH') return 'badge-orange';
    if (category === 'MODERATE') return 'badge-yellow';
    if (category === 'LOW') return 'badge-green';
    return 'badge-gray';
}

function formatNumber(value) {
    return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function toggleTheme() {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('cpa-theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
}

async function copyDocumentation() {
    const text = document.getElementById('doc-output').value;
    try {
        await navigator.clipboard.writeText(text);
    } catch (_) {
        const textarea = document.getElementById('doc-output');
        textarea.select();
        document.execCommand('copy');
    }
    const feedback = document.getElementById('copy-success');
    feedback.classList.remove('hidden');
    setTimeout(() => feedback.classList.add('hidden'), 2000);
}

function loadDemoCase() {
    const cases = [
        {
            age: 58, sex: 'male', sbp: 145, dbp: 88, smoking: 'former',
            tc: 210, hdl: 42, ldl: 82, untreated: 180, dm: 'no', egfr: 78,
            ascvd: ['mi', 'pci'], statin: 'atorva_40', other: ['ezetimibe']
        },
        {
            age: 52, sex: 'female', sbp: 138, dbp: 82, smoking: 'current',
            tc: 235, hdl: 55, ldl: 150, untreated: 150, dm: 'no', egfr: 92,
            ascvd: [], statin: '', other: []
        },
        {
            age: 60, sex: 'male', sbp: 140, dbp: 82, smoking: 'never',
            tc: 212.7, hdl: 50.3, ldl: 118, untreated: 160, dm: 'type2',
            dmAge: 60, hba1c: 6.7, egfr: 90, ascvd: [], statin: 'atorva_20', other: []
        },
        {
            age: 35, sex: 'male', sbp: 125, dbp: 80, smoking: 'never',
            tc: 320, hdl: 48, ldl: 255, untreated: 255, dm: 'no', egfr: 105,
            ascvd: [], statin: '', other: [], fh: ['fh_rel_ascvd', 'fh_arcus']
        }
    ];
    const c = cases[Math.floor(Math.random() * cases.length)];
    document.getElementById('patient-form').reset();
    document.querySelector('input[name="lipid-unit"][value="mgdl"]').checked = true;
    lastLipidUnit = 'mgdl';
    updateUnitLabels('mgdl');
    const set = (id, value) => { document.getElementById(id).value = value ?? ''; };
    set('age', c.age); set('sex', c.sex); set('sbp', c.sbp); set('dbp', c.dbp);
    set('smoking-status', c.smoking); set('chol-total', c.tc); set('chol-hdl', c.hdl);
    set('chol-ldl', c.ldl); set('ldl-untreated', c.untreated); set('dm-status', c.dm);
    set('dm-age-diag', c.dmAge); set('hba1c', c.hba1c); set('egfr', c.egfr);
    set('statin-type', c.statin);
    document.getElementById('lipid-none').checked = !c.statin && !c.other.length;
    document.querySelectorAll('.ascvd-cb, .fh-cb, .lipid-cb, .dm-organ').forEach(el => { el.checked = false; });
    c.ascvd.forEach(v => { const el = document.querySelector(`.ascvd-cb[value="${v}"]`); if (el) el.checked = true; });
    (c.other || []).forEach(v => { const el = document.querySelector(`.lipid-cb[value="${v}"]`); if (el) el.checked = true; });
    (c.fh || []).forEach(v => { const el = document.querySelector(`.fh-cb[value="${v}"]`); if (el) el.checked = true; });
    document.getElementById('fh-status').value = c.fh ? 'positive' : 'negative';
    document.getElementById('bp-meds').checked = c.ascvd.length > 0;

    document.getElementById('bp-meds-detail').classList.toggle('hidden', !document.getElementById('bp-meds').checked);
    document.getElementById('smoking-details').classList.toggle('hidden', c.smoking === 'never');
    document.querySelector('.id-former-only').classList.toggle('hidden', c.smoking !== 'former');
    document.getElementById('dm-details').classList.toggle('hidden', c.dm === 'no');
    document.getElementById('fh-clues').classList.toggle('hidden', !c.fh);
    document.getElementById('lipid-drugs').classList.toggle('hidden', document.getElementById('lipid-none').checked);
    triggerCalculation();
}
