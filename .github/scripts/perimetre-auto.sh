#!/usr/bin/env bash
# Périmètre de la fusion automatique (voir .github/workflows/fusion-auto.yml).
#
# Lit une liste de fichiers modifiés (un par ligne) et affiche ceux qui demandent une
# relecture. Liste vide = la PR peut être fusionnée automatiquement.
#
# Principe : liste blanche. Seuls l'affichage (composants et pages .svelte, styles,
# images), les tests et la documentation passent sans relecture. Tout le reste (code
# serveur, données, emails, fonctions Netlify, dépendances, CI…) attend une relecture.
set -euo pipefail

allowed() {
	local f="$1"
	case "$f" in
		# Pages ouvertes depuis les emails : URL publiques et suivi des clics.
		src/routes/confirm/* | src/routes/unsubscribe/* | src/routes/preferences/* | src/routes/r/*) return 1 ;;
		# Consignes pour Claude et fichiers de configuration du site statique.
		CLAUDE.md | static/_*) return 1 ;;
		# Tests.
		*.test.js | src/lib/testing/* | netlify/tests/*) return 0 ;;
		# Affichage.
		src/*.svelte | src/*.scss | src/*.css) return 0 ;;
		static/*) return 0 ;;
		# Documentation (hors .github).
		.github/*) return 1 ;;
		*.md) return 0 ;;
	esac
	return 1
}

while IFS= read -r f; do
	[ -z "$f" ] && continue
	allowed "$f" || printf '%s\n' "$f"
done
