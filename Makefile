.DEFAULT_GOAL := help

help:
	@echo "0rwx AI Labels make targets"
	@echo ""
	@echo "  Everyday"
	@echo "    make dev             watch build"
	@echo "    make qa              full local gate (what the pre-push hook runs)"
	@echo "    make install-local VAULT=~/path/to/vault   build and install for manual testing"
	@echo ""
	@echo "  Checks"
	@echo "    make typecheck lint test format-check audit"
	@echo "    npm run check:api-floor   compile src against minAppVersion's typings"

.PHONY: help install install-local dev build typecheck lint lint-fix test format format-check audit outdated qa security security-history clean

install:
	npm install

# A leading ~ survives as a literal through make into the quoted shell tests
# below, so expand it here rather than reporting a real vault as missing.
VAULT_PATH := $(patsubst ~/%,$(HOME)/%,$(patsubst ~,$(HOME),$(VAULT)))

install-local: build
	@if [ -z "$(VAULT)" ]; then echo "Usage: make install-local VAULT=/path/to/vault" >&2; exit 1; fi
	@if [ ! -d "$(VAULT_PATH)/.obsidian" ]; then echo "$(VAULT_PATH) doesn't look like an Obsidian vault (no .obsidian/)" >&2; exit 1; fi
	@PLUGIN_DIR="$(VAULT_PATH)/.obsidian/plugins/0rwx"; \
	  mkdir -p "$$PLUGIN_DIR"; \
	  cp main.js manifest.json styles.css "$$PLUGIN_DIR/"; \
	  echo "Installed 0rwx AI Labels into $$PLUGIN_DIR. Reload Obsidian or toggle the plugin to pick up the build."

dev:
	npm run dev

build:
	npm run build

typecheck:
	npm run typecheck

lint:
	npm run lint

lint-fix:
	npm run lint:fix

test:
	npm run test

format:
	npm run format

format-check:
	npm run format:check

audit:
	npm run deps:audit

outdated:
	npm run deps:outdated

qa:
	npm run qa

security:
	npm run security

security-history:
	npm run security -- --history

clean:
	rm -f main.js
