# 🧗 BetaCoach

Application d'analyse de grimpe : filme ta voie, BetaCoach détecte les erreurs de posture et de rythme (bras pliés, hésitations, pieds replacés…) grâce à l'estimation de pose (MediaPipe).

## Pourquoi une PWA ?
Pas de compte développeur Apple payant : l'app est une **Progressive Web App**. Ouvre-la dans Safari puis « Partager → Sur l'écran d'accueil ». Tout le traitement se fait sur le téléphone.

## Structure
```
prototype/   Prototype Python (MediaPipe + OpenCV) pour calibrer les règles
app/         PWA (Vite + TypeScript + MediaPipe Tasks Vision)
```

## Démarrage
### Prototype Python
```bash
cd prototype
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python analyze.py ma_voie.mp4 --out annotee.mp4
```

### PWA
```bash
cd app
npm install
npm run dev -- --host   # teste sur l'iPhone via le réseau local
```

## Feuille de route
- [ ] Prototype : bras pliés, hésitations (Python)
- [ ] Prototype : pieds imprécis, hanches loin du mur
- [ ] PWA : import vidéo + squelette en surimpression
- [ ] PWA : moteur de règles porté en TypeScript
- [ ] Rapport + historique (IndexedDB)
- [ ] Déploiement GitHub Pages (HTTPS)
- [ ] Modèle entraîné (LSTM) pour reconnaître les mouvements

## Conseils de tournage
Téléphone fixe sur trépied, voie entière dans le cadre, grimpeur de dos ou de trois quarts.
