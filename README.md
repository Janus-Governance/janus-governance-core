# Janus Governance Core

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.23460644.svg)](https://doi.org/10.5281/zenodo.23460644)

Janus is a stack-agnostic governance layer for AI-assisted systems. It is not a framework, workflow engine, or runtime.

[Janus project](https://janusgovernance.org) · [Janus Framework](https://framework.janusgovernance.org) · [Illustrative walkthrough](docs/demo-run.md)

## Normative hierarchy

The primary internal normative baseline is [Core Lite v0.2](core/lite/JANUS_CORE_LITE_v0.2.md), whose document status is Stable candidate. The [glossary](docs/glossary.md) is subordinate to it. RFC 0001–0008 remain Draft, nonnormative proposals; architecture, explanatory, demo, and runtime documents are informative.

The [documentation index](docs/index.md) locates the Core specification for this repository revision.

Core defines canonical semantics. Versioned implementation profiles define operational choices under Core. Janus Framework is one project that supplies profiles and runtimes. Runtimes and demos may illustrate an implementation but do not redefine or prove Core conformance.

## Core model

- append-only `MANAGEMENT_LOG`, `SCHEMA_LOG`, and `AUDIT_LOG`
- E+ explicit-evidence and E− omission-evidence classes
- canonical `OMISSION_DETECTED` and `HUMAN_DECISION` events
- exclusive Audit Writer boundary for `AUDIT_LOG`
- referenceable context sufficient to support later reconstruction

`HUMAN_DECISION` records a prior act of a designated human authority. AI and evaluation may analyze or prepare non-authoritative material. Only a record of an already-performed human act can become `HUMAN_DECISION`; the Audit Writer is the exclusive canonical appender, rejects incorporation when canonical `object_refs` do not resolve, and cannot originate the act, competence, or human judgment.

## Reading order

1. `core/lite/JANUS_CORE_LITE_v0.2.md`
2. `docs/glossary.md`
3. `docs/architecture/` and `docs/governance/`
4. Draft RFCs in `rfcs/`
5. illustrative demos and runtime material

## Repository contents

- `core/lite/` — primary normative Core Lite specification
- `docs/` — subordinate glossary and informative documentation
- `rfcs/` — Draft, nonnormative proposals
- `runtimes/` and `demos/` — illustrative implementation material; the current Node demo is legacy and nonconforming pending Gate 3 source migration
- `archive/` — historical and out-of-scope material

## Papers

### Janus Foundational Paper

Presents the formal description of the Janus governance kernel and its core invariants: append-only institutional logs, dual evidence model (E+ / E−), and explicit human authority boundary.

Version: v1.0.2
DOI: https://doi.org/10.5281/zenodo.23460644

### Janus Framework Paper

Presents the operational stack of Janus, including protocol layer, runtime structure, observability, and governed AI-assisted development workflows.

Version: v1.1
DOI: https://doi.org/10.5281/zenodo.23459840

### The Missing Decision Layer

Documents the structural systems failure that motivated Janus: systems record state changes but not the human decisions that authorize them. It provides longitudinal institutional evidence and positions the governance kernel as a minimal structural response.

Version: v1.1
DOI: https://doi.org/10.5281/zenodo.23459866

### Spanish translation of the Janus Foundational Paper

Version: v1.0.2-es-419

- [Markdown](docs/paper/janus-foundational-paper-v1.0.2-es-419.md)
- [LaTeX](docs/paper/janus-foundational-paper-v1.0.2-es-419.tex)
- [PDF](docs/paper/janus-foundational-paper-v1.0.2-es-419.pdf)

This translation does not yet have a DOI; an independent Zenodo record has not been published.

Version v1.0, its errata, and its addenda remain preserved in this repository as historical material.

## Status

Core Lite v0.2 (Status: Stable candidate) is the current internal normative baseline. Markdown sources and generated HTML outputs are technically reconciled, and deterministic generation plus semantic and structural checks passed as `PASS_NOT_CONFORMANCE`. Gate 1 formal state is recorded only in the campaign ledger by an explicit HEAD decision; this document does not constitute or predict that decision. Publication remains **BLOCKED** pending explicit HEAD authorization for this scope. This does not establish runtime, CI, standards, release, publication, or conformance status.

## Paper Writing Protocol

See [Janus LaTeX Paper Protocol](docs/janus-latex-paper-protocol.md).

## License

MIT License  
Copyright (c) 2026 Martín Nicolás Sánchez Morales
