# DPF/OPF Monitor für BMW iDrive 7 – deutsche Ausgabe

Deutsche Übersetzung der App [DPF/OPF Monitor von sas46](https://github.com/sas46/idrive7_dpf_app), Version 0.3.2. Die Funktionen sind unverändert. Die vollständige Anleitung steht in der [englischen README](README.md).

![Übersicht auf Deutsch mit Demodaten](screenshots/deutsch.png)

## Installation

1. Voraussetzung ist eine gerootete iDrive-Einheit mit [MGU Store](https://github.com/robertnisipeanu/mgu-store).
2. Falls die Originalversion installiert ist, diese zuerst entfernen. Beide Versionen haben dieselbe App-Kennung und können nicht nebeneinander laufen.
3. Im MGU Store `nbaltic3/idrive7_dpf_app` als Repository hinzufügen und **DPF/OPF Monitor** installieren.
4. In der App unter **Settings → General → Language** die Sprache **Deutsch** wählen.

Nur eines der beiden Repositorys im Store eintragen. Sonst kann ein Update der Originalversion die deutsche Ausgabe ersetzen.

## Was ist anders als im Original?

- Deutsche Texte für alle Seiten, Einstellungen, Meldungen und das QR-Protokoll
- ä, ö, ü und ß in den Schriften der App

## Stand der Tests

Geprüft am PC mit Demodaten. Im Fahrzeug wurde die deutsche Ausgabe noch nicht getestet.

## Warnung zur Regeneration

Die App liest normalerweise nur Werte aus. Die Seite **Regeneration** ist experimentell und standardmäßig ausgeschaltet. Eine Anforderung schreibt einen Wert in das Motorsteuergerät und wurde laut Entwickler nur mit simulierten Antworten getestet. Falsche Anwendung kann den Partikelfilter oder den Motor beschädigen. Das Display nicht während der Fahrt bedienen.

## Urheber und Lizenz

App von [sas46](https://github.com/sas46/idrive7_dpf_app), ursprünglicher Prototyp von 2bhacker9. Es gelten die [MIT-Lizenz](LICENSE) und die [Hinweise zu Drittanbietern](THIRD_PARTY_NOTICES.md). Nutzung auf eigene Gefahr. Kein Produkt der BMW AG.
