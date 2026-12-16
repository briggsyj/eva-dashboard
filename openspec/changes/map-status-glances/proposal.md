# Proposal

## Why

A machine on the map takes its colour only from a Kuma monitor. Without one on the status page it stays blue (unknown) even when its Glances answers every few seconds, so a map of real, working machines reads as all unknown. Long names are also cut short ("WIRELESS PENGU…").

## What Changes

- A machine with no Kuma monitor on the status page but a `glances` address takes its state from Glances: up while Glances answers, down when it does not. A Kuma monitor, when present, still decides.
- Devices with neither (e.g. `monitor: false` and no `glances`) stay unknown (blue).
- Slab labels shrink (to 70%) before they are cut, so most names fit whole.
- No config changes.

## Capabilities

### Modified Capabilities

- `status-dashboard`: machine state falls back to Glances.

## Questions and answers

1. How should machines without a Kuma monitor be coloured? **From Glances, else stay unknown** (recommended option, confirmed by John's go-ahead to finish the work, 16 Dec).
