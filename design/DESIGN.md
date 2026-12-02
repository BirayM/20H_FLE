# Direction artistique de 20H-FLE

Principe : LESS INTERFACE. MORE FOCUS. L'interface ne détourne jamais l'attention du travail.

## Couleurs (voir tokens.css, source unique)
- Le crème domine. Le charbon porte tous les textes.
- L'orange est rare : aplat de bouton principal, barre de progression, point d'état. Jamais en couleur de texte (contraste 2,6 : 1).
- Texte sur orange : charbon (5,1 : 1), jamais blanc.
- Sauge : repos et accomplissement. Sable : détails, séparateurs, sol de la mascotte.
- Aucune couleur ni police en dur en dehors de tokens.css. Pas de nouvelle couleur sans validation.

## Typographie
- Manrope : titres (800), interface (400 à 600). JetBrains Mono Light : chronomètre, durées, cumuls.
- Polices auto-hébergées : aucun CDN, aucune requête vers un domaine externe.
- Indications secondaires : 12 à 14 px, petites capitales espacées.

## Composants
- Bouton principal : fond orange, texte charbon, angles à 4 px. Survol : fond charbon, texte crème.
- Bouton secondaire : contour charbon de 1,5 px. Survol : fond sable.
- Pas de cartes arrondies répétitives, pas de glassmorphism, pas d'ombres décoratives, pas de dégradés.
- Séparateurs : un trait fin couleur sable.

## Écrans
- Focus : presque vide. Mot-symbole discret, session active, chronomètre central monumental, nom de la compétence, Pause (orange), Terminer (contour), cumul discret. Ni carte, ni graphique, ni mascotte.
- Break : colonne gauche crème (pause, minuteur, message, progression vers 20 h, Reprendre, Terminer la journée) ; colonne droite environ 40 % en aplat sauge avec la mascotte sur un sol sable.
- Pages secondaires : mêmes principes, hiérarchie typographique forte, compositions aérées, pas d'aspect de tableau de bord administratif.
- Mode Deep Focus : masque la navigation et les informations secondaires, se quitte facilement, commande clavier, ne bloque jamais l'utilisateur.

## Mascotte (teckel brun et crème, style éditorial)
- Fichiers dans design/mascot/. Absente pendant une session active.
- Accueil : curiosité. Pause : sommeil. Fin de session : joie. 20 heures atteintes : encouragement et célébration. Pages secondaires : concentration ou curiosité.

## Animations
- Seulement fonctionnelles : transitions douces, changement d'état du chronomètre, apparition discrète de la mascotte, petite célébration en fin de session.
- Aucune animation infinie ni pulsation. Respecter prefers-reduced-motion.

## Accessibilité et responsive
- Contraste suffisant partout, focus visible, tout au clavier, libellés explicites.
- Mobile : le chronomètre reste prioritaire, commandes accessibles au pouce, mascotte proportionnée.
