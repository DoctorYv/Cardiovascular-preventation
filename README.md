# Cardiovascular Prevention Assistant — Review-Version 0.8.0

Portable, vollständig lokale Web-App zur strukturierten kardiovaskulären Präventionsbeurteilung.

> **Wichtiger Status:** technischer Review-Prototyp. Nicht als Medizinprodukt validiert, nicht von ESC/DGK endorsed und nicht zur ungeprüften Übernahme in echte Therapieentscheidungen freigegeben.

## Start

1. Alle Dateien gemeinsam in demselben Ordner lassen.
2. `index.html` per Doppelklick in Chrome, Firefox, Edge oder Safari öffnen.
3. `tests.html` öffnen, um die eingebauten Regressionstests auszuführen.

Kein Server, keine Installation, kein Konto und keine Internetverbindung erforderlich.

## Datenschutz

- Keine Felder für Name, Geburtsdatum, Adresse oder Versicherungsdaten.
- Keine externen Skripte, Fonts, CDNs, APIs, Analytics oder Tracking-Elemente.
- Patientendaten werden nicht dauerhaft gespeichert.
- Nur die Hell-/Dunkel-Präferenz kann lokal gespeichert werden.

## Zentrale Funktionen

- Automatische Pfadwahl: Sekundärprävention, SCORE2, SCORE2-OP, SCORE2-Diabetes, CKD, Diabetes, FH oder Jung-Erwachsenen-Pfad.
- Deutschland als **moderate SCORE-Risikoregion**.
- Exakte publizierte Gleichungen statt frei erfundener Multiplikatoren.
- Kein gewöhnlicher SCORE2 bei Diabetes.
- SCORE2-Diabetes nur bei Typ-2-Diabetes im App-Einsatzbereich 40–69 Jahre und mit allen Pflichtvariablen.
- SCORE2/SCORE2-OP werden unter laufender lipidsenkender Therapie blockiert; behandelte Lipidwerte werden nicht zur Re-Klassifikation verwendet.
- Fehlende Werte werden nicht durch Normalwerte ersetzt.
- LDL-Ziele werden nur aus einer belastbaren Risikokategorie abgeleitet.
- Absolute und relative LDL-Zielerreichung werden getrennt bewertet.
- DLCN-Screening mit transparenten Punkten und Grenzen.
- Blutdruckkategorien/Zielkorridor nach ESC 2024.
- Offline-Dokumentation aus festen deutschen Vorlagen.

## Wesentliche Korrekturen gegenüber dem Gemini-Entwurf

- Dateinamen und Script-Verknüpfungen korrigiert.
- Deutschland von „low risk“ auf **moderate risk** korrigiert.
- SCORE2/SCORE2-OP durch publizierte Modellgleichungen ersetzt.
- Willkürliche SCORE2-Diabetes-Multiplikatoren vollständig entfernt.
- Fehlendes Geschlecht wird nicht mehr als weiblich interpretiert.
- Leeres Alter wird nicht mehr als „unter 40“ interpretiert.
- Junge Patienten erhalten kein automatisch erfundenes LDL-Ziel oder Hochdosis-Statin.
- MI plus PCI wird nicht als zweites vaskuläres Ereignis gezählt.
- LDL-C <40 mg/dL nur bei ausdrücklich bestätigtem Rezidivereignis-Kriterium.
- SCORE2/SCORE2-OP unter laufender Lipidtherapie werden blockiert.
- DLCN-Grenzen/Kategorien und die Nicht-Additivität konkurrierender Anamnesepunkte korrigiert.
- Diabetes-Zielorganschäden (z. B. Albuminurie/Retinopathie/Neuropathie) und Hauptrisikofaktoren werden sichtbar in die direkte Kategorie eingeordnet; eine isolierte eGFR 30–59 wird nicht automatisch als diabetesbedingter Sehr-Hochrisiko-Zielorganschaden umgedeutet.
- Relative ≥50%-Senkung kann die strengere LDL-Anforderung sein und wird nun korrekt berücksichtigt.
- Kategorien werden anhand des ungerundeten Scores vergeben; nahe Schwellen zeigt die App zwei Dezimalstellen.
- Tests prüfen konkrete Werte und Sicherheitsregeln statt nur „Score >0“.

## Wissenschaftliche Grundlage

### SCORE2
SCORE2 Working Group and ESC Cardiovascular Risk Collaboration. *SCORE2 risk prediction algorithms: new models to estimate 10-year risk of cardiovascular disease in Europe.* European Heart Journal. 2021;42:2439–2454. DOI: `10.1093/eurheartj/ehab309`.

### SCORE2-OP
SCORE2-OP Working Group and ESC Cardiovascular Risk Collaboration. *SCORE2-OP risk prediction algorithms: estimating incident cardiovascular event risk in older persons in four geographical risk regions.* European Heart Journal. 2021;42:2455–2467. DOI: `10.1093/eurheartj/ehab312`.

