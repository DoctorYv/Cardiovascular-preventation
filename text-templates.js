/** Offline deterministic German documentation templates — v0.5.0-review */

const TextTemplates = (() => {
    'use strict';

    const date = () => new Date().toLocaleDateString('de-DE');
    const person = data => data.sex === 'female' ? { noun: 'Patientin', article: 'die', dat: 'der Patientin', pronoun: 'sie', poss: 'ihr' } : data.sex === 'male' ? { noun: 'Patient', article: 'der', dat: 'dem Patienten', pronoun: 'er', poss: 'sein' } : { noun: 'Patient/in', article: 'der/die', dat: 'dem/der Patienten/in', pronoun: 'er/sie', poss: 'sein/ihr' };
    const ageText = data => {
        const p = person(data);
        if (data.age === null) return `${p.article} ${p.noun}`;
        return data.sex === 'female' ? `Die ${data.age}-jährige Patientin` : data.sex === 'male' ? `Der ${data.age}-jährige Patient` : `Der/die ${data.age}-jährige Patient/in`;
    };
    const ldlText = data => data.cholLdl === null ? 'nicht bestimmt' : `${format(data.cholLdl)} mg/dL`;
    const targetText = target => target.targetMgDl === null
        ? 'nicht sicher ableitbar'
        : `<${target.targetMgDl} mg/dL${target.requires50PercentRed ? ' und ≥50% Reduktion gegenüber dem unbehandelten Ausgangswert' : ''}`;

    function format(value) {
        if (value === null || value === undefined) return 'n. b.';
        return Number.isInteger(value) ? String(value) : Number(value).toFixed(1);
    }

    function riskSentence(results) {
        if (results.riskCalc && results.riskCalc.valid) {
            return `${results.riskCalc.model}: ${results.riskCalc.score}% 10-Jahres-Risiko; ${results.riskCalc.effectiveCategoryDe || results.riskCalc.categoryDe}.`;
        }
        if (results.pathway.riskCategory === 'VERY_HIGH') return 'Direkte Einstufung als sehr hohes kardiovaskuläres Risiko; kein Primärpräventionsscore erforderlich.';
        if (results.pathway.riskCategory === 'HIGH') return 'Direkte Einstufung als hohes kardiovaskuläres Risiko; kein Primärpräventionsscore entscheidungsführend.';
        if (results.pathway.riskCategory === 'MODERATE') return 'Krankheitsbasierte Einstufung als moderates kardiovaskuläres Risiko.';
        return `Keine valide Prozentberechnung. ${results.pathway.reason}`;
    }

    function lipidAssessment(data, results) {
        const lines = [];
        lines.push(`Aktuelles LDL-C: ${ldlText(data)}.`);
        if (data.ldlUntreated !== null) lines.push(`Höchstes bekanntes unbehandeltes LDL-C: ${format(data.ldlUntreated)} mg/dL.`);
        lines.push(`Risikoadaptierter LDL-C-Zielwert: ${targetText(results.ldlTarget)}.`);

        switch (results.therapyEval.status) {
            case 'REACHED':
                lines.push('Das absolute LDL-C-Ziel und — sofern erforderlich und anhand des Ausgangswerts beurteilbar — das relative Reduktionsziel sind erreicht.');
                break;
            case 'ABSOLUTE_REACHED_RELATIVE_UNKNOWN':
                lines.push('Das absolute LDL-C-Ziel ist erreicht. Das ≥50%-Reduktionskriterium ist mangels unbehandeltem Ausgangswert nicht beurteilbar.');
                break;
            case 'NOT_REACHED':
                lines.push(`Der LDL-C-Zielwert ist nicht erreicht. Erforderlich: ${results.therapyEval.reductionNeedText}.`);
                break;
            default:
                lines.push('Eine belastbare LDL-C-Zielwert- oder Therapieerreichungsbeurteilung ist anhand der verfügbaren Daten nicht möglich.');
        }
        return lines;
    }

    function templateUltra(data, results) {
        const lines = [];
        const p = person(data);
        const score = results.riskCalc?.valid ? `${results.riskCalc.model} ${results.riskCalc.score}%` : results.pathway.name;
        lines.push(`KV: ${score}.`);
        if (data.cholLdl !== null) {
            const target = results.ldlTarget.targetMgDl !== null ? `<${results.ldlTarget.targetMgDl}` : 'n. a.';
            const status = results.therapyEval.status === 'REACHED' ? 'Ziel erreicht' :
                results.therapyEval.status === 'ABSOLUTE_REACHED_RELATIVE_UNKNOWN' ? 'abs. Ziel erreicht, rel. Ziel unklar' :
                results.therapyEval.status === 'NOT_REACHED' ? 'Ziel nicht erreicht' : 'nicht beurteilbar';
            lines.push(`LDL-C ${ldlText(data)} (Ziel ${target} mg/dL): ${status}.`);
        }
        if (results.therapyEval.currentTherapy && results.therapyEval.currentTherapy !== 'Keine dokumentierte lipidsenkende Therapie') {
            lines.push(`LLT: ${results.therapyEval.currentTherapy}.`);
        }
        if (results.therapyEval.status === 'NOT_REACHED') lines.push('Empf.: Adhärenz/Verträglichkeit prüfen, LLT leitliniengerecht intensivieren, Kontrolle nach Therapieanpassung.');
        if (results.bpEval.category !== 'UNKNOWN') lines.push(`RR ${data.sbp}/${data.dbp} mmHg: ${results.bpEval.categoryDe}.`);
        if (results.pathway.missingVars?.length) lines.push(`Fehlend: ${results.pathway.missingVars.join(', ')}.`);
        return lines.join('\n');
    }

    function templateKurz(data, results) {
        const p = person(data);
        const lines = [
            `KV-Präv., ${date()}:`,
            `${ageText(data)}; Pfad: ${results.pathway.name}.`,
            riskSentence(results).replace('kardiovaskuläres', 'KV').replace('kardiovaskulären', 'KV'),
            `LDL-C ${ldlText(data)}; Ziel ${targetText(results.ldlTarget)}.`
        ];
        if (results.therapyEval.status === 'REACHED') lines.push('LDL-Ziel erreicht.');
        else if (results.therapyEval.status === 'ABSOLUTE_REACHED_RELATIVE_UNKNOWN') lines.push('Abs. LDL-Ziel erreicht; rel. ≥50%-Senkung mangels Ausgangswert unklar.');
        else if (results.therapyEval.status === 'NOT_REACHED') lines.push('LDL-Ziel nicht erreicht; Adhärenz/Verträglichkeit prüfen, LLT-Intensivierung erwägen.');
        else lines.push('LDL-Ziel nicht sicher beurteilbar.');
        if (results.bpEval.category !== 'UNKNOWN') lines.push(`RR ${data.sbp}/${data.dbp} mmHg: ${results.bpEval.categoryDe}.`);
        if (results.pathway.missingVars?.length) lines.push(`Fehlend: ${results.pathway.missingVars.join(', ')}.`);
        return lines.join('\n');
    }

    function templateDetailed(data, results) {
        const lines = [
            '--- KARDIOVASKULÄRES PRÄVENTIONSASSESSMENT ---',
            `Datum: ${date()} | App: 0.5.0-review | Region: Deutschland (SCORE-moderate Region)`,
            '',
            '1. RISIKOPFAD',
            `${ageText(data)} befindet sich im Pfad: ${results.pathway.name}.`,
            `Begründung: ${results.pathway.reason}`
        ];
        if (results.pathway.notes?.length) lines.push(`Hinweise: ${results.pathway.notes.join(' ')}`);
        if (results.pathway.missingVars?.length) lines.push(`Fehlende Pflichtangaben: ${results.pathway.missingVars.join(', ')}. Es wurden keine Ersatzwerte angenommen.`);

        lines.push('', '2. RISIKOQUANTIFIZIERUNG', riskSentence(results));
        if (results.riskCalc?.valid) lines.push(`Verwendete Grundlage: ${results.riskCalc.source}`);

        lines.push('', '3. LIPIDE UND THERAPIE');
        lipidAssessment(data, results).forEach(line => lines.push(line));
        lines.push(`Dokumentierte lipidsenkende Therapie: ${results.therapyEval.currentTherapy}.`);
        results.therapyEval.recommendations.forEach(rec => lines.push(`- ${rec}`));
        if (results.therapyEval.warnings.length) {
            lines.push('Sicherheitshinweise:');
            results.therapyEval.warnings.forEach(warning => lines.push(`- ${warning}`));
        }

        lines.push('', '4. BLUTDRUCK');
        if (results.bpEval.category === 'UNKNOWN') lines.push('Blutdruck aufgrund fehlender Werte nicht beurteilbar.');
        else {
            lines.push(`Praxiswert: ${data.sbp}/${data.dbp} mmHg; ${results.bpEval.categoryDe}.`);
            lines.push(results.bpEval.recommendation);
        }

        lines.push('', '5. FH-SCREENING (DLCN)');
        lines.push(`${results.fhScore.points} Punkte: ${results.fhScore.categoryDe}.`);
        results.fhScore.reasons.forEach(reason => lines.push(`- ${reason}`));
        results.fhScore.limitations.forEach(limitation => lines.push(`- Einschränkung: ${limitation}`));

        lines.push('', 'Hinweis: Klinische Entscheidung, Kontraindikationen, Patientenpräferenzen und Plausibilitätsprüfung bleiben ärztliche Aufgaben.');
        return lines.join('\n');
    }

    function templateLipids(data, results) {
        const lines = [
            '--- LIPIDBEURTEILUNG ---',
            `Risikopfad: ${results.pathway.name}.`,
            `Risikokategorie: ${results.ldlTarget.categoryNameDe}.`,
            ...lipidAssessment(data, results),
            `Aktuelle Therapie: ${results.therapyEval.currentTherapy}.`,
            '',
            'Nächste Prüfschritte:'
        ];
        results.therapyEval.recommendations.forEach(rec => lines.push(`- ${rec}`));
        if (results.therapyEval.warnings.length) {
            lines.push('', 'Sicherheit:');
            results.therapyEval.warnings.forEach(warning => lines.push(`- ${warning}`));
        }
        return lines.join('\n');
    }

    function templateBloodPressure(data, results) {
        if (results.bpEval.category === 'UNKNOWN') return 'Blutdruckbeurteilung nicht möglich: systolischer und/oder diastolischer Wert fehlt.';
        return [
            '--- BLUTDRUCKBEURTEILUNG (ESC 2024) ---',
            `Praxiswert: ${data.sbp}/${data.dbp} mmHg.`,
            `Klassifikation: ${results.bpEval.categoryDe}.`,
            `Antihypertensive Therapie: ${data.bpMeds ? `ja${data.bpMedsText ? ` (${data.bpMedsText})` : ''}` : 'nein'}.`,
            `Beurteilung: ${results.bpEval.recommendation}`
        ].join('\n');
    }

    function templatePatient(data, results) {
        const lines = [
            '--- PATIENTENVERSTÄNDLICHE ERKLÄRUNG ---',
            'Ihre Herz-Kreislauf-Risikofaktoren wurden anhand europäischer Leitlinien strukturiert beurteilt.'
        ];
        if (results.riskCalc?.valid) {
            lines.push(`Das berechnete Risiko für ein tödliches oder nicht-tödliches kardiovaskuläres Ereignis innerhalb von zehn Jahren beträgt ungefähr ${results.riskCalc.score}%.`);
        } else {
            lines.push('In Ihrer Situation wurde keine künstliche Prozentzahl berechnet, weil entweder eine Erkrankung direkt die Risikogruppe bestimmt oder Angaben für einen validierten Rechner fehlen.');
        }
        if (results.ldlTarget.targetMgDl !== null) {
            lines.push(`Ihr LDL-Cholesterin liegt bei ${ldlText(data)}. Der für Ihre Risikogruppe abgeleitete Zielwert liegt unter ${results.ldlTarget.targetMgDl} mg/dL.`);
        } else {
            lines.push('Ein individueller LDL-Zielwert kann aus den bislang vorliegenden Angaben noch nicht sicher abgeleitet werden.');
        }
        if (results.therapyEval.status === 'NOT_REACHED') {
            lines.push('Der Zielwert ist noch nicht erreicht. Vor einer Änderung werden Einnahmetreue, Verträglichkeit, Begleiterkrankungen und passende Behandlungsoptionen gemeinsam besprochen.');
        } else if (results.therapyEval.status === 'REACHED') {
            lines.push('Der Zielwert ist erreicht. Die Behandlung wird bei guter Verträglichkeit weitergeführt und kontrolliert.');
        }
        lines.push('Diese Zusammenfassung ersetzt nicht das persönliche ärztliche Gespräch.');
        return lines.join('\n\n');
    }

    function generate(mode, data, results) {
        if (!results?.pathway) return 'Keine Beurteilung verfügbar.';
        switch (mode) {
            case 'ultrakurz': return templateUltra(data, results);
            case 'kurz': return templateKurz(data, results);
            case 'ausfuehrlich': return templateDetailed(data, results);
            case 'lipide': return templateLipids(data, results);
            case 'blutdruck': return templateBloodPressure(data, results);
            case 'patient': return templatePatient(data, results);
            case 'summary': return templateKurz(data, results);
            default: return templateKurz(data, results);
        }
    }

    return { generate };
})();
