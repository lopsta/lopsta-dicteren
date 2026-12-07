---
id: LOP-DOC-0002
schemaVersion: 1
status: active
references: [LOP-DOC-0001]
---
# Dokumentationsvertrag

## Quellen und Zuständigkeiten

JSDoc unmittelbar am Symbol beschreibt dessen tatsächliches Verhalten. Markdown erklärt übergreifende Abläufe, Regeln und Entscheidungen. `docs/registry.json` verwaltet ausschließlich Identität und Lebenszyklus. `docs/generated/code-index.json` ist abgeleitet und darf nicht manuell editiert werden. `docs/changes/*.json` belegt die Bewertung einzelner Änderungen; `docs/review-state.json` speichert den zuletzt geprüften Fingerabdruck. Es gibt keine zweite manuell gepflegte Signaturliste.

## Identität

Grammatik: `LOP-(MOD|CMP|FN|ACT|DATA|FLOW|RULE|DOC|TEST)-[0-9]{4}`. Nummern sind pro Typ fortlaufend, ohne fachliche Bedeutung. ID bleibt bei Umbenennung/Verschiebung erhalten. Entfernte Einträge werden im Register mit `status: retired`, Begründung und optional `replacedBy` erhalten. Keine Wiedervergabe. Neue Einträge sind zunächst `reserved`; erst mit Definition im Code oder Markdown aktivieren. Parallele Branches müssen ID-Konflikte vor Integration auflösen; die Vergabe sperrt konkurrierende lokale Schreibvorgänge.

## Umfang

Jedes JS/JSX/MJS-Modul in `src/`, `scripts/` und die Vite-Konfiguration bekommt eine Modul-ID. Alle benannten Funktionen, Komponenten und Hooks, Redux-Reduceraktionen sowie zugewiesene Ereignisfunktionen werden dokumentiert. Reine Inline-Callbacks (map/filter, einfache JSX-Handler, Promise-Resolver) erben den Vertrag ihrer umgebenden Funktion. Ereignis- und Effektabläufe werden zusätzlich in deren JSDoc erklärt. Datenmodelle werden mit `@typedef` und `@property` zentral in `src/contracts.js` beschrieben; diese Datei enthält keine Laufzeitlogik.

## JSDoc-Grammatik

Ein identifizierter Block enthält genau ein `@id`. Funktionsblöcke stehen direkt vor der Deklaration, export-Deklaration, Variablendeklaration oder Objektmethode. Standardtags: `@param {Type} name - Beschreibung`, `@returns {Type} Beschreibung`, `@throws {Error} Bedingung`, `@typedef {Object} Name`, `@property {Type} name - Bedeutung`, `@example`.

Projekt-Tags sind jeweils einzeilig; weitere Erläuterungen gehören in den Beschreibungstext:

| Tag | Pflicht | Bedeutung |
| --- | --- | --- |
| `@id LOP-FN-0001` | immer | eindeutige registrierte Identität |
| `@description Text` | immer | Verantwortung und tatsächliches Verhalten |
| `@sideEffects Text` | Funktionen/Module | Zustandsänderungen, Ressourcen, I/O; bei Reinheit ausdrücklich „Keine“ |
| `@precondition Text` | Funktionen | gültige Eingaben und notwendiger Zustand |
| `@invariant LOP-RULE-0001` | wenn relevant | referenzierte Schutzregel; keine Behauptung vollständiger Durchsetzung |
| `@related LOP-DATA-0001 LOP-FLOW-0001` | wenn relevant | explizite, nicht automatisch erratene Beziehungen |
| `@lifecycle Text` | asynchron/Ressourcen | Besitz, Freigabe, Parallelität, Abbruch und Grenzen |

Parameter werden in Signaturreihenfolge dokumentiert. Für Objekt-Destrukturierung wird ein benannter Dokumentationsparameter (`props`/`options`) verwendet; seine Felder müssen über Property-Parameter oder den referenzierten Typ erklärt sein. Optionalität und Defaults entsprechen dem Code. `@returns` ist auch für `void` Pflicht. Keine pauschalen Alleskönner-Typen, wenn der konkrete Vertrag bekannt ist. JSDoc ist ein Vertrag, keine Garantie einer statischen Typprüfung.

## Änderungsnachweise

Ein Nachweis hat `schemaVersion: 1`, eindeutige `changeId`, `summary`, `affectedIds`, `rules`, `documentation` (Pfad und Entscheidung), `verification` (Befehl/Prüfung und Ergebnis). Ein Pflichtfeld allein beweist nicht die inhaltliche Prüfung. `docs:ack` kontrolliert die tatsächliche Änderungsmenge gegen `affectedIds` und legt Fingerabdrücke ab. Manuelle Review-Dateien dürfen nicht als Ersatz für das Verfahren überschrieben werden.

## Automatische Prüfung und Grenzen

Der Parser liest JSX/JavaScript als Syntaxbaum, nicht per Regex-Funktionssuche. Prüfsummen der ausführbaren Syntax ignorieren Kommentare und Quellpositionen. Die Dokumentationsprüfung kontrolliert ID-Eindeutigkeit, Registerstatus, Referenzen, Pflichtfelder, Parameteranzahl/-namen, Symbolabdeckung und Indexaktualität. Importkanten sind syntaktisch ermittelt; `related`-Kanten sind explizit dokumentiert. Dynamische Aufrufe und vollständige Seiteneffekte werden nicht als automatisch bewiesen ausgegeben.

Jeder dokumentierte Baustein und jedes Modul erhält einen Fingerabdruck. Geänderte Implementierung oder Dokumentation erfordert eine neue Auswirkungsbewertung. Dies ist eine lokale Qualitätskontrolle, kein manipulationssicherer Freigabedienst.
