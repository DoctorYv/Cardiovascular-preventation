/** Exact regression and safety tests — reviewed prototype v0.3.0 */

document.addEventListener('DOMContentLoaded', () => {
    const tbody = document.getElementById('test-results-body');
    let total = 0;
    let passed = 0;

    function test(name, expected, actual, ok) {
        total += 1;
        if (ok) passed += 1;
        const row = document.createElement('tr');
        [String(total), name, expected, actual].forEach((text, index) => {
            const td = document.createElement('td');
            if (index === 0) {
                const strong = document.createElement('strong');
                strong.textContent = text;
                td.appendChild(strong);
            } else td.textContent = text;
            row.appendChild(td);
        });
        const status = document.createElement('td');
        const badge = document.createElement('span');
        badge.className = `badge ${ok ? 'badge-pass' : 'badge-fail'}`;
        badge.textContent = ok ? '✔ PASS' : '✘ FAIL';
        status.appendChild(badge);
        row.appendChild(status);
        tbody.appendChild(row);
    }

    const approx = (actual, expected, tolerance = 0.05) => Math.abs(actual - expected) <= tolerance;
    const base = { diabetes: 'no', ascvd: [] };

    // SCORE2 exact equation regression cases (Germany/moderate region).
    const s2m = RiskEngines.calculateSCORE2({ ...base, age: 55, sex: 'male', cholTotal: 210, cholHdl: 45, sbp: 140, smoking: 'current' });
    test('SCORE2 exact regression — man, 55', 'raw 9.9610%', s2m.valid ? `${s2m.rawScore.toFixed(4)}%` : s2m.error, s2m.valid && approx(s2m.rawScore, 9.96105, 0.0002));

    const s2f = RiskEngines.calculateSCORE2({ ...base, age: 55, sex: 'female', cholTotal: 210, cholHdl: 45, sbp: 140, smoking: 'current' });
    test('SCORE2 exact regression — woman, 55', 'raw 6.9369%', s2f.valid ? `${s2f.rawScore.toFixed(4)}%` : s2f.error, s2f.valid && approx(s2f.rawScore, 6.93694, 0.0002));

    const opf = RiskEngines.calculateSCORE2OP({ ...base, age: 78, sex: 'female', cholTotal: 230, cholHdl: 50, sbp: 150, smoking: 'never' });
    test('SCORE2-OP exact regression — woman, 78', 'raw 18.3508%', opf.valid ? `${opf.rawScore.toFixed(4)}%` : opf.error, opf.valid && approx(opf.rawScore, 18.35084, 0.0002));

    const opm = RiskEngines.calculateSCORE2OP({ ...base, age: 75, sex: 'male', cholTotal: 5.5 * 38.67, cholHdl: 1.3 * 38.67, sbp: 150, smoking: 'never' });
    test('SCORE2-OP exact regression — man, 75', 'raw 18.7903%', opm.valid ? `${opm.rawScore.toFixed(4)}%` : opm.error, opm.valid && approx(opm.rawScore, 18.79025, 0.0002));

    // Published SCORE2-Diabetes moderate-region examples.
    const dmBase = { age: 60, cholTotal: 5.5 * 38.67, cholHdl: 1.3 * 38.67, sbp: 140, smoking: 'never', diabetes: 'type2', ascvd: [] };
    const dmm1 = RiskEngines.calculateSCORE2Diabetes({ ...dmBase, sex: 'male', egfr: 90, dmAgeDiag: 60, hba1cMmolMol: 50 });
    test('Published SCORE2-Diabetes example — man, favourable variables', '11.0%', dmm1.valid ? `${dmm1.score}%` : dmm1.error, dmm1.valid && approx(dmm1.score, 11.0, 0.1));

    const dmm2 = RiskEngines.calculateSCORE2Diabetes({ ...dmBase, sex: 'male', egfr: 60, dmAgeDiag: 50, hba1cMmolMol: 70 });
    test('Published SCORE2-Diabetes example — man, adverse variables', '17.2%', dmm2.valid ? `${dmm2.score}%` : dmm2.error, dmm2.valid && approx(dmm2.score, 17.2, 0.1));

    const dmf1 = RiskEngines.calculateSCORE2Diabetes({ ...dmBase, sex: 'female', egfr: 90, dmAgeDiag: 60, hba1cMmolMol: 50 });
    test('Published SCORE2-Diabetes example — woman, favourable variables', 'approximately 7.9% in paper', dmf1.valid ? `${dmf1.score}%` : dmf1.error, dmf1.valid && approx(dmf1.score, 7.9, 0.4));

    const dmf2 = RiskEngines.calculateSCORE2Diabetes({ ...dmBase, sex: 'female', egfr: 60, dmAgeDiag: 50, hba1cMmolMol: 70 });
    test('Published SCORE2-Diabetes example — woman, adverse variables', '12.7%', dmf2.valid ? `${dmf2.score}%` : dmf2.error, dmf2.valid && approx(dmf2.score, 12.7, 0.1));

    // Missing-data and population safety.
    const missingSex = RiskEngines.calculateSCORE2({ ...base, age: 55, sex: null, cholTotal: 210, cholHdl: 45, sbp: 140, smoking: 'never' });
    test('Missing sex is blocked', 'valid=false', `valid=${missingSex.valid}`, missingSex.valid === false && missingSex.missingVars.includes('Geschlecht'));

    const missingHdl = RiskEngines.calculateSCORE2({ ...base, age: 55, sex: 'male', cholTotal: 210, cholHdl: null, sbp: 140, smoking: 'never' });
    test('Missing HDL is blocked', 'valid=false', `valid=${missingHdl.valid}`, missingHdl.valid === false && missingHdl.missingVars.includes('HDL-Cholesterin'));

    const standardInDm = RiskEngines.calculateSCORE2({ age: 55, sex: 'male', cholTotal: 210, cholHdl: 45, sbp: 140, smoking: 'never', diabetes: 'type2', ascvd: [] });
    test('Ordinary SCORE2 blocked in diabetes', 'valid=false', `valid=${standardInDm.valid}`, standardInDm.valid === false);

    const dmType1 = RiskEngines.calculateSCORE2Diabetes({ ...dmBase, sex: 'male', diabetes: 'type1', egfr: 90, dmAgeDiag: 30, hba1cMmolMol: 50 });
    test('SCORE2-Diabetes blocked in type 1 diabetes', 'valid=false', `valid=${dmType1.valid}`, dmType1.valid === false);

    const dmAge70 = RiskEngines.calculateSCORE2Diabetes({ ...dmBase, age: 70, sex: 'male', egfr: 90, dmAgeDiag: 60, hba1cMmolMol: 50 });
    test('SCORE2-Diabetes app boundary >69 blocked', 'valid=false', `valid=${dmAge70.valid}`, dmAge70.valid === false);

    const dmEgfr40 = GuidelineRules.determinePathway({ age: 60, sex: 'male', diabetes: 'type2', dmOrgans: [], egfr: 40, acr: 10, cholLdl: 200, lipidNone: true, ascvd: [], fhClues: [], hba1c: null, dmAgeDiag: null, cholTotal: null, cholHdl: null, sbp: 130, smoking: 'never' });
    test('Diabetes with eGFR 40 but no documented target-organ damage is not automatically very high', 'HIGH, not VERY_HIGH', `${dmEgfr40.id}/${dmEgfr40.riskCategory}`, dmEgfr40.riskCategory === 'HIGH' && dmEgfr40.id !== 'dm_very_high');

    const dmIncompleteFloor = GuidelineRules.determinePathway({ age: 60, sex: 'male', diabetes: 'type2', dmOrgans: [], egfr: 55, acr: 5, cholLdl: 120, lipidNone: true, ascvd: [], fhClues: [], hba1c: null, dmAgeDiag: null, cholTotal: null, cholHdl: null, sbp: 130, smoking: 'never' });
    test('Incomplete T2DM with eGFR 55 retains at least high-risk floor', 'HIGH + missing data', `${dmIncompleteFloor.riskCategory}/${dmIncompleteFloor.missingVars.length}`, dmIncompleteFloor.riskCategory === 'HIGH' && dmIncompleteFloor.missingVars.length > 0);

    const blankPath = GuidelineRules.determinePathway({ age: null, ascvd: [], diabetes: 'no', fhClues: [], lipidNone: true });
    test('Blank age is not misread as young adult', 'incomplete', blankPath.id, blankPath.id === 'incomplete');

    const youngPath = GuidelineRules.determinePathway({ age: 30, ascvd: [], diabetes: 'no', fhClues: [], lipidNone: true, cholLdl: 110, sbp: 120, dbp: 75 });
    const youngTarget = GuidelineRules.determineLDLTarget(youngPath.riskCategory, { ascvd: [] });
    const youngTx = MedicationData.evaluateTherapy({ cholLdl: 110, ldlUntreated: null, lipidNone: true, lipidOther: [], statinType: null, ascvd: [] }, youngTarget);
    test('Healthy under-40 pathway does not force LDL target/statin', 'target=null; no auto-initiation', `${youngTarget.targetMgDl}; ${youngTx.status}`, youngTarget.targetMgDl === null && youngTx.status === 'NOT_ASSESSABLE');

    // Direct disease pathways and LDL target logic.
    const secondary = GuidelineRules.determinePathway({ age: 58, ascvd: ['mi'], diabetes: 'no', fhClues: [] });
    test('Previous MI selects secondary prevention', 'VERY_HIGH', `${secondary.id}/${secondary.riskCategory}`, secondary.id === 'secondary' && secondary.riskCategory === 'VERY_HIGH');

    const target55 = GuidelineRules.determineLDLTarget('VERY_HIGH', { ascvd: ['mi', 'pci'], recurrentAscvd2yMaxTherapy: false });
    test('MI + PCI are not falsely counted as recurrent events', '<55 mg/dL', `<${target55.targetMgDl}`, target55.targetMgDl === 55);

    const target40 = GuidelineRules.determineLDLTarget('VERY_HIGH', { ascvd: ['mi'], recurrentAscvd2yMaxTherapy: true });
    test('Explicit confirmed recurrent-event criterion enables <40 consideration', '<40 mg/dL', `<${target40.targetMgDl}`, target40.targetMgDl === 40);

    const severeCkd = GuidelineRules.determinePathway({ age: 58, ascvd: [], diabetes: 'no', egfr: 25, fhClues: [] });
    test('eGFR 25 direct very-high-risk CKD signal', 'VERY_HIGH', `${severeCkd.id}/${severeCkd.riskCategory}`, severeCkd.riskCategory === 'VERY_HIGH');

    const moderateCkd = GuidelineRules.determinePathway({ age: 58, ascvd: [], diabetes: 'no', egfr: 55, fhClues: [] });
    test('eGFR 55 direct high-risk CKD signal with chronicity warning', 'HIGH + note', `${moderateCkd.riskCategory}; ${moderateCkd.notes.length} note`, moderateCkd.riskCategory === 'HIGH' && moderateCkd.notes.length > 0);

    const highLdl = GuidelineRules.determinePathway({ age: 35, ascvd: [], diabetes: 'no', cholLdl: 190, lipidNone: true, fhClues: [] });
    test('Untreated LDL 190 triggers high-risk single-factor pathway', 'HIGH', `${highLdl.id}/${highLdl.riskCategory}`, highLdl.id === 'single_high_risk' && highLdl.riskCategory === 'HIGH');

    const highTarget = GuidelineRules.determineLDLTarget('HIGH', {});
    const equalTarget = MedicationData.evaluateTherapy({ cholLdl: 70, ldlUntreated: 150, lipidNone: true, lipidOther: [], statinType: null, ascvd: [] }, highTarget);
    test('LDL exactly 70 does not satisfy target <70', 'NOT_REACHED', equalTarget.status, equalTarget.status === 'NOT_REACHED');

    const absOnly = MedicationData.evaluateTherapy({ cholLdl: 50, ldlUntreated: null, lipidNone: false, lipidOther: [], statinType: 'atorva_80', ascvd: ['mi'] }, GuidelineRules.determineLDLTarget('VERY_HIGH', {}));
    test('Absolute target reached but baseline absent remains uncertain', 'ABSOLUTE_REACHED_RELATIVE_UNKNOWN', absOnly.status, absOnly.status === 'ABSOLUTE_REACHED_RELATIVE_UNKNOWN');

    const bothReached = MedicationData.evaluateTherapy({ cholLdl: 50, ldlUntreated: 120, lipidNone: false, lipidOther: [], statinType: 'atorva_80', ascvd: ['mi'] }, GuidelineRules.determineLDLTarget('VERY_HIGH', {}));
    test('Absolute and ≥50% relative target reached', 'REACHED', bothReached.status, bothReached.status === 'REACHED');

    // FH and BP modules.
    const dlcn = GuidelineRules.calculateDLCN({ fhClues: ['fh_xanthoma'], ldlUntreated: 200, lipidNone: false, fhStatus: 'positive' });
    test('DLCN uses patient tendon xanthomas as +6 and LDL 190–249 as +3', '9 points / definite', `${dlcn.points}/${dlcn.category}`, dlcn.points === 9 && dlcn.category === 'DEFINITE');

    const bpElevated = GuidelineRules.assessBloodPressure(130, 80, false);
    test('ESC 2024 BP 130/80 classified as elevated', 'ELEVATED', bpElevated.category, bpElevated.category === 'ELEVATED');

    const bpTreated = GuidelineRules.assessBloodPressure(125, 75, true);
    test('Treated BP 125/75 is within preferred target corridor', 'targetReached=true', String(bpTreated.targetReached), bpTreated.targetReached === true);



    // Additional v0.3 boundary and safety regression tests.
    const scoreUnderTherapy = RiskEngines.calculateSCORE2({ ...base, age: 55, sex: 'male', cholTotal: 180, cholHdl: 50, sbp: 130, smoking: 'never', lipidNone: false });
    test('SCORE2 engine blocks treated lipid values', 'valid=false', `valid=${scoreUnderTherapy.valid}`, scoreUnderTherapy.valid === false && /Therapie/.test(scoreUnderTherapy.error));

    const pathUnderTherapy = GuidelineRules.determinePathway({ age: 55, sex: 'male', diabetes: 'no', ascvd: [], fhClues: [], lipidNone: false, cholTotal: 180, cholHdl: 50, cholLdl: 90, sbp: 130, dbp: 80, smoking: 'never' });
    test('Path selector blocks new SCORE2 under lipid therapy', 'score_blocked_treatment', pathUnderTherapy.id, pathUnderTherapy.id === 'score_blocked_treatment' && pathUnderTherapy.riskCategory === 'INCOMPLETE');

    const rawBelow10 = RiskEngines.categorizeSCORE2Risk(9.999);
    const rawAt10 = RiskEngines.categorizeSCORE2Risk(10.0);
    test('Risk categories use unrounded threshold values', '9.999=MODERATE; 10=HIGH', `${rawBelow10.cat}/${rawAt10.cat}`, rawBelow10.cat === 'MODERATE' && rawAt10.cat === 'HIGH');

    const dlcnEight = GuidelineRules.calculateDLCN({ fhClues: ['fh_mutation'], ldlUntreated: null, lipidNone: false, fhStatus: 'positive' });
    test('DLCN exactly 8 points is probable, not definite', '8/PROBABLE', `${dlcnEight.points}/${dlcnEight.category}`, dlcnEight.points === 8 && dlcnEight.category === 'PROBABLE');

    const dlcnHistoryMax = GuidelineRules.calculateDLCN({ fhClues: ['fh_self_premature', 'fh_self_cerebral'], ldlUntreated: null, lipidNone: false, fhStatus: 'negative' });
    test('Competing personal vascular-history DLCN items are not added', '2 points', String(dlcnHistoryMax.points), dlcnHistoryMax.points === 2);

    const dlcnKnownOnly = GuidelineRules.calculateDLCN({ fhClues: ['fh_known'], ldlUntreated: null, lipidNone: false, fhStatus: 'positive' });
    test('Known FH in family alone is not assigned invented DLCN points', '0 points + limitation', `${dlcnKnownOnly.points}/${dlcnKnownOnly.limitations.length}`, dlcnKnownOnly.points === 0 && dlcnKnownOnly.limitations.length > 0);

    const dmAlbuminuria = GuidelineRules.determinePathway({ age: 48, sex: 'female', diabetes: 'type2', dmOrgans: ['albuminuria'], egfr: 90, acr: 40, dmDuration: 4, bmi: 24, lipidNone: true, ascvd: [], fhClues: [], smoking: 'never', sbp: 120, dbp: 75, cholLdl: 90, cholTotal: 170, cholHdl: 55 });
    test('Diabetes with target-organ damage is directly very high risk', 'dm_very_high/VERY_HIGH', `${dmAlbuminuria.id}/${dmAlbuminuria.riskCategory}`, dmAlbuminuria.id === 'dm_very_high' && dmAlbuminuria.riskCategory === 'VERY_HIGH');

    const dmDurationFloor = GuidelineRules.determinePathway({ age: 45, sex: 'female', diabetes: 'type2', dmOrgans: [], egfr: 90, acr: 5, dmAgeDiag: 30, dmDuration: 15, hba1c: 6.5, bmi: 23, lipidNone: true, ascvd: [], fhClues: [], smoking: 'never', sbp: 118, dbp: 72, cholLdl: 80, cholTotal: 160, cholHdl: 60 });
    test('Diabetes duration ≥10 years sets a high-risk floor', 'score2_dm + minimum HIGH', `${dmDurationFloor.id}/${dmDurationFloor.minimumRiskCategory}`, dmDurationFloor.id === 'score2_dm' && dmDurationFloor.minimumRiskCategory === 'HIGH');

    const dmThreeFactors = GuidelineRules.determinePathway({ age: 60, sex: 'male', diabetes: 'type2', dmOrgans: [], egfr: 90, acr: 5, dmAgeDiag: 57, dmDuration: 3, hba1c: 6.8, bmi: 32, lipidNone: true, ascvd: [], fhClues: [], smoking: 'current', sbp: 125, dbp: 75, bpMeds: false, cholLdl: 80, cholTotal: 170, cholHdl: 45 });
    test('Diabetes with at least three transparent major factors is very high risk', 'dm_very_high/VERY_HIGH', `${dmThreeFactors.id}/${dmThreeFactors.riskCategory}`, dmThreeFactors.id === 'dm_very_high' && dmThreeFactors.riskCategory === 'VERY_HIGH');

    const relativeStricter = MedicationData.evaluateTherapy({ cholLdl: 50, ldlUntreated: 80, lipidNone: false, lipidOther: [], statinType: 'atorva_40', ascvd: ['mi'] }, GuidelineRules.determineLDLTarget('VERY_HIGH', {}));
    test('The ≥50% criterion can be stricter than the absolute LDL target', 'NOT_REACHED; required LDL 40', `${relativeStricter.status}/${relativeStricter.requiredLdlCeiling}`, relativeStricter.status === 'NOT_REACHED' && approx(relativeStricter.requiredLdlCeiling, 40, 0.01));

    test('LDL equality message states that the value must be below the target', 'contains “geringfügig unter 70”', equalTarget.reductionNeedText, /geringfügig unter 70/.test(equalTarget.reductionNeedText));


    // v0.4 cross-field consistency tests.
    const impossibleDmAge = GuidelineRules.validateInputConsistency({ age: 40, diabetes: 'type2', dmAgeDiag: 50, lipidNone: true, lipidOther: [] });
    test('Diagnosis age greater than current age is blocked', 'valid=false', `valid=${impossibleDmAge.valid}`, impossibleDmAge.valid === false && impossibleDmAge.errors.some(e => e.field === 'dm-age-diag'));

    const contradictoryTherapy = GuidelineRules.validateInputConsistency({ lipidNone: true, statinType: 'atorva_20', lipidOther: [] });
    test('No-therapy checkbox cannot coexist with selected statin', 'valid=false', `valid=${contradictoryTherapy.valid}`, contradictoryTherapy.valid === false && contradictoryTherapy.errors.some(e => e.field === 'lipid-none'));

    const recurrentWithoutAscvd = GuidelineRules.validateInputConsistency({ recurrentAscvd2yMaxTherapy: true, ascvd: [], lipidNone: true, lipidOther: [] });
    test('Recurrent-event criterion without ASCVD is blocked', 'valid=false', `valid=${recurrentWithoutAscvd.valid}`, recurrentWithoutAscvd.valid === false);

    const targetNoAscvd40 = GuidelineRules.determineLDLTarget('VERY_HIGH', { recurrentAscvd2yMaxTherapy: true, ascvd: [] });
    test('Recurrent checkbox alone cannot create LDL target <40', '<55 mg/dL', `<${targetNoAscvd40.targetMgDl}`, targetNoAscvd40.targetMgDl === 55);

    const impossibleBp = GuidelineRules.validateInputConsistency({ sbp: 110, dbp: 120, lipidNone: true, lipidOther: [] });
    test('Diastolic BP greater than systolic BP is blocked', 'valid=false', `valid=${impossibleBp.valid}`, impossibleBp.valid === false && impossibleBp.errors.some(e => e.field === 'dbp'));

    const impossibleLipids = GuidelineRules.validateInputConsistency({ cholTotal: 150, cholHdl: 60, cholLdl: 180, lipidNone: true, lipidOther: [] });
    test('LDL greater than total cholesterol is blocked', 'valid=false', `valid=${impossibleLipids.valid}`, impossibleLipids.valid === false && impossibleLipids.errors.some(e => e.field === 'chol-ldl'));

    const badEgfr = GuidelineRules.validateInputConsistency({ egfr: 180, lipidNone: true, lipidOther: [] });
    test('eGFR above supported range is blocked', 'valid=false', `valid=${badEgfr.valid}`, badEgfr.valid === false && badEgfr.errors.some(e => e.field === 'egfr'));


    const staleDmFields = GuidelineRules.validateInputConsistency({ age: 40, diabetes: 'no', dmAgeDiag: 50, hba1c: 25, dmOrgans: [], lipidNone: true, lipidOther: [] });
    test('Hidden diabetes fields do not block when “no diabetes” is selected', 'valid=true + warning', `valid=${staleDmFields.valid}/warnings=${staleDmFields.warnings.length}`, staleDmFields.valid === true && staleDmFields.warnings.length > 0);

    const duplicateAdvanced = GuidelineRules.validateInputConsistency({ lipidNone: false, lipidOther: ['pcsk9', 'inclisiran'] });
    test('PCSK9 antibody and inclisiran cannot be selected together', 'valid=false', `valid=${duplicateAdvanced.valid}`, duplicateAdvanced.valid === false);

    const summary = document.getElementById('test-summary');
    summary.innerHTML = `<span class="${passed === total ? 'pass' : 'fail'}">${passed} von ${total} Tests bestanden.</span> `
        + (passed === total ? 'Alle eingebauten Regressionstests sind grün.' : 'Mindestens ein Test ist fehlgeschlagen; App nicht verwenden.');
});
