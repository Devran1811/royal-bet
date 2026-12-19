ROYAL BET – privates Social-Casino Starterprojekt

Voraussetzungen:
- Node.js 18 oder neuer
- Ein privater Server/Computer, der von deinen eingeladenen Spielern erreichbar ist

Start:
1. ZIP entpacken.
2. Im Projektordner ein Terminal öffnen.
3. ADMIN_PASSWORD auf ein eigenes, starkes Passwort setzen.
   Linux/macOS: ADMIN_PASSWORD='EIN_LANGES_EIGENES_PASSWORT' node server.js
   Windows PowerShell: $env:ADMIN_PASSWORD='EIN_LANGES_EIGENES_PASSWORT'; node server.js
4. Im Browser http://localhost:3000 öffnen.
5. Admin-Benutzername: admin
   Das Admin-Passwort ist der Wert von ADMIN_PASSWORD.

Wichtig:
- Beim ersten Start wird data.json angelegt. Diese Datei enthält Konten und Spielguthaben.
- Sichere data.json regelmäßig und halte sie privat.
- Spielerzugänge werden vom Admin im Verwaltungsbereich angelegt.
- Guthaben und Spiele sind ausschließlich nicht auszahlbares Spielgeld.
- Sportwetten sind hier nur als Bereich/Platzhalter vorgesehen; es gibt keine echten Quoten oder Live-Ergebnisse.
- Diese Starterversion ist nicht internetgehärtet: Vor Zugriff über ein öffentliches Netzwerk HTTPS, Reverse Proxy, CSRF-Schutz, Rate-Limits, sichere Session-Speicherung, Backups und professionelle Sicherheitsprüfung ergänzen.
- Das Standardpasswort darf nicht verwendet werden. Setze ADMIN_PASSWORD vor dem ersten Start.
- Für echte Mehrgeräte-Nutzung muss der Server dauerhaft laufen und von den Geräten erreichbar sein.