### SCORE2-Diabetes
SCORE2-Diabetes Working Group and ESC Cardiovascular Risk Collaboration. *SCORE2-Diabetes: 10-year cardiovascular risk estimation in type 2 diabetes in Europe.* European Heart Journal. 2023;44:2544–2556. DOI: `10.1093/eurheartj/ehad260`.

### Regelwerke

- ESC CVD Prevention 2021.
- ESC CVD and Diabetes 2023.
- ESC Elevated Blood Pressure and Hypertension 2024.
- ESC/EAS Focused Update Dyslipidaemias 2025.
- Dutch Lipid Clinic Network criteria.

## Tests

`tests.html` enthält 40 konkrete Gleichungs-, Grenzwert- und Sicherheitsprüfungen, unter anderem:

- SCORE2/SCORE2-OP-Reproduzierbarkeit;
- publizierte SCORE2-Diabetes-Beispiele;
- fehlende Variablen und falsche Populationen;
- Blockade von SCORE2/SCORE2-OP unter Lipidtherapie;
- ungerundete Risikoschwellen;
- Diabetes-Zielorganschaden, Dauer und Risikofaktoren;
- CKD, Sekundärprävention und junge Patienten;
- DLCN-Grenzen und Nicht-Additivität;
- strikte LDL-Ziele (`<`, nicht `≤`);
- relative ≥50%-Senkung als ggf. strengere Anforderung;
- ESC-2024-Blutdrucklogik.

Die sichtbaren Tests prüfen die lokale Implementierung. Sie ersetzen **keine** unabhängige klinische Softwarevalidierung.

## Noch erforderlich vor echter klinischer Nutzung

- Repräsentative manuelle Gegenprüfung gegen das offizielle ESC HeartScore, insbesondere SCORE2-OP und Fälle nahe 2%, 5%, 10% und 20%.
- Unabhängige Code-/Formelprüfung durch eine zweite qualifizierte Person.
- Festgelegte Änderungs- und Versionskontrolle bei Leitlinienupdates.
- Prüfung der rechtlichen Voraussetzungen und Lizenzierung.

## Klinische Grenzen

- Ein einzelner eGFR-/ACR-Wert beweist keine CKD; Chronizität und Ursache müssen bestätigt werden.
- Die Operationalisierung von „major risk factors“ bei Diabetes wird transparent angezeigt und muss ärztlich plausibilisiert werden.
- Keine eGFR-Berechnung aus Kreatinin.
- Kein vollständiger antihypertensiver oder antidiabetischer Arzneimittelplan.
- Medikamentenvorschläge sind Prüfschritte, keine automatische Verordnung.
- Frailty, Orthostase, Lebenserwartung, Polypharmazie, Interaktionen, Schwangerschaft, Lebererkrankung, Adhärenz und Patientenpräferenzen bleiben ärztliche Aufgaben.

## Dateien

- `index.html` — Benutzeroberfläche
- `styles.css` — lokales Design
- `app.js` — Formulardaten, UI und Einheitenlogik
- `risk-engines.js` — SCORE2, SCORE2-OP und SCORE2-Diabetes
- `guideline-rules.js` — Pfadwahl, LDL-Ziele, DLCN und Blutdruck
- `medication-data.js` — Therapieintensität und konservative Prüfschritte
- `text-templates.js` — Offline-Dokumentation
- `tests.html` / `tests.js` — sichtbare Testsuite
- `README.md` — Dokumentation

## Urheberrecht/Lizenz

Die ESC weist darauf hin, dass jede Verwendung von ESC-Leitlinieninhalten in Software, Rechenmodellen oder Algorithmen eine formale Lizenzvereinbarung erfordert. Dieser Ordner ist daher nur ein privater technischer Review-Prototyp, keine von der ESC lizenzierte Anwendung. Nicht weitergeben, veröffentlichen oder kommerziell verwenden, bevor die erforderlichen Rechte und regulatorischen Fragen geklärt sind.


## Dokumentation v0.5
- Geschlechtsspezifische Formulierungen: „der Patient“ / „die Patientin“.
- Neuer Standardmodus „Ultrakurz (Praxis/AIS)“.
- Kürzere ärztliche Abkürzungen, u. a. KV, RR, LLT, Empf.


## Feedback und Kontakt

Das Projekt ist für offene technische und klinische Rückmeldungen vorgesehen. Fehlerberichte, Verbesserungsvorschläge und Beiträge können per E-Mail gesendet werden:

**Doc.Yv@proton.me**

## Medical disclaimer

The interface displays a permanent professional-use badge in the header and a concise medical disclaimer in the footer. There is no acknowledgement popup and no disclaimer-related browser storage. The tool supports but does not replace clinical judgment, individual patient assessment, contraindication and interaction checks, or current official guideline documents.
